package com.naling.lightstream.job;

import com.naling.lightstream.history.HistoryItemRepository;
import com.naling.lightstream.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class OrphanCleanupJobTest {
    private OrphanCleanupJob job;

    @Mock
    private FileStorageService fileStorageService;

    @Mock
    private HistoryItemRepository historyItemRepository;

    @BeforeEach
    void setUp() {
        job = new OrphanCleanupJob(fileStorageService, historyItemRepository, Duration.ofMinutes(30));
    }

    @Test
    void listsObjectOlderThanMaxAge() {
        ArgumentCaptor<Instant> captor = ArgumentCaptor.forClass(Instant.class);

        Instant before = Instant.now();
        job.deleteOrphanedFiles();
        Instant after = Instant.now();

        verify(fileStorageService).listObjKeysOlderThan(captor.capture());
        Instant cutoff = captor.getValue();
        assertFalse(cutoff.isBefore(before.minus(Duration.ofMinutes(30))));
        assertFalse(cutoff.isAfter(after.minus(Duration.ofMinutes(30))));
    }

    @Test
    void deletesOnlyObjectsWithoutHistory() {
        when(fileStorageService.listObjKeysOlderThan(any())).thenReturn(List.of("orphan", "owned"));
        when(historyItemRepository.existsByObjectKey("orphan")).thenReturn(false);
        when(historyItemRepository.existsByObjectKey("owned")).thenReturn(true);

        job.deleteOrphanedFiles();

        verify(fileStorageService).delete("orphan");
        verify(fileStorageService, never()).delete("owned");
    }

    @Test
    void propagatesStorageFailure() {
        when(fileStorageService.listObjKeysOlderThan(any()))
                .thenThrow(new RuntimeException("storage down"));

        assertThrows(RuntimeException.class, () -> job.deleteOrphanedFiles());
    }
}
