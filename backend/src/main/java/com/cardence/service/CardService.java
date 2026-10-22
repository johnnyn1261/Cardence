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

    @Transactional(readOnly = true)
    public List<CardResponse> getDeckCards(String username, Long deckId) {
        verifyDeckAccess(username, deckId);
        return cardRepository.findByDeckIdOrderByPositionAsc(deckId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public CardResponse createCard(String username, Long deckId, CardRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        Deck deck = verifyDeckAccessForUser(user, deckId);
        
        Card card = new Card(deck, request.frontText(), request.backText(), request.position());
        if (request.audioKey() != null && !request.audioKey().trim().isEmpty()) {
            card.setAudioKey(request.audioKey());
        }

        Card savedCard = cardRepository.save(card);
        
        notifyCollectionCollaborators(user, deck, "added card \"" + savedCard.getFrontText() + "\" to deck \"" + deck.getTitle() + "\"", savedCard.getFrontText());

        return mapToResponse(savedCard);
    }

    public CardResponse updateCard(String username, Long cardId, CardRequest request) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        Deck deck = verifyDeckAccessForUser(user, card.getDeck().getId());

        boolean contentChanged = !card.getFrontText().equals(request.frontText()) ||
                !card.getBackText().equals(request.backText()) ||
                (request.audioKey() != null && !request.audioKey().equals(card.getAudioKey() != null ? card.getAudioKey() : ""));

        card.setFrontText(request.frontText());
        card.setBackText(request.backText());
        card.setPosition(request.position());
        if (contentChanged) {
            card.setUpdatedAt(Instant.now());
        }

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

        if (contentChanged) {
            notifyCollectionCollaborators(user, deck, "updated card \"" + updatedCard.getFrontText() + "\" in deck \"" + deck.getTitle() + "\"", updatedCard.getFrontText());
        }

        return mapToResponse(updatedCard);
    }

    public void reorderCards(String username, Long deckId, List<Long> orderedCardIds) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        verifyDeckAccessForUser(user, deckId);

        if (orderedCardIds == null || orderedCardIds.isEmpty()) {
            return;
        }

        List<Card> deckCards = cardRepository.findByDeckIdOrderByPositionAsc(deckId);
        Map<Long, Card> cardMap = deckCards.stream()
                .collect(Collectors.toMap(Card::getId, c -> c));

        for (int i = 0; i < orderedCardIds.size(); i++) {
            Card card = cardMap.get(orderedCardIds.get(i));
            if (card != null && card.getPosition() != i) {
                card.setPosition(i);
            }
        }
        cardRepository.saveAll(deckCards);
    }

    public void deleteCard(String username, Long cardId) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalArgumentException("Card not found"));
        
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        Deck deck = verifyDeckAccessForUser(user, card.getDeck().getId());

        if (card.getAudioKey() != null) {
            try {
                audioStorageService.deleteObject(card.getAudioKey());
            } catch (Exception e) {
                log.error("Failed to delete audio on card removal: " + e.getMessage(), e);
            }
        }

        cardRepository.delete(card);

        notifyCollectionCollaborators(user, deck, "deleted card \"" + card.getFrontText() + "\" from deck \"" + deck.getTitle() + "\"", card.getFrontText());
    }

    @Transactional(readOnly = true)
    public PresignedUrlResponse generateAudioUploadUrl(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        verifyDeckAccessForUser(user, deckId);

        String uuid = UUID.randomUUID().toString();
        String objectKey = String.format("user_%d/deck_%d/%s.webm", user.getId(), deckId, uuid);
        
        String presignedUrl = audioStorageService.generateUploadUrl(objectKey);
        
        return new PresignedUrlResponse(presignedUrl, objectKey);
    }

    private Deck verifyDeckAccess(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return verifyDeckAccessForUser(user, deckId);
    }

    private Deck verifyDeckAccessForUser(User user, Long deckId) {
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

    private void notifyCollectionCollaborators(User user, Deck deck, String action, String cardFront) {
        if (deck.getCollection() != null) {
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
