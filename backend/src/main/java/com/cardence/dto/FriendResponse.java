package com.cardence.dto;

public record FriendResponse(
    Long friendshipId,
    Long userId,
    String username,
    String displayName,
    String email,
    String avatar,
    String status
) {}
