import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import cardenceLogo from '../assets/cardence.png';
import FriendsModal from './FriendsModal';

const slugify = (text) => {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')       // Replace spaces with -
    .replace(/[^\w\-]+/g, '')   // Remove all non-word chars
    .replace(/\-\-+/g, '-');    // Replace multiple - with single -
};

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
      console.error('Failed to fetch pending requests:', err);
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

  const handleDismissActivityGroup = (collectionId, e) => {
    if (e) e.stopPropagation();
    setActivityNotifications(prev => {
      const updated = prev.filter(item => item.collectionId !== collectionId);
      if (user) {
        localStorage.setItem(`activity-notifications-${user.username}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  const activeNotifications = incomingRequestsList.filter(req => !dismissedNotifications.includes(req.friendshipId));
  
  // Group activity notifications by collectionId
  const groupedActivityNotifications = Object.values(
    activityNotifications.reduce((acc, item) => {
      if (!acc[item.collectionId]) {
        acc[item.collectionId] = {
          collectionId: item.collectionId,
          collectionName: item.collectionName,
          items: []
        };
      }
      acc[item.collectionId].items.push(item);
      return acc;
    }, {})
  );

  const hasActiveNotifications = activeNotifications.length > 0 || pendingShares.length > 0 || activityNotifications.length > 0;

  useEffect(() => {
    checkPendingRequests();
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
        showToast(`${data.displayName || data.username} sent you a friend request!`, 'info');
      } catch (err) {
        console.error('Error handling FRIEND_REQUEST_RECEIVED:', err);
      }
    });

    eventSource.addEventListener('FRIEND_REQUEST_ACCEPTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        checkPendingRequests();
        showToast(`${data.displayName || data.username} accepted your friend request!`, 'success');
      } catch (err) {
        console.error('Error handling FRIEND_REQUEST_ACCEPTED:', err);
      }
    });

    eventSource.addEventListener('FRIEND_RELATION_REMOVED', () => {
      checkPendingRequests();
    });

    eventSource.addEventListener('COLLECTION_SHARE_RECEIVED', (e) => {
      try {
        const data = JSON.parse(e.data);
        checkPendingRequests();
        showToast(`${data.sharedByDisplayName || data.sharedByUsername} shared a collection "${data.collectionName}" with you!`, 'info');
      } catch (err) {
        console.error('Error handling COLLECTION_SHARE_RECEIVED:', err);
      }
    });

    eventSource.addEventListener('COLLECTION_SHARE_ACCEPTED', (e) => {
      try {
        const data = JSON.parse(e.data);
        showToast(`${data.sharedWithDisplayName || data.sharedWithUsername} accepted your shared collection "${data.collectionName}"!`, 'success');
        window.dispatchEvent(new CustomEvent('shared-collection-updated', { detail: data }));
      } catch (err) {
        console.error('Error handling COLLECTION_SHARE_ACCEPTED:', err);
      }
    });

    eventSource.addEventListener('SHARED_COLLECTION_UPDATED', (e) => {
      try {
        const data = JSON.parse(e.data);
        showToast(`${data.actorDisplayName} made changes to "${data.collectionName}": ${data.action}`, 'info');
        window.dispatchEvent(new CustomEvent('shared-collection-updated', { detail: data }));

        const newActivity = {
          id: Date.now() + Math.random(),
          collectionId: data.collectionId,
          collectionName: data.collectionName,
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
        console.error('Error handling SHARED_COLLECTION_UPDATED:', err);
      }
    });

    eventSource.onerror = (err) => {
      console.warn('SSE notification stream disconnected/error, retrying connection...', err);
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

  // Fetch collections and decks for search index on mount
  useEffect(() => {
    if (user) {
      apiFetch('/collections')
        .then(data => setCollections(data))
        .catch(err => console.error('Failed to fetch collections for search:', err));

      apiFetch('/decks')
        .then(data => setDecks(data))
        .catch(err => console.error('Failed to fetch decks for search:', err));
    }
  }, [user, location.pathname]); // refetch when user or path changes to keep search data updated

  // Pre-fetch all cards for global search when decks are loaded
  useEffect(() => {
    if (decks.length > 0) {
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
          console.error("Error pre-loading cards for search:", err);
        }
      };
      fetchAllCards();
    } else {
      setGlobalCards([]);
    }
  }, [decks]);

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
  const filteredCollections = searchQuery.trim() === '' ? [] : collections.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredDecks = searchQuery.trim() === '' ? [] : decks.filter(d =>
    d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.description && d.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredCards = searchQuery.trim() === '' ? [] : globalCards.filter(c =>
    c.frontText.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.backText.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const hasSearchResults = filteredCollections.length > 0 || filteredDecks.length > 0 || filteredCards.length > 0;

  return (
    <nav className="navbar">
      <Link to="/dashboard" className="navbar__brand" onClick={handleGoHome}>
        <img src={cardenceLogo} alt="Cardence Logo" className="navbar__logo" />
      </Link>

      {/* Global Search Bar */}
      <div className="navbar__search-container" ref={searchRef}>
        <div className="navbar__search-bar">
          <span className="navbar__search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search for a collection, deck, card, etc..."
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
                    <span className="search-dropdown__item-icon">📁</span>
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
                    <span className="search-dropdown__item-icon">🃏</span>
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
                    <span className="search-dropdown__item-icon">🎴</span>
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
                🔔 Notifications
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
                👥 Friends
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
              ⚙️ Settings
            </button>
            <button
              className="dropdown__item dropdown__item--logout"
              onClick={() => {
                setDropdownOpen(false);
                logout();
              }}
            >
              🚪 Sign Out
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
          {activeNotifications.length === 0 && pendingShares.length === 0 && groupedActivityNotifications.length === 0 ? (
            <div className="notification-empty">No notifications!</div>
          ) : (
            <>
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
              
              {groupedActivityNotifications.map(group => {
                const count = group.items.length;
                const latestItem = group.items[group.items.length - 1];
                return (
                  <div key={group.collectionId} className="notification-card" style={{ cursor: 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div className="notification-card__text" style={{ flex: 1, paddingRight: 'var(--space-2)' }}>
                      {count === 1 ? (
                        <>
                          <strong>{latestItem.actorDisplayName}</strong> made changes to <strong>"{group.collectionName}"</strong>: {latestItem.action}
                        </>
                      ) : (
                        <>
                          <strong>{count} updates</strong> to <strong>"{group.collectionName}"</strong> (latest by {latestItem.actorDisplayName})
                        </>
                      )}
                    </div>
                    {count > 1 && (
                      <span className="notification-card__badge" style={{
                        backgroundColor: 'var(--accent-primary, #6cbbaf)',
                        color: '#121212',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        borderRadius: '9999px',
                        padding: '2px 7px',
                        marginRight: 'var(--space-2)',
                        flexShrink: 0
                      }}>
                        {count}
                      </span>
                    )}
                    <button
                      type="button"
                      className="notification-card__close"
                      onClick={(e) => handleDismissActivityGroup(group.collectionId, e)}
                      title="Dismiss notification"
                    >
                      ×
                    </button>
                  </div>
                );
              })}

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
