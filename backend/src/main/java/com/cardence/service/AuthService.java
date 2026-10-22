package com.cardence.service;

import com.cardence.config.JwtTokenProvider;
import com.cardence.dto.AuthResponse;
import com.cardence.dto.LoginRequest;
import com.cardence.dto.RegisterRequest;
import com.cardence.dto.ProfileUpdateRequest;
import com.cardence.model.User;
import com.cardence.repository.UserRepository;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken.Payload;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.UUID;

@Service
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final AuthenticationManager authenticationManager;
    private final String googleClientId;
    private final GoogleIdTokenVerifier googleIdTokenVerifier;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider, AuthenticationManager authenticationManager,
                       @Value("${app.google.client-id}") String googleClientId) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.authenticationManager = authenticationManager;
        this.googleClientId = googleClientId;
        if (googleClientId != null && !googleClientId.trim().isEmpty()) {
            this.googleIdTokenVerifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), new GsonFactory())
                    .setAudience(Collections.singletonList(googleClientId))
                    .build();
        } else {
            this.googleIdTokenVerifier = null;
        }
    }

    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new IllegalArgumentException("Username is already taken");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User(
                request.username(),
                request.email(),
                passwordEncoder.encode(request.password())
        );
        user.setDisplayName(request.displayName() != null ? request.displayName() : request.username());
        userRepository.save(user);

        String token = jwtTokenProvider.generateToken(user.getUsername());
        return new AuthResponse(token, user.getUsername(), user.getEmail(), user.getDisplayName(), user.getAvatar());
    }

    public AuthResponse login(LoginRequest request) {
        String identifier = request.username();
        User user = userRepository.findByUsername(identifier)
                .or(() -> userRepository.findByEmail(identifier))
                .orElseThrow(() -> new IllegalArgumentException("Invalid username or password"));

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(user.getUsername(), request.password())
        );

        String token = jwtTokenProvider.generateToken(user.getUsername());
        return new AuthResponse(token, user.getUsername(), user.getEmail(), user.getDisplayName(), user.getAvatar());
    }

    public AuthResponse updateProfile(String currentUsername, ProfileUpdateRequest request) {
        User user = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        boolean requiresPasswordCheck = false;

        // Check if username is changing
        if (request.username() != null && !request.username().trim().isEmpty() && !request.username().equals(user.getUsername())) {
            if (userRepository.existsByUsername(request.username())) {
                throw new IllegalArgumentException("Username is already taken");
            }
            requiresPasswordCheck = true;
        }

        // Check if email is changing
        if (request.email() != null && !request.email().trim().isEmpty() && !request.email().equals(user.getEmail())) {
            if (userRepository.existsByEmail(request.email())) {
                throw new IllegalArgumentException("Email is already registered");
            }
            requiresPasswordCheck = true;
        }

        // Check if password is changing
        if (request.newPassword() != null && !request.newPassword().isEmpty()) {
            requiresPasswordCheck = true;
        }

        // Verify current password for sensitive changes
        if (requiresPasswordCheck) {
            if (request.currentPassword() == null || request.currentPassword().isEmpty()) {
                throw new IllegalArgumentException("Current password is required to update username, email, or password");
            }
            if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
                throw new IllegalArgumentException("Incorrect current password");
            }
        }

        // Apply changes
        if (request.username() != null && !request.username().trim().isEmpty()) {
            user.setUsername(request.username());
        }
        if (request.email() != null && !request.email().trim().isEmpty()) {
            user.setEmail(request.email());
        }
        if (request.displayName() != null) {
            user.setDisplayName(request.displayName().trim().isEmpty() ? user.getUsername() : request.displayName());
        }
        if (request.avatar() != null) {
            user.setAvatar(request.avatar().trim().isEmpty() ? null : request.avatar());
        }
        if (request.newPassword() != null && !request.newPassword().isEmpty()) {
            user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        }

        userRepository.save(user);

        // Generate a new token with the (potentially new) username
        String token = jwtTokenProvider.generateToken(user.getUsername());
        return new AuthResponse(token, user.getUsername(), user.getEmail(), user.getDisplayName(), user.getAvatar());
    }

    public AuthResponse loginOrRegisterGoogle(String idTokenString) {
        if (googleIdTokenVerifier == null) {
            throw new IllegalArgumentException("Google Sign-In is not configured on the server");
        }

        try {
            GoogleIdToken idToken = googleIdTokenVerifier.verify(idTokenString);
            if (idToken == null) {
                throw new IllegalArgumentException("Invalid Google ID token");
            }

            Payload payload = idToken.getPayload();
            String email = payload.getEmail();
            if (email == null) {
                throw new IllegalArgumentException("Google ID token does not contain email address");
            }

            // Find or register user
            User user = userRepository.findByEmail(email).orElseGet(() -> {
                // Auto-generate unique username from email
                String baseUsername = email.split("@")[0].replaceAll("[^a-zA-Z0-9]", "");
                if (baseUsername.length() < 3) {
                    baseUsername = "user";
                }
                
                String uniqueUsername = baseUsername;
                int suffix = 1;
                while (userRepository.existsByUsername(uniqueUsername)) {
                    uniqueUsername = baseUsername + suffix;
                    suffix++;
                }

                // Random password hash for security (satisfy non-null password constraint)
                String randomPassword = UUID.randomUUID().toString();
                String passwordHash = passwordEncoder.encode(randomPassword);

                String name = (String) payload.get("name");
                if (name == null || name.trim().isEmpty()) {
                    name = uniqueUsername;
                }
                String pictureUrl = (String) payload.get("picture");

                User newUser = new User(uniqueUsername, email, passwordHash);
                newUser.setDisplayName(name);
                if (pictureUrl != null) {
                    newUser.setAvatar(pictureUrl);
                }
                return userRepository.save(newUser);
            });

            String token = jwtTokenProvider.generateToken(user.getUsername());
            return new AuthResponse(token, user.getUsername(), user.getEmail(), user.getDisplayName(), user.getAvatar());

        } catch (Exception e) {
            throw new IllegalArgumentException("Failed to verify Google login: " + e.getMessage(), e);
        }
    }
}
