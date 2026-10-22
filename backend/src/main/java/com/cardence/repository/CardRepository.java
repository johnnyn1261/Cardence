package com.cardence.repository;

import com.cardence.model.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;

public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findByDeckIdOrderByPositionAsc(Long deckId);

    long countByDeckId(Long deckId);

    @Query("SELECT c.deck.id, COUNT(c.id) FROM Card c WHERE c.deck.id IN :deckIds GROUP BY c.deck.id")
    List<Object[]> countCardsByDeckIds(@Param("deckIds") Collection<Long> deckIds);
}
