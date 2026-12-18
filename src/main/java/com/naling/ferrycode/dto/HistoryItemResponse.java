package com.naling.ferrycode.dto;

import com.naling.ferrycode.history.HistoryItem;
import com.naling.ferrycode.history.HistoryType;

import java.time.Instant;

public record HistoryItemResponse(Long id, HistoryType type, String fileName, Long size,
                                  Instant createdAt, Instant expiresAt) {
    public static HistoryItemResponse from(HistoryItem item) {
        return new HistoryItemResponse(item.getId(), item.getType(), item.getFileName(), item.getSize(),
                item.getCreatedAt(), item.getExpiresAt());
    }
}
