import { useState, useEffect } from 'react';
import { useToast } from '../context/ToastContext';

export default function FriendsModal({ onClose }) {
  const { showToast } = useToast();

  const [friends, setFriends] = useState([]);
  const [pending, setPending] = useState([]);
  const [avatarErrors, setAvatarErrors] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState(null);
  const showConfirm = (message, confirmText = 'Unfriend') => new Promise((resolve) => {
    setConfirmDialog({
      message,
      confirmText,
      onConfirm: () => { setConfirmDialog(null); resolve(true); },
      onCancel: () => { setConfirmDialog(null); resolve(false); },
    });
  });

  useEffect(() => {
    fetchFriendsData();
  }, []);

  const fetchFriendsData = async () => {
    setLoading(true);
    setAvatarErrors({});
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [friendsRes, pendingRes] = await Promise.all([
        fetch('/api/friends', { headers }),
        fetch('/api/friends/pending', { headers })
      ]);

      if (!friendsRes.ok || !pendingRes.ok) {
        throw new Error('Failed to load friends data');
      }

      const friendsData = await friendsRes.json();
      const pendingData = await pendingRes.json();

      setFriends(friendsData);
      setPending(pendingData);
    } catch (err) {
      showToast(err.message || 'Error loading friends data', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Live debounced search effect
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearched(false);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`/api/friends/search-users?query=${encodeURIComponent(searchQuery)}`, {
          headers: { 'Authorization': `Bearer ${token}` },
          signal: controller.signal
        });

        if (!res.ok) {
          throw new Error('Failed to search users');
        }

        const data = await res.json();
        setSearchResults(data);
        setSearched(true);
      } catch (err) {
        if (err.name !== 'AbortError') {
          showToast(err.message, 'error');
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSendRequest = async (userId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/friends/request/${userId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to send friend request');
      }

      const newRequestData = await res.json();
      showToast('Friend request sent!', 'success');

      // Optimistic local state updates
      setPending(prev => {
        const exists = prev.some(p => p.friendshipId === newRequestData.friendshipId);
        return exists ? prev : [...prev, newRequestData];
      });

      setSearchResults(prev => prev.map(item => {
        if (item.userId === userId) {
          return { ...item, status: 'PENDING_SENT', friendshipId: newRequestData.friendshipId };
        }
        return item;
      }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAcceptRequest = async (friendshipId, userId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/friends/accept/${friendshipId}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        throw new Error('Failed to accept request');
      }

      const acceptedData = await res.json();
      showToast('Friend request accepted!', 'success');

      // Optimistic local state updates
      setPending(prev => prev.filter(p => p.friendshipId !== friendshipId));
      setFriends(prev => {
        const exists = prev.some(f => f.friendshipId === friendshipId);
        return exists ? prev : [...prev, acceptedData];
      });

      if (userId) {
        setSearchResults(prev => prev.map(item => {
          if (item.userId === userId) {
            return { ...item, status: 'ACCEPTED', friendshipId };
          }
          return item;
        }));
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteRelation = async (friendshipId, userId, successMsg) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/friends/${friendshipId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        throw new Error('Failed to update relationship');
      }

      showToast(successMsg || 'Relationship updated', 'success');

      // Optimistic local state updates
      setFriends(prev => prev.filter(f => f.friendshipId !== friendshipId));
      setPending(prev => prev.filter(p => p.friendshipId !== friendshipId));

      if (userId) {
        setSearchResults(prev => prev.map(item => {
          if (item.userId === userId) {
            return { ...item, status: 'NONE', friendshipId: null };
          }
          return item;
        }));
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const isUrl = (str) => {
    if (!str) return false;
    return str.startsWith('http://') || str.startsWith('https://') || str.startsWith('/');
  };

  const renderAvatar = (userItem) => {
    const avatarVal = userItem.avatar;
    const nameVal = userItem.displayName || userItem.username || 'U';
    const initials = nameVal.charAt(0).toUpperCase();
    const hasError = avatarErrors[userItem.userId] || avatarErrors[userItem.friendshipId];

    if (avatarVal && isUrl(avatarVal) && !hasError) {
      return (
        <img 
          src={avatarVal} 
          alt={nameVal} 
          onError={() => setAvatarErrors(prev => ({ ...prev, [userItem.userId || userItem.friendshipId]: true }))} 
          className="friend-item__avatar-img" 
        />
      );
    } else if (avatarVal && !hasError) {
      return <span style={{ fontSize: 'var(--font-sm)', lineHeight: 1 }}>{avatarVal}</span>;
    }
    return initials;
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '550px' }}>
        <div className="modal-card__header">
          <h3>👥 Friends</h3>
          <button type="button" className="modal-card__close" onClick={onClose}>×</button>
        </div>

        <div className="modal-form" style={{ gap: 'var(--space-4)' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-6)' }}>
              <span className="spinner" />
            </div>
          ) : (
            <>
              {/* All Friends Section */}
              <div className="friends-section">
                <div className="friends-section__title">All Friends ({friends.length})</div>
                {friends.length === 0 ? (
                  <div className="friends-empty-msg">No friends yet</div>
                ) : (
                  <div className="friends-list">
                    {friends.map(f => (
                      <div key={f.friendshipId} className="friend-item">
                        <div className="friend-item__info">
                          <div className="friend-item__avatar" style={f.avatar && isUrl(f.avatar) && !avatarErrors[f.userId || f.friendshipId] ? { overflow: 'hidden', padding: 0 } : {}}>
                            {renderAvatar(f)}
                          </div>
                          <div className="friend-item__details">
                            <span className="friend-item__name">{f.displayName}</span>
                            <span className="friend-item__sub">@{f.username} &bull; {f.email}</span>
                          </div>
                        </div>
                        <div className="friend-item__actions">
                          <button
                            type="button"
                            className="btn-friend-action btn-friend-action--danger"
                            onClick={async () => {
                              const confirmed = await showConfirm(`Are you sure you want to unfriend ${f.displayName}?`, 'Unfriend');
                              if (confirmed) {
                                handleDeleteRelation(f.friendshipId, f.userId, 'Friend removed');
                              }
                            }}
                            title="Unfriend"
                          >
                            Unfriend
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending Friends Section */}
              {pending.length > 0 && (
                <div className="friends-section">
                  <div className="friends-section__title">Pending Requests ({pending.length})</div>
                  <div className="friends-list">
                    {pending.map(p => (
                      <div key={p.friendshipId} className="friend-item">
                        <div className="friend-item__info">
                          <div className="friend-item__avatar" style={p.avatar && isUrl(p.avatar) && !avatarErrors[p.userId || p.friendshipId] ? { overflow: 'hidden', padding: 0 } : {}}>
                            {renderAvatar(p)}
                          </div>
                          <div className="friend-item__details">
                            <span className="friend-item__name">{p.displayName}</span>
                            <span className="friend-item__sub">
                              @{p.username} &bull; {p.status === 'PENDING_SENT' ? 'Outgoing Request' : 'Incoming Request'}
                            </span>
                          </div>
                        </div>
                        <div className="friend-item__actions">
                          {p.status === 'PENDING_RECEIVED' ? (
                            <>
                              <button
                                type="button"
                                className="btn-friend-action btn-friend-action--success"
                                onClick={() => handleAcceptRequest(p.friendshipId, p.userId)}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn-friend-action btn-friend-action--danger"
                                onClick={() => handleDeleteRelation(p.friendshipId, p.userId, 'Request declined')}
                              >
                                Decline
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--danger"
                              onClick={() => handleDeleteRelation(p.friendshipId, p.userId, 'Request cancelled')}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search Users Section */}
              <div className="friends-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                <div className="friends-section__title">Find Users</div>
                <form onSubmit={(e) => e.preventDefault()} className="friend-search-box">
                  <div className="friend-search-container">
                    <input
                      type="text"
                      placeholder="Search by username..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="friend-search-clear"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchResults([]);
                          setSearched(false);
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  {searching && (
                    <div style={{ display: 'flex', alignItems: 'center', padding: '0 var(--space-2)' }}>
                      <span className="spinner" style={{ width: '16px', height: '16px' }} />
                    </div>
                  )}
                </form>

                {searchResults.length > 0 && (
                  <div className="friends-list" style={{ maxHeight: '180px' }}>
                    {searchResults.map(u => (
                      <div key={u.userId} className="friend-item">
                        <div className="friend-item__info">
                          <div className="friend-item__avatar" style={u.avatar && isUrl(u.avatar) && !avatarErrors[u.userId || u.friendshipId] ? { overflow: 'hidden', padding: 0 } : {}}>
                            {renderAvatar(u)}
                          </div>
                          <div className="friend-item__details">
                            <span className="friend-item__name">{u.displayName}</span>
                            <span className="friend-item__sub">@{u.username} &bull; {u.email}</span>
                          </div>
                        </div>
                        <div className="friend-item__actions">
                          {u.status === 'NONE' && (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--primary"
                              onClick={() => handleSendRequest(u.userId)}
                            >
                              ➕ Add Friend
                            </button>
                          )}
                          {u.status === 'PENDING_SENT' && (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--disabled"
                              disabled
                            >
                              Requested
                            </button>
                          )}
                          {u.status === 'PENDING_RECEIVED' && (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--success"
                              onClick={() => handleAcceptRequest(u.friendshipId, u.userId)}
                            >
                              Approve
                            </button>
                          )}
                          {u.status === 'ACCEPTED' && (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--disabled"
                              style={{ color: '#10b981' }}
                              disabled
                            >
                              ✓ Friends
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                 {searched && searchResults.length === 0 && !searching && (
                  <div className="friends-empty-msg" style={{ marginTop: 'var(--space-2)' }}>No users found matching "{searchQuery}"</div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Custom Confirm Dialog */}
      {confirmDialog && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onClick={confirmDialog.onCancel}>
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-dialog__header">
              <h3 className="confirm-dialog__title" id="confirm-title">Are you sure?</h3>
              <p className="confirm-dialog__message">{confirmDialog.message}</p>
            </div>
            <div className="confirm-dialog__actions">
              <button className="confirm-dialog__cancel" type="button" onClick={confirmDialog.onCancel}>Cancel</button>
              <button className="confirm-dialog__confirm" type="button" onClick={confirmDialog.onConfirm}>
                {confirmDialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
