import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import cardenceLogo from '../assets/cardence.png';
import FriendsModal from './FriendsModal';
import { slugify } from '../utils/formatters';
import {
  SearchIcon,
  FolderIcon,
  DeckIcon,
  CardIcon,
  BellIcon,
  UsersIcon,
  SettingsIcon,
  LogOutIcon,
  ClockIcon,
  FlameIcon
} from './Icons';
import {
  updateTabBadge,
  requestNotificationPermission,
  sendDesktopNotification
} from '../utils/browserNotifications';

const getInitials = (name) => {
  return (name || 'U').charAt(0).toUpperCase();
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [notificationsDrawerOpen, setNotificationsDrawerOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [hasIncomingRequests, setHasIncomingRequests] = useState(false);
  const [incomingRequestsList, setIncomingRequestsList] = useState([]);
  const [pendingShares, setPendingShares] = useState([]);
  const [hasPendingShares, setHasPendingShares] = useState(false);
  const [dismissedNotifications, setDismissedNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem(`dismissed-notifications-${user?.username}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [collections, setCollections] = useState([]);
  const [decks, setDecks] = useState([]);
  const [globalCards, setGlobalCards] = useState([]);
  
  const dropdownRef = useRef(null);
  const searchRef = useRef(null);

  const [activityNotifications, setActivityNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem(`activity-notifications-${user?.username}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        const now = Date.now();
        return parsed.filter(item => (now - item.timestamp) < 24 * 60 * 60 * 1000);
      }
      return [];
    } catch {
      return [];
    }
  });

  const [hotPotatoInvites, setHotPotatoInvites] = useState([]);

  // Sync dismissed & activity notifications when user changes
  useEffect(() => {
    if (user) {
      try {
        const savedDismissed = localStorage.getItem(`dismissed-notifications-${user.username}`);
        setDismissedNotifications(savedDismissed ? JSON.parse(savedDismissed) : []);
      } catch {
        setDismissedNotifications([]);
      }
      try {
        const savedActivity = localStorage.getItem(`activity-notifications-${user.username}`);
        if (savedActivity) {
          const parsed = JSON.parse(savedActivity);
          const now = Date.now();
          setActivityNotifications(parsed.filter(item => (now - item.timestamp) < 24 * 60 * 60 * 1000));
        } else {
          setActivityNotifications([]);
        }
      } catch {
        setActivityNotifications([]);
      }
    } else {
      setDismissedNotifications([]);
      setActivityNotifications([]);
    }
  }, [user]);

  const checkPendingRequests = async () => {
    if (!user) return;
    try {
      const token = localStorage.getItem('token');
      const [friendsRes, sharesRes] = await Promise.all([
        fetch('/api/friends/pending', { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch('/api/collection-shares/pending', { headers: { 'Authorization': `Bearer ${token}` } })
      ]);

      if (friendsRes.ok) {
        const data = await friendsRes.json();
        const incoming = data.filter(p => p.status === 'PENDING_RECEIVED');
        setIncomingRequestsList(incoming);
        setHasIncomingRequests(incoming.length > 0);
      }

      if (sharesRes.ok) {
        const data = await sharesRes.json();
        setPendingShares(data);
        setHasPendingShares(data.length > 0);
      }
    } catch (err) {
      // Failed to fetch pending requests
    }
  };

  const handleAcceptShare = async (shareId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/collection-shares/${shareId}/accept`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to accept share');
      showToast('Collection share accepted!', 'success');
      checkPendingRequests();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeclineShare = async (shareId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/collection-shares/${shareId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to decline share');
      showToast('Collection share declined', 'info');
      checkPendingRequests();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDismissNotification = (friendshipId, e) => {
    if (e) e.stopPropagation();
    const updated = [...dismissedNotifications, friendshipId];
    setDismissedNotifications(updated);
    if (user) {
      localStorage.setItem(`dismissed-notifications-${user.username}`, JSON.stringify(updated));
    }
  };

  const handleDismissActivityItem = (id, e) => {
    if (e) e.stopPropagation();
    setActivityNotifications(prev => {
      const updated = prev.filter(item => item.id !== id);
      if (user) {
        localStorage.setItem(`activity-notifications-${user.username}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  const timeAgo = (timestamp) => {
    if (!timestamp) return 'just now';
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 45) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const handleActivityNotificationClick = (item) => {
    handleDismissActivityItem(item.id);
    setNotificationsDrawerOpen(false);

    if (item.targetType === 'CARD' && item.deckId) {
      navigate(`/decks/${item.deckId}`);
    } else if (item.collectionId) {
      navigate(`/collections/${item.collectionId}`);
    }
  };

  const activeNotifications = incomingRequestsList.filter(req => !dismissedNotifications.includes(req.friendshipId));
  const totalNotificationsCount = activeNotifications.length + pendingShares.length + activityNotifications.length + hotPotatoInvites.length;
  const hasActiveNotifications = totalNotificationsCount > 0;

  // Sync tab badge icon & document title with unread notifications count
  useEffect(() => {
    updateTabBadge(totalNotificationsCount);
  }, [totalNotificationsCount]);

  useEffect(() => {
    if (user) {
      requestNotificationPermission();
      checkPendingRequests();
    }
  }, [user]);

  // Real-time notification listener via Server-Sent Events (SSE)
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem('token');
    if (!token) return;

    const eventSource = new EventSource(`/api/notifications/subscribe?token=${encodeURIComponent(token)}`);

    eventSource.addEventListener('FRIEND_REQUEST_RECEIVED', (e) => {
      try {
        const data = JSON.parse(e.data);
        checkPendingRequests();
        const msg = `${data.displayName || data.username} sent you a friend request!`;
        showToast(msg, 'info');
        sendDesktopNotification('Cardence — New Friend Request', msg);
      } catch (err) {
        // Error handling FRIEND_REQUEST_RECEIVED
      }
    });

    eventSource.addEventListener('FRIEND_REQUEST_ACCEPTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        checkPendingRequests();
        const msg = `${data.displayName || data.username} accepted your friend request!`;
        showToast(msg, 'success');
        sendDesktopNotification('Cardence — Friend Request Accepted', msg);
      } catch (err) {
        // Error handling FRIEND_REQUEST_ACCEPTED
      }
    });

    eventSource.addEventListener('FRIEND_RELATION_REMOVED', () => {
      checkPendingRequests();
    });

    eventSource.addEventListener('COLLECTION_SHARE_RECEIVED', (e) => {
      try {
        const data = JSON.parse(e.data);
        checkPendingRequests();
        const msg = `${data.sharedByDisplayName || data.sharedByUsername} shared a collection "${data.collectionName}" with you!`;
        showToast(msg, 'info');
        sendDesktopNotification('Cardence — Collection Shared', msg);
      } catch (err) {
        // Error handling COLLECTION_SHARE_RECEIVED
      }
    });

    eventSource.addEventListener('COLLECTION_SHARE_ACCEPTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        const msg = `${data.sharedWithDisplayName || data.sharedWithUsername} accepted your shared collection "${data.collectionName}"!`;
        showToast(msg, 'success');
        sendDesktopNotification('Cardence — Share Accepted', msg);
        window.dispatchEvent(new CustomEvent('shared-collection-updated', { detail: data }));
      } catch (err) {
        // Error handling COLLECTION_SHARE_ACCEPTED
      }
    });

    eventSource.addEventListener('SHARED_COLLECTION_UPDATED', (e) => {
      try {
        const data = JSON.parse(e.data);
        const msg = `${data.actorDisplayName} ${data.action}`;
        showToast(msg, 'info');
        sendDesktopNotification(`Cardence — ${data.collectionName}`, msg);
        window.dispatchEvent(new CustomEvent('shared-collection-updated', { detail: data }));

        const newActivity = {
          id: Date.now() + Math.random(),
          collectionId: data.collectionId,
          collectionName: data.collectionName,
          deckId: data.deckId,
          deckTitle: data.deckTitle,
          cardFront: data.cardFront,
          targetType: data.targetType,
          action: data.action,
          actorDisplayName: data.actorDisplayName,
          timestamp: Date.now()
        };

        setActivityNotifications(prev => {
          const now = Date.now();
          const valid = [...prev.filter(item => (now - item.timestamp) < 24 * 60 * 60 * 1000), newActivity];
          if (user) {
            localStorage.setItem(`activity-notifications-${user.username}`, JSON.stringify(valid));
          }
          return valid;
        });
      } catch (err) {
        // Error handling SHARED_COLLECTION_UPDATED
      }
    });

    eventSource.addEventListener('HOT_POTATO_INVITE', (e) => {
      try {
        const data = JSON.parse(e.data);
        const msg = `${data.hostDisplayName || data.hostUsername} invited you to play Hot Potato in "${data.deckTitle}"!`;
        showToast(msg, 'info');
        sendDesktopNotification('🔥 Hot Potato Game Invite', msg);
        setHotPotatoInvites(prev => [...prev.filter(inv => inv.roomId !== data.roomId), data]);
      } catch (err) {
        // Error handling HOT_POTATO_INVITE
      }
    });

    const handleRoomSSE = (e) => {
      try {
        const data = JSON.parse(e.data);
        window.dispatchEvent(new CustomEvent('hot-potato-room-update', { detail: data }));
      } catch (err) {}
    };

    eventSource.addEventListener('HOT_POTATO_ROOM_UPDATED', handleRoomSSE);
    eventSource.addEventListener('HOT_POTATO_STARTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        window.dispatchEvent(new CustomEvent('hot-potato-started', { detail: data }));
        navigate(`/decks/${data.deckId}/study?mode=hotpotato&roomId=${data.roomId}`);
      } catch (err) {}
    });
    eventSource.addEventListener('HOT_POTATO_STATE_UPDATE', handleRoomSSE);
    eventSource.addEventListener('HOT_POTATO_TICK', handleRoomSSE);
    eventSource.addEventListener('HOT_POTATO_GAME_OVER', (e) => {
      try {
        const data = JSON.parse(e.data);
        window.dispatchEvent(new CustomEvent('hot-potato-game-over', { detail: data }));
      } catch (err) {}
    });
    eventSource.addEventListener('HOT_POTATO_DISCONNECTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        showToast('The game was closed because connection with 1 or more players was dropped.', 'warning');
        window.dispatchEvent(new CustomEvent('hot-potato-disconnected', { detail: data }));
        if (data.deckId) {
          navigate(`/decks/${data.deckId}`);
        }
      } catch (err) {}
    });
    eventSource.addEventListener('HOT_POTATO_ROOM_DISBANDED', (e) => {
      try {
        const data = JSON.parse(e.data);
        setHotPotatoInvites(prev => prev.filter(inv => inv.roomId !== data.roomId));
        window.dispatchEvent(new CustomEvent('hot-potato-room-disbanded', { detail: data }));
      } catch (err) {}
    });

    eventSource.onerror = (err) => {
      // SSE notification stream disconnected/error, retrying connection...
    };

    return () => {
      eventSource.close();
    };
  }, [user]);

  useEffect(() => {
    if (!friendsModalOpen && user) {
      checkPendingRequests();
    }
  }, [friendsModalOpen, user]);

  useEffect(() => {
    if (notificationsDrawerOpen && user) {
      checkPendingRequests();
    }
  }, [notificationsDrawerOpen, user]);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  const searchCardsLoadedForDecksRef = useRef('');

  // Fetch collections and decks for search index lazily when search is focused or on shared updates
  const loadSearchMetadata = async () => {
    if (!user) return;
    try {
      const [colsData, decksData] = await Promise.all([
        apiFetch('/collections'),
        apiFetch('/decks')
      ]);
      setCollections(colsData);
      setDecks(decksData);
    } catch (err) {
      // Failed to fetch search metadata
    }
  };

  useEffect(() => {
    if (!user) {
      setCollections([]);
      setDecks([]);
      setGlobalCards([]);
      searchCardsLoadedForDecksRef.current = '';
      return;
    }
    const handleSharedUpdate = () => {
      searchCardsLoadedForDecksRef.current = '';
      if (searchFocused) {
        loadSearchMetadata();
      }
    };
    window.addEventListener('shared-collection-updated', handleSharedUpdate);
    return () => window.removeEventListener('shared-collection-updated', handleSharedUpdate);
  }, [user, searchFocused]);

  useEffect(() => {
    if (user && searchFocused) {
      loadSearchMetadata();
    }
  }, [user, searchFocused]);

  // Pre-fetch all cards for global search only when user is actively using the search bar
  useEffect(() => {
    if (!searchFocused) return;
    if (decks.length > 0) {
      const decksSignature = decks.map(d => `${d.id}:${d.cardCount}:${d.updatedAt}`).join('|');
      if (searchCardsLoadedForDecksRef.current === decksSignature) return;
      searchCardsLoadedForDecksRef.current = decksSignature;

      const fetchAllCards = async () => {
        try {
          const promises = decks.map(d =>
            apiFetch(`/decks/${d.id}/cards`)
              .then(cardsList => cardsList.map(c => ({
                ...c,
                deckId: d.id,
                deckTitle: d.title
              })))
          );
          const results = await Promise.all(promises);
          setGlobalCards(results.flat());
        } catch (err) {
          // Error pre-loading cards for search
        }
      };
      fetchAllCards();
    } else {
      setGlobalCards([]);
    }
  }, [decks, searchFocused]);

  // Click outside listener for dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  // Click outside listener for search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    if (searchFocused) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [searchFocused]);

  const handleSearchItemClick = (type, item) => {
    setSearchQuery('');
    setSearchFocused(false);
    if (type === 'collection') {
      navigate(`/collections/${item.id}-${slugify(item.name)}`);
    } else if (type === 'deck') {
      navigate(`/decks/${item.id}-${slugify(item.title)}`);
    } else if (type === 'card') {
      navigate(`/decks/${item.deckId}-${slugify(item.deckTitle)}`);
    }
  };

  const handleGoHome = (e) => {
    if (e && (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) {
      return;
    }
    navigate('/dashboard');
  };

  // Search Filtering
  const filteredCollections = useMemo(() => {
    return searchQuery.trim() === '' ? [] : collections.filter(c =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery, collections]);

  const filteredDecks = useMemo(() => {
    return searchQuery.trim() === '' ? [] : decks.filter(d =>
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.description && d.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [searchQuery, decks]);

  const filteredCards = useMemo(() => {
    return searchQuery.trim() === '' ? [] : globalCards.filter(c =>
      c.frontText.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.backText.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery, globalCards]);

  const hasSearchResults = filteredCollections.length > 0 || filteredDecks.length > 0 || filteredCards.length > 0;

  return (
    <nav className="navbar">
      <Link to="/dashboard" className="navbar__brand" onClick={handleGoHome}>
        <img src={cardenceLogo} alt="Cardence Logo" className="navbar__logo" />
      </Link>

      {/* Global Search Bar */}
      <div className="navbar__search-container" ref={searchRef}>
        <div className="navbar__search-bar">
          <span className="navbar__search-icon"><SearchIcon size={16} /></span>
          <input
            type="text"
            placeholder="Search collections, decks, or cards..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
          />
          {searchQuery && (
            <button
              type="button"
              className="navbar__search-clear"
              onClick={() => setSearchQuery('')}
            >
              ×
            </button>
          )}
        </div>

        {searchFocused && searchQuery.trim() !== '' && (
          <div className="search-dropdown">
            {filteredCollections.length > 0 && (
              <div className="search-dropdown__section">
                <div className="search-dropdown__section-header">Collections</div>
                {filteredCollections.map(c => (
                  <div
                    key={c.id}
                    className="search-dropdown__item"
                    onClick={() => handleSearchItemClick('collection', c)}
                  >
                    <span className="search-dropdown__item-icon"><FolderIcon size={16} /></span>
                    <span className="search-dropdown__item-text">{c.name}</span>
                  </div>
                ))}
              </div>
            )}

            {filteredDecks.length > 0 && (
              <div className="search-dropdown__section">
                <div className="search-dropdown__section-header">Decks</div>
                {filteredDecks.map(d => (
                  <div
                    key={d.id}
                    className="search-dropdown__item"
                    onClick={() => handleSearchItemClick('deck', d)}
                  >
                    <span className="search-dropdown__item-icon"><DeckIcon size={16} /></span>
                    <div className="search-dropdown__item-details">
                      <span className="search-dropdown__item-text">{d.title}</span>
                      {d.description && <span className="search-dropdown__item-subtext">{d.description}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {filteredCards.length > 0 && (
              <div className="search-dropdown__section">
                <div className="search-dropdown__section-header">Cards</div>
                {filteredCards.map(c => (
                  <div
                    key={c.id}
                    className="search-dropdown__item"
                    onClick={() => handleSearchItemClick('card', c)}
                  >
                    <span className="search-dropdown__item-icon"><CardIcon size={16} /></span>
                    <div className="search-dropdown__item-details">
                      <span className="search-dropdown__item-text">{c.frontText}</span>
                      <span className="search-dropdown__item-subtext">Answer: {c.backText} &bull; in <strong>{c.deckTitle}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!hasSearchResults && (
              <div className="search-dropdown__no-results">
                No matches found for "{searchQuery}"
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Menu Area */}
      <div className="navbar__user-container" ref={dropdownRef}>
        <div
          className="navbar__user-trigger"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter') setDropdownOpen(!dropdownOpen); }}
        >
          <div className="navbar__user-info">
            <div className="navbar__user-name">{user?.displayName || user?.username}</div>
            <div className="navbar__user-email">{user?.email}</div>
          </div>
          <div className="navbar__avatar" style={user?.avatar && !avatarError && (user.avatar.startsWith('http://') || user.avatar.startsWith('https://') || user.avatar.startsWith('/')) ? { padding: 0 } : {}}>
            {user?.avatar && !avatarError ? (
              (user.avatar.startsWith('http://') || user.avatar.startsWith('https://') || user.avatar.startsWith('/')) ? (
                <img src={user.avatar} alt="Avatar" onError={() => setAvatarError(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'var(--radius-full)' }} />
              ) : (
                <span style={{ fontSize: 'var(--font-md)', lineHeight: 1 }}>{user.avatar}</span>
              )
            ) : (
              getInitials(user?.displayName || user?.username)
            )}
            {hasActiveNotifications && <span className="navbar__avatar-badge" />}
          </div>
        </div>

        {/* Dropdown Menu */}
        {dropdownOpen && (
          <div className="navbar__dropdown">
            <div className="dropdown__header">
              <strong>{user?.displayName || user?.username}</strong>
              <span>{user?.email}</span>
            </div>
            <div className="dropdown__divider"></div>
            <button
              className="dropdown__item"
              onClick={() => {
                setDropdownOpen(false);
                setNotificationsDrawerOpen(true);
              }}
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <BellIcon size={16} /> Notifications
              </div>
              {hasActiveNotifications && <span className="dropdown__badge-dot" />}
            </button>
            <button
              className="dropdown__item"
              onClick={() => {
                setDropdownOpen(false);
                setFriendsModalOpen(true);
              }}
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <UsersIcon size={16} /> Friends
              </div>
              {hasIncomingRequests && <span className="dropdown__badge-dot" />}
            </button>
            <button
              className="dropdown__item"
              onClick={() => {
                setDropdownOpen(false);
                // Navigate to /settings
                navigate('/settings');
              }}
            >
              <SettingsIcon size={16} /> Settings
            </button>
            <button
              className="dropdown__item dropdown__item--logout"
              onClick={() => {
                setDropdownOpen(false);
                logout();
              }}
            >
              <LogOutIcon size={16} /> Sign Out
            </button>
          </div>
        )}
      </div>
      {friendsModalOpen && <FriendsModal onClose={() => setFriendsModalOpen(false)} />}

      {/* Notifications Drawer Backdrop */}
      {notificationsDrawerOpen && (
        <div className="notifications-drawer-overlay" onClick={() => setNotificationsDrawerOpen(false)} />
      )}
      {/* Notifications Drawer */}
      <div className={`notifications-drawer ${notificationsDrawerOpen ? 'notifications-drawer--open' : ''}`}>
        <div className="notifications-drawer__header">
          <h3 className="notifications-drawer__title">Notifications</h3>
          <button className="notifications-drawer__close" onClick={() => setNotificationsDrawerOpen(false)}>×</button>
        </div>
        <div className="notifications-drawer__content">
          {activeNotifications.length === 0 && pendingShares.length === 0 && activityNotifications.length === 0 && hotPotatoInvites.length === 0 ? (
            <div className="notification-empty">No notifications!</div>
          ) : (
            <>
              {hotPotatoInvites.map(invite => (
                <div key={invite.roomId} className="notification-card" style={{ cursor: 'default', borderLeft: '4px solid #ef4444', position: 'relative' }}>
                  <button
                    type="button"
                    className="notification-card__close"
                    onClick={() => setHotPotatoInvites(prev => prev.filter(i => i.roomId !== invite.roomId))}
                    title="Dismiss invitation"
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-tertiary)',
                      fontSize: '1.2rem',
                      cursor: 'pointer',
                      lineHeight: 1,
                      padding: '2px 6px'
                    }}
                  >
                    ×
                  </button>
                  <div className="notification-card__text" style={{ marginBottom: 'var(--space-2)', paddingRight: '20px', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                    <FlameIcon size={16} style={{ color: '#ef4444', marginTop: '2px' }} />
                    <span><strong>{invite.hostDisplayName || invite.hostUsername}</strong> invited you to play Hot Potato in <strong>"{invite.deckTitle}"</strong></span>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button
                      type="button"
                      className="btn-accent"
                      style={{ padding: 'var(--space-1) var(--space-3)', fontSize: 'var(--font-xs)', backgroundColor: '#ef4444' }}
                      onClick={async () => {
                        try {
                          const session = await apiFetch(`/hot-potato/${invite.roomId}/join`, { method: 'POST' });
                          setHotPotatoInvites(prev => prev.filter(i => i.roomId !== invite.roomId));
                          setNotificationsDrawerOpen(false);
                          navigate(`/decks/${invite.deckId}`);
                          setTimeout(() => {
                            window.dispatchEvent(new CustomEvent('hot-potato-join-lobby', { detail: session }));
                          }, 150);
                        } catch (err) {
                          if (err.message && err.message.toLowerCase().includes('full')) {
                            showToast('Unable to join room because it is already full (maximum 4 players).', 'warning');
                          } else {
                            showToast('Unable to join room: ' + err.message, 'warning');
                          }
                        }
                      }}
                    >
                      Join Game
                    </button>
                  </div>
                </div>
              ))}
              {pendingShares.map(share => (
                <div key={share.shareId} className="notification-card" style={{ cursor: 'default' }}>
                  <div className="notification-card__text" style={{ marginBottom: 'var(--space-2)' }}>
                    <strong>{share.sharedByDisplayName || share.sharedByUsername}</strong> shared a collection <strong>"{share.collectionName}"</strong> with you
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                    <button
                      type="button"
                      className="btn-accent"
                      style={{ padding: 'var(--space-1) var(--space-3)', fontSize: 'var(--font-xs)', backgroundColor: '#10b981' }}
                      onClick={() => handleAcceptShare(share.shareId)}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: 'var(--space-1) var(--space-3)', fontSize: 'var(--font-xs)' }}
                      onClick={() => handleDeclineShare(share.shareId)}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
              
              {activityNotifications.map(item => (
                <div
                  key={item.id}
                  className="notification-card"
                  onClick={() => handleActivityNotificationClick(item)}
                  style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '4px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', width: '100%' }}>
                    <div className="notification-card__text" style={{ flex: 1, paddingRight: 'var(--space-2)' }}>
                      <strong>{item.actorDisplayName}</strong> {item.action}
                    </div>
                    <button
                      type="button"
                      className="notification-card__close"
                      onClick={(e) => handleDismissActivityItem(item.id, e)}
                      title="Dismiss notification"
                    >
                      ×
                    </button>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><ClockIcon size={12} /> {timeAgo(item.timestamp)}</span>
                    <span>&bull;</span>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>Click to view &rarr;</span>
                  </div>
                </div>
              ))}

              {activeNotifications.map(notification => (
                <div
                  key={notification.friendshipId}
                  className="notification-card"
                  onClick={() => {
                    handleDismissNotification(notification.friendshipId);
                    setNotificationsDrawerOpen(false);
                    setFriendsModalOpen(true);
                  }}
                >
                  <div className="notification-card__text">
                    <strong>{notification.displayName}</strong> has sent you a friend request
                  </div>
                  <button
                    type="button"
                    className="notification-card__close"
                    onClick={(e) => handleDismissNotification(notification.friendshipId, e)}
                    title="Dismiss notification"
                  >
                    ×
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
