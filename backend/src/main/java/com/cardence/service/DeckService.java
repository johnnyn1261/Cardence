package com.cardence.service;

import com.cardence.dto.DeckRequest;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CollectionRepository;
import com.cardence.repository.DeckRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class DeckService {

    private final DeckRepository deckRepository;
    private final UserRepository userRepository;
    private final CollectionRepository collectionRepository;

    public DeckService(DeckRepository deckRepository, UserRepository userRepository, CollectionRepository collectionRepository) {
        this.deckRepository = deckRepository;
        this.userRepository = userRepository;
        this.collectionRepository = collectionRepository;
    }

    public List<DeckResponse> getUserDecks(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return deckRepository.findByOwnerId(user.getId())
                .stream()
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
            if (!collection.getOwner().getId().equals(user.getId())) {
                throw new IllegalStateException("You do not own this collection");
            }
            deck.setCollection(collection);
        }
        
        Deck savedDeck = deckRepository.save(deck);
        return mapToResponse(savedDeck);
    }

    public DeckResponse updateDeck(String username, Long deckId, DeckRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        if (!deck.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this deck");
        }

        deck.setTitle(request.title());
        deck.setDescription(request.description());
        deck.setPublic(request.isPublic());

        if (request.collectionId() != null) {
            Collection collection = collectionRepository.findById(request.collectionId())
                    .orElseThrow(() -> new IllegalArgumentException("Collection not found"));
            if (!collection.getOwner().getId().equals(user.getId())) {
                throw new IllegalStateException("You do not own this collection");
            }
            deck.setCollection(collection);
        } else {
            deck.setCollection(null);
        }

        Deck savedDeck = deckRepository.save(deck);
        return mapToResponse(savedDeck);
    }

    public void deleteDeck(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        if (!deck.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this deck");
        }

        deckRepository.delete(deck);
    }

    public DeckResponse getDeck(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        if (!deck.getOwner().getId().equals(user.getId()) && !deck.isPublic()) {
            throw new IllegalStateException("Access denied");
        }

        return mapToResponse(deck);
    }

    public DeckResponse toggleFavorite(String username, Long deckId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        if (!deck.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this deck");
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
