package com.cardence.service;

import com.cardence.config.JwtTokenProvider;
import com.cardence.dto.AuthResponse;
import com.cardence.dto.LoginRequest;
import com.cardence.dto.ProfileUpdateRequest;
import com.cardence.dto.RegisterRequest;
import com.cardence.model.User;
import com.cardence.repository.UserRepository;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken.Payload;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private GoogleIdTokenVerifier googleIdTokenVerifier;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository,
                passwordEncoder,
                jwtTokenProvider,
                authenticationManager,
                "test-google-client-id"
        );
    }

    @Test
    void register_SuccessWithDisplayName() {
        RegisterRequest req = new RegisterRequest("alice", "alice@example.com", "password123", "Alice W");
        when(userRepository.existsByUsername("alice")).thenReturn(false);
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encodedPass");
        when(jwtTokenProvider.generateToken("alice")).thenReturn("jwt-token");

        AuthResponse res = authService.register(req);

        assertEquals("jwt-token", res.token());
        assertEquals("alice", res.username());
        assertEquals("alice@example.com", res.email());
        assertEquals("Alice W", res.displayName());
        verify(userRepository).save(any(User.class));
    }

    @Test
    void register_SuccessWithNullDisplayName_DefaultsToUsername() {
        RegisterRequest req = new RegisterRequest("alice", "alice@example.com", "password123", null);
        when(userRepository.existsByUsername("alice")).thenReturn(false);
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encodedPass");
        when(jwtTokenProvider.generateToken("alice")).thenReturn("jwt-token");

        AuthResponse res = authService.register(req);

        assertEquals("alice", res.displayName());
    }

    @Test
    void register_DuplicateUsername_ThrowsException() {
        RegisterRequest req = new RegisterRequest("alice", "alice@example.com", "password123", "Alice");
        when(userRepository.existsByUsername("alice")).thenReturn(true);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> authService.register(req));
        assertEquals("Username is already taken", ex.getMessage());
    }

    @Test
    void register_DuplicateEmail_ThrowsException() {
        RegisterRequest req = new RegisterRequest("alice", "alice@example.com", "password123", "Alice");
        when(userRepository.existsByUsername("alice")).thenReturn(false);
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> authService.register(req));
        assertEquals("Email is already registered", ex.getMessage());
    }

    @Test
    void login_WithUsername_Success() {
        LoginRequest req = new LoginRequest("alice", "password123");
        User user = new User("alice", "alice@example.com", "encodedPass");
        user.setDisplayName("Alice");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(jwtTokenProvider.generateToken("alice")).thenReturn("jwt-token");

        AuthResponse res = authService.login(req);

        assertEquals("jwt-token", res.token());
        assertEquals("alice", res.username());
        verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
    }

    @Test
    void login_WithEmail_Success() {
        LoginRequest req = new LoginRequest("alice@example.com", "password123");
        User user = new User("alice", "alice@example.com", "encodedPass");
        when(userRepository.findByUsername("alice@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(jwtTokenProvider.generateToken("alice")).thenReturn("jwt-token");

        AuthResponse res = authService.login(req);

        assertEquals("jwt-token", res.token());
        assertEquals("alice", res.username());
    }

    @Test
    void login_UserNotFound_ThrowsException() {
        LoginRequest req = new LoginRequest("unknown", "password123");
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("unknown")).thenReturn(Optional.empty());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> authService.login(req));
        assertEquals("Invalid username or password", ex.getMessage());
    }

    @Test
    void updateProfile_NonSensitiveFields_Success() {
        User user = new User("alice", "alice@example.com", "encodedPass");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(jwtTokenProvider.generateToken("alice")).thenReturn("new-jwt");

        ProfileUpdateRequest req = new ProfileUpdateRequest(null, null, "New Name", "http://avatar.png", null, null);
        AuthResponse res = authService.updateProfile("alice", req);

        assertEquals("New Name", res.displayName());
        assertEquals("http://avatar.png", res.avatar());
        assertEquals("new-jwt", res.token());
    }

    @Test
    void updateProfile_BlankDisplayNameAndAvatar_ResetsToDefaults() {
        User user = new User("alice", "alice@example.com", "encodedPass");
        user.setAvatar("old-avatar");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(jwtTokenProvider.generateToken("alice")).thenReturn("new-jwt");

        ProfileUpdateRequest req = new ProfileUpdateRequest("alice", "alice@example.com", "   ", "   ", null, null);
        AuthResponse res = authService.updateProfile("alice", req);

        assertEquals("alice", res.displayName());
        assertNull(res.avatar());
    }

    @Test
    void updateProfile_SensitiveChanges_Success() {
        User user = new User("alice", "alice@example.com", "encodedPass");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(userRepository.existsByUsername("alice2")).thenReturn(false);
        when(userRepository.existsByEmail("alice2@example.com")).thenReturn(false);
        when(passwordEncoder.matches("oldPass", "encodedPass")).thenReturn(true);
        when(passwordEncoder.encode("newPass123")).thenReturn("newEncodedPass");
        when(jwtTokenProvider.generateToken("alice2")).thenReturn("jwt-alice2");

        ProfileUpdateRequest req = new ProfileUpdateRequest(
                "alice2", "alice2@example.com", "Alice 2", null, "oldPass", "newPass123");
        AuthResponse res = authService.updateProfile("alice", req);

        assertEquals("alice2", res.username());
        assertEquals("alice2@example.com", res.email());
        assertEquals("newEncodedPass", user.getPasswordHash());
    }

    @Test
    void updateProfile_ValidationErrors() {
        User user = new User("alice", "alice@example.com", "encodedPass");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));

        // Duplicate username
        when(userRepository.existsByUsername("taken")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () ->
                authService.updateProfile("alice", new ProfileUpdateRequest("taken", null, null, null, "pass", null)));

        // Duplicate email
        when(userRepository.existsByEmail("taken@example.com")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () ->
                authService.updateProfile("alice", new ProfileUpdateRequest(null, "taken@example.com", null, null, "pass", null)));

        // Missing current password on password change
        assertThrows(IllegalArgumentException.class, () ->
                authService.updateProfile("alice", new ProfileUpdateRequest(null, null, null, null, null, "newPass123")));

        // Wrong current password
        when(passwordEncoder.matches("wrongPass", "encodedPass")).thenReturn(false);
        assertThrows(IllegalArgumentException.class, () ->
                authService.updateProfile("alice", new ProfileUpdateRequest(null, null, null, null, "wrongPass", "newPass123")));
    }

    @Test
    void loginOrRegisterGoogle_WhenVerifierNotConfigured_ThrowsException() {
        AuthService unconfiguredService = new AuthService(
                userRepository, passwordEncoder, jwtTokenProvider, authenticationManager, ""
        );

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> unconfiguredService.loginOrRegisterGoogle("some-token"));
        assertEquals("Google Sign-In is not configured on the server", ex.getMessage());
    }

    @Test
    void loginOrRegisterGoogle_WhenNewUser_CreatesUserWithCollisionResolution() throws Exception {
        ReflectionTestUtils.setField(authService, "googleIdTokenVerifier", googleIdTokenVerifier);

        GoogleIdToken idToken = mock(GoogleIdToken.class);
        Payload payload = new Payload();
        payload.setEmail("a@example.com"); // short prefix -> "user"
        payload.set("name", "Google Alice");
        payload.set("picture", "https://pic.url/a.png");

        when(googleIdTokenVerifier.verify("valid-token")).thenReturn(idToken);
        when(idToken.getPayload()).thenReturn(payload);
        when(userRepository.findByEmail("a@example.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername("user")).thenReturn(true);
        when(userRepository.existsByUsername("user1")).thenReturn(false);
        when(passwordEncoder.encode(any())).thenReturn("randomHash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtTokenProvider.generateToken("user1")).thenReturn("google-jwt");

        AuthResponse res = authService.loginOrRegisterGoogle("valid-token");

        assertEquals("google-jwt", res.token());
        assertEquals("user1", res.username());
        assertEquals("Google Alice", res.displayName());
        assertEquals("https://pic.url/a.png", res.avatar());
    }

    @Test
    void loginOrRegisterGoogle_InvalidTokens_ThrowsException() throws Exception {
        ReflectionTestUtils.setField(authService, "googleIdTokenVerifier", googleIdTokenVerifier);

        // Null token verification result
        when(googleIdTokenVerifier.verify("bad-token")).thenReturn(null);
        assertThrows(IllegalArgumentException.class, () -> authService.loginOrRegisterGoogle("bad-token"));

        // Missing email in payload
        GoogleIdToken idToken = mock(GoogleIdToken.class);
        Payload payload = new Payload();
        when(googleIdTokenVerifier.verify("no-email-token")).thenReturn(idToken);
        when(idToken.getPayload()).thenReturn(payload);
        assertThrows(IllegalArgumentException.class, () -> authService.loginOrRegisterGoogle("no-email-token"));
    }
}
