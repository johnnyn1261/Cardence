package com.cardence.dto;

import java.time.Instant;

public record CollectionShareResponse(
    Long shareId,
    Long collectionId,
    String collectionName,
    Long sharedByUserId,
    String sharedByUsername,
    String sharedByDisplayName,
    Long sharedWithUserId,
    String sharedWithUsername,
    String sharedWithDisplayName,
    String sharedWithAvatar,
    String status,
    Instant createdAt
) {}
