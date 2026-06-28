package com.cardence.dto;

public record StudyAnalyticsResponse(
    long cardsPracticedPastWeek,
    long currentStreak,
    long totalStudyTimeMinutes
) {}
