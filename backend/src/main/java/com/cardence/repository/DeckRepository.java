package com.cardence.repository;

import com.cardence.model.Deck;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface DeckRepository extends JpaRepository<Deck, Long> {
    List<Deck> findByOwnerId(Long ownerId);
    List<Deck> findByIsPublicTrue();

    @Query("SELECT d FROM Deck d JOIN DeckShare ds ON ds.deck = d WHERE ds.sharedWith.id = :userId")
    List<Deck> findDecksSharedWithUser(Long userId);

    @Query("SELECT d FROM Deck d JOIN CollectionShare cs ON cs.collection = d.collection WHERE cs.sharedWith.id = :userId AND cs.status = 'ACCEPTED'")
    List<Deck> findDecksInSharedCollections(@org.springframework.data.repository.query.Param("userId") Long userId);
}

