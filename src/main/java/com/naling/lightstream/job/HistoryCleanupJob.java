package com.naling.lightstream.job;

import com.naling.lightstream.service.HistoryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
public class HistoryCleanupJob {
    private static final Logger log = LoggerFactory.getLogger(HistoryCleanupJob.class);
    private final HistoryService historyService;

    public HistoryCleanupJob(HistoryService historyService) {
        this.historyService = historyService;
    }

    @Scheduled(fixedDelayString = "${lightstream.cleanup.interval}")
    public void deleteExpiredHistory() {
        int deleted = historyService.deleteExpired(Instant.now());
        if (deleted > 0) {
            log.info("Deleted {} expired history item(s)", deleted);
        }
    }
}
