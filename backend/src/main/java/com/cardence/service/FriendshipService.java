package com.cardence.service;

import com.cardence.dto.FriendResponse;
import com.cardence.model.Friendship;
import com.cardence.model.FriendshipStatus;
import com.cardence.model.User;
import com.cardence.repository.FriendshipRepository;
import com.cardence.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import com.cardence.model.CollectionShare;
import com.cardence.repository.CollectionShareRepository;

@Service
@Transactional
public class FriendshipService {

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final CollectionShareRepository collectionShareRepository;

    public FriendshipService(FriendshipRepository friendshipRepository,
                             UserRepository userRepository,
                             NotificationService notificationService,
                             CollectionShareRepository collectionShareRepository) {
        this.friendshipRepository = friendshipRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.collectionShareRepository = collectionShareRepository;
    }

    @Transactional(readOnly = true)
    public List<FriendResponse> getFriends(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        return friendshipRepository.findAllAcceptedFriendships(user).stream()
                .map(f -> {
                    User friend = f.getRequester().equals(user) ? f.getReceiver() : f.getRequester();
                    return new FriendResponse(
                            f.getId(),
                            friend.getId(),
                            friend.getUsername(),
                            friend.getDisplayName() != null ? friend.getDisplayName() : friend.getUsername(),
                            friend.getEmail(),
                            friend.getAvatar() != null ? friend.getAvatar() : "",
                            "ACCEPTED"
                    );
                })
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<FriendResponse> getPendingRequests(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        List<FriendResponse> list = new ArrayList<>();

        // Incoming requests
        friendshipRepository.findByReceiverAndStatus(user, FriendshipStatus.PENDING).forEach(f -> {
            User requester = f.getRequester();
            list.add(new FriendResponse(
                    f.getId(),
                    requester.getId(),
                    requester.getUsername(),
                    requester.getDisplayName() != null ? requester.getDisplayName() : requester.getUsername(),
                    requester.getEmail(),
                    requester.getAvatar() != null ? requester.getAvatar() : "",
                    "PENDING_RECEIVED"
            ));
        });

        // Outgoing requests
        friendshipRepository.findByRequesterAndStatus(user, FriendshipStatus.PENDING).forEach(f -> {
            User receiver = f.getReceiver();
            list.add(new FriendResponse(
                    f.getId(),
                    receiver.getId(),
                    receiver.getUsername(),
                    receiver.getDisplayName() != null ? receiver.getDisplayName() : receiver.getUsername(),
                    receiver.getEmail(),
                    receiver.getAvatar() != null ? receiver.getAvatar() : "",
                    "PENDING_SENT"
            ));
        });

        return list;
    }

    public FriendResponse sendFriendRequest(String requesterUsername, Long receiverId) {
        User requester = userRepository.findByUsername(requesterUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        User receiver = userRepository.findById(receiverId)
                .orElseThrow(() -> new IllegalArgumentException("Receiver not found"));

        if (requester.equals(receiver)) {
            throw new IllegalArgumentException("You cannot send a friend request to yourself");
        }

        Optional<Friendship> existing = friendshipRepository.findRelation(requester, receiver);
        if (existing.isPresent()) {
            Friendship f = existing.get();
            String statusStr = f.getStatus() == FriendshipStatus.ACCEPTED ? "ACCEPTED" : 
                              (f.getRequester().equals(requester) ? "PENDING_SENT" : "PENDING_RECEIVED");
            return new FriendResponse(
                    f.getId(),
                    receiver.getId(),
                    receiver.getUsername(),
                    receiver.getDisplayName() != null ? receiver.getDisplayName() : receiver.getUsername(),
                    receiver.getEmail(),
                    receiver.getAvatar() != null ? receiver.getAvatar() : "",
                    statusStr
            );
        }

        Friendship friendship = new Friendship(requester, receiver, FriendshipStatus.PENDING);
        friendshipRepository.save(friendship);

        FriendResponse response = new FriendResponse(
                friendship.getId(),
                receiver.getId(),
                receiver.getUsername(),
                receiver.getDisplayName() != null ? receiver.getDisplayName() : receiver.getUsername(),
                receiver.getEmail(),
                receiver.getAvatar() != null ? receiver.getAvatar() : "",
                "PENDING_SENT"
        );

        // Real-time notification to receiver
        FriendResponse notificationForReceiver = new FriendResponse(
                friendship.getId(),
                requester.getId(),
                requester.getUsername(),
                requester.getDisplayName() != null ? requester.getDisplayName() : requester.getUsername(),
                requester.getEmail(),
                requester.getAvatar() != null ? requester.getAvatar() : "",
                "PENDING_RECEIVED"
        );
        notificationService.sendNotification(receiver.getUsername(), "FRIEND_REQUEST_RECEIVED", notificationForReceiver);

        return response;
    }

    public FriendResponse acceptFriendRequest(String receiverUsername, Long friendshipId) {
        User receiver = userRepository.findByUsername(receiverUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Friendship friendship = friendshipRepository.findById(friendshipId)
                .orElseThrow(() -> new IllegalArgumentException("Friend request not found"));

        if (!friendship.getReceiver().equals(receiver)) {
            throw new IllegalArgumentException("You cannot accept a request meant for someone else");
        }

        friendship.setStatus(FriendshipStatus.ACCEPTED);
        friendshipRepository.save(friendship);

        User friend = friendship.getRequester();
        FriendResponse response = new FriendResponse(
                friendship.getId(),
                friend.getId(),
                friend.getUsername(),
                friend.getDisplayName() != null ? friend.getDisplayName() : friend.getUsername(),
                friend.getEmail(),
                friend.getAvatar() != null ? friend.getAvatar() : "",
                "ACCEPTED"
        );

        // Real-time notification to requester
        FriendResponse notificationForRequester = new FriendResponse(
                friendship.getId(),
                receiver.getId(),
                receiver.getUsername(),
                receiver.getDisplayName() != null ? receiver.getDisplayName() : receiver.getUsername(),
                receiver.getEmail(),
                receiver.getAvatar() != null ? receiver.getAvatar() : "",
                "ACCEPTED"
        );
        notificationService.sendNotification(friend.getUsername(), "FRIEND_REQUEST_ACCEPTED", notificationForRequester);

        return response;
    }

    public void deleteFriendship(String username, Long friendshipId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Friendship friendship = friendshipRepository.findById(friendshipId)
                .orElseThrow(() -> new IllegalArgumentException("Friendship not found"));

        if (!friendship.getRequester().equals(user) && !friendship.getReceiver().equals(user)) {
            throw new IllegalArgumentException("You are not part of this friendship relation");
        }

        User otherUser = friendship.getRequester().equals(user) ? friendship.getReceiver() : friendship.getRequester();
        
        // Revoke all collection shares between these two users (both pending & accepted)
        List<CollectionShare> shares = collectionShareRepository.findAllSharesBetweenUsers(user, otherUser);
        if (!shares.isEmpty()) {
            collectionShareRepository.deleteAll(shares);
            notificationService.sendNotification(user.getUsername(), "SHARED_COLLECTION_UPDATED", Map.of(
                    "action", "Friendship ended, shared collections revoked",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
            notificationService.sendNotification(otherUser.getUsername(), "SHARED_COLLECTION_UPDATED", Map.of(
                    "action", "Friendship ended, shared collections revoked",
                    "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
            ));
        }

        friendshipRepository.delete(friendship);

        // Real-time notification to other user
        notificationService.sendNotification(otherUser.getUsername(), "FRIEND_RELATION_REMOVED", Map.of("friendshipId", friendshipId));
    }

    @Transactional(readOnly = true)
    public List<FriendResponse> searchUsers(String currentUsername, String query) {
        return searchUsers(currentUsername, query, 20);
    }

    @Transactional(readOnly = true)
    public List<FriendResponse> searchUsers(String currentUsername, String query, int limit) {
        User currentUser = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (query == null || query.trim().isEmpty()) {
            return new ArrayList<>();
        }

        int maxLimit = limit > 0 && limit <= 50 ? limit : 20;
        String q = "%" + query.toLowerCase().trim() + "%";
        List<User> matchedUsers = userRepository.searchUsersByQuery(q, PageRequest.of(0, maxLimit))
                .stream()
                .filter(u -> !u.equals(currentUser))
                .collect(Collectors.toList());

        if (matchedUsers.isEmpty()) {
            return new ArrayList<>();
        }

        // Batch fetch all relations between currentUser and matchedUsers in 1 single query
        List<Friendship> relations = friendshipRepository.findAllRelationsBetween(currentUser, matchedUsers);
        Map<Long, Friendship> relationMap = new HashMap<>();
        for (Friendship f : relations) {
            Long otherUserId = f.getRequester().equals(currentUser) ? f.getReceiver().getId() : f.getRequester().getId();
            relationMap.put(otherUserId, f);
        }

        return matchedUsers.stream()
                .map(u -> {
                    Friendship f = relationMap.get(u.getId());
                    String status = "NONE";
                    Long friendshipId = null;
                    if (f != null) {
                         friendshipId = f.getId();
                         if (f.getStatus() == FriendshipStatus.ACCEPTED) {
                             status = "ACCEPTED";
                         } else {
                             status = f.getRequester().equals(currentUser) ? "PENDING_SENT" : "PENDING_RECEIVED";
                         }
                    }

                    return new FriendResponse(
                            friendshipId,
                            u.getId(),
                            u.getUsername(),
                            u.getDisplayName() != null ? u.getDisplayName() : u.getUsername(),
                            u.getEmail(),
                            u.getAvatar() != null ? u.getAvatar() : "",
                            status
                    );
                })
                .collect(Collectors.toList());
    }
}
