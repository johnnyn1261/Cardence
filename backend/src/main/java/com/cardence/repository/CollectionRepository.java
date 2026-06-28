package com.cardence.repository;

import com.cardence.model.Collection;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CollectionRepository extends JpaRepository<Collection, Long> {
    List<Collection> findByOwnerId(Long ownerId);
}
