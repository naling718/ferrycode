package com.naling.ferrycode.dto;

public record ApiError(int status, String error, String message) {
}
