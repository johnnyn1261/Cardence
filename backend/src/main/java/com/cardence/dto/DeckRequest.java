package com.cardence.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DeckRequest(
    @NotBlank @Size(max = 50) String title,
    @Size(max = 140) String description,
    boolean isPublic,
    Long collectionId
) {}

