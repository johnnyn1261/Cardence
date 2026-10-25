package com.cardence.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class NotificationServiceTest {

    private NotificationService notificationService;

    @BeforeEach
    void setUp() {
        notificationService = new NotificationService();
    }

    @Test
    @SuppressWarnings("unchecked")
    void subscribe_AddsEmitterAndSendsInitEvent() {
        SseEmitter emitter = notificationService.subscribe("alice");

        assertNotNull(emitter);
        Map<String, List<SseEmitter>> userEmitters =
                (Map<String, List<SseEmitter>>) ReflectionTestUtils.getField(notificationService, "userEmitters");
        assertNotNull(userEmitters);
        assertTrue(userEmitters.containsKey("alice"));
        assertEquals(1, userEmitters.get("alice").size());
    }

    @Test
    void sendNotification_WhenNoEmitters_DoesNothing() {
        assertDoesNotThrow(() -> notificationService.sendNotification("nobody", "TEST_EVENT", Map.of("k", "v")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendNotification_WhenEmptyEmitterList_DoesNothing() {
        Map<String, List<SseEmitter>> userEmitters =
                (Map<String, List<SseEmitter>>) ReflectionTestUtils.getField(notificationService, "userEmitters");
        userEmitters.put("alice", new CopyOnWriteArrayList<>());

        assertDoesNotThrow(() -> notificationService.sendNotification("alice", "TEST_EVENT", Map.of("k", "v")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendNotification_SuccessAndRemovesFailedEmitter() throws IOException {
        SseEmitter goodEmitter = mock(SseEmitter.class);
        SseEmitter badEmitter = mock(SseEmitter.class);
        doThrow(new IOException("Broken pipe")).when(badEmitter).send(any(SseEmitter.SseEventBuilder.class));

        Map<String, List<SseEmitter>> userEmitters =
                (Map<String, List<SseEmitter>>) ReflectionTestUtils.getField(notificationService, "userEmitters");
        List<SseEmitter> list = new CopyOnWriteArrayList<>(List.of(goodEmitter, badEmitter));
        userEmitters.put("alice", list);

        notificationService.sendNotification("alice", "TEST_EVENT", Map.of("hello", "world"));

        verify(goodEmitter).send(any(SseEmitter.SseEventBuilder.class));
        verify(badEmitter).send(any(SseEmitter.SseEventBuilder.class));
        assertEquals(1, userEmitters.get("alice").size());
        assertTrue(userEmitters.get("alice").contains(goodEmitter));
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendNotification_WhenLastEmitterFails_RemovesUserEntry() throws IOException {
        SseEmitter badEmitter = mock(SseEmitter.class);
        doThrow(new IOException("Disconnected")).when(badEmitter).send(any(SseEmitter.SseEventBuilder.class));

        Map<String, List<SseEmitter>> userEmitters =
                (Map<String, List<SseEmitter>>) ReflectionTestUtils.getField(notificationService, "userEmitters");
        userEmitters.put("alice", new CopyOnWriteArrayList<>(List.of(badEmitter)));

        notificationService.sendNotification("alice", "TEST_EVENT", "payload");

        assertFalse(userEmitters.containsKey("alice"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendHeartbeat_SendsPingAndCleansUpDeadEmitters() throws IOException {
        SseEmitter goodEmitter = mock(SseEmitter.class);
        SseEmitter deadEmitter = mock(SseEmitter.class);
        doThrow(new IOException("Timeout")).when(deadEmitter).send(any(SseEmitter.SseEventBuilder.class));

        Map<String, List<SseEmitter>> userEmitters =
                (Map<String, List<SseEmitter>>) ReflectionTestUtils.getField(notificationService, "userEmitters");
        userEmitters.put("alice", new CopyOnWriteArrayList<>(List.of(goodEmitter)));
        userEmitters.put("bob", new CopyOnWriteArrayList<>(List.of(deadEmitter)));

        notificationService.sendHeartbeat();

        verify(goodEmitter).send(any(SseEmitter.SseEventBuilder.class));
        verify(deadEmitter).send(any(SseEmitter.SseEventBuilder.class));
        assertTrue(userEmitters.containsKey("alice"));
        assertFalse(userEmitters.containsKey("bob"));
    }
}
