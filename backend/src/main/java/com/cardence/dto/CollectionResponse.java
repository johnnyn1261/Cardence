package com.cardence.dto;

import java.time.Instant;

public record CollectionResponse(
    Long id,
    String name,
    String description,
    int deckCount,
    boolean isFavorite,
    Instant createdAt,
    Instant updatedAt,
    String ownerUsername,
    String ownerDisplayName,
    boolean isOwner,
    boolean isShared,
    int collaboratorCount
) {}
