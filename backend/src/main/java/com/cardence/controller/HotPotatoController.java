package com.cardence.controller;

import com.cardence.dto.HotPotatoSession;
import com.cardence.service.HotPotatoService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/hot-potato")
public class HotPotatoController {

    private final HotPotatoService hotPotatoService;

    public HotPotatoController(HotPotatoService hotPotatoService) {
        this.hotPotatoService = hotPotatoService;
    }

    @PostMapping("/create")
    public ResponseEntity<?> createRoom(@AuthenticationPrincipal UserDetails userDetails,
                                         @RequestParam Long deckId) {
        try {
            HotPotatoSession session = hotPotatoService.createRoom(userDetails.getUsername(), deckId);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/{roomId}")
    public ResponseEntity<?> getRoom(@PathVariable String roomId) {
        try {
            HotPotatoSession session = hotPotatoService.getRoom(roomId);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{roomId}/join")
    public ResponseEntity<?> joinRoom(@AuthenticationPrincipal UserDetails userDetails,
                                       @PathVariable String roomId) {
        try {
            HotPotatoSession session = hotPotatoService.joinRoom(userDetails.getUsername(), roomId);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{roomId}/settings")
    public ResponseEntity<?> updateSettings(@AuthenticationPrincipal UserDetails userDetails,
                                             @PathVariable String roomId,
                                             @RequestParam int durationSeconds) {
        try {
            HotPotatoSession session = hotPotatoService.updateSettings(userDetails.getUsername(), roomId, durationSeconds);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{roomId}/start")
    public ResponseEntity<?> startGame(@AuthenticationPrincipal UserDetails userDetails,
                                        @PathVariable String roomId) {
        try {
            HotPotatoSession session = hotPotatoService.startGame(userDetails.getUsername(), roomId);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{roomId}/answer")
    public ResponseEntity<?> submitAnswer(@AuthenticationPrincipal UserDetails userDetails,
                                           @PathVariable String roomId,
                                           @RequestParam Long cardId,
                                           @RequestParam String selectedChoice) {
        try {
            HotPotatoSession session = hotPotatoService.submitAnswer(userDetails.getUsername(), roomId, cardId, selectedChoice);
            return ResponseEntity.ok(session);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{roomId}/leave")
    public ResponseEntity<?> leaveRoom(@AuthenticationPrincipal UserDetails userDetails,
                                        @PathVariable String roomId) {
        try {
            HotPotatoSession session = hotPotatoService.leaveRoom(userDetails.getUsername(), roomId);
            return ResponseEntity.ok(session != null ? session : Map.of("message", "Left room"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{roomId}/ping")
    public ResponseEntity<?> pingRoom(@AuthenticationPrincipal UserDetails userDetails,
                                      @PathVariable String roomId) {
        try {
            hotPotatoService.ping(userDetails.getUsername(), roomId);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
    }
}
