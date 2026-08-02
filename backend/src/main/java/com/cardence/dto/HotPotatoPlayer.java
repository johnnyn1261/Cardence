package com.cardence.dto;

public class HotPotatoPlayer {
    private String username;
    private String displayName;
    private String avatar;
    private boolean isHost;
    private boolean isHoldingPotato;
    private boolean isExploded;
    private int score;

    public HotPotatoPlayer() {}

    public HotPotatoPlayer(String username, String displayName, String avatar, boolean isHost) {
        this.username = username;
        this.displayName = displayName;
        this.avatar = avatar;
        this.isHost = isHost;
        this.isHoldingPotato = false;
        this.isExploded = false;
        this.score = 0;
    }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }

    public boolean isHost() { return isHost; }
    public void setHost(boolean host) { isHost = host; }

    public boolean isHoldingPotato() { return isHoldingPotato; }
    public void setHoldingPotato(boolean holdingPotato) { isHoldingPotato = holdingPotato; }

    public boolean isExploded() { return isExploded; }
    public void setExploded(boolean exploded) { isExploded = exploded; }

    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
}
