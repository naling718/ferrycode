package com.naling.lightstream.service;

import com.naling.lightstream.dto.HistoryItemResponse;
import com.naling.lightstream.exception.HistoryItemNotFoundException;
import com.naling.lightstream.history.HistoryItem;
import com.naling.lightstream.history.HistoryItemRepository;
import com.naling.lightstream.history.HistoryType;
import com.naling.lightstream.model.FileMetadata;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class HistoryService {
    private final HistoryItemRepository historyItemRepository;
    private final Duration retention;
    private final FileStorageService fileStorageService;

    public HistoryService(HistoryItemRepository historyItemRepository,
                          @Value("${lightstream.history.retention}") Duration retention,
                          FileStorageService fileStorageService) {
        this.historyItemRepository =  historyItemRepository;
        this.retention = retention;
        this.fileStorageService = fileStorageService;
    }

    public void recordShared(Long userId, FileMetadata metadata) {
        record(userId, HistoryType.SHARED, metadata);
    }

    public void recordClaimed(Long userId, FileMetadata metadata) {
        // the sender claiming their own code already has this file
        if (historyItemRepository.existsByUserIdAndObjectKey(userId, metadata.objKey())) {
            return;
        }
        record(userId, HistoryType.CLAIMED, metadata);
    }

    public List<HistoryItemResponse> list(Long userId) {
        return historyItemRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(HistoryItemResponse::from)
                .toList();
    }

    public FileMetadata getOwnedFile(Long userId, Long id) {
        HistoryItem item = historyItemRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new HistoryItemNotFoundException(id));
        return new FileMetadata(item.getObjectKey(), item.getFileName(), item.getContentType(), item.getSize());
    }

    private void record(Long userId, HistoryType type, FileMetadata metadata){
        Instant now = Instant.now();
        historyItemRepository.save(new HistoryItem(userId, type, metadata.objKey(), metadata.fileName(),
                metadata.contentType(), metadata.size(), now, now.plus(retention)));
    }

    public int deleteExpired(Instant now) {
        List<HistoryItem> expired = historyItemRepository.findByExpiresAtBefore(now);
        for (HistoryItem item : expired) {
            historyItemRepository.delete(item);
            // Alice's and Bob's rows share one file: delete it only when no row is left
            if (!historyItemRepository.existsByObjectKey(item.getObjectKey())) {
                fileStorageService.delete(item.getObjectKey());
            }
        }
        return expired.size();
    }
}
