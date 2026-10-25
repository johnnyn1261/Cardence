import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import { formatDuration } from '../utils/formatters';
import ConfirmModal, { useConfirmDialog } from './ConfirmModal';
import { FlameIcon, ClockIcon, LogOutIcon } from './Icons';
import '../styles/hotpotato.css';

export default function HotPotatoGame({ deck, cards, roomId: propRoomId, initialSession, onBackToDeck }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [session, setSession] = useState(initialSession || null);
  const [countdownNum, setCountdownNum] = useState(3);
  const [confirmDialog, showConfirm] = useConfirmDialog();

  const activeRoomId = propRoomId || session?.roomId;

  const isHoldingPotato = session?.currentPotatoHolder === user?.username;
  const isExploded = session?.status === 'ENDED';
  const isGameActive = session?.status === 'PLAYING' || session?.status === 'COUNTDOWN';

  useEffect(() => {
    if (activeRoomId && (!session || session.roomId !== activeRoomId)) {
      apiFetch(`/hot-potato/${activeRoomId}`)
        .then(data => setSession(data))
        .catch(() => {});
    }
  }, [activeRoomId]);

  // Ping heartbeat every 3 seconds while game is active
  useEffect(() => {
    if (!activeRoomId || !isGameActive) return;

    const pingInterval = setInterval(() => {
      apiFetch(`/hot-potato/${activeRoomId}/ping`, { method: 'POST' }).catch(() => {});
    }, 3000);

    return () => clearInterval(pingInterval);
  }, [activeRoomId, isGameActive]);

  // Browser beforeunload event warning (tab close / refresh)
  useEffect(() => {
    if (!isGameActive) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Leaving this screen will close the game for all players.';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isGameActive]);

  useEffect(() => {
    // 3..2..1 Countdown handling
    if (session?.status === 'COUNTDOWN') {
      setCountdownNum(3);
      const timer = setInterval(() => {
        setCountdownNum(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [session?.status]);

  useEffect(() => {
    if (!activeRoomId) return;

    // Listen for SSE updates
    const handleRoomUpdate = (e) => {
      const data = e.detail;
      if (data && data.roomId === activeRoomId) {
        setSession(data);
      }
    };

    const handleDisconnected = (e) => {
      const data = e.detail;
      if (data && (data.roomId === activeRoomId || data.deckId === deck?.id)) {
        onBackToDeck();
      }
    };

    window.addEventListener('hot-potato-room-update', handleRoomUpdate);
    window.addEventListener('hot-potato-started', handleRoomUpdate);
    window.addEventListener('hot-potato-game-over', handleRoomUpdate);
    window.addEventListener('hot-potato-disconnected', handleDisconnected);

    // Backup polling loop every 3 seconds
    const interval = setInterval(async () => {
      try {
        const updated = await apiFetch(`/hot-potato/${activeRoomId}`);
        setSession(updated);
      } catch (err) {
        // Ignored fallback poll error
      }
    }, 3000);

    return () => {
      window.removeEventListener('hot-potato-room-update', handleRoomUpdate);
      window.removeEventListener('hot-potato-started', handleRoomUpdate);
      window.removeEventListener('hot-potato-game-over', handleRoomUpdate);
      window.removeEventListener('hot-potato-disconnected', handleDisconnected);
      clearInterval(interval);
    };
  }, [activeRoomId, deck?.id, onBackToDeck]);

  const handleLeaveGame = async () => {
    if (isGameActive) {
      const confirmed = await showConfirm(
        'Leaving this screen will close the game session for all players. Are you sure you want to leave?',
        'Leave Game'
      );
      if (!confirmed) return;

      try {
        await apiFetch(`/hot-potato/${activeRoomId}/leave`, { method: 'POST' });
      } catch (err) {}
    }
    onBackToDeck();
  };

  const handleSelectChoice = async (choice) => {
    if (!isHoldingPotato || session?.status !== 'PLAYING') return;

    try {
      const updated = await apiFetch(
        `/hot-potato/${session.roomId}/answer?cardId=${session.currentCard.cardId}&selectedChoice=${encodeURIComponent(choice)}`,
        { method: 'POST' }
      );
      setSession(updated);
    } catch (err) {
      showToast('Failed to submit answer: ' + err.message, 'error');
    }
  };

  const renderAvatar = (player) => {
    if (player.avatar && (player.avatar.startsWith('http://') || player.avatar.startsWith('https://') || player.avatar.startsWith('/'))) {
      return <img src={player.avatar} alt={player.displayName} className="hotpotato-arena-avatar" />;
    }
    const initial = (player.displayName || player.username || 'U').charAt(0).toUpperCase();
    return (
      <div
        className="hotpotato-arena-avatar"
        style={{
          background: 'linear-gradient(135deg, var(--primary), #ec4899)',
          color: '#fff',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.2rem'
        }}
      >
        {initial}
      </div>
    );
  };

  const currentHolderPlayer = session?.players?.find(p => p.username === session?.currentPotatoHolder);
  const explodedPlayer = session?.players?.find(p => p.username === session?.explodedPlayerUsername);

  // Fuse progress percentage
  const totalSecs = session?.timerDurationSeconds || 60;
  const remSecs = session?.remainingSeconds || 0;
  const fusePercent = Math.max(0, Math.min(100, (remSecs / totalSecs) * 100));

  return (
    <div className="hotpotato-container">
      {/* 3..2..1 Countdown Overlay */}
      {session?.status === 'COUNTDOWN' && (
        <div className="modal-overlay" style={{ background: 'rgba(0,0,0,0.85)', zIndex: 100 }}>
          <div style={{ textTransform: 'uppercase', fontSize: '6rem', fontWeight: 900, color: '#f59e0b', textShadow: '0 0 30px #ef4444', animation: 'bounceFlame 0.5s infinite' }}>
            {countdownNum > 0 ? countdownNum : 'GO!'}
          </div>
        </div>
      )}

      {/* Explosion / Game Over View */}
      {isExploded ? (
        <div className="hotpotato-explosion-screen">
          <div className="hotpotato-boom-emoji">💥💣🔥</div>
          <div className="hotpotato-explosion-title">BOOM! Time's Up!</div>
          <div className="hotpotato-explosion-sub">
            {explodedPlayer
              ? `${explodedPlayer.displayName} got caught holding the potato!`
              : 'The bomb exploded!'}
          </div>

          <div style={{ margin: 'var(--space-6) 0', fontSize: '1.5rem', fontWeight: 800 }}>
            Combined Team Score: <span style={{ color: '#10b981' }}>{session?.teamScore || 0} pts</span>
          </div>

          <div className="hotpotato-players-grid">
            {session?.players?.map(p => (
              <div key={p.username} className="hotpotato-player-slot filled">
                {renderAvatar(p)}
                <div className="hotpotato-player-slot__name">{p.displayName}</div>
                <div className="hotpotato-player-slot__badge" style={{ color: p.score < 0 ? 'var(--accent-error)' : '#10b981', fontWeight: 700 }}>
                  {p.score >= 0 ? `+${p.score}` : p.score} pts
                </div>
              </div>
            ))}
          </div>

          <button type="button" className="btn-accent" onClick={onBackToDeck}>
            Back to Deck
          </button>
        </div>
      ) : (
        /* Playing View */
        <div>
          {/* Top Fuse Timer Bar */}
          <div className="hotpotato-fuse-bar-wrapper">
            <div className="hotpotato-fuse-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <FlameIcon size={16} style={{ color: '#ef4444' }} /> Bomb Fuse
              </span>
              <span style={{ color: remSecs <= 10 ? '#ef4444' : 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px', fontFamily: 'var(--font-mono)' }}>
                <ClockIcon size={15} /> {formatDuration(remSecs)}
              </span>
            </div>
            <div className="hotpotato-fuse-bar">
              <div className="hotpotato-fuse-fill" style={{ width: `${fusePercent}%` }} />
            </div>
          </div>

          {/* Arena Grid of Active Players */}
          <div className="hotpotato-arena">
            {session?.players?.map(p => {
              const holding = p.username === session?.currentPotatoHolder;
              return (
                <div key={p.username} className={`hotpotato-arena-player ${holding ? 'holding' : ''}`}>
                  {holding && <div className="hotpotato-flame-icon">🔥🥔</div>}
                  {renderAvatar(p)}
                  <div style={{ fontWeight: 700, marginTop: 'var(--space-2)' }}>{p.displayName}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>{p.score} pts</div>
                </div>
              );
            })}
          </div>

          {/* Active Card Board OR Spectator View */}
          {isHoldingPotato ? (
            <div className="hotpotato-card-board">
              <div style={{ fontSize: '0.85rem', color: '#ef4444', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 'var(--space-2)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <FlameIcon size={15} /> You have the Hot Potato — answer to pass it
              </div>
              <div className="hotpotato-question-text">
                {session?.currentCard?.frontText || 'Loading card...'}
              </div>
              <div className="hotpotato-options-grid">
                {session?.currentCard?.options?.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="hotpotato-option-btn"
                    onClick={() => handleSelectChoice(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="hotpotato-spectator-msg">
              <div><strong>{currentHolderPlayer?.displayName || 'A player'}</strong> has the hot potato.</div>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-tertiary)', marginTop: 'var(--space-2)' }}>
                Be ready to answer as soon as it gets passed to you.
              </div>
            </div>
          )}

          {/* Action / Quit Button */}
          <div style={{ marginTop: 'var(--space-6)', display: 'flex', justifyContent: 'center' }}>
            <button type="button" className="btn-secondary" onClick={handleLeaveGame}>
              <LogOutIcon size={15} /> Quit Game
            </button>
          </div>
        </div>
      )}

      {/* Confirm Leave Game Dialog */}
      <ConfirmModal dialog={confirmDialog} />
    </div>
  );
}
