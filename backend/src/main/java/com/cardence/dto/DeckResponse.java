package com.cardence.dto;

import java.time.Instant;

public record DeckResponse(
    Long id,
    String title,
    String description,
    boolean isPublic,
    String ownerUsername,
    int cardCount,
    Long collectionId,
    String collectionName,
    boolean isFavorite,
    Instant createdAt,
    Instant updatedAt
) {}

