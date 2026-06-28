package com.cardence.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

public record ProfileUpdateRequest(
    @Size(min = 3, max = 50) String username,
    @Email String email,
    String displayName,
    String avatar,
    String currentPassword,
    @Size(min = 8, max = 100) String newPassword
) {}
