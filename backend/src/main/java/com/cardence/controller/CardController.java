package com.cardence.controller;

import com.cardence.dto.CardRequest;
import com.cardence.dto.CardResponse;
import com.cardence.dto.PresignedUrlResponse;
import com.cardence.service.CardService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CardController {

    private final CardService cardService;

    public CardController(CardService cardService) {
        this.cardService = cardService;
    }

    @GetMapping("/decks/{deckId}/cards")
    public ResponseEntity<?> getDeckCards(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long deckId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            List<CardResponse> cards = cardService.getDeckCards(userDetails.getUsername(), deckId);
            return ResponseEntity.ok(cards);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/decks/{deckId}/cards")
    public ResponseEntity<?> createCard(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long deckId,
            @Valid @RequestBody CardRequest request
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CardResponse response = cardService.createCard(userDetails.getUsername(), deckId, request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/cards/{cardId}")
    public ResponseEntity<?> updateCard(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long cardId,
            @Valid @RequestBody CardRequest request
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            CardResponse response = cardService.updateCard(userDetails.getUsername(), cardId, request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/cards/{cardId}")
    public ResponseEntity<?> deleteCard(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long cardId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            cardService.deleteCard(userDetails.getUsername(), cardId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/decks/{deckId}/cards/upload-url")
    public ResponseEntity<?> getUploadUrl(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long deckId
    ) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            PresignedUrlResponse response = cardService.generateAudioUploadUrl(userDetails.getUsername(), deckId);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
