package com.cardence.dto;

import java.util.ArrayList;
import java.util.List;

public class HotPotatoSession {
    private String roomId;
    private Long deckId;
    private String deckTitle;
    private Long collectionId;
    private String collectionName;
    private String hostUsername;
    private int timerDurationSeconds; // 30, 60, 120, 300
    private int remainingSeconds;
    private String status; // "LOBBY", "COUNTDOWN", "PLAYING", "ENDED"
    private List<HotPotatoPlayer> players = new ArrayList<>();
    private String currentPotatoHolder;
    private HotPotatoCardOption currentCard;
    private int teamScore;
    private String explodedPlayerUsername;
    private long lastActionTimestamp;
    private java.util.Set<String> invitedUsernames = new java.util.HashSet<>();

    public HotPotatoSession() {}

    public HotPotatoSession(String roomId, Long deckId, String deckTitle, Long collectionId, String collectionName, String hostUsername) {
        this.roomId = roomId;
        this.deckId = deckId;
        this.deckTitle = deckTitle;
        this.collectionId = collectionId;
        this.collectionName = collectionName;
        this.hostUsername = hostUsername;
        this.timerDurationSeconds = 60; // default 60s
        this.remainingSeconds = 60;
        this.status = "LOBBY";
        this.teamScore = 0;
        this.lastActionTimestamp = System.currentTimeMillis();
    }

    public String getRoomId() { return roomId; }
    public void setRoomId(String roomId) { this.roomId = roomId; }

    public Long getDeckId() { return deckId; }
    public void setDeckId(Long deckId) { this.deckId = deckId; }

    public String getDeckTitle() { return deckTitle; }
    public void setDeckTitle(String deckTitle) { this.deckTitle = deckTitle; }

    public Long getCollectionId() { return collectionId; }
    public void setCollectionId(Long collectionId) { this.collectionId = collectionId; }

    public String getCollectionName() { return collectionName; }
    public void setCollectionName(String collectionName) { this.collectionName = collectionName; }

    public String getHostUsername() { return hostUsername; }
    public void setHostUsername(String hostUsername) { this.hostUsername = hostUsername; }

    public int getTimerDurationSeconds() { return timerDurationSeconds; }
    public void setTimerDurationSeconds(int timerDurationSeconds) {
        this.timerDurationSeconds = timerDurationSeconds;
        if ("LOBBY".equals(this.status)) {
            this.remainingSeconds = timerDurationSeconds;
        }
    }

    public int getRemainingSeconds() { return remainingSeconds; }
    public void setRemainingSeconds(int remainingSeconds) { this.remainingSeconds = remainingSeconds; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public List<HotPotatoPlayer> getPlayers() { return players; }
    public void setPlayers(List<HotPotatoPlayer> players) { this.players = players; }

    public String getCurrentPotatoHolder() { return currentPotatoHolder; }
    public void setCurrentPotatoHolder(String currentPotatoHolder) { this.currentPotatoHolder = currentPotatoHolder; }

    public HotPotatoCardOption getCurrentCard() { return currentCard; }
    public void setCurrentCard(HotPotatoCardOption currentCard) { this.currentCard = currentCard; }

    public int getTeamScore() { return teamScore; }
    public void setTeamScore(int teamScore) { this.teamScore = teamScore; }

    public String getExplodedPlayerUsername() { return explodedPlayerUsername; }
    public void setExplodedPlayerUsername(String explodedPlayerUsername) { this.explodedPlayerUsername = explodedPlayerUsername; }

    public long getLastActionTimestamp() { return lastActionTimestamp; }
    public void setLastActionTimestamp(long lastActionTimestamp) { this.lastActionTimestamp = lastActionTimestamp; }

    public java.util.Set<String> getInvitedUsernames() { return invitedUsernames; }
    public void setInvitedUsernames(java.util.Set<String> invitedUsernames) { this.invitedUsernames = invitedUsernames; }
}
