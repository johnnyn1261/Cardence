package com.cardence.repository;

import com.cardence.model.Friendship;
import com.cardence.model.FriendshipStatus;
import com.cardence.model.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FriendshipRepository extends JpaRepository<Friendship, Long> {

    @Query("SELECT f FROM Friendship f JOIN FETCH f.requester JOIN FETCH f.receiver WHERE (f.requester = :user1 AND f.receiver = :user2) OR (f.requester = :user2 AND f.receiver = :user1)")
    Optional<Friendship> findRelation(@Param("user1") User user1, @Param("user2") User user2);

    @Query("SELECT f FROM Friendship f JOIN FETCH f.requester JOIN FETCH f.receiver WHERE f.status = 'ACCEPTED' AND (f.requester = :user OR f.receiver = :user)")
    List<Friendship> findAllAcceptedFriendships(@Param("user") User user);

    @EntityGraph(attributePaths = {"requester", "receiver"})
    List<Friendship> findByReceiverAndStatus(User receiver, FriendshipStatus status);

    @EntityGraph(attributePaths = {"requester", "receiver"})
    List<Friendship> findByRequesterAndStatus(User requester, FriendshipStatus status);

    @Query("SELECT f FROM Friendship f JOIN FETCH f.requester JOIN FETCH f.receiver WHERE (f.requester = :currentUser AND f.receiver IN :targetUsers) OR (f.receiver = :currentUser AND f.requester IN :targetUsers)")
    List<Friendship> findAllRelationsBetween(@Param("currentUser") User currentUser, @Param("targetUsers") List<User> targetUsers);
}
