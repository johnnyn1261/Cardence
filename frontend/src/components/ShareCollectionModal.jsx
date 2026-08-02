import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';

export default function ShareCollectionModal({ collection, isOwner, onClose }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [collaborators, setCollaborators] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [avatarErrors, setAvatarErrors] = useState({});

  const [confirmDialog, setConfirmDialog] = useState(null);
  const showConfirm = (message, confirmText = 'Confirm') => new Promise((resolve) => {
    setConfirmDialog({
      message,
      confirmText,
      onConfirm: () => { setConfirmDialog(null); resolve(true); },
      onCancel: () => { setConfirmDialog(null); resolve(false); },
    });
  });

  useEffect(() => {
    fetchData();
  }, [collection.id]);

  const fetchData = async () => {
    setLoading(true);
    setAvatarErrors({});
    try {
      const [collabRes, friendsRes] = await Promise.all([
        apiFetch(`/collections/${collection.id}/collaborators`),
        apiFetch(`/friends`)
      ]);
      setCollaborators(collabRes);
      setFriends(friendsRes);
    } catch (err) {
      showToast(err.message || 'Error loading share data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async (friendUserId) => {
    try {
      await apiFetch(`/collections/${collection.id}/share/${friendUserId}`, {
        method: 'POST'
      });
      showToast('Collection shared successfully!', 'success');
      fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to share collection', 'error');
    }
  };

  const handleRemove = async (shareId, name) => {
    const confirmed = await showConfirm(`Are you sure you want to remove ${name} from this collection?`, 'Remove');
    if (!confirmed) return;
    try {
      await apiFetch(`/collection-shares/${shareId}`, { method: 'DELETE' });
      showToast('Collaborator removed', 'success');
      fetchData();
    } catch (err) {
      showToast(err.message || 'Failed to remove collaborator', 'error');
    }
  };

  const handleLeave = async () => {
    const confirmed = await showConfirm(`Are you sure you want to leave this collection? You will lose access.`, 'Leave');
    if (!confirmed) return;
    try {
      const myShare = collaborators.find(c => c.sharedWithUsername === user.username);
      if (!myShare) throw new Error('Share ID not found');
      
      await apiFetch(`/collection-shares/${myShare.shareId}`, { method: 'DELETE' });
      showToast('You left the collection', 'success');
      onClose(); // which also triggers a refresh in Dashboard
    } catch (err) {
      showToast(err.message || 'Failed to leave collection', 'error');
    }
  };

  const isUrl = (str) => {
    if (!str) return false;
    return str.startsWith('http://') || str.startsWith('https://') || str.startsWith('/');
  };

  const renderAvatar = (item, isCollab = false) => {
    const avatarVal = isCollab ? item.sharedWithAvatar : item.avatar;
    const nameVal = (isCollab ? item.sharedWithDisplayName : item.displayName) || (isCollab ? item.sharedWithUsername : item.username) || 'U';
    const idVal = isCollab ? item.shareId : item.userId;
    const initials = nameVal.charAt(0).toUpperCase();
    const hasError = avatarErrors[idVal];

    if (avatarVal && isUrl(avatarVal) && !hasError) {
      return (
        <img 
          src={avatarVal} 
          alt={nameVal} 
          onError={() => setAvatarErrors(prev => ({ ...prev, [idVal]: true }))} 
          className="friend-item__avatar-img" 
        />
      );
    } else if (avatarVal && !hasError) {
      return <span style={{ fontSize: 'var(--font-sm)', lineHeight: 1 }}>{avatarVal}</span>;
    }
    return initials;
  };

  // Filter friends who are already collaborators
  const availableFriends = friends.filter(f => 
    !collaborators.some(c => c.sharedWithUserId === f.userId)
  );

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '550px' }}>
        <div className="modal-card__header">
          <h3>Share {collection.name}</h3>
          <button type="button" className="modal-card__close" onClick={onClose}>×</button>
        </div>

        <div className="modal-form" style={{ gap: 'var(--space-4)' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-6)' }}>
              <span className="spinner" />
            </div>
          ) : (
            <>
              {/* Collaborators Section */}
              <div className="friends-section">
                <div className="friends-section__title">Collaborators ({collaborators.length})</div>
                {collaborators.length === 0 ? (
                  <div className="friends-empty-msg">No collaborators yet</div>
                ) : (
                  <div className="friends-list">
                    {collaborators.map(c => (
                      <div key={c.shareId} className="friend-item">
                        <div className="friend-item__info">
                          <div className="friend-item__avatar" style={c.sharedWithAvatar && isUrl(c.sharedWithAvatar) && !avatarErrors[c.shareId] ? { overflow: 'hidden', padding: 0 } : {}}>
                            {renderAvatar(c, true)}
                          </div>
                          <div className="friend-item__details">
                            <span className="friend-item__name">{c.sharedWithDisplayName}</span>
                            <span className="friend-item__sub">@{c.sharedWithUsername}</span>
                          </div>
                        </div>
                        <div className="friend-item__actions">
                          {isOwner && (
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--danger"
                              onClick={() => handleRemove(c.shareId, c.sharedWithDisplayName || c.sharedWithUsername)}
                              title="Remove"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Friends Section (Owner only) */}
              {isOwner && (
                <div className="friends-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
                  <div className="friends-section__title">Add Friends ({availableFriends.length})</div>
                  {availableFriends.length === 0 ? (
                    <div className="friends-empty-msg" style={{ marginTop: 'var(--space-2)' }}>No more friends to add</div>
                  ) : (
                    <div className="friends-list" style={{ maxHeight: '180px' }}>
                      {availableFriends.map(f => (
                        <div key={f.userId} className="friend-item">
                          <div className="friend-item__info">
                            <div className="friend-item__avatar" style={f.avatar && isUrl(f.avatar) && !avatarErrors[f.userId] ? { overflow: 'hidden', padding: 0 } : {}}>
                              {renderAvatar(f, false)}
                            </div>
                            <div className="friend-item__details">
                              <span className="friend-item__name">{f.displayName}</span>
                              <span className="friend-item__sub">@{f.username}</span>
                            </div>
                          </div>
                          <div className="friend-item__actions">
                            <button
                              type="button"
                              className="btn-friend-action btn-friend-action--primary"
                              onClick={() => handleShare(f.userId)}
                            >
                              Share
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Non-owner footer */}
        {!isOwner && !loading && (
          <div className="modal-actions" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
            <button type="button" className="btn-cancel" onClick={onClose}>Close</button>
            <button type="button" className="btn-save" style={{ backgroundColor: 'var(--accent-error)', color: 'white' }} onClick={handleLeave}>Leave Collection</button>
          </div>
        )}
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
