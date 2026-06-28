package com.cardence.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CardRequest(
    @NotBlank @Size(max = 140) String frontText,
    @NotBlank @Size(max = 140) String backText,
    String audioKey,
    int position
) {}
