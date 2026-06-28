package com.cardence.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record StudySessionRequest(
    @NotNull
    @Positive
    Integer durationSeconds
) {}
