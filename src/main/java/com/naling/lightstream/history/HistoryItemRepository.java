package com.naling.lightstream.history;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface HistoryItemRepository extends JpaRepository<HistoryItem, Long> {
    List<HistoryItem> findByUserIdOrderByCreatedAtDesc(Long userId);
    boolean existsByUserIdAndObjectKey(Long userId, String objectKey);
    Optional<HistoryItem> findByIdAndUserId(Long id, Long userId);

    boolean existsByObjectKey(String objectKey);
    List<HistoryItem> findByExpiresAtBefore(Instant cutoff);
}
