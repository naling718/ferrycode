package com.naling.ferrycode.exception;

public class ClaimNotFoundException extends RuntimeException{
    public ClaimNotFoundException(String code){
        super("No share found for code " + code);
    }
}
