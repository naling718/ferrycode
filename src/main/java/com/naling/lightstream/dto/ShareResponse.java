package com.naling.lightstream.dto;

import com.naling.lightstream.model.ClaimMode;

import java.time.Instant;

public record ShareResponse(String claimCode, ClaimMode mode, Instant expiresAt) {
}
