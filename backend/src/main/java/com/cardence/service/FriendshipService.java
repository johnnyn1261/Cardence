package com.cardence.service;

import com.cardence.dto.FriendResponse;
import com.cardence.model.Friendship;
import com.cardence.model.FriendshipStatus;
import com.cardence.model.User;
import com.cardence.repository.FriendshipRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Transactional
public class FriendshipService {

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;

    public FriendshipService(FriendshipRepository friendshipRepository, UserRepository userRepository) {
        this.friendshipRepository = friendshipRepository;
        this.userRepository = userRepository;
    }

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

        return new FriendResponse(
                friendship.getId(),
                receiver.getId(),
                receiver.getUsername(),
                receiver.getDisplayName() != null ? receiver.getDisplayName() : receiver.getUsername(),
                receiver.getEmail(),
                receiver.getAvatar() != null ? receiver.getAvatar() : "",
                "PENDING_SENT"
        );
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
        return new FriendResponse(
                friendship.getId(),
                friend.getId(),
                friend.getUsername(),
                friend.getDisplayName() != null ? friend.getDisplayName() : friend.getUsername(),
                friend.getEmail(),
                friend.getAvatar() != null ? friend.getAvatar() : "",
                "ACCEPTED"
        );
    }

    public void deleteFriendship(String username, Long friendshipId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Friendship friendship = friendshipRepository.findById(friendshipId)
                .orElseThrow(() -> new IllegalArgumentException("Friendship not found"));

        if (!friendship.getRequester().equals(user) && !friendship.getReceiver().equals(user)) {
            throw new IllegalArgumentException("You are not part of this friendship relation");
        }

        friendshipRepository.delete(friendship);
    }

    public List<FriendResponse> searchUsers(String currentUsername, String query) {
        User currentUser = userRepository.findByUsername(currentUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (query == null || query.trim().isEmpty()) {
            return new ArrayList<>();
        }

        String q = "%" + query.toLowerCase().trim() + "%";
        List<User> matchedUsers = userRepository.searchUsersByQuery(q);

        return matchedUsers.stream()
                .filter(u -> !u.equals(currentUser))
                .map(u -> {
                    Optional<Friendship> relation = friendshipRepository.findRelation(currentUser, u);
                    String status = "NONE";
                    Long friendshipId = null;
                    if (relation.isPresent()) {
                         Friendship f = relation.get();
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
