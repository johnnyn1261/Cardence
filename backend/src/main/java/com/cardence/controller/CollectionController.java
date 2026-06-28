package com.cardence.controller;

import com.cardence.dto.CollectionRequest;
import com.cardence.dto.CollectionResponse;
import com.cardence.dto.DeckResponse;
import com.cardence.service.CollectionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/collections")
public class CollectionController {

    private final CollectionService collectionService;

    public CollectionController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    @GetMapping
    public ResponseEntity<List<CollectionResponse>> getUserCollections(@AuthenticationPrincipal UserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(collectionService.getUserCollections(userDetails.getUsername()));
    }

    @PostMapping
    public ResponseEntity<?> createCollection(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CollectionRequest request
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CollectionResponse response = collectionService.createCollection(userDetails.getUsername(), request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{collectionId}")
    public ResponseEntity<?> updateCollection(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId,
            @Valid @RequestBody CollectionRequest request
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CollectionResponse response = collectionService.updateCollection(userDetails.getUsername(), collectionId, request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{collectionId}")
    public ResponseEntity<?> deleteCollection(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            collectionService.deleteCollection(userDetails.getUsername(), collectionId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/{collectionId}/decks")
    public ResponseEntity<?> getDecksInCollection(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            List<DeckResponse> response = collectionService.getDecksInCollection(userDetails.getUsername(), collectionId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{collectionId}/favorite")
    public ResponseEntity<?> toggleFavorite(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long collectionId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CollectionResponse response = collectionService.toggleFavorite(userDetails.getUsername(), collectionId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
