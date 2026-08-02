package com.cardence.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final Long DEFAULT_TIMEOUT = 30 * 60 * 1000L; // 30 minutes

    private final Map<String, List<SseEmitter>> userEmitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(String username) {
        SseEmitter emitter = new SseEmitter(DEFAULT_TIMEOUT);

        userEmitters.computeIfAbsent(username, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> removeEmitter(username, emitter));
        emitter.onTimeout(() -> removeEmitter(username, emitter));
        emitter.onError(e -> removeEmitter(username, emitter));

        // Send initial connection event
        try {
            emitter.send(SseEmitter.event()
                    .name("INIT")
                    .data(Map.of("message", "Connected to notification stream", "user", username)));
        } catch (IOException e) {
            removeEmitter(username, emitter);
        }

        log.info("User '{}' subscribed to notifications. Total active connections: {}", username, getUserConnectionCount(username));
        return emitter;
    }

    public void sendNotification(String targetUsername, String eventType, Object data) {
        List<SseEmitter> emitters = userEmitters.get(targetUsername);
        if (emitters == null || emitters.isEmpty()) {
            log.debug("No active SSE connections for user '{}'", targetUsername);
            return;
        }

        List<SseEmitter> failedEmitters = new ArrayList<>();

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name(eventType)
                        .data(data));
            } catch (Exception e) {
                log.warn("Failed to send notification to '{}': {}", targetUsername, e.getMessage());
                failedEmitters.add(emitter);
            }
        }

        for (SseEmitter failed : failedEmitters) {
            removeEmitter(targetUsername, failed);
        }
    }

    private void removeEmitter(String username, SseEmitter emitter) {
        List<SseEmitter> emitters = userEmitters.get(username);
        if (emitters != null) {
            emitters.remove(emitter);
            if (emitters.isEmpty()) {
                userEmitters.remove(username);
            }
        }
    }

    private int getUserConnectionCount(String username) {
        List<SseEmitter> emitters = userEmitters.get(username);
        return emitters != null ? emitters.size() : 0;
    }

    // Keepalive heartbeat every 15 seconds to prevent proxy connection timeouts
    @Scheduled(fixedRate = 15000)
    public void sendHeartbeat() {
        userEmitters.forEach((username, emitters) -> {
            List<SseEmitter> deadEmitters = new ArrayList<>();
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().name("HEARTBEAT").data("ping"));
                } catch (Exception e) {
                    deadEmitters.add(emitter);
                }
            }
            deadEmitters.forEach(emitter -> removeEmitter(username, emitter));
        });
    }
}
