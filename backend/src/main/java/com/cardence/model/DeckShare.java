package com.cardence.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "deck_shares", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"deck_id", "shared_with_id"})
})
public class DeckShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "deck_id", nullable = false)
    private Deck deck;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "shared_with_id", nullable = false)
    private User sharedWith;

    @Column(nullable = false, length = 20)
    private String permission = "VIEW";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public DeckShare() {}

    public DeckShare(Deck deck, User sharedWith, String permission) {
        this.deck = deck;
        this.sharedWith = sharedWith;
        this.permission = permission;
    }

    // Getters and setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Deck getDeck() { return deck; }
    public void setDeck(Deck deck) { this.deck = deck; }
    public User getSharedWith() { return sharedWith; }
    public void setSharedWith(User sharedWith) { this.sharedWith = sharedWith; }
    public String getPermission() { return permission; }
    public void setPermission(String permission) { this.permission = permission; }
    public Instant getCreatedAt() { return createdAt; }
}

