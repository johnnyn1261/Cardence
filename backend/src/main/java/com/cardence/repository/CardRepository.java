package com.cardence.repository;

import com.cardence.model.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findByDeckIdOrderByPositionAsc(Long deckId);
}

