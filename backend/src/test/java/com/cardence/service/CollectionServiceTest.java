package com.cardence.service;

import com.cardence.dto.CollectionRequest;
import com.cardence.dto.CollectionResponse;
import com.cardence.dto.CollectionShareResponse;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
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
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CollectionServiceTest {

    @Mock
    private CollectionRepository collectionRepository;

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private CardRepository cardRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CollectionShareRepository collectionShareRepository;

    @Mock
    private NotificationService notificationService;

    private CollectionService collectionService;
    private User owner;
    private User friend;
    private User stranger;
    private Collection collection;

    @BeforeEach
    void setUp() {
        collectionService = new CollectionService(
                collectionRepository,
                deckRepository,
                cardRepository,
                userRepository,
                collectionShareRepository,
                notificationService
        );

        owner = new User("alice", "alice@example.com", "hash");
        owner.setId(1L);
        owner.setDisplayName("Alice");

        friend = new User("bob", "bob@example.com", "hash");
        friend.setId(2L);
        friend.setDisplayName("Bob");

        stranger = new User("mallory", "mallory@example.com", "hash");
        stranger.setId(3L);

        collection = new Collection("Languages", "Study folder", owner);
        collection.setId(100L);
    }

    @Test
    void getUserCollections_ReturnsOwnedAndSharedWithCounts() {
        Collection sharedCol = new Collection("Shared Math", "Calc", friend);
        sharedCol.setId(101L);
        CollectionShare share = new CollectionShare(sharedCol, owner, friend, "ACCEPTED");

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(collectionRepository.findByOwnerId(1L)).thenReturn(List.of(collection));
        when(collectionShareRepository.findBySharedWithAndStatus(owner, "ACCEPTED")).thenReturn(List.of(share));
        when(deckRepository.countDecksByCollectionIds(anyList()))
                .thenReturn(Collections.singletonList(new Object[]{100L, 3L}));
        when(collectionShareRepository.countSharesByCollectionIdsAndStatus(anyList(), eq("ACCEPTED")))
                .thenReturn(Collections.singletonList(new Object[]{101L, 1L}));

        List<CollectionResponse> result = collectionService.getUserCollections("alice");

        assertEquals(2, result.size());
        assertEquals(3, result.get(0).deckCount());
        assertTrue(result.get(0).isOwner());
        assertFalse(result.get(1).isOwner());
        assertTrue(result.get(1).isShared());
    }

    @Test
    void getUserCollections_WhenNone_ReturnsEmptyList() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(collectionRepository.findByOwnerId(1L)).thenReturn(Collections.emptyList());
        when(collectionShareRepository.findBySharedWithAndStatus(owner, "ACCEPTED")).thenReturn(Collections.emptyList());

        List<CollectionResponse> result = collectionService.getUserCollections("alice");
        assertTrue(result.isEmpty());
    }

    @Test
    void createAndUpdateAndToggleFavoriteCollection_Success() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(collectionRepository.save(any(Collection.class))).thenAnswer(inv -> {
            Collection c = inv.getArgument(0);
            if (c.getId() == null) c.setId(100L);
            return c;
        });

        CollectionResponse created = collectionService.createCollection("alice", new CollectionRequest("Languages", "Desc"));
        assertEquals("Languages", created.name());

        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(deckRepository.countByCollectionId(100L)).thenReturn(2L);
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(Collections.emptyList());

        CollectionResponse updated = collectionService.updateCollection("alice", 100L, new CollectionRequest("Updated", "NewDesc"));
        assertEquals("Updated", updated.name());

        CollectionResponse toggled = collectionService.toggleFavorite("alice", 100L);
        assertTrue(toggled.isFavorite());
    }

    @Test
    void deleteCollection_AsOwnerUnlinksDecks_AsNonOwnerThrows() {
        Deck d = new Deck("Deck 1", "D", owner);
        d.setCollection(collection);
        collection.setDecks(List.of(d));

        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(friend));

        assertThrows(IllegalStateException.class, () -> collectionService.deleteCollection("bob", 100L));

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        collectionService.deleteCollection("alice", 100L);

        assertNull(d.getCollection());
        verify(collectionRepository).delete(collection);
    }

    @Test
    void getDecksInCollection_SuccessAndUnauthorized() {
        Deck d = new Deck("Spanish", "Vocab", owner);
        d.setId(10L);
        d.setCollection(collection);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(deckRepository.findByCollectionId(100L)).thenReturn(List.of(d));
        when(cardRepository.countCardsByDeckIds(List.of(10L)))
                .thenReturn(Collections.singletonList(new Object[]{10L, 5L}));

        List<DeckResponse> decks = collectionService.getDecksInCollection("alice", 100L);
        assertEquals(1, decks.size());
        assertEquals(5, decks.get(0).cardCount());

        // Unauthorized user
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        when(collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, stranger, "ACCEPTED"))
                .thenReturn(false);
        assertThrows(IllegalStateException.class, () -> collectionService.getDecksInCollection("mallory", 100L));
    }

    @Test
    void shareAcceptRemoveAndListCollaborators_SuccessAndValidation() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(owner));
        when(userRepository.findById(2L)).thenReturn(Optional.of(friend));
        when(collectionRepository.findById(100L)).thenReturn(Optional.of(collection));
        when(collectionShareRepository.findByCollectionAndSharedWith(collection, friend)).thenReturn(Optional.empty());
        when(collectionShareRepository.save(any(CollectionShare.class))).thenAnswer(inv -> {
            CollectionShare cs = inv.getArgument(0);
            ReflectionTestUtils.setField(cs, "id", 500L);
            return cs;
        });

        CollectionShareResponse shareRes = collectionService.shareCollection("alice", 100L, 2L);
        assertEquals(500L, shareRes.shareId());
        assertEquals("PENDING", shareRes.status());
        verify(notificationService).sendNotification(eq("bob"), eq("COLLECTION_SHARE_RECEIVED"), anyMap());

        // Accept share as friend
        CollectionShare pendingShare = new CollectionShare(collection, friend, owner, "PENDING");
        ReflectionTestUtils.setField(pendingShare, "id", 500L);
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(friend));
        when(collectionShareRepository.findById(500L)).thenReturn(Optional.of(pendingShare));

        CollectionShareResponse acceptedRes = collectionService.acceptShare("bob", 500L);
        assertEquals("ACCEPTED", acceptedRes.status());
        verify(notificationService).sendNotification(eq("alice"), eq("COLLECTION_SHARE_ACCEPTED"), anyMap());

        // Wrong user trying to accept share
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        assertThrows(IllegalStateException.class, () -> collectionService.acceptShare("mallory", 500L));

        // Get collaborators & pending shares
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(List.of(pendingShare));
        assertEquals(1, collectionService.getCollaborators("alice", 100L).size());

        when(collectionShareRepository.findBySharedWithAndStatus(friend, "PENDING")).thenReturn(List.of(pendingShare));
        assertEquals(1, collectionService.getPendingShares("bob").size());

        // Notify collaborators from collaborator actor (notifies owner) and from owner actor (notifies friend)
        collectionService.notifyCollaborators(collection, friend, "UPDATED", Map.of());
        verify(notificationService).sendNotification(eq("alice"), eq("UPDATED"), any());

        collectionService.notifyCollaborators(collection, owner, "UPDATED", Map.of());
        verify(notificationService).sendNotification(eq("bob"), eq("UPDATED"), any());

        // Remove share by unauthorized user vs owner
        assertThrows(IllegalStateException.class, () -> collectionService.removeShare("mallory", 500L));
        collectionService.removeShare("alice", 500L);
        verify(collectionShareRepository).delete(pendingShare);
    }
}
