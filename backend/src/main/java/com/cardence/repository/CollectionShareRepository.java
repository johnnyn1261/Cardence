package com.cardence.repository;

import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
import com.cardence.model.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CollectionShareRepository extends JpaRepository<CollectionShare, Long> {
    @EntityGraph(attributePaths = {"collection", "collection.owner", "sharedBy", "sharedWith"})
    List<CollectionShare> findBySharedWithAndStatus(User sharedWith, String status);

    @EntityGraph(attributePaths = {"collection", "collection.owner", "sharedBy", "sharedWith"})
    List<CollectionShare> findByCollectionAndStatus(Collection collection, String status);

    @EntityGraph(attributePaths = {"collection", "sharedBy", "sharedWith"})
    List<CollectionShare> findByCollection(Collection collection);

    Optional<CollectionShare> findByCollectionAndSharedWith(Collection collection, User sharedWith);
    boolean existsByCollectionAndSharedWithAndStatus(Collection collection, User sharedWith, String status);

    @Query("SELECT cs FROM CollectionShare cs JOIN FETCH cs.collection JOIN FETCH cs.sharedBy JOIN FETCH cs.sharedWith WHERE (cs.sharedBy = :userA AND cs.sharedWith = :userB) OR (cs.sharedBy = :userB AND cs.sharedWith = :userA)")
    List<CollectionShare> findAllSharesBetweenUsers(@Param("userA") User userA, @Param("userB") User userB);

    @Query("SELECT cs.collection.id, COUNT(cs.id) FROM CollectionShare cs WHERE cs.collection.id IN :collectionIds AND cs.status = :status GROUP BY cs.collection.id")
    List<Object[]> countSharesByCollectionIdsAndStatus(@Param("collectionIds") java.util.Collection<Long> collectionIds, @Param("status") String status);
}
