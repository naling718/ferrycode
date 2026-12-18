package com.naling.ferrycode.model;

public record FileMetadata(
        String objKey,
        String fileName,
        String contentType,
        long size
) {
}
