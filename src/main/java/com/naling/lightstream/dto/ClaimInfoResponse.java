package com.naling.lightstream.dto;

import com.naling.lightstream.model.ClaimMode;

public record ClaimInfoResponse(String fileName, long size, ClaimMode mode) {
}
