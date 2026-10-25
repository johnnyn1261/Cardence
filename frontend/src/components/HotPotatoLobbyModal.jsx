import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import ConfirmModal, { useConfirmDialog } from './ConfirmModal';
import { FlameIcon, ClockIcon, UsersIcon } from './Icons';
import '../styles/hotpotato.css';

export default function HotPotatoLobbyModal({ initialSession, onStartGame, onClose }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [session, setSession] = useState(initialSession);
  const [loadingStart, setLoadingStart] = useState(false);

  const [confirmDialog, showConfirm] = useConfirmDialog();

  const isHost = session?.hostUsername === user?.username;

  useEffect(() => {
    // Listen for SSE updates on room state
    const handleRoomUpdate = (e) => {
      const data = e.detail;
      if (data && data.roomId === session?.roomId) {
        setSession(data);
        if (data.status === 'STARTED' || data.status === 'COUNTDOWN' || data.status === 'PLAYING') {
          onStartGame(data);
        }
      }
    };

    const handleRoomDisbanded = (e) => {
      const data = e.detail;
      if (data && data.roomId === session?.roomId && !isHost) {
        showToast('The room host has disbanded the game room.', 'info');
        onClose();
      }
    };

    window.addEventListener('hot-potato-room-update', handleRoomUpdate);
    window.addEventListener('hot-potato-started', handleRoomUpdate);
    window.addEventListener('hot-potato-room-disbanded', handleRoomDisbanded);

    // Poll room status every 2 seconds as backup
    const interval = setInterval(async () => {
      if (!session?.roomId) return;
      try {
        const updated = await apiFetch(`/hot-potato/${session.roomId}`);
        setSession(updated);
        if (updated.status === 'COUNTDOWN' || updated.status === 'PLAYING') {
          onStartGame(updated);
        }
      } catch (err) {
        // Room was disbanded
        if (!isHost) {
          showToast('The room host has disbanded the game room.', 'info');
          onClose();
        }
      }
    }, 2000);

    return () => {
      window.removeEventListener('hot-potato-room-update', handleRoomUpdate);
      window.removeEventListener('hot-potato-started', handleRoomUpdate);
      window.removeEventListener('hot-potato-room-disbanded', handleRoomDisbanded);
      clearInterval(interval);
    };
  }, [session?.roomId, isHost, onClose, onStartGame, showToast]);

  const handleTimerChange = async (seconds) => {
    if (!isHost) return;
    try {
      const updated = await apiFetch(`/hot-potato/${session.roomId}/settings?durationSeconds=${seconds}`, {
        method: 'PUT'
      });
      setSession(updated);
      showToast(`Timer set to ${seconds >= 60 ? seconds / 60 + ' min' : seconds + ' sec'}`, 'info');
    } catch (err) {
      showToast('Failed to change timer: ' + err.message, 'error');
    }
  };

  const handleStartGame = async () => {
    if (!isHost) return;
    setLoadingStart(true);
    try {
      const updated = await apiFetch(`/hot-potato/${session.roomId}/start`, {
        method: 'POST'
      });
      setSession(updated);
      onStartGame(updated);
    } catch (err) {
      showToast('Failed to start game: ' + err.message, 'error');
      setLoadingStart(false);
    }
  };

  const handleLeaveRoom = async () => {
    const message = isHost
      ? 'Are you sure you want to leave? This will disband the game room for all players.'
      : 'Are you sure you want to leave this game room?';
    const confirmed = await showConfirm(message, 'Leave Room');
    if (!confirmed) return;

    try {
      await apiFetch(`/hot-potato/${session.roomId}/leave`, { method: 'POST' });
    } catch (err) {
      // Ignored leave error
    }
    onClose();
  };

  const renderAvatar = (player) => {
    if (player.avatar && (player.avatar.startsWith('http://') || player.avatar.startsWith('https://') || player.avatar.startsWith('/'))) {
      return <img src={player.avatar} alt={player.displayName} className="hotpotato-player-slot__avatar" />;
    }
    const initial = (player.displayName || player.username || 'U').charAt(0).toUpperCase();
    return <div className="hotpotato-player-slot__avatar-placeholder">{initial}</div>;
  };

  const timerOptions = [
    { label: '30 sec', value: 30 },
    { label: '1 min', value: 60 },
    { label: '2 min', value: 120 },
    { label: '5 min', value: 300 },
  ];

  return (
    <div className="modal-overlay">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-card__header">
          <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><FlameIcon size={18} /> Hot Potato Lobby</h3>
          <button type="button" className="modal-card__close" onClick={handleLeaveRoom}>×</button>
        </div>

        <div className="modal-form" style={{ gap: 'var(--space-4)' }}>
          {/* Deck & Collection Details */}
          <div className="hotpotato-deck-info">
            <span className="hotpotato-deck-badge">Deck</span>
            <strong>{session?.deckTitle}</strong>
            <span className="hotpotato-collection-sub">&bull; {session?.collectionName}</span>
          </div>

          {/* Timer Selector Section */}
          <div className="friends-section">
            <div className="friends-section__title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ClockIcon size={15} /> Game Timer Duration {isHost ? '(Host Setting)' : '(Set by Host)'}
            </div>
            <div className="hotpotato-timer-buttons">
              {timerOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!isHost}
                  className={`hotpotato-timer-btn ${session?.timerDurationSeconds === opt.value ? 'active' : ''}`}
                  onClick={() => handleTimerChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Joined Players Section */}
          <div className="friends-section">
            <div className="friends-section__title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <UsersIcon size={15} /> Players ({session?.players?.length || 0} / 4)
            </div>
            <div className="friends-list">
              {session?.players?.map((player) => (
                <div key={player.username} className="friend-item">
                  <div className="friend-item__info">
                    <div className="friend-item__avatar">
                      {renderAvatar(player)}
                    </div>
                    <div className="friend-item__details">
                      <span className="friend-item__name">{player.displayName}</span>
                      <span className="friend-item__sub">@{player.username}</span>
                    </div>
                  </div>
                  <div className="friend-item__actions">
                    <span className={`hotpotato-role-badge ${player.isHost ? 'host' : 'ready'}`}>
                      {player.isHost ? 'Room Host' : 'Ready'}
                    </span>
                  </div>
                </div>
              ))}

              {/* Empty Invited Slots */}
              {Array.from({ length: Math.max(0, 4 - (session?.players?.length || 0)) }).map((_, idx) => (
                <div key={`empty-${idx}`} className="friend-item" style={{ opacity: 0.6, borderStyle: 'dashed' }}>
                  <div className="friend-item__info">
                    <div className="friend-item__avatar" style={{ background: 'var(--surface-tertiary)', color: 'var(--text-tertiary)' }}>?</div>
                    <div className="friend-item__details">
                      <span className="friend-item__name" style={{ color: 'var(--text-tertiary)' }}>Waiting for friend...</span>
                      <span className="friend-item__sub">Invite sent to collection collaborators</span>
                    </div>
                  </div>
                  <div className="friend-item__actions">
                    <span className="hotpotato-role-badge waiting">Pending</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="modal-actions" style={{ marginTop: 'var(--space-2)' }}>
            <button type="button" className="btn-secondary" onClick={handleLeaveRoom}>
              Leave Room
            </button>
            {isHost ? (
              <button
                type="button"
                className="btn-accent"
                disabled={loadingStart || (session?.players?.length || 0) < 2}
                title={(session?.players?.length || 0) < 2 ? "Waiting for at least 1 friend to join before starting" : ""}
                style={{
                  opacity: (loadingStart || (session?.players?.length || 0) < 2) ? 0.5 : 1,
                  cursor: (loadingStart || (session?.players?.length || 0) < 2) ? 'not-allowed' : 'pointer'
                }}
                onClick={handleStartGame}
              >
                {loadingStart ? 'Starting...' : 'Pass Potato'}
              </button>
            ) : (
              <div className="hotpotato-waiting-pill" style={{ padding: '10px 18px', fontSize: '0.92rem', background: 'var(--surface-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <ClockIcon size={15} /> Waiting for the host to start the game...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirm Disband / Leave Dialog */}
      <ConfirmModal dialog={confirmDialog} />
    </div>
  );
}
