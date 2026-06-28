package com.cardence.repository;

import com.cardence.model.DeckShare;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DeckShareRepository extends JpaRepository<DeckShare, Long> {
    List<DeckShare> findByDeckId(Long deckId);
    List<DeckShare> findBySharedWithId(Long userId);
    Optional<DeckShare> findByDeckIdAndSharedWithId(Long deckId, Long userId);
}

