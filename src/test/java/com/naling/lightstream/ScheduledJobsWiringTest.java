package com.naling.lightstream;

import com.naling.lightstream.job.HistoryCleanupJob;
import com.naling.lightstream.job.OrphanCleanupJob;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.scheduling.config.ScheduledTaskHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertTrue;

// The unit tests create the jobs with "new", so they pass even if Spring never creates the job.
// This test checks the wiring: each job is a Spring bean AND its @Scheduled method is registered.
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class ScheduledJobsWiringTest {

    @Autowired
    private ApplicationContext context;

    @Autowired
    private ScheduledTaskHolder scheduledTaskHolder;   // Spring's registry of every @Scheduled method

    @Test
    void cleanupJobsAreSpringBeans() {
        assertDoesNotThrow(() -> context.getBean(OrphanCleanupJob.class));
        assertDoesNotThrow(() -> context.getBean(HistoryCleanupJob.class));
    }

    @Test
    void cleanupMethodsAreScheduled() {
        List<String> tasks = scheduledTaskHolder.getScheduledTasks().stream()
                .map(Object::toString)              // e.g. "com.naling.lightstream.job.OrphanCleanupJob.deleteOrphanedFiles"
                .toList();

        assertTrue(tasks.stream().anyMatch(t -> t.contains("OrphanCleanupJob.deleteOrphanedFiles")), tasks.toString());
        assertTrue(tasks.stream().anyMatch(t -> t.contains("HistoryCleanupJob.deleteExpiredHistory")), tasks.toString());
    }
}
