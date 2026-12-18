package com.naling.ferrycode.exception;

public class RateLimitExceededException extends RuntimeException{
    public RateLimitExceededException() {
        super("Too many requests");
    }
}
