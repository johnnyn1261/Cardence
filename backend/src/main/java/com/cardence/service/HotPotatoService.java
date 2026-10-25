package com.cardence.service;

import com.cardence.dto.HotPotatoCardOption;
import com.cardence.dto.HotPotatoPlayer;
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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class HotPotatoService {

    private static final Logger log = LoggerFactory.getLogger(HotPotatoService.class);

    private final Map<String, HotPotatoSession> activeRooms = new ConcurrentHashMap<>();
    private final Map<String, List<Card>> roomDeckCardsCache = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2);

    private final DeckRepository deckRepository;
    private final CardRepository cardRepository;
    private final CollectionShareRepository collectionShareRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public HotPotatoService(DeckRepository deckRepository, CardRepository cardRepository,
                            CollectionShareRepository collectionShareRepository, UserRepository userRepository,
                            NotificationService notificationService) {
        this.deckRepository = deckRepository;
        this.cardRepository = cardRepository;
        this.collectionShareRepository = collectionShareRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    public HotPotatoSession createRoom(String hostUsername, Long deckId) {
        User host = userRepository.findByUsername(hostUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Deck deck = deckRepository.findById(deckId)
                .orElseThrow(() -> new IllegalArgumentException("Deck not found"));

        Collection collection = deck.getCollection();
        if (collection == null) {
            throw new IllegalArgumentException("Hot Potato mode requires a deck that belongs to a collection with collaborators.");
        }

        List<CollectionShare> acceptedShares = collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED");
        boolean isOwner = collection.getOwner().getId().equals(host.getId());
        boolean hasAcceptedShare = acceptedShares.stream()
                .anyMatch(s -> s.getSharedWith().getId().equals(host.getId()));

        if (!isOwner && !hasAcceptedShare) {
            throw new IllegalArgumentException("You do not have access to this collection.");
        }

        if (acceptedShares.isEmpty() && !isOwner) {
            throw new IllegalArgumentException("Hot Potato mode requires at least 1 collaborator in the collection.");
        }

        String roomId = "HP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        HotPotatoSession session = new HotPotatoSession(roomId, deck.getId(), deck.getTitle(), collection.getId(), collection.getName(), hostUsername);

        HotPotatoPlayer hostPlayer = new HotPotatoPlayer(host.getUsername(),
                host.getDisplayName() != null ? host.getDisplayName() : host.getUsername(),
                host.getAvatar(), true);
        session.getPlayers().add(hostPlayer);

        activeRooms.put(roomId, session);

        // Notify all collaborators/owner about the game invitation
        Set<String> targetUsernames = new HashSet<>();
        if (!isOwner) {
            targetUsernames.add(collection.getOwner().getUsername());
        }
        for (CollectionShare share : acceptedShares) {
            String friendUsername = share.getSharedWith().getUsername();
            if (!friendUsername.equals(hostUsername)) {
                targetUsernames.add(friendUsername);
            }
        }

        Map<String, Object> invitePayload = Map.of(
                "roomId", roomId,
                "deckId", deck.getId(),
                "deckTitle", deck.getTitle(),
                "collectionId", collection.getId(),
                "collectionName", collection.getName(),
                "hostUsername", host.getUsername(),
                "hostDisplayName", host.getDisplayName() != null ? host.getDisplayName() : host.getUsername()
        );

        session.setInvitedUsernames(targetUsernames);

        for (String friendUsername : targetUsernames) {
            notificationService.sendNotification(friendUsername, "HOT_POTATO_INVITE", invitePayload);
        }

        log.info("Hot Potato room '{}' created by '{}' for deck '{}'", roomId, hostUsername, deck.getTitle());
        return session;
    }

    public HotPotatoSession getRoom(String roomId) {
        HotPotatoSession session = activeRooms.get(roomId);
        if (session == null) {
            throw new IllegalArgumentException("Game room not found or has expired.");
        }
        return session;
    }

    public HotPotatoSession joinRoom(String username, String roomId) {
        HotPotatoSession session = getRoom(roomId);
        if (!"LOBBY".equals(session.getStatus())) {
            throw new IllegalStateException("Cannot join game in progress.");
        }

        if (session.getPlayers().size() >= 4) {
            throw new IllegalStateException("Room is full (maximum 4 players).");
        }

        boolean alreadyIn = session.getPlayers().stream().anyMatch(p -> p.getUsername().equals(username));
        if (!alreadyIn) {
            User user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));

            HotPotatoPlayer player = new HotPotatoPlayer(user.getUsername(),
                    user.getDisplayName() != null ? user.getDisplayName() : user.getUsername(),
                    user.getAvatar(), false);
            session.getPlayers().add(player);
        }

        broadcastRoomState(session, "HOT_POTATO_ROOM_UPDATED");
        return session;
    }

    public HotPotatoSession updateSettings(String hostUsername, String roomId, int durationSeconds) {
        HotPotatoSession session = getRoom(roomId);
        if (!session.getHostUsername().equals(hostUsername)) {
            throw new IllegalStateException("Only the room host can change settings.");
        }

        if (durationSeconds != 30 && durationSeconds != 60 && durationSeconds != 120 && durationSeconds != 300) {
            throw new IllegalArgumentException("Invalid timer duration.");
        }

        session.setTimerDurationSeconds(durationSeconds);
        session.setRemainingSeconds(durationSeconds);

        broadcastRoomState(session, "HOT_POTATO_ROOM_UPDATED");
        return session;
    }

    public HotPotatoSession startGame(String hostUsername, String roomId) {
        HotPotatoSession session = getRoom(roomId);
        if (!session.getHostUsername().equals(hostUsername)) {
            throw new IllegalStateException("Only the room host can start the game.");
        }

        if (session.getPlayers().size() < 2) {
            throw new IllegalStateException("Game requires at least 2 players to start.");
        }

        // Cache deck cards for the duration of the game session
        List<Card> deckCards = cardRepository.findByDeckIdOrderByPositionAsc(session.getDeckId());
        roomDeckCardsCache.put(roomId, deckCards);

        // Set status to COUNTDOWN
        session.setStatus("COUNTDOWN");

        // Pick initial potato holder
        Random rand = new Random();
        HotPotatoPlayer holder = session.getPlayers().get(rand.nextInt(session.getPlayers().size()));
        for (HotPotatoPlayer p : session.getPlayers()) {
            p.setHoldingPotato(p.getUsername().equals(holder.getUsername()));
            p.setExploded(false);
            p.setScore(0);
        }
        session.setCurrentPotatoHolder(holder.getUsername());
        session.setTeamScore(0);
        session.setExplodedPlayerUsername(null);

        // Generate initial card
        generateNextCard(session);

        broadcastRoomState(session, "HOT_POTATO_STARTED");

        // Schedule 3-second countdown transition to PLAYING
        scheduler.schedule(() -> {
            HotPotatoSession current = activeRooms.get(roomId);
            if (current != null && "COUNTDOWN".equals(current.getStatus())) {
                current.setStatus("PLAYING");
                current.setLastActionTimestamp(System.currentTimeMillis());
                broadcastRoomState(current, "HOT_POTATO_STATE_UPDATE");
            }
        }, 3, TimeUnit.SECONDS);

        return session;
    }

    public HotPotatoSession submitAnswer(String username, String roomId, Long cardId, String selectedChoice) {
        HotPotatoSession session = getRoom(roomId);
        if (!"PLAYING".equals(session.getStatus())) {
            throw new IllegalStateException("Game is not currently active.");
        }

        if (!username.equals(session.getCurrentPotatoHolder())) {
            throw new IllegalStateException("You are not holding the potato!");
        }

        HotPotatoCardOption currentCard = session.getCurrentCard();
        if (currentCard == null) {
            generateNextCard(session);
            currentCard = session.getCurrentCard();
        }

        boolean isCorrect = selectedChoice != null && selectedChoice.trim().equalsIgnoreCase(currentCard.getCorrectOption().trim());

        if (isCorrect) {
            // Correct answer! Increase team score and pass potato
            session.setTeamScore(session.getTeamScore() + 10);
            session.getPlayers().stream()
                    .filter(p -> p.getUsername().equals(username))
                    .findFirst()
                    .ifPresent(p -> p.setScore(p.getScore() + 10));

            // Pass potato to another player if >1 player
            passPotato(session, username);
        } else {
            // Incorrect answer! Penalize team score (-5) and individual player score (-5)
            session.setTeamScore(Math.max(0, session.getTeamScore() - 5));
            session.getPlayers().stream()
                    .filter(p -> p.getUsername().equals(username))
                    .findFirst()
                    .ifPresent(p -> p.setScore(Math.max(0, p.getScore() - 5)));
        }

        // Generate next card
        generateNextCard(session);
        session.setLastActionTimestamp(System.currentTimeMillis());

        broadcastRoomState(session, "HOT_POTATO_STATE_UPDATE");
        return session;
    }

    private final Map<String, Map<String, Long>> roomHeartbeats = new ConcurrentHashMap<>();

    public void ping(String username, String roomId) {
        HotPotatoSession session = activeRooms.get(roomId);
        if (session != null) {
            roomHeartbeats.computeIfAbsent(roomId, k -> new ConcurrentHashMap<>()).put(username, System.currentTimeMillis());
        }
    }

    public HotPotatoSession leaveRoom(String username, String roomId) {
        HotPotatoSession session = activeRooms.get(roomId);
        if (session == null) return null;

        boolean wasActiveGame = "PLAYING".equals(session.getStatus()) || "COUNTDOWN".equals(session.getStatus());

        session.getPlayers().removeIf(p -> p.getUsername().equals(username));
        Map<String, Long> heartbeats = roomHeartbeats.get(roomId);
        if (heartbeats != null) {
            heartbeats.remove(username);
        }

        if (wasActiveGame || session.getPlayers().isEmpty()) {
            // Abort game and notify all remaining players that room closed due to disconnect
            abortSessionDueToDisconnect(session, username);
            return null;
        }

        // If host left in lobby, disband room and clear notifications for all invited friends
        if (username.equals(session.getHostUsername())) {
            disbandLobbyRoom(session, "The host has disbanded the game room.");
            return null;
        }

        broadcastRoomState(session, "HOT_POTATO_ROOM_UPDATED");
        return session;
    }

    private void disbandLobbyRoom(HotPotatoSession session, String reason) {
        session.setStatus("DISBANDED");
        Map<String, Object> disbandPayload = Map.of(
                "roomId", session.getRoomId(),
                "deckId", session.getDeckId(),
                "message", reason
        );

        Set<String> allTargetUsernames = new HashSet<>();
        for (HotPotatoPlayer p : session.getPlayers()) {
            allTargetUsernames.add(p.getUsername());
        }
        allTargetUsernames.addAll(session.getInvitedUsernames());

        for (String targetUser : allTargetUsernames) {
            notificationService.sendNotification(targetUser, "HOT_POTATO_ROOM_DISBANDED", disbandPayload);
        }

        activeRooms.remove(session.getRoomId());
        roomHeartbeats.remove(session.getRoomId());
        roomDeckCardsCache.remove(session.getRoomId());
        log.info("Hot Potato room '{}' disbanded by host.", session.getRoomId());
    }

    private void abortSessionDueToDisconnect(HotPotatoSession session, String departedUsername) {
        session.setStatus("ABORTED_DISCONNECT");
        Map<String, Object> disconnectPayload = Map.of(
                "roomId", session.getRoomId(),
                "deckId", session.getDeckId(),
                "departedUsername", departedUsername,
                "message", "The game was closed because connection with 1 or more players was dropped."
        );

        for (HotPotatoPlayer p : session.getPlayers()) {
            notificationService.sendNotification(p.getUsername(), "HOT_POTATO_DISCONNECTED", disconnectPayload);
        }

        activeRooms.remove(session.getRoomId());
        roomHeartbeats.remove(session.getRoomId());
        roomDeckCardsCache.remove(session.getRoomId());
        log.info("Hot Potato room '{}' aborted because player '{}' disconnected.", session.getRoomId(), departedUsername);
    }

    private void passPotato(HotPotatoSession session, String currentHolderUsername) {
        List<HotPotatoPlayer> available = session.getPlayers();
        if (available.size() == 1) {
            session.setCurrentPotatoHolder(available.get(0).getUsername());
            available.get(0).setHoldingPotato(true);
            return;
        }

        List<HotPotatoPlayer> others = available.stream()
                .filter(p -> !p.getUsername().equals(currentHolderUsername))
                .collect(Collectors.toList());

        Random rand = new Random();
        HotPotatoPlayer nextHolder = others.get(rand.nextInt(others.size()));

        for (HotPotatoPlayer p : available) {
            p.setHoldingPotato(p.getUsername().equals(nextHolder.getUsername()));
        }
        session.setCurrentPotatoHolder(nextHolder.getUsername());
    }

    private void generateNextCard(HotPotatoSession session) {
        List<Card> deckCards = roomDeckCardsCache.computeIfAbsent(
                session.getRoomId(),
                k -> cardRepository.findByDeckIdOrderByPositionAsc(session.getDeckId())
        );
        if (deckCards.isEmpty()) return;

        Random rand = new Random();
        Card targetCard = deckCards.get(rand.nextInt(deckCards.size()));

        String correct = targetCard.getBackText();
        Set<String> optionSet = new LinkedHashSet<>();
        optionSet.add(correct);

        // Fill with distractors from other cards in the deck
        List<String> distractors = deckCards.stream()
                .map(Card::getBackText)
                .filter(txt -> txt != null && !txt.equalsIgnoreCase(correct))
                .distinct()
                .collect(Collectors.toList());

        Collections.shuffle(distractors);
        for (String d : distractors) {
            if (optionSet.size() >= 4) break;
            optionSet.add(d);
        }

        // Fallback distractors if deck has fewer than 4 unique answers
        int dummyCount = 1;
        while (optionSet.size() < 4) {
            optionSet.add("Option " + (char)('A' + dummyCount++));
        }

        List<String> options = new ArrayList<>(optionSet);
        Collections.shuffle(options);

        HotPotatoCardOption option = new HotPotatoCardOption(targetCard.getId(), targetCard.getFrontText(), options, correct);
        session.setCurrentCard(option);
    }

    private void broadcastRoomState(HotPotatoSession session, String eventType) {
        for (HotPotatoPlayer p : session.getPlayers()) {
            notificationService.sendNotification(p.getUsername(), eventType, session);
        }
    }

    @Scheduled(fixedRate = 1000)
    public void tickGameTimers() {
        long now = System.currentTimeMillis();
        List<HotPotatoSession> copy = new ArrayList<>(activeRooms.values());

        for (HotPotatoSession session : copy) {
            String status = session.getStatus();
            if ("PLAYING".equals(status) || "COUNTDOWN".equals(status)) {
                Map<String, Long> heartbeats = roomHeartbeats.get(session.getRoomId());
                if (heartbeats != null) {
                    for (HotPotatoPlayer p : new ArrayList<>(session.getPlayers())) {
                        Long lastPing = heartbeats.get(p.getUsername());
                        if (lastPing != null && (now - lastPing) > 8000) {
                            abortSessionDueToDisconnect(session, p.getUsername());
                            break;
                        }
                    }
                }
            }

            if ("PLAYING".equals(session.getStatus())) {
                int nextRemaining = session.getRemainingSeconds() - 1;
                session.setRemainingSeconds(nextRemaining);

                if (nextRemaining <= 0) {
                    // Time's up! Explosion!
                    session.setStatus("ENDED");
                    session.setRemainingSeconds(0);
                    session.setExplodedPlayerUsername(session.getCurrentPotatoHolder());

                    for (HotPotatoPlayer p : session.getPlayers()) {
                        if (p.getUsername().equals(session.getCurrentPotatoHolder())) {
                            p.setExploded(true);
                        }
                    }

                    roomDeckCardsCache.remove(session.getRoomId());

                    log.info("Hot Potato room '{}' finished! Exploded player: '{}', Team score: {}",
                            session.getRoomId(), session.getCurrentPotatoHolder(), session.getTeamScore());

                    broadcastRoomState(session, "HOT_POTATO_GAME_OVER");
                } else if (nextRemaining % 5 == 0 || nextRemaining <= 10) {
                    // Sync tick periodically or during final countdown
                    broadcastRoomState(session, "HOT_POTATO_TICK");
                }
            }
        }
    }
}
