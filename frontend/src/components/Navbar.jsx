import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
  const navigate = useNavigate();
  const location = useLocation();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [notificationsDrawerOpen, setNotificationsDrawerOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [hasIncomingRequests, setHasIncomingRequests] = useState(false);
  const [incomingRequestsList, setIncomingRequestsList] = useState([]);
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

  // Sync dismissed notifications when user changes
  useEffect(() => {
    if (user) {
      try {
        const saved = localStorage.getItem(`dismissed-notifications-${user.username}`);
        setDismissedNotifications(saved ? JSON.parse(saved) : []);
      } catch {
        setDismissedNotifications([]);
      }
    } else {
      setDismissedNotifications([]);
    }
  }, [user]);

  const checkPendingRequests = async () => {
    if (!user) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/friends/pending', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const incoming = data.filter(p => p.status === 'PENDING_RECEIVED');
        setIncomingRequestsList(incoming);
        setHasIncomingRequests(incoming.length > 0);
      }
    } catch (err) {
      console.error('Failed to fetch pending requests:', err);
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

  const activeNotifications = incomingRequestsList.filter(req => !dismissedNotifications.includes(req.friendshipId));
  const hasActiveNotifications = activeNotifications.length > 0;

  useEffect(() => {
    checkPendingRequests();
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
          {activeNotifications.length === 0 ? (
            <div className="notification-empty">No notifications!</div>
          ) : (
            activeNotifications.map(notification => (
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
            ))
          )}
        </div>
      </div>
    </nav>
  );
}
