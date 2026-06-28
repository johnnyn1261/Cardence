package com.cardence.dto;

public record AuthResponse(
    String token,
    String username,
    String email,
    String displayName,
    String avatar
) {}
