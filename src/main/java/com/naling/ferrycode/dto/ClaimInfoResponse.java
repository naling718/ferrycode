package com.naling.ferrycode.dto;

import com.naling.ferrycode.model.ClaimMode;

public record ClaimInfoResponse(String fileName, long size, ClaimMode mode) {
}
