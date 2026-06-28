package com.cardence.dto;

import java.time.Instant;

public record CardResponse(
    Long id,
    String frontText,
    String backText,
    String audioUrl,
    int position,
    Instant createdAt,
    Instant updatedAt
) {}

