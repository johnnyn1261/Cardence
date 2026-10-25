package com.cardence.service;

import com.cardence.dto.CardRequest;
import com.cardence.dto.CardResponse;
import com.cardence.dto.PresignedUrlResponse;
import com.cardence.model.Card;
import com.cardence.model.Collection;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CardRepository;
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
class CardServiceTest {

    @Mock
    private CardRepository cardRepository;

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AudioStorageService audioStorageService;

    @Mock
    private CollectionShareRepository collectionShareRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private CollectionService collectionService;

    private CardService cardService;
    private User owner;
    private User collaborator;
    private User stranger;
    private Collection collection;
    private Deck deck;

    @BeforeEach
    void setUp() {
        cardService = new CardService(
                cardRepository,
                deckRepository,
                userRepository,
                audioStorageService,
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

        collection = new Collection("Shared Col", "Desc", owner);
        collection.setId(100L);

        deck = new Deck("Spanish", "Vocab", owner);
        deck.setId(10L);
        deck.setCollection(collection);
    }

    @Test
    void getDeckCards_AsOwnerAndCollaborator_Success() {
        Card c1 = new Card(deck, "Hola", "Hello", 0);
        c1.setId(1000L);
        c1.setAudioKey("user_1/deck_10/a.webm");

        Card c2 = new Card(deck, "Adios", "Goodbye", 1);
        c2.setId(1001L);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(cardRepository.findByDeckIdOrderByPositionAsc(10L)).thenReturn(List.of(c1, c2));
        when(audioStorageService.getPublicUrl("user_1/deck_10/a.webm")).thenReturn("http://localhost:9000/bucket/a.webm");

        List<CardResponse> cards = cardService.getDeckCards("alice", 10L);

        assertEquals(2, cards.size());
        assertEquals("http://localhost:9000/bucket/a.webm", cards.get(0).audioUrl());
        assertNull(cards.get(1).audioUrl());

        // Also test as collaborator
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(collaborator));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, collaborator, "ACCEPTED"))
                .thenReturn(true);

        List<CardResponse> collabCards = cardService.getDeckCards("bob", 10L);
        assertEquals(2, collabCards.size());
    }

    @Test
    void getDeckCards_Unauthorized_ThrowsException() {
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);

        assertThrows(IllegalStateException.class, () -> cardService.getDeckCards("mallory", 10L));
    }

    @Test
    void createCard_WithAudioAndCollection_NotifiesCollaborators() {
        CardRequest req = new CardRequest("Front", "Back", "user_1/deck_10/clip.webm", 0);
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(cardRepository.save(any(Card.class))).thenAnswer(inv -> {
            Card c = inv.getArgument(0);
            c.setId(55L);
            return c;
        });
        when(audioStorageService.getPublicUrl("user_1/deck_10/clip.webm"))
                .thenReturn("http://localhost:9000/bucket/clip.webm");

        CardResponse res = cardService.createCard("alice", 10L, req);

        assertEquals(55L, res.id());
        assertEquals("Front", res.frontText());
        assertEquals("http://localhost:9000/bucket/clip.webm", res.audioUrl());
        verify(collectionService).notifyCollaborators(eq(collection), eq(owner), eq("SHARED_COLLECTION_UPDATED"), anyMap());
    }

    @Test
    void updateCard_ContentAndAudioChanged_DeletesOldAudioAndNotifies() {
        Card existing = new Card(deck, "OldFront", "OldBack", 0);
        existing.setId(55L);
        existing.setAudioKey("old-audio.webm");

        when(cardRepository.findById(55L)).thenReturn(Optional.of(existing));
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(cardRepository.save(any(Card.class))).thenAnswer(inv -> inv.getArgument(0));
        // Even if deleteObject throws, updateCard should catch & log it gracefully
        doThrow(new RuntimeException("MinIO down")).when(audioStorageService).deleteObject("old-audio.webm");

        CardRequest req = new CardRequest("NewFront", "NewBack", "   ", 2);
        CardResponse res = cardService.updateCard("alice", 55L, req);

        assertEquals("NewFront", res.frontText());
        assertEquals("NewBack", res.backText());
        assertEquals(2, res.position());
        assertNull(res.audioUrl());
        verify(audioStorageService).deleteObject("old-audio.webm");
        verify(collectionService).notifyCollaborators(eq(collection), eq(owner), eq("SHARED_COLLECTION_UPDATED"), anyMap());
    }

    @Test
    void reorderCards_UpdatesPositionsAndHandlesEmptyList() {
        Card c1 = new Card(deck, "A", "1", 0);
        c1.setId(101L);
        Card c2 = new Card(deck, "B", "2", 1);
        c2.setId(102L);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(cardRepository.findByDeckIdOrderByPositionAsc(10L)).thenReturn(List.of(c1, c2));

        cardService.reorderCards("alice", 10L, List.of(102L, 101L));

        assertEquals(1, c1.getPosition());
        assertEquals(0, c2.getPosition());
        verify(cardRepository).saveAll(anyList());

        // Empty list should return early without calling saveAll again
        cardService.reorderCards("alice", 10L, Collections.emptyList());
        verify(cardRepository, times(1)).saveAll(anyList());
    }

    @Test
    void deleteCard_WithAudio_DeletesAudioAndCardAndNotifies() {
        Card existing = new Card(deck, "Front", "Back", 0);
        existing.setId(55L);
        existing.setAudioKey("audio-to-delete.webm");

        when(cardRepository.findById(55L)).thenReturn(Optional.of(existing));
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));

        cardService.deleteCard("alice", 55L);

        verify(audioStorageService).deleteObject("audio-to-delete.webm");
        verify(cardRepository).delete(existing);
        verify(collectionService).notifyCollaborators(eq(collection), eq(owner), eq("SHARED_COLLECTION_UPDATED"), anyMap());
    }

    @Test
    void generateAudioUploadUrl_Success() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(audioStorageService.generateUploadUrl(anyString())).thenReturn("http://presigned-put");

        PresignedUrlResponse res = cardService.generateAudioUploadUrl("alice", 10L);

        assertEquals("http://presigned-put", res.uploadUrl());
        assertTrue(res.audioKey().startsWith("user_1/deck_10/"));
        assertTrue(res.audioKey().endsWith(".webm"));
    }
}
