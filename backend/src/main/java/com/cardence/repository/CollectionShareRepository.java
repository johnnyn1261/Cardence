package com.cardence.repository;

import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
import com.cardence.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CollectionShareRepository extends JpaRepository<CollectionShare, Long> {
    List<CollectionShare> findBySharedWithAndStatus(User sharedWith, String status);
    List<CollectionShare> findByCollectionAndStatus(Collection collection, String status);
    List<CollectionShare> findByCollection(Collection collection);
    Optional<CollectionShare> findByCollectionAndSharedWith(Collection collection, User sharedWith);
    boolean existsByCollectionAndSharedWithAndStatus(Collection collection, User sharedWith, String status);

    @org.springframework.data.jpa.repository.Query("SELECT cs FROM CollectionShare cs WHERE (cs.sharedBy = :userA AND cs.sharedWith = :userB) OR (cs.sharedBy = :userB AND cs.sharedWith = :userA)")
    List<CollectionShare> findAllSharesBetweenUsers(@org.springframework.data.repository.query.Param("userA") User userA, @org.springframework.data.repository.query.Param("userB") User userB);
}
