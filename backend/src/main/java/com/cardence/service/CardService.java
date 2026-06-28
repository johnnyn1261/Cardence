package com.cardence.service;

import com.cardence.dto.CardRequest;
import com.cardence.dto.CardResponse;
import com.cardence.dto.PresignedUrlResponse;
import com.cardence.model.Card;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CardRepository;
import com.cardence.repository.DeckRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
public class CardService {

    private final CardRepository cardRepository;
    private final DeckRepository deckRepository;
    private final UserRepository userRepository;
    private final AudioStorageService audioStorageService;

    public CardService(CardRepository cardRepository, DeckRepository deckRepository,
                       UserRepository userRepository, AudioStorageService audioStorageService) {
        this.cardRepository = cardRepository;
        this.deckRepository = deckRepository;
        this.userRepository = userRepository;
        this.audioStorageService = audioStorageService;
    }

    public List<CardResponse> getDeckCards(String username, Long deckId) {
        verifyDeckAccess(username, deckId);
        return cardRepository.findByDeckIdOrderByPositionAsc(deckId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public CardResponse createCard(String username, Long deckId, CardRequest request) {
        Deck deck = verifyDeckAccess(username, deckId);
        
        Card card = new Card(deck, request.frontText(), request.backText(), request.position());
        if (request.audioKey() != null && !request.audioKey().trim().isEmpty()) {
            card.setAudioKey(request.audioKey());
        }

        Card savedCard = cardRepository.save(card);
        return mapToResponse(savedCard);
    }

    public CardResponse updateCard(String username, Long cardId, CardRequest request) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        verifyDeckAccess(username, card.getDeck().getId());

        card.setFrontText(request.frontText());
        card.setBackText(request.backText());
        card.setPosition(request.position());
        card.setUpdatedAt(Instant.now());

        // If a new audio key is set, clean up the old one from MinIO
        if (request.audioKey() != null && !request.audioKey().equals(card.getAudioKey())) {
            if (card.getAudioKey() != null) {
                try {
                    audioStorageService.deleteObject(card.getAudioKey());
                } catch (Exception e) {
                    // Log error and continue
                    System.err.println("Failed to delete orphaned audio: " + e.getMessage());
                }
            }
            card.setAudioKey(request.audioKey().trim().isEmpty() ? null : request.audioKey());
        }

        Card updatedCard = cardRepository.save(card);
        return mapToResponse(updatedCard);
    }

    public void deleteCard(String username, Long cardId) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        verifyDeckAccess(username, card.getDeck().getId());

        // Delete audio from MinIO
        if (card.getAudioKey() != null) {
            try {
                audioStorageService.deleteObject(card.getAudioKey());
            } catch (Exception e) {
                System.err.println("Failed to delete audio on card removal: " + e.getMessage());
            }
        }

        cardRepository.delete(card);
    }

    public PresignedUrlResponse generateAudioUploadUrl(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        // Ensure user owns the deck
        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));
        if (!deck.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this deck");
        }

        String uuid = UUID.randomUUID().toString();
        String objectKey = String.format("user_%d/deck_%d/%s.webm", user.getId(), deckId, uuid);
        
        String presignedUrl = audioStorageService.generateUploadUrl(objectKey);
        
        return new PresignedUrlResponse(presignedUrl, objectKey);
    }

    private Deck verifyDeckAccess(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        if (!deck.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this deck");
        }
        return deck;
    }

    private CardResponse mapToResponse(Card card) {
        String audioUrl = null;
        if (card.getAudioKey() != null) {
            audioUrl = audioStorageService.getPublicUrl(card.getAudioKey());
        }

        return new CardResponse(
                card.getId(),
                card.getFrontText(),
                card.getBackText(),
                audioUrl,
                card.getPosition(),
                card.getCreatedAt(),
                card.getUpdatedAt()
        );
    }
}
