package com.naling.lightstream.exception;

public class UploadQuotaExceededException extends RuntimeException {
    public UploadQuotaExceededException(String message) {
        super(message);
    }
}
