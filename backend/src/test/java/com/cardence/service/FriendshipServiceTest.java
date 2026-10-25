package com.cardence.service;

import com.cardence.dto.FriendResponse;
import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
import com.cardence.model.Friendship;
import com.cardence.model.FriendshipStatus;
import com.cardence.model.User;
import com.cardence.repository.CollectionShareRepository;
import com.cardence.repository.FriendshipRepository;
import com.cardence.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FriendshipServiceTest {

    @Mock
    private FriendshipRepository friendshipRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private CollectionShareRepository collectionShareRepository;

    private FriendshipService friendshipService;
    private User alice;
    private User bob;
    private User charlie;

    @BeforeEach
    void setUp() {
        friendshipService = new FriendshipService(
                friendshipRepository,
                userRepository,
                notificationService,
                collectionShareRepository
        );

        alice = new User("alice", "alice@example.com", "hash");
        alice.setId(1L);
        alice.setDisplayName("Alice");

        bob = new User("bob", "bob@example.com", "hash");
        bob.setId(2L);
        bob.setDisplayName("Bob");

        charlie = new User("charlie", "charlie@example.com", "hash");
        charlie.setId(3L);
    }

    @Test
    void getFriends_ReturnsBothRequesterAndReceiverMatches() {
        Friendship f1 = new Friendship(alice, bob, FriendshipStatus.ACCEPTED);
        f1.setId(10L);
        Friendship f2 = new Friendship(charlie, alice, FriendshipStatus.ACCEPTED);
        f2.setId(11L);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(friendshipRepository.findAllAcceptedFriendships(alice)).thenReturn(List.of(f1, f2));

        List<FriendResponse> friends = friendshipService.getFriends("alice");

        assertEquals(2, friends.size());
        assertEquals("bob", friends.get(0).username());
        assertEquals("charlie", friends.get(1).username());
    }

    @Test
    void getPendingRequests_ReturnsReceivedAndSent() {
        Friendship incoming = new Friendship(bob, alice, FriendshipStatus.PENDING);
        incoming.setId(10L);
        Friendship outgoing = new Friendship(alice, charlie, FriendshipStatus.PENDING);
        outgoing.setId(11L);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(friendshipRepository.findByReceiverAndStatus(alice, FriendshipStatus.PENDING)).thenReturn(List.of(incoming));
        when(friendshipRepository.findByRequesterAndStatus(alice, FriendshipStatus.PENDING)).thenReturn(List.of(outgoing));

        List<FriendResponse> pending = friendshipService.getPendingRequests("alice");

        assertEquals(2, pending.size());
        assertEquals("PENDING_RECEIVED", pending.get(0).status());
        assertEquals("PENDING_SENT", pending.get(1).status());
    }

    @Test
    void sendFriendRequest_NewExistingAndSelfRequest() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(userRepository.findById(1L)).thenReturn(Optional.of(alice));
        when(userRepository.findById(2L)).thenReturn(Optional.of(bob));

        // Self-request throws
        assertThrows(IllegalArgumentException.class, () -> friendshipService.sendFriendRequest("alice", 1L));

        // New friend request
        when(friendshipRepository.findRelation(alice, bob)).thenReturn(Optional.empty());
        FriendResponse newReq = friendshipService.sendFriendRequest("alice", 2L);
        assertEquals("PENDING_SENT", newReq.status());
        verify(friendshipRepository).save(any(Friendship.class));
        verify(notificationService).sendNotification(eq("bob"), eq("FRIEND_REQUEST_RECEIVED"), any(FriendResponse.class));

        // Existing relation returns existing status without saving again
        Friendship existing = new Friendship(bob, alice, FriendshipStatus.PENDING);
        existing.setId(99L);
        when(friendshipRepository.findRelation(alice, bob)).thenReturn(Optional.of(existing));
        FriendResponse existingRes = friendshipService.sendFriendRequest("alice", 2L);
        assertEquals("PENDING_RECEIVED", existingRes.status());
    }

    @Test
    void acceptFriendRequest_SuccessAndUnauthorizedReceiver() {
        Friendship pending = new Friendship(bob, alice, FriendshipStatus.PENDING);
        pending.setId(10L);

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(userRepository.findByUsername("charlie")).thenReturn(Optional.of(charlie));
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(pending));

        // Wrong receiver
        assertThrows(IllegalArgumentException.class, () -> friendshipService.acceptFriendRequest("charlie", 10L));

        // Correct receiver
        FriendResponse res = friendshipService.acceptFriendRequest("alice", 10L);
        assertEquals("ACCEPTED", res.status());
        assertEquals("bob", res.username());
        verify(notificationService).sendNotification(eq("bob"), eq("FRIEND_REQUEST_ACCEPTED"), any(FriendResponse.class));
    }

    @Test
    void deleteFriendship_RevokesCollectionSharesAndNotifies() {
        Friendship accepted = new Friendship(alice, bob, FriendshipStatus.ACCEPTED);
        accepted.setId(10L);

        Collection col = new Collection("Shared", "Desc", alice);
        CollectionShare share = new CollectionShare(col, bob, alice, "ACCEPTED");

        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(userRepository.findByUsername("charlie")).thenReturn(Optional.of(charlie));
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(accepted));

        // Unrelated user cannot delete
        assertThrows(IllegalArgumentException.class, () -> friendshipService.deleteFriendship("charlie", 10L));

        when(collectionShareRepository.findAllSharesBetweenUsers(alice, bob)).thenReturn(List.of(share));

        friendshipService.deleteFriendship("alice", 10L);

        verify(collectionShareRepository).deleteAll(List.of(share));
        verify(friendshipRepository).delete(accepted);
        verify(notificationService).sendNotification(eq("bob"), eq("FRIEND_RELATION_REMOVED"), anyMap());
    }

    @Test
    void searchUsers_HandlesEmptyQueryAndMapsStatuses() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));

        assertTrue(friendshipService.searchUsers("alice", "   ").isEmpty());

        when(userRepository.searchUsersByQuery(eq("%bo%"), any(Pageable.class)))
                .thenReturn(List.of(alice, bob, charlie));

        Friendship fBob = new Friendship(alice, bob, FriendshipStatus.ACCEPTED);
        fBob.setId(10L);
        when(friendshipRepository.findAllRelationsBetween(eq(alice), anyList()))
                .thenReturn(List.of(fBob));

        List<FriendResponse> results = friendshipService.searchUsers("alice", "bo", 10);

        assertEquals(2, results.size());
        assertEquals("ACCEPTED", results.get(0).status());
        assertEquals("NONE", results.get(1).status());
    }
}
