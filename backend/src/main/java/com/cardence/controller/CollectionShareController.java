package com.cardence.controller;

import com.cardence.dto.CollectionShareResponse;
import com.cardence.service.CollectionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CollectionShareController {

    private final CollectionService collectionService;

    public CollectionShareController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    @PostMapping("/collections/{collectionId}/share/{friendUserId}")
    public ResponseEntity<?> shareCollection(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId,
            @PathVariable Long friendUserId) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CollectionShareResponse response = collectionService.shareCollection(userDetails.getUsername(), collectionId, friendUserId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/collection-shares/{shareId}/accept")
    public ResponseEntity<?> acceptShare(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long shareId) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CollectionShareResponse response = collectionService.acceptShare(userDetails.getUsername(), shareId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/collection-shares/{shareId}")
    public ResponseEntity<?> removeShare(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long shareId) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            collectionService.removeShare(userDetails.getUsername(), shareId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/collections/{collectionId}/collaborators")
    public ResponseEntity<?> getCollaborators(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            List<CollectionShareResponse> responses = collectionService.getCollaborators(userDetails.getUsername(), collectionId);
            return ResponseEntity.ok(responses);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/collection-shares/pending")
    public ResponseEntity<?> getPendingShares(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            List<CollectionShareResponse> responses = collectionService.getPendingShares(userDetails.getUsername());
            return ResponseEntity.ok(responses);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
