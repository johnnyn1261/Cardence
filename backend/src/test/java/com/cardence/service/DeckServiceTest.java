package com.cardence.service;

import com.cardence.dto.DeckRequest;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CardRepository;
import com.cardence.repository.CollectionRepository;
import com.cardence.repository.CollectionShareRepository;
import com.cardence.repository.DeckRepository;
import com.cardence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DeckServiceTest {

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private CardRepository cardRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CollectionRepository collectionRepository;

    @Mock
    private CollectionShareRepository collectionShareRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private CollectionService collectionService;

    private DeckService deckService;
    private User owner;
    private User collaborator;
    private User stranger;
    private Collection collection;
    private Deck deck;

    @BeforeEach
    void setUp() {
        deckService = new DeckService(
                deckRepository,
                cardRepository,
                userRepository,
                collectionRepository,
                collectionShareRepository,
                notificationService,
                collectionService
        );

        owner = new User("alice", "alice@example.com", "hash");
        owner.setId(1L);
        owner.setDisplayName("Alice");

        collaborator = new User("bob", "bob@example.com", "hash");
        collaborator.setId(2L);

        stranger = new User("mallory", "mallory@example.com", "hash");
        stranger.setId(3L);

        collection = new Collection("Languages", "Folder", owner);
        collection.setId(100L);

        deck = new Deck("Spanish", "Vocab", owner);
        deck.setId(10L);
        deck.setCollection(collection);
    }

    @Test
    void getUserDecks_ReturnsOwnedAndSharedDecksWithCardCounts() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findByOwnerId(1L)).thenReturn(List.of(deck));
        when(deckRepository.findDecksInSharedCollections(1L)).thenReturn(Collections.emptyList());
        when(cardRepository.countCardsByDeckIds(List.of(10L)))
                .thenReturn(Collections.singletonList(new Object[]{10L, 7L}));

        List<DeckResponse> result = deckService.getUserDecks("alice");

        assertEquals(1, result.size());
        assertEquals(7, result.get(0).cardCount());
        assertEquals(100L, result.get(0).collectionId());
    }

    @Test
    void getUserDecks_WhenEmpty_ReturnsEmptyList() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findByOwnerId(1L)).thenReturn(Collections.emptyList());
        when(deckRepository.findDecksInSharedCollections(1L)).thenReturn(Collections.emptyList());

        assertTrue(deckService.getUserDecks("alice").isEmpty());
    }

    @Test
    void createDeck_WithAndWithoutCollection_AndUnauthorizedCollection() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> {
            Deck d = inv.getArgument(0);
            d.setId(11L);
            return d;
        });

        DeckResponse res = deckService.createDeck("alice", new DeckRequest("French", "Basics", true, 100L));
        assertEquals(11L, res.id());
        assertEquals(100L, res.collectionId());
        verify(collectionService).notifyCollaborators(eq(collection), eq(owner), eq("SHARED_COLLECTION_UPDATED"), anyMap());

        // Unauthorized collection access
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);
        assertThrows(IllegalStateException.class,
                () -> deckService.createDeck("mallory", new DeckRequest("Hack", "Desc", false, 100L)));
    }

    @Test
    void updateDeck_SuccessAndClearCollectionAndUnauthorized() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> inv.getArgument(0));
        when(cardRepository.countByDeckId(10L)).thenReturn(4L);

        // Update with collection
        DeckResponse res = deckService.updateDeck("alice", 10L, new DeckRequest("Spanish 2", "Updated", true, 100L));
        assertEquals("Spanish 2", res.title());
        assertEquals(4, res.cardCount());

        // Update clearing collection
        DeckResponse resNoCol = deckService.updateDeck("alice", 10L, new DeckRequest("Spanish 3", "Updated", false, null));
        assertNull(resNoCol.collectionId());

        // Unauthorized user
        deck.setCollection(collection);
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);
        assertThrows(IllegalStateException.class,
                () -> deckService.updateDeck("mallory", 10L, new DeckRequest("X", "Y", false, null)));
    }

    @Test
    void deleteDeck_SuccessAndNotifiesCollaborators() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));

        deckService.deleteDeck("alice", 10L);

        verify(deckRepository).delete(deck);
        verify(collectionService).notifyCollaborators(eq(collection), eq(owner), eq("SHARED_COLLECTION_UPDATED"), anyMap());
    }

    @Test
    void getDeck_OwnerPublicSharedAndUnauthorized() {
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(cardRepository.countByDeckId(10L)).thenReturn(3L);

        // Stranger when deck is private -> throws
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);
        assertThrows(IllegalStateException.class, () -> deckService.getDeck("mallory", 10L));

        // Stranger when deck is public -> succeeds
        deck.setPublic(true);
        DeckResponse pubRes = deckService.getDeck("mallory", 10L);
        assertEquals("Spanish", pubRes.title());
    }

    @Test
    void toggleFavorite_SuccessAndUnauthorized() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> inv.getArgument(0));
        when(cardRepository.countByDeckId(10L)).thenReturn(2L);

        DeckResponse toggled = deckService.toggleFavorite("alice", 10L);
        assertTrue(toggled.isFavorite());

        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);
        assertThrows(IllegalStateException.class, () -> deckService.toggleFavorite("mallory", 10L));
    }
}
