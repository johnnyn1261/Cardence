import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getTodayDateString } from '../utils/formatters';
import {
  SettingsIcon,
  RepeatIcon,
  PauseIcon,
  PlayIcon,
  CloseIcon,
  TrophyIcon,
  ChartBarIcon,
  VolumeIcon,
  ArrowLeftIcon,
  ArrowRightIcon
} from '../components/Icons';

const ConcentrationGame = lazy(() => import('../components/ConcentrationGame'));
const AsteroidDefenderGame = lazy(() => import('../components/AsteroidDefenderGame'));
const HotPotatoGame = lazy(() => import('../components/HotPotatoGame'));

export default function StudyPage() {
  const { deckId: urlDeckId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const deckId = parseInt(urlDeckId, 10);

  const [searchParams] = useSearchParams();
  const direction = searchParams.get('direction') || 'front';
  const mode = searchParams.get('mode') || 'flashcards';
  const initialFlippedState = direction === 'back';

  const handleModeChange = (newMode) => {
    const currentParams = new URLSearchParams(searchParams);
    currentParams.set('mode', newMode);
    navigate(`/decks/${deckId}/study?${currentParams.toString()}`, { replace: true });
  };

  const [activeDeck, setActiveDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [studyCardFlipped, setStudyCardFlipped] = useState(initialFlippedState);

  // Autoplay & Repeat states
  const [autoplayDuration, setAutoplayDuration] = useState(() => localStorage.getItem('pref-autoplay-duration') || '5');
  const [autoplayRepeat, setAutoplayRepeat] = useState(() => localStorage.getItem('pref-autoplay-repeat') === 'true');
  const [autoplayActive, setAutoplayActive] = useState(false);
  const [playAudioOnFlip, setPlayAudioOnFlip] = useState(() => localStorage.getItem('pref-play-audio-on-flip') === 'true');

  // Daily Goal states
  const [dailyGoalType, setDailyGoalType] = useState(() => localStorage.getItem('pref-daily-goal-type') || 'time');
  const [dailyGoalValue, setDailyGoalValue] = useState(() => localStorage.getItem('pref-daily-goal-value') || '15');
  const [cardsFlippedToday, setCardsFlippedToday] = useState(0);
  const [studyTimeToday, setStudyTimeToday] = useState(0);
  const [dailyGoalCollapsed, setDailyGoalCollapsed] = useState(false);
  const [fireworksActive, setFireworksActive] = useState(false);
  const [hasPlayedFireworks, setHasPlayedFireworks] = useState(false);

  const initialGoalAlreadyAchievedRef = useRef(false);

  // Audio playback
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [audioInstance, setAudioInstance] = useState(null);
  const audioInstanceRef = useRef(null);

  const handleBackToDeck = useCallback(() => {
    navigate(`/decks/${deckId}`);
  }, [navigate, deckId]);

  // Fetch Deck metadata and cards
  useEffect(() => {
    if (!isNaN(deckId)) {
      apiFetch(`/decks/${deckId}`)
        .then(deck => setActiveDeck(deck))
        .catch(err => { /* Failed to fetch deck details */ });

      apiFetch(`/decks/${deckId}/cards`)
        .then(data => {
          // Sort by position to respect deck order during study sessions
          const sorted = [...data].sort((a, b) => a.position - b.position);
          setCards(sorted);
        })
        .catch(err => { /* Failed to fetch cards for study */ });
    }

    return () => {
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
      }
    };
  }, [urlDeckId]);

  // Log study progress when user views a card in Study Mode
  useEffect(() => {
    if (cards.length > 0 && cards[currentCardIndex]) {
      apiFetch('/study/log', {
        method: 'POST',
        body: JSON.stringify({ cardId: cards[currentCardIndex].id })
      }).catch(err => { /* Failed to log card practice */ });
    }
  }, [currentCardIndex, cards]);

  // Sync daily tracking stats with localStorage on mount
  useEffect(() => {
    if (user) {
      const username = user.username || 'default';
      const todayStr = getTodayDateString();
      const savedCards = parseInt(localStorage.getItem(`cards-flipped-${username}-${todayStr}`) || '0', 10);
      const savedTime = parseInt(localStorage.getItem(`study-time-${username}-${todayStr}`) || '0', 10);
      setCardsFlippedToday(savedCards);
      setStudyTimeToday(savedTime);

      const goalType = localStorage.getItem('pref-daily-goal-type') || 'time';
      const goalValue = parseInt(localStorage.getItem('pref-daily-goal-value') || (goalType === 'time' ? '15' : '16'), 10);

      let isAchieved = false;
      if (goalType === 'time') {
        isAchieved = savedTime >= goalValue * 60;
      } else {
        isAchieved = savedCards >= goalValue;
      }

      const fireworksPlayedKey = `fireworks-played-${username}-${todayStr}`;
      const playedToday = localStorage.getItem(fireworksPlayedKey) === 'true';

      if (isAchieved) {
        initialGoalAlreadyAchievedRef.current = true;
        setDailyGoalCollapsed(true);
        setHasPlayedFireworks(true);
      } else {
        initialGoalAlreadyAchievedRef.current = false;
        setDailyGoalCollapsed(false);
        setHasPlayedFireworks(false);
      }
    }
  }, [user, dailyGoalType, dailyGoalValue]);

  // Monitor goal achievement to trigger fireworks and auto-collapse during study session
  useEffect(() => {
    if (!user) return;

    const goalTarget = parseInt(dailyGoalValue, 10) || 15;
    let isAchieved = false;
    if (dailyGoalType === 'time') {
      isAchieved = studyTimeToday >= goalTarget * 60;
    } else {
      isAchieved = cardsFlippedToday >= goalTarget;
    }

    if (isAchieved) {
      const username = user.username || 'default';
      const todayStr = getTodayDateString();
      const fireworksPlayedKey = `fireworks-played-${username}-${todayStr}`;

      if (!initialGoalAlreadyAchievedRef.current && !hasPlayedFireworks) {
        setHasPlayedFireworks(true);
        setFireworksActive(true);
        setDailyGoalCollapsed(true);
        localStorage.setItem(fireworksPlayedKey, 'true');

        const timer = setTimeout(() => {
          setFireworksActive(false);
        }, 4000);
        return () => clearTimeout(timer);
      } else if (initialGoalAlreadyAchievedRef.current && !hasPlayedFireworks) {
        setHasPlayedFireworks(true);
        setDailyGoalCollapsed(true);
        localStorage.setItem(fireworksPlayedKey, 'true');
      }
    }
  }, [cardsFlippedToday, studyTimeToday, user, dailyGoalType, dailyGoalValue, hasPlayedFireworks]);

  // Active study duration ticking (updates every 1s when active in study mode)
  useEffect(() => {
    if (!user) return;

    const username = user.username || 'default';

    const interval = setInterval(() => {
      if (!document.hidden) {
        const todayStr = getTodayDateString();
        const savedTime = parseInt(localStorage.getItem(`study-time-${username}-${todayStr}`) || '0', 10);
        const nextVal = savedTime + 1;
        localStorage.setItem(`study-time-${username}-${todayStr}`, nextVal.toString());
        setStudyTimeToday(nextVal);

        const savedCards = parseInt(localStorage.getItem(`cards-flipped-${username}-${todayStr}`) || '0', 10);
        setCardsFlippedToday(prev => (prev === savedCards ? prev : savedCards));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [user]);

  // Track Study Session Duration Heartbeats
  useEffect(() => {
    let startTime = Date.now();
    let lastPingTime = startTime;

    const interval = setInterval(async () => {
      const now = Date.now();
      const elapsedSeconds = Math.round((now - lastPingTime) / 1000);
      if (elapsedSeconds > 0) {
        lastPingTime = now;
        try {
          await apiFetch('/study/session', {
            method: 'POST',
            body: JSON.stringify({ durationSeconds: elapsedSeconds })
          });
        } catch (err) {
          // Failed to log study session heartbeat
        }
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const now = Date.now();
        const elapsedSeconds = Math.round((now - lastPingTime) / 1000);
        if (elapsedSeconds > 0) {
          lastPingTime = now;
          apiFetch('/study/session', {
            method: 'POST',
            body: JSON.stringify({ durationSeconds: elapsedSeconds })
          }).catch(err => { /* Failed to log visibility change study duration */ });
        }
      } else {
        lastPingTime = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      const now = Date.now();
      const elapsedSeconds = Math.round((now - lastPingTime) / 1000);
      if (elapsedSeconds > 0) {
        apiFetch('/study/session', {
          method: 'POST',
          body: JSON.stringify({ durationSeconds: elapsedSeconds })
        }).catch(err => { /* Failed to log final study session duration */ });
      }
    };
  }, []);

  // Audio Playback
  const handlePlayAudio = (cardId, audioUrl, e) => {
    if (e) e.stopPropagation();

    if (playingAudioId === cardId) {
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
      }
      setPlayingAudioId(null);
      setAudioInstance(null);
      return;
    }

    if (audioInstanceRef.current) {
      audioInstanceRef.current.pause();
      audioInstanceRef.current = null;
    }

    const audio = new Audio(audioUrl);
    audioInstanceRef.current = audio;
    setAudioInstance(audio);
    setPlayingAudioId(cardId);

    audio.play().catch(err => {
      audioInstanceRef.current = null;
      setPlayingAudioId(null);
      setAudioInstance(null);
    });

    audio.onended = () => {
      audioInstanceRef.current = null;
      setPlayingAudioId(null);
      setAudioInstance(null);
    };
  };

  // Study view next/prev handlers
  const handleNextCard = () => {
    if (currentCardIndex < cards.length - 1) {
      setStudyCardFlipped(initialFlippedState);
      setCurrentCardIndex(prev => prev + 1);
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
        setPlayingAudioId(null);
        setAudioInstance(null);
      }
    } else if (autoplayRepeat && cards.length > 0) {
      setStudyCardFlipped(initialFlippedState);
      setCurrentCardIndex(0);
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
        setPlayingAudioId(null);
        setAudioInstance(null);
      }
    }
  };

  const handlePrevCard = () => {
    if (currentCardIndex > 0) {
      setStudyCardFlipped(initialFlippedState);
      setCurrentCardIndex(prev => prev - 1);
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
        setPlayingAudioId(null);
        setAudioInstance(null);
      }
    } else if (autoplayRepeat && cards.length > 0) {
      setStudyCardFlipped(initialFlippedState);
      setCurrentCardIndex(cards.length - 1);
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
        setPlayingAudioId(null);
        setAudioInstance(null);
      }
    }
  };

  const handleCardFlip = () => {
    const nextFlippedState = !studyCardFlipped;
    setStudyCardFlipped(nextFlippedState);

    if (nextFlippedState !== initialFlippedState && cards[currentCardIndex]) {
      const card = cards[currentCardIndex];
      const username = user?.username || 'default';
      const todayStr = getTodayDateString();
      const lastFlippedIdKey = `last-flipped-card-id-${username}-${todayStr}`;
      const lastFlippedId = localStorage.getItem(lastFlippedIdKey);

      if (lastFlippedId !== card.id.toString()) {
        const currentCountKey = `cards-flipped-${username}-${todayStr}`;
        const newCount = (parseInt(localStorage.getItem(currentCountKey) || '0', 10)) + 1;
        localStorage.setItem(currentCountKey, newCount.toString());
        localStorage.setItem(lastFlippedIdKey, card.id.toString());
        setCardsFlippedToday(newCount);
      }
    }
  };

  // Autoplay Timer Effect
  useEffect(() => {
    if (!autoplayActive || cards.length === 0) return;

    const durationSeconds = parseInt(autoplayDuration, 10) || 5;
    const intervalTime = durationSeconds * 1000;

    const timer = setInterval(() => {
      if (studyCardFlipped === initialFlippedState) {
        handleCardFlip();
      } else {
        const isLastCard = currentCardIndex === cards.length - 1;
        if (isLastCard && !autoplayRepeat) {
          setAutoplayActive(false);
        } else {
          handleNextCard();
        }
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [autoplayActive, autoplayDuration, studyCardFlipped, currentCardIndex, cards.length, autoplayRepeat, initialFlippedState]);

  // Play audio annotation on flip side-effect
  useEffect(() => {
    if (!studyCardFlipped || !playAudioOnFlip) return;

    const currentCard = cards[currentCardIndex];
    if (currentCard && currentCard.audioUrl) {
      const timer = setTimeout(() => {
        if (studyCardFlipped) {
          handlePlayAudio(currentCard.id, currentCard.audioUrl);
        }
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [studyCardFlipped, currentCardIndex, playAudioOnFlip, cards]);

  const card = cards[currentCardIndex];
  const goalTarget = parseInt(dailyGoalValue, 10) || 15;

  let progressPercent;
  let goalLabel;

  if (dailyGoalType === 'time') {
    const minutes = Math.floor(studyTimeToday / 60);
    progressPercent = goalTarget > 0 ? Math.min(100, Math.round((studyTimeToday / (goalTarget * 60)) * 100)) : 0;
    const seconds = studyTimeToday % 60;
    const timeString = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    goalLabel = `${timeString} of ${goalTarget}m daily study time goal`;
  } else {
    progressPercent = goalTarget > 0 ? Math.min(100, Math.round((cardsFlippedToday / goalTarget) * 100)) : 0;
    goalLabel = `${cardsFlippedToday} of ${goalTarget} cards daily flip goal`;
  }

  const isGoalAchieved = progressPercent >= 100;

  return (
    <div className="dashboard">
      <Navbar />

      <main className="dashboard__content">
        <div className="study-view">
          {/* Centered Title Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-2)', minHeight: '36px' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Studying: {activeDeck?.title}</span>
              {mode === 'flashcards' && cards.length > 0 && (
                <span style={{ fontSize: 'var(--font-md)', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                  {currentCardIndex + 1}/{cards.length}
                </span>
              )}
            </h3>
          </div>

          {mode === 'concentration' ? (
            <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0' }}><span className="spinner" style={{ width: '40px', height: '40px' }} /></div>}>
              <ConcentrationGame deck={activeDeck} cards={cards} />
            </Suspense>
          ) : mode === 'asteroid' ? (
            <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0' }}><span className="spinner" style={{ width: '40px', height: '40px' }} /></div>}>
              <AsteroidDefenderGame deck={activeDeck} cards={cards} />
            </Suspense>
          ) : mode === 'hotpotato' ? (
            <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0' }}><span className="spinner" style={{ width: '40px', height: '40px' }} /></div>}>
              <HotPotatoGame deck={activeDeck} cards={cards} roomId={searchParams.get('roomId')} onBackToDeck={handleBackToDeck} />
            </Suspense>
          ) : (
            <>
              <div className="study-view__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                <div style={{ textAlign: 'left' }}>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      navigate('/settings', { state: { defaultTab: 'study' } });
                    }}
                    style={{ width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Study Settings"
                    aria-label="Study Settings"
                  >
                    <SettingsIcon size={17} />
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      const nextVal = !autoplayRepeat;
                      setAutoplayRepeat(nextVal);
                      localStorage.setItem('pref-autoplay-repeat', nextVal.toString());
                      showToast(nextVal ? 'Repeat enabled' : 'Repeat disabled', 'info');
                    }}
                    style={{
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: autoplayRepeat ? 'rgba(var(--accent-primary-rgb), 0.2)' : 'transparent',
                      borderColor: autoplayRepeat ? 'var(--accent-primary)' : 'transparent',
                      color: autoplayRepeat ? 'var(--accent-primary)' : 'var(--text-secondary)'
                    }}
                    title={autoplayRepeat ? 'Repeat Loop: ON' : 'Repeat Loop: OFF'}
                    aria-label="Toggle Repeat"
                  >
                    <RepeatIcon size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => setAutoplayActive(!autoplayActive)}
                    style={{
                      width: '36px',
                      height: '36px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: autoplayActive ? 'rgba(var(--accent-primary-rgb), 0.2)' : 'transparent',
                      color: autoplayActive ? 'var(--accent-primary)' : 'var(--text-secondary)'
                    }}
                    title={autoplayActive ? 'Pause Autoplay' : 'Start Autoplay'}
                    aria-label={autoplayActive ? 'Pause Autoplay' : 'Start Autoplay'}
                  >
                    {autoplayActive ? <PauseIcon size={17} /> : <PlayIcon size={17} />}
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      if (audioInstance) {
                        audioInstance.pause();
                      }
                      navigate(-1);
                    }}
                    style={{ width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Exit Study"
                    aria-label="Exit Study"
                  >
                    <CloseIcon size={17} />
                  </button>
                </div>
              </div>

              {fireworksActive && (
                <div className="fireworks-overlay">
                  <div className="firework fw-1"></div>
                  <div className="firework fw-2"></div>
                  <div className="firework fw-3"></div>
                  <div className="firework fw-4"></div>
                  <div className="firework fw-5"></div>
                </div>
              )}

              {/* Daily Study Goal Progress Bar */}
              <div className={`study-goal-container ${dailyGoalCollapsed ? 'study-goal-container--collapsed' : ''}`}>
                <div
                  className="study-goal-header"
                  onClick={() => setDailyGoalCollapsed(!dailyGoalCollapsed)}
                  style={{ cursor: 'pointer', userSelect: 'none' }}
                >
                  <span className="study-goal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {isGoalAchieved ? <><TrophyIcon size={16} /> Daily Goal Achieved</> : <><ChartBarIcon size={16} /> Daily Study Goal</>}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span className="study-goal-percentage">{progressPercent}%</span>
                    <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
                      {dailyGoalCollapsed ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="18 15 12 9 6 15"></polyline>
                        </svg>
                      )}
                    </span>
                  </div>
                </div>
                {!dailyGoalCollapsed && (
                  <div className="study-goal-body animate-fade-in" style={{ marginTop: 'var(--space-3)' }}>
                    <div className="study-goal-bar-track">
                      <div
                        className={`study-goal-bar-fill ${isGoalAchieved ? 'study-goal-bar-fill--complete' : ''}`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <div className="study-goal-label">
                      {goalLabel}
                    </div>
                  </div>
                )}
              </div>

              {card ? (
                <>
                  <div className="study-view__card-area">
                    <div className="flashcard-wrapper" style={{ minHeight: '300px' }}>
                      <div
                        className={`flashcard-item ${studyCardFlipped ? 'flipped' : ''}`}
                        onClick={handleCardFlip}
                      >
                        {/* Front Face */}
                        <div className="flashcard-face" style={{ minHeight: '300px' }}>
                          <div className="flashcard-face__header">
                            <span className="flashcard-face__label">Front</span>
                          </div>
                          <div className="flashcard-face__content">
                            {card.frontText}
                          </div>
                          <div className="flashcard-face__footer">
                            Click to flip and reveal answer
                          </div>
                        </div>

                        {/* Back Face */}
                        <div className="flashcard-face flashcard-back" style={{ minHeight: '300px' }}>
                          <div className="flashcard-face__header">
                            <span className="flashcard-face__label">Back</span>
                          </div>
                          <div className="flashcard-face__content" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                            <div>{card.backText}</div>
                            {card.audioUrl && (
                              <button
                                type="button"
                                className={`btn-audio-emoji ${playingAudioId === card.id ? 'btn-audio-emoji--playing' : ''}`}
                                onClick={(e) => handlePlayAudio(card.id, card.audioUrl, e)}
                                title="Play voice annotation"
                                aria-label="Play voice annotation"
                              >
                                <VolumeIcon size={18} />
                              </button>
                            )}
                          </div>
                          <div className="flashcard-face__footer">
                            Click to flip back
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="study-view__controls">
                    <button
                      className="btn-ghost"
                      onClick={handlePrevCard}
                      disabled={!autoplayRepeat && currentCardIndex === 0}
                    >
                      <ArrowLeftIcon size={16} /> Previous
                    </button>
                    <button
                      className="btn-accent"
                      onClick={handleNextCard}
                      disabled={!autoplayRepeat && currentCardIndex === cards.length - 1}
                    >
                      Next <ArrowRightIcon size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="empty-state">
                  <p>No cards to display.</p>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
