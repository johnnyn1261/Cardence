package com.cardence.model;

import com.cardence.dto.*;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class ModelAndDtoTest {

    @Test
    void testUserModel() {
        User emptyUser = new User();
        assertNull(emptyUser.getId());
        assertNotNull(emptyUser.getCreatedAt());
        assertNotNull(emptyUser.getUpdatedAt());
        assertNotNull(emptyUser.getDecks());

        User user = new User("alice", "alice@example.com", "hashed_pw");
        user.setId(1L);
        user.setDisplayName("Alice Wonderland");
        user.setAvatar("https://example.com/avatar.png");
        Deck deck = new Deck();
        user.setDecks(List.of(deck));

        assertEquals(1L, user.getId());
        assertEquals("alice", user.getUsername());
        assertEquals("alice@example.com", user.getEmail());
        assertEquals("hashed_pw", user.getPasswordHash());
        assertEquals("Alice Wonderland", user.getDisplayName());
        assertEquals("https://example.com/avatar.png", user.getAvatar());
        assertEquals(1, user.getDecks().size());

        user.setUsername("alice2");
        user.setEmail("alice2@example.com");
        user.setPasswordHash("hashed_pw2");
        user.onUpdate();

        assertEquals("alice2", user.getUsername());
        assertEquals("alice2@example.com", user.getEmail());
        assertEquals("hashed_pw2", user.getPasswordHash());
        assertNotNull(user.getUpdatedAt());
    }

    @Test
    void testCollectionModel() {
        Collection emptyCol = new Collection();
        assertNull(emptyCol.getId());
        assertFalse(emptyCol.isFavorite());
        assertNotNull(emptyCol.getDecks());

        User owner = new User("bob", "bob@example.com", "pw");
        Collection col = new Collection("Languages", "Study languages", owner);
        col.setId(10L);
        col.setFavorite(true);
        Deck deck = new Deck();
        col.setDecks(List.of(deck));

        assertEquals(10L, col.getId());
        assertEquals("Languages", col.getName());
        assertEquals("Study languages", col.getDescription());
        assertEquals(owner, col.getOwner());
        assertTrue(col.isFavorite());
        assertEquals(1, col.getDecks().size());
        assertNotNull(col.getCreatedAt());
        assertNotNull(col.getUpdatedAt());

        User newOwner = new User("charlie", "charlie@example.com", "pw");
        col.setName("Updated Name");
        col.setDescription("Updated Desc");
        col.setOwner(newOwner);
        col.onUpdate();

        assertEquals("Updated Name", col.getName());
        assertEquals("Updated Desc", col.getDescription());
        assertEquals(newOwner, col.getOwner());
    }

    @Test
    void testCollectionShareModel() {
        CollectionShare emptyShare = new CollectionShare();
        assertNull(emptyShare.getId());
        assertNotNull(emptyShare.getCreatedAt());

        User owner = new User("owner", "o@example.com", "pw");
        User friend = new User("friend", "f@example.com", "pw");
        Collection col = new Collection("Shared", "Desc", owner);

        CollectionShare share = new CollectionShare(col, friend, owner, "PENDING");
        assertEquals(col, share.getCollection());
        assertEquals(friend, share.getSharedWith());
        assertEquals(owner, share.getSharedBy());
        assertEquals("PENDING", share.getStatus());

        Collection col2 = new Collection("Shared2", "Desc2", owner);
        User friend2 = new User("friend2", "f2@example.com", "pw");
        share.setCollection(col2);
        share.setSharedWith(friend2);
        share.setSharedBy(friend);
        share.setStatus("ACCEPTED");

        assertEquals(col2, share.getCollection());
        assertEquals(friend2, share.getSharedWith());
        assertEquals(friend, share.getSharedBy());
        assertEquals("ACCEPTED", share.getStatus());
    }

    @Test
    void testDeckModel() {
        Deck emptyDeck = new Deck();
        assertNull(emptyDeck.getId());
        assertFalse(emptyDeck.isPublic());
        assertFalse(emptyDeck.isFavorite());
        assertNotNull(emptyDeck.getCards());

        User owner = new User("owner", "o@example.com", "pw");
        Collection col = new Collection("Col", "Desc", owner);
        Deck deck = new Deck("Spanish 101", "Basic vocab", owner);
        deck.setId(5L);
        deck.setPublic(true);
        deck.setFavorite(true);
        deck.setCollection(col);
        Card card = new Card();
        deck.setCards(List.of(card));

        assertEquals(5L, deck.getId());
        assertEquals("Spanish 101", deck.getTitle());
        assertEquals("Basic vocab", deck.getDescription());
        assertTrue(deck.isPublic());
        assertTrue(deck.isFavorite());
        assertEquals(owner, deck.getOwner());
        assertEquals(col, deck.getCollection());
        assertEquals(1, deck.getCards().size());
        assertNotNull(deck.getCreatedAt());
        assertNotNull(deck.getUpdatedAt());

        User newOwner = new User("new", "n@example.com", "pw");
        deck.setTitle("Spanish 102");
        deck.setDescription("Intermediate");
        deck.setOwner(newOwner);
        deck.onUpdate();

        assertEquals("Spanish 102", deck.getTitle());
        assertEquals("Intermediate", deck.getDescription());
        assertEquals(newOwner, deck.getOwner());
    }

    @Test
    void testCardModel() {
        Card emptyCard = new Card();
        assertNull(emptyCard.getId());
        assertEquals(0, emptyCard.getPosition());
        assertNotNull(emptyCard.getCreatedAt());
        assertNotNull(emptyCard.getUpdatedAt());

        Deck deck = new Deck();
        Card card = new Card(deck, "Hola", "Hello", 1);
        card.setId(99L);
        card.setAudioKey("audio/123.mp3");
        Instant customUpdated = Instant.now();
        card.setUpdatedAt(customUpdated);

        assertEquals(99L, card.getId());
        assertEquals(deck, card.getDeck());
        assertEquals("Hola", card.getFrontText());
        assertEquals("Hello", card.getBackText());
        assertEquals(1, card.getPosition());
        assertEquals("audio/123.mp3", card.getAudioKey());
        assertEquals(customUpdated, card.getUpdatedAt());

        Deck deck2 = new Deck();
        card.setDeck(deck2);
        card.setFrontText("Adios");
        card.setBackText("Goodbye");
        card.setPosition(2);
        card.onUpdate();

        assertEquals(deck2, card.getDeck());
        assertEquals("Adios", card.getFrontText());
        assertEquals("Goodbye", card.getBackText());
        assertEquals(2, card.getPosition());
    }

    @Test
    void testFriendshipAndStatusModel() {
        assertEquals(FriendshipStatus.PENDING, FriendshipStatus.valueOf("PENDING"));
        assertEquals(FriendshipStatus.ACCEPTED, FriendshipStatus.valueOf("ACCEPTED"));
        assertEquals(2, FriendshipStatus.values().length);

        Friendship emptyFriendship = new Friendship();
        assertNull(emptyFriendship.getId());
        assertNotNull(emptyFriendship.getCreatedAt());

        User req = new User("req", "req@example.com", "pw");
        User rec = new User("rec", "rec@example.com", "pw");
        Friendship friendship = new Friendship(req, rec, FriendshipStatus.PENDING);
        friendship.setId(42L);
        Instant now = Instant.now();
        friendship.setCreatedAt(now);

        assertEquals(42L, friendship.getId());
        assertEquals(req, friendship.getRequester());
        assertEquals(rec, friendship.getReceiver());
        assertEquals(FriendshipStatus.PENDING, friendship.getStatus());
        assertEquals(now, friendship.getCreatedAt());

        friendship.setRequester(rec);
        friendship.setReceiver(req);
        friendship.setStatus(FriendshipStatus.ACCEPTED);
        assertEquals(rec, friendship.getRequester());
        assertEquals(req, friendship.getReceiver());
        assertEquals(FriendshipStatus.ACCEPTED, friendship.getStatus());
    }

    @Test
    void testStudyLogAndStudySessionModel() {
        StudyLog emptyLog = new StudyLog();
        assertNull(emptyLog.getId());
        assertNotNull(emptyLog.getStudiedAt());

        User user = new User("u", "u@example.com", "pw");
        Card card = new Card();
        StudyLog log = new StudyLog(user, card);
        log.setId(7L);
        Instant now = Instant.now();
        log.setStudiedAt(now);

        assertEquals(7L, log.getId());
        assertEquals(user, log.getUser());
        assertEquals(card, log.getCard());
        assertEquals(now, log.getStudiedAt());

        User user2 = new User("u2", "u2@example.com", "pw");
        Card card2 = new Card();
        log.setUser(user2);
        log.setCard(card2);
        assertEquals(user2, log.getUser());
        assertEquals(card2, log.getCard());

        StudySession emptySession = new StudySession();
        assertNull(emptySession.getId());
        assertNotNull(emptySession.getCreatedAt());

        StudySession session = new StudySession(user, 120);
        session.setId(8L);
        session.setCreatedAt(now);
        assertEquals(8L, session.getId());
        assertEquals(user, session.getUser());
        assertEquals(120, session.getDurationSeconds());
        assertEquals(now, session.getCreatedAt());

        session.setUser(user2);
        session.setDurationSeconds(300);
        assertEquals(user2, session.getUser());
        assertEquals(300, session.getDurationSeconds());
    }

    @Test
    void testAllRecordDtos() {
        Instant now = Instant.now();

        AuthResponse auth = new AuthResponse("tok", "user", "u@e.com", "User", "av.png");
        assertEquals("tok", auth.token());
        assertEquals("user", auth.username());
        assertEquals("u@e.com", auth.email());
        assertEquals("User", auth.displayName());
        assertEquals("av.png", auth.avatar());
        assertEquals(auth, new AuthResponse("tok", "user", "u@e.com", "User", "av.png"));
        assertNotNull(auth.toString());

        CardRequest cardReq = new CardRequest("front", "back", "key", 1);
        assertEquals("front", cardReq.frontText());
        assertEquals("back", cardReq.backText());
        assertEquals("key", cardReq.audioKey());
        assertEquals(1, cardReq.position());

        CardResponse cardRes = new CardResponse(1L, "front", "back", "url", 1, now, now);
        assertEquals(1L, cardRes.id());
        assertEquals("front", cardRes.frontText());
        assertEquals("back", cardRes.backText());
        assertEquals("url", cardRes.audioUrl());
        assertEquals(1, cardRes.position());
        assertEquals(now, cardRes.createdAt());
        assertEquals(now, cardRes.updatedAt());

        CollectionRequest colReq = new CollectionRequest("name", "desc");
        assertEquals("name", colReq.name());
        assertEquals("desc", colReq.description());

        CollectionResponse colRes = new CollectionResponse(1L, "name", "desc", 2, true, now, now, "owner", "Owner", true, false, 0);
        assertEquals(1L, colRes.id());
        assertEquals("name", colRes.name());
        assertEquals("desc", colRes.description());
        assertEquals(2, colRes.deckCount());
        assertTrue(colRes.isFavorite());
        assertEquals(now, colRes.createdAt());
        assertEquals(now, colRes.updatedAt());
        assertEquals("owner", colRes.ownerUsername());
        assertEquals("Owner", colRes.ownerDisplayName());
        assertTrue(colRes.isOwner());
        assertFalse(colRes.isShared());
        assertEquals(0, colRes.collaboratorCount());

        CollectionShareResponse shareRes = new CollectionShareResponse(1L, 2L, "col", 3L, "by", "By", 4L, "with", "With", "av", "ACCEPTED", now);
        assertEquals(1L, shareRes.shareId());
        assertEquals(2L, shareRes.collectionId());
        assertEquals("col", shareRes.collectionName());
        assertEquals(3L, shareRes.sharedByUserId());
        assertEquals("by", shareRes.sharedByUsername());
        assertEquals("By", shareRes.sharedByDisplayName());
        assertEquals(4L, shareRes.sharedWithUserId());
        assertEquals("with", shareRes.sharedWithUsername());
        assertEquals("With", shareRes.sharedWithDisplayName());
        assertEquals("av", shareRes.sharedWithAvatar());
        assertEquals("ACCEPTED", shareRes.status());
        assertEquals(now, shareRes.createdAt());

        DeckRequest deckReq = new DeckRequest("title", "desc", true, 5L);
        assertEquals("title", deckReq.title());
        assertEquals("desc", deckReq.description());
        assertTrue(deckReq.isPublic());
        assertEquals(5L, deckReq.collectionId());

        DeckResponse deckRes = new DeckResponse(1L, "title", "desc", true, "owner", 10, 5L, "col", false, now, now);
        assertEquals(1L, deckRes.id());
        assertEquals("title", deckRes.title());
        assertEquals("desc", deckRes.description());
        assertTrue(deckRes.isPublic());
        assertEquals("owner", deckRes.ownerUsername());
        assertEquals(10, deckRes.cardCount());
        assertEquals(5L, deckRes.collectionId());
        assertEquals("col", deckRes.collectionName());
        assertFalse(deckRes.isFavorite());
        assertEquals(now, deckRes.createdAt());
        assertEquals(now, deckRes.updatedAt());

        FriendResponse friendRes = new FriendResponse(1L, 2L, "f", "Friend", "f@e.com", "av", "ACCEPTED");
        assertEquals(1L, friendRes.friendshipId());
        assertEquals(2L, friendRes.userId());
        assertEquals("f", friendRes.username());
        assertEquals("Friend", friendRes.displayName());
        assertEquals("f@e.com", friendRes.email());
        assertEquals("av", friendRes.avatar());
        assertEquals("ACCEPTED", friendRes.status());

        GoogleLoginRequest googleReq = new GoogleLoginRequest("id_token_123");
        assertEquals("id_token_123", googleReq.idToken());

        LoginRequest loginReq = new LoginRequest("user", "pass");
        assertEquals("user", loginReq.username());
        assertEquals("pass", loginReq.password());

        PresignedUrlResponse presigned = new PresignedUrlResponse("http://upload", "audio/1.mp3");
        assertEquals("http://upload", presigned.uploadUrl());
        assertEquals("audio/1.mp3", presigned.audioKey());

        ProfileUpdateRequest profReq = new ProfileUpdateRequest("user", "u@e.com", "User", "av", "old", "newpass123");
        assertEquals("user", profReq.username());
        assertEquals("u@e.com", profReq.email());
        assertEquals("User", profReq.displayName());
        assertEquals("av", profReq.avatar());
        assertEquals("old", profReq.currentPassword());
        assertEquals("newpass123", profReq.newPassword());

        RegisterRequest regReq = new RegisterRequest("user", "u@e.com", "password123", "User");
        assertEquals("user", regReq.username());
        assertEquals("u@e.com", regReq.email());
        assertEquals("password123", regReq.password());
        assertEquals("User", regReq.displayName());

        StudyAnalyticsResponse analytics = new StudyAnalyticsResponse(50L, 5L, 120L);
        assertEquals(50L, analytics.cardsPracticedPastWeek());
        assertEquals(5L, analytics.currentStreak());
        assertEquals(120L, analytics.totalStudyTimeMinutes());

        StudyLogRequest logReq = new StudyLogRequest(99L);
        assertEquals(99L, logReq.cardId());

        StudySessionRequest sessReq = new StudySessionRequest(60);
        assertEquals(60, sessReq.durationSeconds());
    }

    @Test
    void testHotPotatoDtos() {
        HotPotatoCardOption emptyOpt = new HotPotatoCardOption();
        assertNull(emptyOpt.getCardId());

        HotPotatoCardOption opt = new HotPotatoCardOption(1L, "2+2", List.of("3", "4"), "4");
        assertEquals(1L, opt.getCardId());
        assertEquals("2+2", opt.getFrontText());
        assertEquals(2, opt.getOptions().size());
        assertEquals("4", opt.getCorrectOption());

        opt.setCardId(2L);
        opt.setFrontText("3+3");
        opt.setOptions(List.of("6"));
        opt.setCorrectOption("6");
        assertEquals(2L, opt.getCardId());
        assertEquals("3+3", opt.getFrontText());
        assertEquals(List.of("6"), opt.getOptions());
        assertEquals("6", opt.getCorrectOption());

        HotPotatoPlayer emptyPlayer = new HotPotatoPlayer();
        assertNull(emptyPlayer.getUsername());

        HotPotatoPlayer player = new HotPotatoPlayer("alice", "Alice", "av.png", true);
        assertEquals("alice", player.getUsername());
        assertEquals("Alice", player.getDisplayName());
        assertEquals("av.png", player.getAvatar());
        assertTrue(player.isHost());
        assertFalse(player.isHoldingPotato());
        assertFalse(player.isExploded());
        assertEquals(0, player.getScore());

        player.setUsername("bob");
        player.setDisplayName("Bob");
        player.setAvatar("bob.png");
        player.setHost(false);
        player.setHoldingPotato(true);
        player.setExploded(true);
        player.setScore(15);

        assertEquals("bob", player.getUsername());
        assertEquals("Bob", player.getDisplayName());
        assertEquals("bob.png", player.getAvatar());
        assertFalse(player.isHost());
        assertTrue(player.isHoldingPotato());
        assertTrue(player.isExploded());
        assertEquals(15, player.getScore());

        HotPotatoSession emptySession = new HotPotatoSession();
        assertNull(emptySession.getRoomId());

        HotPotatoSession session = new HotPotatoSession("ROOM1", 10L, "Math", 20L, "STEM", "alice");
        assertEquals("ROOM1", session.getRoomId());
        assertEquals(10L, session.getDeckId());
        assertEquals("Math", session.getDeckTitle());
        assertEquals(20L, session.getCollectionId());
        assertEquals("STEM", session.getCollectionName());
        assertEquals("alice", session.getHostUsername());
        assertEquals(60, session.getTimerDurationSeconds());
        assertEquals(60, session.getRemainingSeconds());
        assertEquals("LOBBY", session.getStatus());
        assertEquals(0, session.getTeamScore());
        assertTrue(session.getLastActionTimestamp() > 0);

        // When in LOBBY, setTimerDurationSeconds updates remainingSeconds
        session.setTimerDurationSeconds(120);
        assertEquals(120, session.getTimerDurationSeconds());
        assertEquals(120, session.getRemainingSeconds());

        // When not in LOBBY, setTimerDurationSeconds does not overwrite remainingSeconds
        session.setStatus("PLAYING");
        session.setRemainingSeconds(45);
        session.setTimerDurationSeconds(300);
        assertEquals(300, session.getTimerDurationSeconds());
        assertEquals(45, session.getRemainingSeconds());

        session.setRoomId("ROOM2");
        session.setDeckId(11L);
        session.setDeckTitle("Science");
        session.setCollectionId(21L);
        session.setCollectionName("ScienceCol");
        session.setHostUsername("bob");
        session.setPlayers(List.of(player));
        session.setCurrentPotatoHolder("bob");
        session.setCurrentCard(opt);
        session.setTeamScore(50);
        session.setExplodedPlayerUsername("bob");
        session.setLastActionTimestamp(123456789L);
        session.setInvitedUsernames(Set.of("charlie"));

        assertEquals("ROOM2", session.getRoomId());
        assertEquals(11L, session.getDeckId());
        assertEquals("Science", session.getDeckTitle());
        assertEquals(21L, session.getCollectionId());
        assertEquals("ScienceCol", session.getCollectionName());
        assertEquals("bob", session.getHostUsername());
        assertEquals(1, session.getPlayers().size());
        assertEquals("bob", session.getCurrentPotatoHolder());
        assertEquals(opt, session.getCurrentCard());
        assertEquals(50, session.getTeamScore());
        assertEquals("bob", session.getExplodedPlayerUsername());
        assertEquals(123456789L, session.getLastActionTimestamp());
        assertEquals(Set.of("charlie"), session.getInvitedUsernames());
    }
}
