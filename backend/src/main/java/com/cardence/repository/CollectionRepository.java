package com.cardence.repository;

import com.cardence.model.Collection;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CollectionRepository extends JpaRepository<Collection, Long> {
    @EntityGraph(attributePaths = {"owner"})
    List<Collection> findByOwnerId(Long ownerId);
}
