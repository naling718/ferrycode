package com.naling.lightstream.service;

import com.naling.lightstream.dto.ClaimInfoResponse;
import com.naling.lightstream.dto.ShareResponse;
import com.naling.lightstream.exception.ClaimNotFoundException;
import com.naling.lightstream.model.ClaimMode;
import com.naling.lightstream.model.FileMetadata;

import com.naling.lightstream.model.ShareEntry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class FileShareAndClaimServiceTest {
    private FileShareAndClaimService fileShareAndClaimService;
    private ObjectMapper objectMapper = JsonMapper.builder().build(); // No Spring injection here, so it needs to new itself

    // Test data. These must come AFTER objectMapper: Java runs field initialisers from top to bottom,
    // so if they came first, objectMapper would still be null.
    // The JSON is built with objectMapper (not typed by hand) so it is exactly what the service writes to Redis.
    private final FileMetadata FILE = new FileMetadata("obj-1", "hello.txt", "text/plain", 5);
    private final String ONCE_JSON = objectMapper.writeValueAsString(new ShareEntry(FILE, ClaimMode.ONCE));
    private final String UNLIMITED_JSON = objectMapper.writeValueAsString(new ShareEntry(FILE, ClaimMode.UNLIMITED));

    @Mock
    private  FileStorageService fileStorageService;

    @Mock
    private CodeService codeService;

    @Mock
    private HistoryService historyService;

    @BeforeEach
    void setup(){
        fileShareAndClaimService = new FileShareAndClaimService(fileStorageService, codeService, historyService, objectMapper, 15);
    }

    // ---------- share ----------

    @Test
    void shareUploadsAndReservesCode(){
        // Arrange
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");

        // Act
        String code = fileShareAndClaimService.share(1L, file, ClaimMode.ONCE).claimCode();

        // Assert file storage
        verify(fileStorageService, times(1)).upload(eq(file));
        // Assert code claim service
        // - code
        assertEquals("AB3K", code);
        // - file: Redis now holds a ShareEntry (file + mode), not a bare FileMetadata
        ArgumentCaptor<String> json = ArgumentCaptor.forClass(String.class);
        verify(codeService).reserve(json.capture(), eq(Duration.ofMinutes(15)));
        assertEquals(new FileMetadata("obj-1", "hello.txt", "text/plain", "hello".length()),
                objectMapper.readValue(json.getValue(), ShareEntry.class).file());
    }

    @Test
    void shareDeletesUploadWhenReserveFails(){
        // Arrange
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenThrow(new IllegalStateException());

        // Act and assert
        assertThrows(IllegalStateException.class, () -> fileShareAndClaimService.share(1L, file, ClaimMode.ONCE));
        verify(fileStorageService).delete("obj-1");
    }

    @Test
    void shareFallsBackWhenNameAndTypeMissing(){
        // Arrange
        MultipartFile file = new MockMultipartFile("file", null, null, "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");
        // Act
        String code = fileShareAndClaimService.share(1L, file, ClaimMode.ONCE).claimCode();
        // Assert
        // - code
        assertEquals("AB3K", code);
        // - falls back name and type
        ArgumentCaptor<String> json = ArgumentCaptor.forClass(String.class);
        verify(codeService).reserve(json.capture(), eq(Duration.ofMinutes(15)));
        FileMetadata metadata = objectMapper.readValue(json.getValue(), ShareEntry.class).file();
        assertEquals("file", metadata.fileName());
        assertEquals("application/octet-stream", metadata.contentType());
    }

    @Test
    void shareStoresModeInRedis(){
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");

        ShareResponse response = fileShareAndClaimService.share(null, file, ClaimMode.UNLIMITED);

        ArgumentCaptor<String> json = ArgumentCaptor.forClass(String.class);
        verify(codeService).reserve(json.capture(), eq(Duration.ofMinutes(15)));
        assertEquals(ClaimMode.UNLIMITED, objectMapper.readValue(json.getValue(), ShareEntry.class).mode());
        assertEquals(ClaimMode.UNLIMITED, response.mode());
    }

    @Test
    void shareReturnsExpiryAfterTtl(){
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");

        // The service calls Instant.now() itself, so we can't know the exact value:
        // check it is inside the window [before + 15 min, after + 15 min]
        Instant before = Instant.now();
        ShareResponse response = fileShareAndClaimService.share(null, file, ClaimMode.ONCE);
        Instant after = Instant.now();

        assertFalse(response.expiresAt().isBefore(before.plus(Duration.ofMinutes(15))));
        assertFalse(response.expiresAt().isAfter(after.plus(Duration.ofMinutes(15))));
    }

    @Test
    void shareRecordShareHistory(){
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");

        fileShareAndClaimService.share(1L, file, ClaimMode.ONCE);

        verify(historyService).recordShared(1L,  new FileMetadata("obj-1", "hello.txt", "text/plain", 5));
    }

    @Test
    void anonymousShareRecordsNoHistory() {
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");

        fileShareAndClaimService.share(null, file, ClaimMode.ONCE);
        verifyNoInteractions(historyService);
    }

    @Test
    void shareCleansUpWhenHistoryFails() {
        // Arrange
        MultipartFile file = new MockMultipartFile("file", "hello.txt", "text/plain", "hello".getBytes());
        when(fileStorageService.upload(file)).thenReturn("obj-1");
        when(codeService.reserve(anyString(), eq(Duration.ofMinutes(15)))).thenReturn("AB3K");
        doThrow(new RuntimeException("History error")).when(historyService).recordShared(any(), any());
        // Act
        assertThrows(RuntimeException.class, () -> fileShareAndClaimService.share(1L, file, ClaimMode.ONCE));
        verify(codeService).consume("AB3K");
        verify(fileStorageService).delete("obj-1");
    }

    // ---------- claim ----------

    @Test
    void claimUnknownCodeReturnsNull(){
        when(codeService.peek("ZZZZ")).thenReturn(null);

        assertNull(fileShareAndClaimService.claim(null, "ZZZZ"));
        verify(codeService, never()).releaseIfMatch(any(), any());
    }

    @Test
    void onceClaimDeletesCodeIfStillOurs() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);
        when(codeService.releaseIfMatch("AB3K", ONCE_JSON)).thenReturn(true);

        assertEquals(FILE, fileShareAndClaimService.claim(null, "AB3K"));
        verify(codeService).releaseIfMatch("AB3K", ONCE_JSON);
    }

    @Test
    void onceClaimReturnsNullWhenSomeoneElseWon() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);
        when(codeService.releaseIfMatch("AB3K", ONCE_JSON)).thenReturn(false);

        assertNull(fileShareAndClaimService.claim(7L, "AB3K"));
        verifyNoInteractions(historyService);          // the loser gets no history row
    }

    @Test
    void unlimitedClaimNeverDeletes() {
        when(codeService.peek("AB3K")).thenReturn(UNLIMITED_JSON);

        assertEquals(FILE, fileShareAndClaimService.claim(null, "AB3K"));
        verify(codeService, never()).releaseIfMatch(any(), any());
        verify(codeService, never()).consume(any());
    }

    @Test
    void anonymousClaimRecordsNoHistory() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);
        when(codeService.releaseIfMatch("AB3K", ONCE_JSON)).thenReturn(true);

        assertEquals(FILE, fileShareAndClaimService.claim(null, "AB3K"));
        verifyNoInteractions(historyService);
    }

    @Test
    void loggedInClaimRecordsClaimed() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);
        when(codeService.releaseIfMatch("AB3K", ONCE_JSON)).thenReturn(true);

        fileShareAndClaimService.claim(1L, "AB3K");

        verify(historyService).recordClaimed(1L, FILE);
    }

    @Test
    void claimStillReturnFileWhenHistoryFail() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);
        when(codeService.releaseIfMatch("AB3K", ONCE_JSON)).thenReturn(true);
        doThrow(new RuntimeException("History error")).when(historyService).recordClaimed(any(), any());

        assertEquals(FILE, fileShareAndClaimService.claim(1L, "AB3K"));
    }

    // ---------- info ----------

    @Test
    void infoReturnsNameSizeAndModeWithoutConsuming() {
        when(codeService.peek("AB3K")).thenReturn(ONCE_JSON);

        ClaimInfoResponse info = fileShareAndClaimService.info("AB3K");

        // records get equals() for free, comparing every field
        assertEquals(new ClaimInfoResponse("hello.txt", 5, ClaimMode.ONCE), info);
        verify(codeService, never()).releaseIfMatch(any(), any());
        verify(codeService, never()).consume(any());
    }

    @Test
    void infoForUnknownCodeThrows() {
        when(codeService.peek("ZZZZ")).thenReturn(null);

        assertThrows(ClaimNotFoundException.class, () -> fileShareAndClaimService.info("ZZZZ"));
    }
}
