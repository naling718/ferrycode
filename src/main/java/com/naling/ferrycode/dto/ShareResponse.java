package com.naling.ferrycode.dto;

import com.naling.ferrycode.model.ClaimMode;

import java.time.Instant;

public record ShareResponse(String claimCode, ClaimMode mode, Instant expiresAt) {
}
