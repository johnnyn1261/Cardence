package com.cardence.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "study_logs")
public class StudyLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "card_id", nullable = false)
    private Card card;

    @Column(name = "studied_at", nullable = false)
    private Instant studiedAt = Instant.now();

    public StudyLog() {}

    public StudyLog(User user, Card card) {
        this.user = user;
        this.card = card;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Card getCard() { return card; }
    public void setCard(Card card) { this.card = card; }
    public Instant getStudiedAt() { return studiedAt; }
    public void setStudiedAt(Instant studiedAt) { this.studiedAt = studiedAt; }
}
