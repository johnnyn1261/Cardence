package com.cardence.controller;

import com.cardence.dto.AuthResponse;
import com.cardence.dto.LoginRequest;
import com.cardence.dto.RegisterRequest;
import com.cardence.dto.ProfileUpdateRequest;
import com.cardence.dto.GoogleLoginRequest;
import com.cardence.model.User;
import com.cardence.repository.UserRepository;
import com.cardence.service.AuthService;
import com.cardence.service.AudioStorageService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final AudioStorageService audioStorageService;
    private final String googleClientId;

    public AuthController(AuthService authService, UserRepository userRepository,
                          AudioStorageService audioStorageService,
                          @Value("${app.google.client-id}") String googleClientId) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.audioStorageService = audioStorageService;
        this.googleClientId = googleClientId;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            AuthResponse response = authService.register(request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            AuthResponse response = authService.login(request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid username or password"));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Not authenticated"));
        }
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow();
        return ResponseEntity.ok(Map.of(
                "username", user.getUsername(),
                "email", user.getEmail(),
                "displayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername(),
                "avatar", user.getAvatar() != null ? user.getAvatar() : ""
        ));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody ProfileUpdateRequest request
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Not authenticated"));
        }
        try {
             AuthResponse response = authService.updateProfile(userDetails.getUsername(), request);
             return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
             return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                     .body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/config")
    public ResponseEntity<?> getGoogleConfig() {
        return ResponseEntity.ok(Map.of("googleClientId", googleClientId != null ? googleClientId : ""));
    }

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        try {
            AuthResponse response = authService.loginOrRegisterGoogle(request.idToken());
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/avatar/upload-url")
    public ResponseEntity<?> getAvatarUploadUrl(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            User user = userRepository.findByUsername(userDetails.getUsername())
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));
            String uuid = java.util.UUID.randomUUID().toString();
            String objectKey = String.format("avatars/user_%d_%s", user.getId(), uuid);
            String presignedUrl = audioStorageService.generateUploadUrl(objectKey);
            String publicUrl = audioStorageService.getPublicUrl(objectKey);
            return ResponseEntity.ok(Map.of(
                    "uploadUrl", presignedUrl,
                    "publicUrl", publicUrl,
                    "avatarKey", objectKey
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}

