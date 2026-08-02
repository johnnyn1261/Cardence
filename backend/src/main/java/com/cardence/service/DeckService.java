package com.cardence.service;

import com.cardence.dto.DeckRequest;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CollectionRepository;
import com.cardence.repository.CollectionShareRepository;
import com.cardence.repository.DeckRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
public class DeckService {

    private final DeckRepository deckRepository;
    private final UserRepository userRepository;
    private final CollectionRepository collectionRepository;
    private final CollectionShareRepository collectionShareRepository;
    private final NotificationService notificationService;
    private final CollectionService collectionService;

    public DeckService(DeckRepository deckRepository, UserRepository userRepository, 
                       CollectionRepository collectionRepository, CollectionShareRepository collectionShareRepository,
                       NotificationService notificationService, CollectionService collectionService) {
        this.deckRepository = deckRepository;
        this.userRepository = userRepository;
        this.collectionRepository = collectionRepository;
        this.collectionShareRepository = collectionShareRepository;
        this.notificationService = notificationService;
        this.collectionService = collectionService;
    }

    private boolean hasAccessToCollection(User user, Collection collection) {
        if (collection.getOwner().getId().equals(user.getId())) {
            return true;
        }
        return collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, user, "ACCEPTED");
    }

    public List<DeckResponse> getUserDecks(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        List<Deck> ownedDecks = deckRepository.findByOwnerId(user.getId());
        List<Deck> sharedDecks = deckRepository.findDecksInSharedCollections(user.getId());

        List<Deck> allDecks = new java.util.ArrayList<>(ownedDecks);
        allDecks.addAll(sharedDecks);

        return allDecks.stream()
                .distinct()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public DeckResponse createDeck(String username, DeckRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = new Deck(request.title(), request.description(), user);
        deck.setPublic(request.isPublic());
        
        if (request.collectionId() != null) {
            Collection collection = collectionRepository.findById(request.collectionId())
                    .orElseThrow(() -> new IllegalArgumentException("Collection not found"));
            if (!hasAccessToCollection(user, collection)) {
                throw new IllegalStateException("You do not have access to this collection");
            }
            deck.setCollection(collection);
        }
        
        Deck savedDeck = deckRepository.save(deck);

        if (savedDeck.getCollection() != null) {
            collectionService.notifyCollaborators(savedDeck.getCollection(), user, "SHARED_COLLECTION_UPDATED", Map.of(
                    "collectionId", savedDeck.getCollection().getId(),
                    "collectionName", savedDeck.getCollection().getName(),
                    "deckId", savedDeck.getId(),
                    "deckTitle", savedDeck.getTitle(),
                    "action", "added deck \"" + savedDeck.getTitle() + "\" to collection \"" + savedDeck.getCollection().getName() + "\"",
                    "targetType", "DECK",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
        }

        return mapToResponse(savedDeck);
    }

    public DeckResponse updateDeck(String username, Long deckId, DeckRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        boolean isOwner = deck.getOwner().getId().equals(user.getId());
        boolean hasCollectionAccess = deck.getCollection() != null && hasAccessToCollection(user, deck.getCollection());

        if (!isOwner && !hasCollectionAccess) {
            throw new IllegalStateException("You do not have access to this deck");
        }

        deck.setTitle(request.title());
        deck.setDescription(request.description());
        deck.setPublic(request.isPublic());

        if (request.collectionId() != null) {
            Collection collection = collectionRepository.findById(request.collectionId())
                    .orElseThrow(() -> new IllegalArgumentException("Collection not found"));
            if (!hasAccessToCollection(user, collection)) {
                throw new IllegalStateException("You do not have access to this collection");
            }
            deck.setCollection(collection);
        } else {
            deck.setCollection(null);
        }

        Deck savedDeck = deckRepository.save(deck);

        if (savedDeck.getCollection() != null) {
            collectionService.notifyCollaborators(savedDeck.getCollection(), user, "SHARED_COLLECTION_UPDATED", Map.of(
                    "collectionId", savedDeck.getCollection().getId(),
                    "collectionName", savedDeck.getCollection().getName(),
                    "deckId", savedDeck.getId(),
                    "deckTitle", savedDeck.getTitle(),
                    "action", "updated deck \"" + savedDeck.getTitle() + "\" in collection \"" + savedDeck.getCollection().getName() + "\"",
                    "targetType", "DECK",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
        }

        return mapToResponse(savedDeck);
    }

    public void deleteDeck(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        boolean isOwner = deck.getOwner().getId().equals(user.getId());
        boolean hasCollectionAccess = deck.getCollection() != null && hasAccessToCollection(user, deck.getCollection());

        if (!isOwner && !hasCollectionAccess) {
            throw new IllegalStateException("You do not have access to this deck");
        }

        Collection deckCollection = deck.getCollection();
        String deckTitle = deck.getTitle();
        Long deckIdValue = deck.getId();
        
        deckRepository.delete(deck);

        if (deckCollection != null) {
            collectionService.notifyCollaborators(deckCollection, user, "SHARED_COLLECTION_UPDATED", Map.of(
                    "collectionId", deckCollection.getId(),
                    "collectionName", deckCollection.getName(),
                    "deckId", deckIdValue,
                    "deckTitle", deckTitle,
                    "action", "deleted deck \"" + deckTitle + "\" from collection \"" + deckCollection.getName() + "\"",
                    "targetType", "DECK",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
        }
    }

    public DeckResponse getDeck(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        boolean isOwner = deck.getOwner().getId().equals(user.getId());
        boolean hasCollectionAccess = deck.getCollection() != null && hasAccessToCollection(user, deck.getCollection());

        if (!isOwner && !hasCollectionAccess && !deck.isPublic()) {
            throw new IllegalStateException("Access denied");
        }

        return mapToResponse(deck);
    }

    public DeckResponse toggleFavorite(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        boolean isOwner = deck.getOwner().getId().equals(user.getId());
        boolean hasCollectionAccess = deck.getCollection() != null && hasAccessToCollection(user, deck.getCollection());

        if (!isOwner && !hasCollectionAccess) {
            throw new IllegalStateException("You do not have access to this deck");
        }

        deck.setFavorite(!deck.isFavorite());
        Deck saved = deckRepository.save(deck);
        return mapToResponse(saved);
    }

    private DeckResponse mapToResponse(Deck deck) {
        return new DeckResponse(
                deck.getId(),
                deck.getTitle(),
                deck.getDescription(),
                deck.isPublic(),
                deck.getOwner().getUsername(),
                deck.getCards() != null ? deck.getCards().size() : 0,
                deck.getCollection() != null ? deck.getCollection().getId() : null,
                deck.getCollection() != null ? deck.getCollection().getName() : null,
                deck.isFavorite(),
                deck.getCreatedAt(),
                deck.getUpdatedAt()
        );
    }
}
