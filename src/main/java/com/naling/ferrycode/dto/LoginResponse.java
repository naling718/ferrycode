package com.naling.ferrycode.dto;

public record LoginResponse(
        String accessToken,
        String tokenType,
        long expiresIn
) {
}
