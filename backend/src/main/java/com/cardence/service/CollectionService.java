package com.cardence.service;

import com.cardence.dto.CollectionRequest;
import com.cardence.dto.CollectionResponse;
import com.cardence.dto.CollectionShareResponse;
import com.cardence.dto.DeckResponse;
import com.cardence.model.Collection;
import com.cardence.model.CollectionShare;
import com.cardence.model.Deck;
import com.cardence.model.User;
import com.cardence.repository.CollectionRepository;
import com.cardence.repository.CollectionShareRepository;
import com.cardence.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
public class CollectionService {

    private final CollectionRepository collectionRepository;
    private final UserRepository userRepository;
    private final CollectionShareRepository collectionShareRepository;
    private final NotificationService notificationService;

    public CollectionService(CollectionRepository collectionRepository, UserRepository userRepository,
                             CollectionShareRepository collectionShareRepository, NotificationService notificationService) {
        this.collectionRepository = collectionRepository;
        this.userRepository = userRepository;
        this.collectionShareRepository = collectionShareRepository;
        this.notificationService = notificationService;
    }

    private boolean hasAccess(User user, Collection collection) {
        if (collection.getOwner().getId().equals(user.getId())) {
            return true;
        }
        return collectionShareRepository.existsByCollectionAndSharedWithAndStatus(collection, user, "ACCEPTED");
    }

    public List<CollectionResponse> getUserCollections(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        
        List<Collection> owned = collectionRepository.findByOwnerId(user.getId());
        List<Collection> shared = collectionShareRepository.findBySharedWithAndStatus(user, "ACCEPTED")
                .stream().map(CollectionShare::getCollection).collect(Collectors.toList());
        
        List<Collection> allCollections = new ArrayList<>(owned);
        allCollections.addAll(shared);
        
        return allCollections.stream()
                .distinct()
                .map(c -> mapToResponse(c, user))
                .collect(Collectors.toList());
    }

    public CollectionResponse createCollection(String username, CollectionRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = new Collection(request.name(), request.description(), user);
        Collection saved = collectionRepository.save(collection);
        return mapToResponse(saved, user);
    }

    public CollectionResponse updateCollection(String username, Long collectionId, CollectionRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!hasAccess(user, collection)) {
            throw new IllegalStateException("You do not have access to this collection");
        }

        collection.setName(request.name());
        collection.setDescription(request.description());

        Collection saved = collectionRepository.save(collection);
        
        notifyCollaborators(saved, user, "SHARED_COLLECTION_UPDATED", Map.of(
                "collectionId", saved.getId(),
                "collectionName", saved.getName(),
                "action", "edited collection \"" + saved.getName() + "\"",
                "actorDisplayName", user.getDisplayName() != null ? user.getDisplayName() : user.getUsername()
        ));

        return mapToResponse(saved, user);
    }

    public void deleteCollection(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not own this collection");
        }

        for (Deck deck : collection.getDecks()) {
            deck.setCollection(null);
        }

        collectionRepository.delete(collection);
    }

    public List<DeckResponse> getDecksInCollection(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!hasAccess(user, collection)) {
            throw new IllegalStateException("Access denied to this collection");
        }

        return collection.getDecks().stream()
                .map(this::mapDeckToResponse)
                .collect(Collectors.toList());
    }

    public CollectionResponse toggleFavorite(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!hasAccess(user, collection)) {
            throw new IllegalStateException("You do not have access to this collection");
        }

        collection.setFavorite(!collection.isFavorite());
        Collection saved = collectionRepository.save(collection);
        return mapToResponse(saved, user);
    }

    public CollectionShareResponse shareCollection(String ownerUsername, Long collectionId, Long friendUserId) {
        User owner = userRepository.findByUsername(ownerUsername)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        User friend = userRepository.findById(friendUserId)
                .orElseThrow(() -> new IllegalArgumentException("Friend user not found"));
        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!collection.getOwner().getId().equals(owner.getId())) {
            throw new IllegalStateException("Only the owner can share this collection");
        }
        
        if (collectionShareRepository.findByCollectionAndSharedWith(collection, friend).isPresent()) {
            throw new IllegalStateException("Collection is already shared with this user");
        }

        CollectionShare share = new CollectionShare(collection, friend, owner, "PENDING");
        CollectionShare savedShare = collectionShareRepository.save(share);

        notificationService.sendNotification(friend.getUsername(), "COLLECTION_SHARE_RECEIVED", Map.of(
                "shareId", savedShare.getId(),
                "collectionId", collection.getId(),
                "collectionName", collection.getName(),
                "sharedByUsername", owner.getUsername(),
                "sharedByDisplayName", owner.getDisplayName()
        ));

        return mapShareToResponse(savedShare);
    }

    public CollectionShareResponse acceptShare(String username, Long shareId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        CollectionShare share = collectionShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Share not found"));

        if (!share.getSharedWith().getId().equals(user.getId())) {
            throw new IllegalStateException("You are not the recipient of this share");
        }

        share.setStatus("ACCEPTED");
        CollectionShare savedShare = collectionShareRepository.save(share);

        notificationService.sendNotification(share.getSharedBy().getUsername(), "COLLECTION_SHARE_ACCEPTED", Map.of(
                "shareId", savedShare.getId(),
                "collectionId", share.getCollection().getId(),
                "collectionName", share.getCollection().getName(),
                "sharedWithUsername", user.getUsername(),
                "sharedWithDisplayName", user.getDisplayName()
        ));

        return mapShareToResponse(savedShare);
    }

    public void removeShare(String username, Long shareId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        CollectionShare share = collectionShareRepository.findById(shareId)
                .orElseThrow(() -> new IllegalArgumentException("Share not found"));

        if (!share.getSharedWith().getId().equals(user.getId()) &&
            !share.getCollection().getOwner().getId().equals(user.getId())) {
            throw new IllegalStateException("You do not have permission to remove this share");
        }

        collectionShareRepository.delete(share);
    }

    public List<CollectionShareResponse> getCollaborators(String username, Long collectionId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        Collection collection = collectionRepository.findById(collectionId)
                .orElseThrow(() -> new IllegalArgumentException("Collection not found"));

        if (!hasAccess(user, collection)) {
            throw new IllegalStateException("Access denied to this collection");
        }

        return collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED")
                .stream().map(this::mapShareToResponse).collect(Collectors.toList());
    }

    public List<CollectionShareResponse> getPendingShares(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return collectionShareRepository.findBySharedWithAndStatus(user, "PENDING")
                .stream().map(this::mapShareToResponse).collect(Collectors.toList());
    }

    public void notifyCollaborators(Collection collection, User actor, String eventType, Object data) {
        List<CollectionShare> acceptedShares = collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED");
        for (CollectionShare share : acceptedShares) {
            if (!share.getSharedWith().getId().equals(actor.getId())) {
                notificationService.sendNotification(share.getSharedWith().getUsername(), eventType, data);
            }
        }
        if (!collection.getOwner().getId().equals(actor.getId())) {
            notificationService.sendNotification(collection.getOwner().getUsername(), eventType, data);
        }
    }

    private CollectionResponse mapToResponse(Collection collection, User currentUser) {
        boolean isOwner = collection.getOwner().getId().equals(currentUser.getId());
        List<CollectionShare> acceptedShares = collectionShareRepository.findByCollectionAndStatus(collection, "ACCEPTED");
        boolean isShared = !acceptedShares.isEmpty();
        int collaboratorCount = acceptedShares.size();

        return new CollectionResponse(
                collection.getId(),
                collection.getName(),
                collection.getDescription(),
                collection.getDecks() != null ? collection.getDecks().size() : 0,
                collection.isFavorite(),
                collection.getCreatedAt(),
                collection.getUpdatedAt(),
                collection.getOwner().getUsername(),
                collection.getOwner().getDisplayName(),
                isOwner,
                isShared,
                collaboratorCount
        );
    }

    private CollectionShareResponse mapShareToResponse(CollectionShare share) {
        return new CollectionShareResponse(
                share.getId(),
                share.getCollection().getId(),
                share.getCollection().getName(),
                share.getSharedBy().getId(),
                share.getSharedBy().getUsername(),
                share.getSharedBy().getDisplayName(),
                share.getSharedWith().getId(),
                share.getSharedWith().getUsername(),
                share.getSharedWith().getDisplayName(),
                share.getSharedWith().getAvatar(),
                share.getStatus(),
                share.getCreatedAt()
        );
    }

    private DeckResponse mapDeckToResponse(Deck deck) {
        return new DeckResponse(
                deck.getId(),
                deck.getTitle(),
                deck.getDescription(),
                deck.isPublic(),
                deck.getOwner().getUsername(),
                deck.getCards() != null ? deck.getCards().size() : 0,
                deck.getCollection() != null ? deck.getCollection().getId() : null,
                deck.getCollection() != null ? deck.getCollection().getName() : null,
                deck.isFavorite(),
                deck.getCreatedAt(),
                deck.getUpdatedAt()
        );
    }
}
