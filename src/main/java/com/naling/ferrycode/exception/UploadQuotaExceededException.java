package com.naling.ferrycode.exception;

public class UploadQuotaExceededException extends RuntimeException {
    public UploadQuotaExceededException(String message) {
        super(message);
    }
}
