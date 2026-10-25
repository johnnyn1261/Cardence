package com.cardence.service;

import com.cardence.dto.HotPotatoSession;
import com.cardence.model.Card;
import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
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
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HotPotatoServiceTest {

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private CardRepository cardRepository;

    @Mock
    private CollectionShareRepository collectionShareRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private NotificationService notificationService;

    private HotPotatoService hotPotatoService;
    private User host;
    private User guest;
    private User stranger;
    private Collection collection;
    private Deck deck;

    @BeforeEach
    void setUp() {
        hotPotatoService = new HotPotatoService(
                deckRepository,
                cardRepository,
                collectionShareRepository,
                userRepository,
                notificationService
        );

        host = new User("alice", "alice@example.com", "hash");
        host.setId(1L);
        host.setDisplayName("Alice");

        guest = new User("bob", "bob@example.com", "hash");
        guest.setId(2L);
        guest.setDisplayName("Bob");

        stranger = new User("mallory", "mallory@example.com", "hash");
        stranger.setId(3L);

        collection = new Collection("Shared Col", "Desc", host);
        collection.setId(100L);

        deck = new Deck("Trivia", "Fun", host);
        deck.setId(10L);
        deck.setCollection(collection);
    }

    @Test
    void createRoom_SuccessAndValidationErrors() {
        CollectionShare share = new CollectionShare(collection, guest, host, "ACCEPTED");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(host));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(List.of(share));

        HotPotatoSession session = hotPotatoService.createRoom("alice", 10L);

        assertNotNull(session.getRoomId());
        assertEquals("LOBBY", session.getStatus());
        assertEquals(1, session.getPlayers().size());
        verify(notificationService).sendNotification(eq("bob"), eq("HOT_POTATO_INVITE"), anyMap());

        // Unauthorized user
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(stranger));
        assertThrows(IllegalArgumentException.class, () -> hotPotatoService.createRoom("mallory", 10L));

        // Deck without collection
        Deck standalone = new Deck("Solo", "No col", host);
        standalone.setId(11L);
        when(deckRepository.findById(11L)).thenReturn(Optional.of(standalone));
        assertThrows(IllegalArgumentException.class, () -> hotPotatoService.createRoom("alice", 11L));
    }

    @Test
    void joinUpdateSettingsStartAndSubmitAnswer_FullGameLifecycle() {
        CollectionShare share = new CollectionShare(collection, guest, host, "ACCEPTED");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(host));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(guest));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(List.of(share));

        HotPotatoSession session = hotPotatoService.createRoom("alice", 10L);
        String roomId = session.getRoomId();

        // Cannot start with 1 player
        assertThrows(IllegalStateException.class, () -> hotPotatoService.startGame("alice", roomId));

        // Join room as guest
        hotPotatoService.joinRoom("bob", roomId);
        assertEquals(2, session.getPlayers().size());

        // Update settings: valid and invalid
        hotPotatoService.updateSettings("alice", roomId, 30);
        assertEquals(30, session.getTimerDurationSeconds());
        assertThrows(IllegalArgumentException.class, () -> hotPotatoService.updateSettings("alice", roomId, 45));
        assertThrows(IllegalStateException.class, () -> hotPotatoService.updateSettings("bob", roomId, 60));

        // Prepare cards and start game
        Card c1 = new Card(deck, "2+2", "4", 0);
        c1.setId(1L);
        Card c2 = new Card(deck, "3+3", "6", 1);
        c2.setId(2L);
        when(cardRepository.findByDeckIdOrderByPositionAsc(10L)).thenReturn(List.of(c1, c2));

        hotPotatoService.startGame("alice", roomId);
        assertEquals("COUNTDOWN", session.getStatus());
        assertNotNull(session.getCurrentCard());
        assertEquals(4, session.getCurrentCard().getOptions().size());

        // Transition to PLAYING for answer submission tests
        session.setStatus("PLAYING");
        String holder = session.getCurrentPotatoHolder();
        String nonHolder = holder.equals("alice") ? "bob" : "alice";

        // Non-holder cannot submit answer
        assertThrows(IllegalStateException.class,
                () -> hotPotatoService.submitAnswer(nonHolder, roomId, 1L, "4"));

        // Holder submits wrong answer -> penalty floored at 0
        hotPotatoService.submitAnswer(holder, roomId, 1L, "wrong");
        assertEquals(0, session.getTeamScore());

        // Holder submits correct answer -> +10 score and potato passes to nonHolder
        String correctOpt = session.getCurrentCard().getCorrectOption();
        hotPotatoService.submitAnswer(holder, roomId, 1L, correctOpt);
        assertEquals(10, session.getTeamScore());
        assertEquals(nonHolder, session.getCurrentPotatoHolder());
    }

    @Test
    void tickGameTimers_CountsDownAndEndsGameOrAbortsOnTimeout() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(host));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(guest));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(Collections.emptyList());

        HotPotatoSession session = hotPotatoService.createRoom("alice", 10L);
        String roomId = session.getRoomId();
        hotPotatoService.joinRoom("bob", roomId);

        session.setStatus("PLAYING");
        session.setCurrentPotatoHolder("alice");
        session.setRemainingSeconds(2);

        // Tick 1: remaining becomes 1 (<=10 triggers HOT_POTATO_TICK)
        hotPotatoService.tickGameTimers();
        assertEquals(1, session.getRemainingSeconds());

        // Tick 2: remaining becomes 0 -> game ends with HOT_POTATO_GAME_OVER
        hotPotatoService.tickGameTimers();
        assertEquals("ENDED", session.getStatus());
        assertEquals("alice", session.getExplodedPlayerUsername());
    }

    @Test
    @SuppressWarnings("unchecked")
    void leaveRoom_InLobbyDisbandsOrUpdates_InActiveGameAborts() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(host));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(guest));
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")).thenReturn(Collections.emptyList());

        HotPotatoSession session = hotPotatoService.createRoom("alice", 10L);
        String roomId = session.getRoomId();
        hotPotatoService.joinRoom("bob", roomId);
        hotPotatoService.ping("bob", roomId);

        // Host leaves in lobby -> disbands room
        assertNull(hotPotatoService.leaveRoom("alice", roomId));
        assertThrows(IllegalArgumentException.class, () -> hotPotatoService.getRoom(roomId));

        // Create second room & abort on stale heartbeat
        HotPotatoSession session2 = hotPotatoService.createRoom("alice", 10L);
        String roomId2 = session2.getRoomId();
        hotPotatoService.joinRoom("bob", roomId2);
        session2.setStatus("PLAYING");

        Map<String, Map<String, Long>> heartbeats =
                (Map<String, Map<String, Long>>) ReflectionTestUtils.getField(hotPotatoService, "roomHeartbeats");
        heartbeats.put(roomId2, new java.util.concurrent.ConcurrentHashMap<>(Map.of("bob", System.currentTimeMillis() - 10000L)));

        hotPotatoService.tickGameTimers();
        assertThrows(IllegalArgumentException.class, () -> hotPotatoService.getRoom(roomId2));
    }
}
