package com.cardence.service;

import com.cardence.dto.CollectionRequest;
import com.cardence.dto.CollectionResponse;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CollectionRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class CollectionService {

    private final CollectionRepository collectionRepository;
    private final UserRepository userRepository;

    public CollectionService(CollectionRepository collectionRepository, UserRepository userRepository) {
        this.collectionRepository = collectionRepository;
        this.userRepository = userRepository;
    }

    public List<CollectionResponse> getUserCollections(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return collectionRepository.findByOwnerId(user.getId())
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public CollectionResponse createCollection(String username, CollectionRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = new Collection(request.name(), request.description(), user);
        Collection saved = collectionRepository.save(collection);
        return mapToResponse(saved);
    }

    public CollectionResponse updateCollection(String username, Long collectionId, CollectionRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this collection");
        }

        collection.setName(request.name());
        collection.setDescription(request.description());

        Collection saved = collectionRepository.save(collection);
        return mapToResponse(saved);
    }

    public void deleteCollection(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this collection");
        }

        // Dissociate decks in JPA to avoid constraint issues and keep cache in sync
        for (Deck deck : collection.getDecks()) {
            deck.setCollection(null);
        }

        collectionRepository.delete(collection);
    }

    public List<DeckResponse> getDecksInCollection(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("Access denied to this collection");
        }

        return collection.getDecks().stream()
                .map(this::mapDeckToResponse)
                .collect(Collectors.toList());
    }

    public CollectionResponse toggleFavorite(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this collection");
        }

        collection.setFavorite(!collection.isFavorite());
        Collection saved = collectionRepository.save(collection);
        return mapToResponse(saved);
    }

    private CollectionResponse mapToResponse(Collection collection) {
        return new CollectionResponse(
                collection.getId(),
                collection.getName(),
                collection.getDescription(),
                collection.getDecks() != null ? collection.getDecks().size() : 0,
                collection.isFavorite(),
                collection.getCreatedAt(),
                collection.getUpdatedAt()
        );
    }

    private DeckResponse mapDeckToResponse(Deck deck) {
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
