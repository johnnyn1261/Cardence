package com.cardence.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CollectionRequest(
    @NotBlank @Size(max = 50) String name,
    @Size(max = 140) String description
) {}
