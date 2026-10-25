package com.cardence.config;

import com.cardence.service.CustomUserDetailsService;
import io.minio.MinioClient;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.Collections;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConfigTest {

    private static final String TEST_SECRET = "my-super-secret-jwt-key-that-is-at-least-32-bytes-long!";

    @Mock
    private CustomUserDetailsService userDetailsService;

    @Mock
    private FilterChain filterChain;

    @Mock
    private AuthenticationConfiguration authenticationConfiguration;

    @Mock
    private AuthenticationManager authenticationManager;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void testJwtTokenProviderValidAndInvalidTokens() {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 3600000L);

        String token = provider.generateToken("alice");
        assertNotNull(token);
        assertTrue(provider.validateToken(token));
        assertEquals("alice", provider.getUsernameFromToken(token));

        // Malformed / tampered / empty / null tokens
        assertFalse(provider.validateToken("invalid.jwt.token"));
        assertFalse(provider.validateToken(""));
        assertFalse(provider.validateToken(null));

        // Expired token
        JwtTokenProvider expiredProvider = new JwtTokenProvider(TEST_SECRET, -10000L);
        String expiredToken = expiredProvider.generateToken("alice");
        assertFalse(provider.validateToken(expiredToken));
    }

    @Test
    void testJwtAuthenticationFilterWithBearerToken() throws Exception {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 3600000L);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, userDetailsService);

        String token = provider.generateToken("alice");
        UserDetails userDetails = new User("alice", "pw", Collections.emptyList());
        when(userDetailsService.loadUserByUsername("alice")).thenReturn(userDetails);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, filterChain);

        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals("alice", SecurityContextHolder.getContext().getAuthentication().getName());
        verify(filterChain).doFilter(request, response);
    }

    @Test
    void testJwtAuthenticationFilterWithQueryParamToken() throws Exception {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 3600000L);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, userDetailsService);

        String token = provider.generateToken("bob");
        UserDetails userDetails = new User("bob", "pw", Collections.emptyList());
        when(userDetailsService.loadUserByUsername("bob")).thenReturn(userDetails);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setParameter("token", token);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, filterChain);

        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals("bob", SecurityContextHolder.getContext().getAuthentication().getName());
        verify(filterChain).doFilter(request, response);
    }

    @Test
    void testJwtAuthenticationFilterWithInvalidOrMissingTokens() throws Exception {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 3600000L);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, userDetailsService);

        // Case 1: Invalid Bearer token
        MockHttpServletRequest req1 = new MockHttpServletRequest();
        req1.addHeader("Authorization", "Bearer bad-token");
        MockHttpServletResponse res1 = new MockHttpServletResponse();
        filter.doFilterInternal(req1, res1, filterChain);
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        // Case 2: Non-Bearer Authorization header and no query param
        MockHttpServletRequest req2 = new MockHttpServletRequest();
        req2.addHeader("Authorization", "Basic dXNlcjpwYXNz");
        MockHttpServletResponse res2 = new MockHttpServletResponse();
        filter.doFilterInternal(req2, res2, filterChain);
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        // Case 3: No header and blank query param
        MockHttpServletRequest req3 = new MockHttpServletRequest();
        req3.setParameter("token", "   ");
        MockHttpServletResponse res3 = new MockHttpServletResponse();
        filter.doFilterInternal(req3, res3, filterChain);
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void testCorsConfig() {
        CorsConfig corsConfig = new CorsConfig();
        CorsConfigurationSource source = corsConfig.corsConfigurationSource();
        assertNotNull(source);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/decks");
        CorsConfiguration config = source.getCorsConfiguration(request);
        assertNotNull(config);
        assertEquals( Boolean.TRUE, config.getAllowCredentials());
        assertTrue(config.getAllowedMethods().contains("GET"));
        assertTrue(config.getAllowedMethods().contains("POST"));
    }

    @Test
    void testMinioConfig() {
        MinioConfig minioConfig = new MinioConfig();
        ReflectionTestUtils.setField(minioConfig, "endpoint", "http://localhost:9000");
        ReflectionTestUtils.setField(minioConfig, "accessKey", "minioadmin");
        ReflectionTestUtils.setField(minioConfig, "secretKey", "minioadmin");

        MinioClient client = minioConfig.minioClient();
        assertNotNull(client);
    }

    @Test
    void testSecurityConfigBeans() throws Exception {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 3600000L);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(provider, userDetailsService);
        SecurityConfig securityConfig = new SecurityConfig(filter, userDetailsService);

        PasswordEncoder encoder = securityConfig.passwordEncoder();
        assertNotNull(encoder);
        String encoded = encoder.encode("secret123");
        assertTrue(encoder.matches("secret123", encoded));

        DaoAuthenticationProvider authProvider = securityConfig.authenticationProvider();
        assertNotNull(authProvider);

        when(authenticationConfiguration.getAuthenticationManager()).thenReturn(authenticationManager);
        AuthenticationManager manager = securityConfig.authenticationManager(authenticationConfiguration);
        assertEquals(authenticationManager, manager);
    }
}
