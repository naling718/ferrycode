package com.naling.lightstream.service;

import com.naling.lightstream.exception.HistoryItemNotFoundException;
import com.naling.lightstream.history.HistoryItem;
import com.naling.lightstream.history.HistoryItemRepository;

import com.naling.lightstream.history.HistoryType;
import com.naling.lightstream.model.FileMetadata;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.File;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.postgresql.jdbc.EscapedFunctions.NOW;

@ExtendWith(MockitoExtension.class)
public class HistoryServiceTest {
    private static final Instant NOW = Instant.parse("2026-11-10T12:00:00Z");
    private static final FileMetadata METADATA = new FileMetadata("obj-1", "a.txt", "text/plain", 5);

    private HistoryService historyService;

    @Mock
    private HistoryItemRepository historyItemRepository;

    @Mock
    private FileStorageService fileStorageService;

    @BeforeEach
    void setup(){
        historyService = new HistoryService(historyItemRepository, Duration.ofDays(7), fileStorageService);
    }

    @Test
    void recordSharedSavedWithRetention() {
        // Arrange
        FileMetadata metadata = new FileMetadata("obj-1", "hello.txt", "text/plain", 5);

        // Act
        historyService.recordShared(1L, metadata);

        // Assert
        ArgumentCaptor<HistoryItem> captor = ArgumentCaptor.forClass(HistoryItem.class);
        verify(historyItemRepository).save(captor.capture());

        HistoryItem saved = captor.getValue();
        assertEquals(1L, saved.getUserId());
        assertEquals(HistoryType.SHARED, saved.getType());
        assertEquals("obj-1", saved.getObjectKey());
        assertEquals("hello.txt", saved.getFileName());
        assertEquals("text/plain", saved.getContentType());
        assertEquals(5, saved.getSize());
        assertEquals(Duration.ofDays(7), Duration.between(saved.getCreatedAt(), saved.getExpiresAt()));
    }

    @Test
    void recordClaimSavedWhenFileNotExists() {
        // Arrange
        FileMetadata metadata = new FileMetadata("obj-1","hello.txt", "text/plain", 5);
        when(historyItemRepository.existsByUserIdAndObjectKey(1L, "obj-1")).thenReturn(false);

        // Act
        historyService.recordClaimed(1L, metadata);

        // Assert
        ArgumentCaptor<HistoryItem> captor = ArgumentCaptor.forClass(HistoryItem.class);
        verify(historyItemRepository).save(captor.capture());

        HistoryItem saved = captor.getValue();
        assertEquals(1L, saved.getUserId());
        assertEquals(HistoryType.CLAIMED, saved.getType());
        assertEquals("obj-1", saved.getObjectKey());
    }

    @Test
    void recordClaimSkipsWhenClaimOwnShare() {
        // Arrange
        FileMetadata metadata = new FileMetadata("obj-1","hello.txt", "text/plain", 5);
        when(historyItemRepository.existsByUserIdAndObjectKey(1L, "obj-1")).thenReturn(true);

        // Act
        historyService.recordClaimed(1L, metadata);

        // Assert
        verify(historyItemRepository, never()).save(any());
    }

    @Test
    void getOwnedFileReturnsMetadataWhenFound() {
        // Arrange
        Instant now = Instant.now();
        HistoryItem item = new HistoryItem(1L, HistoryType.SHARED, "obj-1", "hello.txt", "text/plain", 5, now, now.plus(Duration.ofDays(7)));
        when(historyItemRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(item));

        // Act
        FileMetadata result = historyService.getOwnedFile(1L, 10L);

        // Assert
        assertEquals(new FileMetadata("obj-1", "hello.txt", "text/plain", 5), result);
    }

    @Test
    void getOwnedFileThrowsWhenNotFound() {
        // Arrange
        when(historyItemRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(HistoryItemNotFoundException.class, () -> historyService.getOwnedFile(1L, 10L));
    }

    @Test
    void deleteExpiredRemovesRowAndFileWhenNoRowIsLeft() {
        HistoryItem expired = item(1L, HistoryType.SHARED, "obj-1");
        when(historyItemRepository.findByExpiresAtBefore(NOW)).thenReturn(List.of(expired));
        when(historyItemRepository.existsByObjectKey("obj-1")).thenReturn(false);

        assertEquals(1, historyService.deleteExpired(NOW));

        verify(historyItemRepository).delete(expired);
        verify(fileStorageService).delete("obj-1");
    }


    @Test
    void deleteExpiredKeepsFileWhileAnotherRowStillUsesIt() {
        HistoryItem expiredShare = item(1L, HistoryType.SHARED, "obj-1");
        when(historyItemRepository.findByExpiresAtBefore(NOW)).thenReturn(List.of(expiredShare));
        when(historyItemRepository.existsByObjectKey("obj-1")).thenReturn(true);

        assertEquals(1, historyService.deleteExpired(NOW));

        verify(historyItemRepository).delete(expiredShare);
        verifyNoInteractions(fileStorageService);
    }

    @Test
    void deleteExpiredDoesNothingWhenNothingExpired() {
        when(historyItemRepository.findByExpiresAtBefore(NOW)).thenReturn(List.of());

        assertEquals(0, historyService.deleteExpired(NOW));
        verifyNoInteractions(fileStorageService);
    }

    private HistoryItem item(Long userId, HistoryType type, String objKey) {
        Instant created = NOW.minus(Duration.ofDays(8));
        return new HistoryItem(userId, type, objKey, "a.txt", "text/plain", 5, created,
                created.plus(Duration.ofDays(7)));

    }
}
