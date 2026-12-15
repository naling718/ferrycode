package com.naling.lightstream.job;

import com.naling.lightstream.service.HistoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
public class HistoryCleanupJobTest {

    private HistoryCleanupJob historyCleanupJob;

    @Mock
    private HistoryService historyService;

    @BeforeEach
    void setup() {
        historyCleanupJob = new HistoryCleanupJob(historyService);
    }

    @Test
    void deletesHistoryThatExpiredBeforeNow() {
        Instant before = Instant.now();
        historyCleanupJob.deleteExpiredHistory();
        Instant after = Instant.now();

        ArgumentCaptor<Instant> now = ArgumentCaptor.forClass(Instant.class);
        verify(historyService).deleteExpired(now.capture());
        assertFalse(now.getValue().isBefore(before));
        assertFalse(now.getValue().isAfter(after));
    }
}
