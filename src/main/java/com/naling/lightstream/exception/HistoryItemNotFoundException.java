package com.naling.lightstream.exception;

public class HistoryItemNotFoundException extends RuntimeException{
    public HistoryItemNotFoundException(Long id){
        super("No history item found with id " + id);
    }
}
