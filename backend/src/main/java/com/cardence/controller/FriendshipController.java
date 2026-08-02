package com.cardence.controller;

import com.cardence.dto.FriendResponse;
import com.cardence.service.FriendshipService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/friends")
public class FriendshipController {

    private final FriendshipService friendshipService;

    public FriendshipController(FriendshipService friendshipService) {
        this.friendshipService = friendshipService;
    }

    @GetMapping
    public ResponseEntity<List<FriendResponse>> getFriends(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        return ResponseEntity.ok(friendshipService.getFriends(userDetails.getUsername()));
    }

    @GetMapping("/pending")
    public ResponseEntity<List<FriendResponse>> getPendingRequests(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        return ResponseEntity.ok(friendshipService.getPendingRequests(userDetails.getUsername()));
    }

    @PostMapping("/request/{receiverId}")
    public ResponseEntity<?> sendFriendRequest(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long receiverId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        try {
            FriendResponse response = friendshipService.sendFriendRequest(userDetails.getUsername(), receiverId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/accept/{friendshipId}")
    public ResponseEntity<?> acceptFriendRequest(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long friendshipId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        try {
            FriendResponse response = friendshipService.acceptFriendRequest(userDetails.getUsername(), friendshipId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{friendshipId}")
    public ResponseEntity<?> deleteFriendship(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long friendshipId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        try {
            friendshipService.deleteFriendship(userDetails.getUsername(), friendshipId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/search-users")
    public ResponseEntity<?> searchUsers(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam String query,
            @RequestParam(defaultValue = "20") int limit
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(401).build();
        }
        try {
            List<FriendResponse> results = friendshipService.searchUsers(userDetails.getUsername(), query, limit);
            return ResponseEntity.ok(results);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
