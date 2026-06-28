package com.cardence.dto;

public record PresignedUrlResponse(
    String uploadUrl,
    String audioKey
) {}
