package com.cardence.controller;

import com.cardence.dto.*;
import com.cardence.model.User;
import com.cardence.repository.UserRepository;
import com.cardence.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ControllersTest {

    @Mock private AuthService authService;
    @Mock private UserRepository userRepository;
    @Mock private AudioStorageService audioStorageService;
    @Mock private CardService cardService;
    @Mock private CollectionService collectionService;
    @Mock private DeckService deckService;
    @Mock private FriendshipService friendshipService;
    @Mock private HotPotatoService hotPotatoService;
    @Mock private NotificationService notificationService;
    @Mock private StudyService studyService;

    private UserDetails userDetails;

    @BeforeEach
    void setUp() {
        userDetails = new org.springframework.security.core.userdetails.User(
                "alice", "pw", Collections.emptyList()
        );
    }

    // =========================================================================
    // 1. AuthController
    // =========================================================================
    @Test
    void testAuthController() {
        AuthController controller = new AuthController(authService, userRepository, audioStorageService, "google-client-123");
        AuthResponse mockAuth = new AuthResponse("jwt", "alice", "alice@e.com", "Alice", "av.png");

        // register - happy & conflict
        RegisterRequest regReq = new RegisterRequest("alice", "alice@e.com", "password123", "Alice");
        when(authService.register(regReq)).thenReturn(mockAuth);
        ResponseEntity<?> regRes = controller.register(regReq);
        assertEquals(HttpStatus.CREATED, regRes.getStatusCode());
        assertEquals(mockAuth, regRes.getBody());

        when(authService.register(regReq)).thenThrow(new IllegalArgumentException("Username taken"));
        ResponseEntity<?> regErr = controller.register(regReq);
        assertEquals(HttpStatus.CONFLICT, regErr.getStatusCode());

        // login - happy & unauthorized
        LoginRequest loginReq = new LoginRequest("alice", "password123");
        when(authService.login(loginReq)).thenReturn(mockAuth);
        ResponseEntity<?> loginRes = controller.login(loginReq);
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());
        assertEquals(mockAuth, loginRes.getBody());

        when(authService.login(loginReq)).thenThrow(new RuntimeException("Bad credentials"));
        ResponseEntity<?> loginErr = controller.login(loginReq);
        assertEquals(HttpStatus.UNAUTHORIZED, loginErr.getStatusCode());

        // getCurrentUser - null userDetails, user with displayName/avatar, user with nulls
        assertEquals(HttpStatus.UNAUTHORIZED, controller.getCurrentUser(null).getStatusCode());

        User userWithFields = new User("alice", "alice@e.com", "pw");
        userWithFields.setDisplayName("Alice");
        userWithFields.setAvatar("av.png");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(userWithFields));
        ResponseEntity<?> meRes1 = controller.getCurrentUser(userDetails);
        assertEquals(HttpStatus.OK, meRes1.getStatusCode());

        User userWithoutFields = new User("alice", "alice@e.com", "pw");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(userWithoutFields));
        ResponseEntity<?> meRes2 = controller.getCurrentUser(userDetails);
        assertEquals(HttpStatus.OK, meRes2.getStatusCode());

        // updateProfile - null userDetails, happy, error
        ProfileUpdateRequest profReq = new ProfileUpdateRequest("alice", "a@e.com", "Alice", "av", null, null);
        assertEquals(HttpStatus.UNAUTHORIZED, controller.updateProfile(null, profReq).getStatusCode());

        when(authService.updateProfile("alice", profReq)).thenReturn(mockAuth);
        assertEquals(HttpStatus.OK, controller.updateProfile(userDetails, profReq).getStatusCode());

        when(authService.updateProfile("alice", profReq)).thenThrow(new IllegalArgumentException("Invalid"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.updateProfile(userDetails, profReq).getStatusCode());

        // getGoogleConfig - non-null & null clientId
        assertEquals(HttpStatus.OK, controller.getGoogleConfig().getStatusCode());
        AuthController controllerNullClient = new AuthController(authService, userRepository, audioStorageService, null);
        assertEquals(HttpStatus.OK, controllerNullClient.getGoogleConfig().getStatusCode());

        // googleLogin - happy & error
        GoogleLoginRequest googleReq = new GoogleLoginRequest("token123");
        when(authService.loginOrRegisterGoogle("token123")).thenReturn(mockAuth);
        assertEquals(HttpStatus.OK, controller.googleLogin(googleReq).getStatusCode());

        when(authService.loginOrRegisterGoogle("token123")).thenThrow(new IllegalArgumentException("Bad token"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.googleLogin(googleReq).getStatusCode());

        // getAvatarUploadUrl - null userDetails, happy, error
        assertEquals(HttpStatus.UNAUTHORIZED, controller.getAvatarUploadUrl(null).getStatusCode());

        userWithFields.setId(1L);
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(userWithFields));
        when(audioStorageService.generateUploadUrl(anyString())).thenReturn("http://upload");
        when(audioStorageService.getPublicUrl(anyString())).thenReturn("http://public");
        assertEquals(HttpStatus.OK, controller.getAvatarUploadUrl(userDetails).getStatusCode());

        when(userRepository.findByUsername("alice")).thenReturn(Optional.empty());
        assertEquals(HttpStatus.BAD_REQUEST, controller.getAvatarUploadUrl(userDetails).getStatusCode());
    }

    // =========================================================================
    // 2. CardController
    // =========================================================================
    @Test
    void testCardController() {
        CardController controller = new CardController(cardService);
        CardRequest req = new CardRequest("front", "back", "key", 0);
        CardResponse res = new CardResponse(1L, "front", "back", "url", 0, Instant.now(), Instant.now());

        // getDeckCards
        when(cardService.getDeckCards("alice", 10L)).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.getDeckCards(userDetails, 10L).getStatusCode());

        when(cardService.getDeckCards("alice", 10L)).thenThrow(new IllegalArgumentException("Denied"));
        assertEquals(HttpStatus.FORBIDDEN, controller.getDeckCards(userDetails, 10L).getStatusCode());

        // createCard
        when(cardService.createCard("alice", 10L, req)).thenReturn(res);
        assertEquals(HttpStatus.CREATED, controller.createCard(userDetails, 10L, req).getStatusCode());

        when(cardService.createCard("alice", 10L, req)).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.createCard(userDetails, 10L, req).getStatusCode());

        // updateCard
        when(cardService.updateCard("alice", 1L, req)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.updateCard(userDetails, 1L, req).getStatusCode());

        when(cardService.updateCard("alice", 1L, req)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.updateCard(userDetails, 1L, req).getStatusCode());

        // reorderCards
        doNothing().when(cardService).reorderCards("alice", 10L, List.of(1L, 2L));
        assertEquals(HttpStatus.OK, controller.reorderCards(userDetails, 10L, List.of(1L, 2L)).getStatusCode());

        doThrow(new IllegalArgumentException("Err")).when(cardService).reorderCards("alice", 10L, List.of(1L, 2L));
        assertEquals(HttpStatus.BAD_REQUEST, controller.reorderCards(userDetails, 10L, List.of(1L, 2L)).getStatusCode());

        // deleteCard
        doNothing().when(cardService).deleteCard("alice", 1L);
        assertEquals(HttpStatus.OK, controller.deleteCard(userDetails, 1L).getStatusCode());

        doThrow(new IllegalStateException("Err")).when(cardService).deleteCard("alice", 1L);
        assertEquals(HttpStatus.BAD_REQUEST, controller.deleteCard(userDetails, 1L).getStatusCode());

        // getUploadUrl
        PresignedUrlResponse urlRes = new PresignedUrlResponse("http://up", "key");
        when(cardService.generateAudioUploadUrl("alice", 10L)).thenReturn(urlRes);
        assertEquals(HttpStatus.OK, controller.getUploadUrl(userDetails, 10L).getStatusCode());

        when(cardService.generateAudioUploadUrl("alice", 10L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.getUploadUrl(userDetails, 10L).getStatusCode());
    }

    // =========================================================================
    // 3. CollectionController
    // =========================================================================
    @Test
    void testCollectionController() {
        CollectionController controller = new CollectionController(collectionService);
        CollectionRequest req = new CollectionRequest("Col", "Desc");
        CollectionResponse res = new CollectionResponse(1L, "Col", "Desc", 0, false, Instant.now(), Instant.now(), "alice", "Alice", true, false, 0);

        // getUserCollections
        when(collectionService.getUserCollections("alice")).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.getUserCollections(userDetails).getStatusCode());

        // createCollection
        when(collectionService.createCollection("alice", req)).thenReturn(res);
        assertEquals(HttpStatus.CREATED, controller.createCollection(userDetails, req).getStatusCode());

        when(collectionService.createCollection("alice", req)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.createCollection(userDetails, req).getStatusCode());

        // updateCollection
        when(collectionService.updateCollection("alice", 1L, req)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.updateCollection(userDetails, 1L, req).getStatusCode());

        when(collectionService.updateCollection("alice", 1L, req)).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.updateCollection(userDetails, 1L, req).getStatusCode());

        // deleteCollection
        doNothing().when(collectionService).deleteCollection("alice", 1L);
        assertEquals(HttpStatus.OK, controller.deleteCollection(userDetails, 1L).getStatusCode());

        doThrow(new IllegalArgumentException("Err")).when(collectionService).deleteCollection("alice", 1L);
        assertEquals(HttpStatus.BAD_REQUEST, controller.deleteCollection(userDetails, 1L).getStatusCode());

        // getDecksInCollection
        when(collectionService.getDecksInCollection("alice", 1L)).thenReturn(Collections.emptyList());
        assertEquals(HttpStatus.OK, controller.getDecksInCollection(userDetails, 1L).getStatusCode());

        when(collectionService.getDecksInCollection("alice", 1L)).thenThrow(new IllegalStateException("Forbidden"));
        assertEquals(HttpStatus.FORBIDDEN, controller.getDecksInCollection(userDetails, 1L).getStatusCode());

        // toggleFavorite
        when(collectionService.toggleFavorite("alice", 1L)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.toggleFavorite(userDetails, 1L).getStatusCode());

        when(collectionService.toggleFavorite("alice", 1L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.toggleFavorite(userDetails, 1L).getStatusCode());
    }

    // =========================================================================
    // 4. CollectionShareController
    // =========================================================================
    @Test
    void testCollectionShareController() {
        CollectionShareController controller = new CollectionShareController(collectionService);
        CollectionShareResponse shareRes = new CollectionShareResponse(1L, 10L, "Col", 1L, "alice", "Alice", 2L, "bob", "Bob", "av", "PENDING", Instant.now());

        // shareCollection
        when(collectionService.shareCollection("alice", 10L, 2L)).thenReturn(shareRes);
        assertEquals(HttpStatus.OK, controller.shareCollection(userDetails, 10L, 2L).getStatusCode());

        when(collectionService.shareCollection("alice", 10L, 2L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.shareCollection(userDetails, 10L, 2L).getStatusCode());

        // acceptShare
        when(collectionService.acceptShare("alice", 1L)).thenReturn(shareRes);
        assertEquals(HttpStatus.OK, controller.acceptShare(userDetails, 1L).getStatusCode());

        when(collectionService.acceptShare("alice", 1L)).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.acceptShare(userDetails, 1L).getStatusCode());

        // removeShare
        doNothing().when(collectionService).removeShare("alice", 1L);
        assertEquals(HttpStatus.OK, controller.removeShare(userDetails, 1L).getStatusCode());

        doThrow(new IllegalArgumentException("Err")).when(collectionService).removeShare("alice", 1L);
        assertEquals(HttpStatus.BAD_REQUEST, controller.removeShare(userDetails, 1L).getStatusCode());

        // getCollaborators
        when(collectionService.getCollaborators("alice", 10L)).thenReturn(List.of(shareRes));
        assertEquals(HttpStatus.OK, controller.getCollaborators(userDetails, 10L).getStatusCode());

        when(collectionService.getCollaborators("alice", 10L)).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.getCollaborators(userDetails, 10L).getStatusCode());

        // getPendingShares
        when(collectionService.getPendingShares("alice")).thenReturn(List.of(shareRes));
        assertEquals(HttpStatus.OK, controller.getPendingShares(userDetails).getStatusCode());

        when(collectionService.getPendingShares("alice")).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.getPendingShares(userDetails).getStatusCode());
    }

    // =========================================================================
    // 5. DeckController
    // =========================================================================
    @Test
    void testDeckController() {
        DeckController controller = new DeckController(deckService);
        DeckRequest req = new DeckRequest("Deck", "Desc", true, 1L);
        DeckResponse res = new DeckResponse(10L, "Deck", "Desc", true, "alice", 0, 1L, "Col", false, Instant.now(), Instant.now());

        // getUserDecks
        when(deckService.getUserDecks("alice")).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.getUserDecks(userDetails).getStatusCode());

        // createDeck
        when(deckService.createDeck("alice", req)).thenReturn(res);
        assertEquals(HttpStatus.CREATED, controller.createDeck(userDetails, req).getStatusCode());

        when(deckService.createDeck("alice", req)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.createDeck(userDetails, req).getStatusCode());

        // getDeck
        when(deckService.getDeck("alice", 10L)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.getDeck(userDetails, 10L).getStatusCode());

        when(deckService.getDeck("alice", 10L)).thenThrow(new IllegalStateException("Forbidden"));
        assertEquals(HttpStatus.FORBIDDEN, controller.getDeck(userDetails, 10L).getStatusCode());

        // deleteDeck
        doNothing().when(deckService).deleteDeck("alice", 10L);
        assertEquals(HttpStatus.OK, controller.deleteDeck(userDetails, 10L).getStatusCode());

        doThrow(new IllegalArgumentException("Err")).when(deckService).deleteDeck("alice", 10L);
        assertEquals(HttpStatus.BAD_REQUEST, controller.deleteDeck(userDetails, 10L).getStatusCode());

        // updateDeck
        when(deckService.updateDeck("alice", 10L, req)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.updateDeck(userDetails, 10L, req).getStatusCode());

        when(deckService.updateDeck("alice", 10L, req)).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.updateDeck(userDetails, 10L, req).getStatusCode());

        // toggleFavorite
        when(deckService.toggleFavorite("alice", 10L)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.toggleFavorite(userDetails, 10L).getStatusCode());

        when(deckService.toggleFavorite("alice", 10L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.toggleFavorite(userDetails, 10L).getStatusCode());
    }

    // =========================================================================
    // 6. FriendshipController
    // =========================================================================
    @Test
    void testFriendshipController() {
        FriendshipController controller = new FriendshipController(friendshipService);
        FriendResponse res = new FriendResponse(1L, 2L, "bob", "Bob", "b@e.com", "av", "ACCEPTED");

        // getFriends
        assertEquals(HttpStatus.UNAUTHORIZED, controller.getFriends(null).getStatusCode());
        when(friendshipService.getFriends("alice")).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.getFriends(userDetails).getStatusCode());

        // getPendingRequests
        assertEquals(HttpStatus.UNAUTHORIZED, controller.getPendingRequests(null).getStatusCode());
        when(friendshipService.getPendingRequests("alice")).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.getPendingRequests(userDetails).getStatusCode());

        // sendFriendRequest
        assertEquals(HttpStatus.UNAUTHORIZED, controller.sendFriendRequest(null, 2L).getStatusCode());
        when(friendshipService.sendFriendRequest("alice", 2L)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.sendFriendRequest(userDetails, 2L).getStatusCode());
        when(friendshipService.sendFriendRequest("alice", 2L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.sendFriendRequest(userDetails, 2L).getStatusCode());

        // acceptFriendRequest
        assertEquals(HttpStatus.UNAUTHORIZED, controller.acceptFriendRequest(null, 1L).getStatusCode());
        when(friendshipService.acceptFriendRequest("alice", 1L)).thenReturn(res);
        assertEquals(HttpStatus.OK, controller.acceptFriendRequest(userDetails, 1L).getStatusCode());
        when(friendshipService.acceptFriendRequest("alice", 1L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.acceptFriendRequest(userDetails, 1L).getStatusCode());

        // deleteFriendship
        assertEquals(HttpStatus.UNAUTHORIZED, controller.deleteFriendship(null, 1L).getStatusCode());
        doNothing().when(friendshipService).deleteFriendship("alice", 1L);
        assertEquals(HttpStatus.OK, controller.deleteFriendship(userDetails, 1L).getStatusCode());
        doThrow(new IllegalArgumentException("Err")).when(friendshipService).deleteFriendship("alice", 1L);
        assertEquals(HttpStatus.BAD_REQUEST, controller.deleteFriendship(userDetails, 1L).getStatusCode());

        // searchUsers
        assertEquals(HttpStatus.UNAUTHORIZED, controller.searchUsers(null, "bob", 20).getStatusCode());
        when(friendshipService.searchUsers("alice", "bob", 20)).thenReturn(List.of(res));
        assertEquals(HttpStatus.OK, controller.searchUsers(userDetails, "bob", 20).getStatusCode());
        when(friendshipService.searchUsers("alice", "bob", 20)).thenThrow(new RuntimeException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.searchUsers(userDetails, "bob", 20).getStatusCode());
    }

    // =========================================================================
    // 7. HealthController
    // =========================================================================
    @Test
    void testHealthController() {
        HealthController controller = new HealthController();
        ResponseEntity<Map<String, String>> response = controller.health();
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("UP", response.getBody().get("status"));
        assertEquals("cardence-backend", response.getBody().get("service"));
    }

    // =========================================================================
    // 8. HotPotatoController
    // =========================================================================
    @Test
    void testHotPotatoController() {
        HotPotatoController controller = new HotPotatoController(hotPotatoService);
        HotPotatoSession session = new HotPotatoSession("R1", 10L, "Deck", 1L, "Col", "alice");

        // createRoom
        when(hotPotatoService.createRoom("alice", 10L)).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.createRoom(userDetails, 10L).getStatusCode());
        when(hotPotatoService.createRoom("alice", 10L)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.createRoom(userDetails, 10L).getStatusCode());

        // getRoom
        when(hotPotatoService.getRoom("R1")).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.getRoom("R1").getStatusCode());
        when(hotPotatoService.getRoom("R1")).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.getRoom("R1").getStatusCode());

        // joinRoom
        when(hotPotatoService.joinRoom("alice", "R1")).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.joinRoom(userDetails, "R1").getStatusCode());
        when(hotPotatoService.joinRoom("alice", "R1")).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.joinRoom(userDetails, "R1").getStatusCode());

        // updateSettings
        when(hotPotatoService.updateSettings("alice", "R1", 60)).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.updateSettings(userDetails, "R1", 60).getStatusCode());
        when(hotPotatoService.updateSettings("alice", "R1", 60)).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.updateSettings(userDetails, "R1", 60).getStatusCode());

        // startGame
        when(hotPotatoService.startGame("alice", "R1")).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.startGame(userDetails, "R1").getStatusCode());
        when(hotPotatoService.startGame("alice", "R1")).thenThrow(new IllegalStateException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.startGame(userDetails, "R1").getStatusCode());

        // submitAnswer
        when(hotPotatoService.submitAnswer("alice", "R1", 5L, "A")).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.submitAnswer(userDetails, "R1", 5L, "A").getStatusCode());
        when(hotPotatoService.submitAnswer("alice", "R1", 5L, "A")).thenThrow(new IllegalArgumentException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.submitAnswer(userDetails, "R1", 5L, "A").getStatusCode());

        // leaveRoom - non-null session, null session, exception
        when(hotPotatoService.leaveRoom("alice", "R1")).thenReturn(session);
        assertEquals(HttpStatus.OK, controller.leaveRoom(userDetails, "R1").getStatusCode());
        when(hotPotatoService.leaveRoom("alice", "R1")).thenReturn(null);
        assertEquals(HttpStatus.OK, controller.leaveRoom(userDetails, "R1").getStatusCode());
        when(hotPotatoService.leaveRoom("alice", "R1")).thenThrow(new RuntimeException("Err"));
        assertEquals(HttpStatus.BAD_REQUEST, controller.leaveRoom(userDetails, "R1").getStatusCode());

        // pingRoom
        doNothing().when(hotPotatoService).ping("alice", "R1");
        assertEquals(HttpStatus.OK, controller.pingRoom(userDetails, "R1").getStatusCode());
        doThrow(new RuntimeException("Err")).when(hotPotatoService).ping("alice", "R1");
        assertEquals(HttpStatus.BAD_REQUEST, controller.pingRoom(userDetails, "R1").getStatusCode());
    }

    // =========================================================================
    // 9. NotificationController
    // =========================================================================
    @Test
    void testNotificationController() {
        NotificationController controller = new NotificationController(notificationService);
        assertEquals(HttpStatus.UNAUTHORIZED, controller.subscribe(null).getStatusCode());

        SseEmitter emitter = new SseEmitter();
        when(notificationService.subscribe("alice")).thenReturn(emitter);
        ResponseEntity<SseEmitter> res = controller.subscribe(userDetails);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(emitter, res.getBody());
    }

    // =========================================================================
    // 10. StudyController
    // =========================================================================
    @Test
    void testStudyController() {
        StudyController controller = new StudyController(studyService);

        StudyLogRequest logReq = new StudyLogRequest(5L);
        doNothing().when(studyService).logStudy("alice", 5L);
        assertEquals(HttpStatus.OK, controller.logStudy(logReq, userDetails).getStatusCode());

        StudySessionRequest sessReq = new StudySessionRequest(120);
        doNothing().when(studyService).logSession("alice", 120);
        assertEquals(HttpStatus.OK, controller.logSession(sessReq, userDetails).getStatusCode());

        StudyAnalyticsResponse analytics = new StudyAnalyticsResponse(10L, 2L, 30L);
        when(studyService.getAnalytics("alice")).thenReturn(analytics);
        ResponseEntity<StudyAnalyticsResponse> res = controller.getAnalytics(userDetails);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(analytics, res.getBody());
    }
}
