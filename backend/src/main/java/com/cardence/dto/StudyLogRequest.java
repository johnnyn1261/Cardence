package com.cardence.dto;

import jakarta.validation.constraints.NotNull;

public record StudyLogRequest(
    @NotNull Long cardId
) {}
