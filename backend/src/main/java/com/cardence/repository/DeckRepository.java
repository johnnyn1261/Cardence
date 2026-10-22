package com.cardence.repository;

import com.cardence.model.Deck;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;

public interface DeckRepository extends JpaRepository<Deck, Long> {
    @EntityGraph(attributePaths = {"owner", "collection"})
    List<Deck> findByOwnerId(Long ownerId);

    @EntityGraph(attributePaths = {"owner", "collection"})
    List<Deck> findByIsPublicTrue();

    @EntityGraph(attributePaths = {"owner", "collection"})
    List<Deck> findByCollectionId(Long collectionId);

    @Query("SELECT d FROM Deck d JOIN FETCH d.owner LEFT JOIN FETCH d.collection JOIN CollectionShare cs ON cs.collection = d.collection WHERE cs.sharedWith.id = :userId AND cs.status = 'ACCEPTED'")
    List<Deck> findDecksInSharedCollections(@Param("userId") Long userId);

    @Query("SELECT d.collection.id, COUNT(d.id) FROM Deck d WHERE d.collection.id IN :collectionIds GROUP BY d.collection.id")
    List<Object[]> countDecksByCollectionIds(@Param("collectionIds") Collection<Long> collectionIds);

    long countByCollectionId(Long collectionId);
}
