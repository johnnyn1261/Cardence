package com.cardence.service;

import com.cardence.dto.CardRequest;
import com.cardence.dto.CardResponse;
import com.cardence.dto.PresignedUrlResponse;
import com.cardence.model.Card;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CardRepository;
import com.cardence.repository.CollectionShareRepository;
import com.cardence.repository.DeckRepository;
import com.cardence.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
public class CardService {

    private static final Logger log = LoggerFactory.getLogger(CardService.class);

    private final CardRepository cardRepository;
    private final DeckRepository deckRepository;
    private final UserRepository userRepository;
    private final AudioStorageService audioStorageService;
    private final CollectionShareRepository collectionShareRepository;
    private final NotificationService notificationService;
    private final CollectionService collectionService;

    public CardService(CardRepository cardRepository, DeckRepository deckRepository,
                       UserRepository userRepository, AudioStorageService audioStorageService,
                       CollectionShareRepository collectionShareRepository, NotificationService notificationService,
                       CollectionService collectionService) {
        this.cardRepository = cardRepository;
        this.deckRepository = deckRepository;
        this.userRepository = userRepository;
        this.audioStorageService = audioStorageService;
        this.collectionShareRepository = collectionShareRepository;
        this.notificationService = notificationService;
        this.collectionService = collectionService;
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
        
        notifyCollectionCollaborators(username, deck, "added card \"" + savedCard.getFrontText() + "\" to deck \"" + deck.getTitle() + "\"", savedCard.getFrontText());

        return mapToResponse(savedCard);
    }

    public CardResponse updateCard(String username, Long cardId, CardRequest request) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        Deck deck = verifyDeckAccess(username, card.getDeck().getId());

        card.setFrontText(request.frontText());
        card.setBackText(request.backText());
        card.setPosition(request.position());
        card.setUpdatedAt(Instant.now());

        if (request.audioKey() != null && !request.audioKey().equals(card.getAudioKey())) {
            if (card.getAudioKey() != null) {
                try {
                    audioStorageService.deleteObject(card.getAudioKey());
                } catch (Exception e) {
                    log.error("Failed to delete orphaned audio: " + e.getMessage(), e);
                }
            }
            card.setAudioKey(request.audioKey().trim().isEmpty() ? null : request.audioKey());
        }

        Card updatedCard = cardRepository.save(card);

        notifyCollectionCollaborators(username, deck, "updated card \"" + updatedCard.getFrontText() + "\" in deck \"" + deck.getTitle() + "\"", updatedCard.getFrontText());

        return mapToResponse(updatedCard);
    }

    public void deleteCard(String username, Long cardId) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        Deck deck = verifyDeckAccess(username, card.getDeck().getId());

        if (card.getAudioKey() != null) {
            try {
                audioStorageService.deleteObject(card.getAudioKey());
            } catch (Exception e) {
                log.error("Failed to delete audio on card removal: " + e.getMessage(), e);
            }
        }

        cardRepository.delete(card);

        notifyCollectionCollaborators(username, deck, "deleted card \"" + card.getFrontText() + "\" from deck \"" + deck.getTitle() + "\"", card.getFrontText());
    }

    public PresignedUrlResponse generateAudioUploadUrl(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        Deck deck = verifyDeckAccess(username, deckId);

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

        boolean isOwner = deck.getOwner().getId().equals(user.getId());
        boolean hasCollectionAccess = deck.getCollection() != null && 
                collectionShareRepository.existsByCollectionAndSharedWithAndStatus(deck.getCollection(), user, "ACCEPTED");

        if (!isOwner && !hasCollectionAccess) {
            throw new IllegalStateException("You do not own this deck and it is not in a shared collection you can access");
        }
        return deck;
    }

    private void notifyCollectionCollaborators(String username, Deck deck, String action, String cardFront) {
        if (deck.getCollection() != null) {
            User user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));
            collectionService.notifyCollaborators(deck.getCollection(), user, "SHARED_COLLECTION_UPDATED", Map.of(
                    "collectionId", deck.getCollection().getId(),
                    "collectionName", deck.getCollection().getName(),
                    "deckId", deck.getId(),
                    "deckTitle", deck.getTitle(),
                    "cardFront", cardFront != null ? cardFront : "",
                    "action", action,
                    "targetType", "CARD",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
        }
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
