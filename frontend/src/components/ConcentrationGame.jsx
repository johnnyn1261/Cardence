import { useState, useEffect, useRef } from 'react';
import { FlameIcon, RepeatIcon, CardIcon, VolumeIcon, TrophyIcon, StarIcon } from './Icons';
import '../styles/concentration.css';

export default function ConcentrationGame({ deck, cards, onSwitchMode }) {
  const [tiles, setTiles] = useState([]);
  const [flippedTiles, setFlippedTiles] = useState([]);
  const [matchedTileIds, setMatchedTileIds] = useState(new Set());
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(1);
  const [seconds, setSeconds] = useState(0);
  const [gameActive, setGameActive] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);

  const audioRef = useRef(null);

  // Initialize Game Board
  useEffect(() => {
    if (!deck || !cards || cards.length === 0) return;

    // Load High Score
    const savedHighScore = localStorage.getItem(`concentration-highscore-${deck.id}`);
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore, 10));
    }

    startNewGame();
  }, [deck?.id, cards]);

  // Timer Interval
  useEffect(() => {
    let timer = null;
    if (gameActive && !gameComplete) {
      timer = setInterval(() => {
        setSeconds(s => s + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [gameActive, gameComplete]);

  const startNewGame = () => {
    if (!cards || cards.length === 0) return;

    // Select up to 8 cards for a 4x4 grid (16 tiles)
    let selectedCards = [...cards];
    if (selectedCards.length > 8) {
      selectedCards = selectedCards.sort(() => 0.5 - Math.random()).slice(0, 8);
    } else if (selectedCards.length < 4) {
      // Duplicate if fewer than 4 cards to make at least 8 tiles
      selectedCards = [...selectedCards, ...selectedCards].slice(0, 8);
    }

    const generatedTiles = [];
    selectedCards.forEach((c, index) => {
      generatedTiles.push({
        id: `card-${index}-front`,
        cardId: c.id || index,
        text: c.frontText,
        type: 'Front',
        audioKey: c.audioKey
      });
      generatedTiles.push({
        id: `card-${index}-back`,
        cardId: c.id || index,
        text: c.backText,
        type: 'Back',
        audioKey: c.audioKey
      });
    });

    // Shuffle tiles
    const shuffled = generatedTiles.sort(() => 0.5 - Math.random());
    setTiles(shuffled);
    setFlippedTiles([]);
    setMatchedTileIds(new Set());
    setMoves(0);
    setScore(0);
    setStreak(1);
    setSeconds(0);
    setGameActive(true);
    setGameComplete(false);
    setIsNewHighScore(false);
  };

  const playTileAudio = (audioKey) => {
    if (!audioKey) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const token = localStorage.getItem('token');
      const audioUrl = `/api/cards/audio/${audioKey}?token=${encodeURIComponent(token)}`;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.play().catch(() => {});
    } catch (err) {
      // Audio playback failed silently
    }
  };

  const handleTileClick = (tile) => {
    if (!gameActive || gameComplete) return;
    if (flippedTiles.includes(tile.id) || matchedTileIds.has(tile.id)) return;
    if (flippedTiles.length >= 2) return;

    // Play Audio if present
    playTileAudio(tile.audioKey);

    const nextFlipped = [...flippedTiles, tile.id];
    setFlippedTiles(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves(m => m + 1);
      const firstTile = tiles.find(t => t.id === nextFlipped[0]);
      const secondTile = tile;

      if (firstTile.cardId === secondTile.cardId) {
        // MATCH!
        const nextMatched = new Set(matchedTileIds);
        nextMatched.add(firstTile.id);
        nextMatched.add(secondTile.id);
        setMatchedTileIds(nextMatched);

        const points = 100 * streak;
        const newScore = score + points;
        setScore(newScore);
        setStreak(s => s + 1);

        setFlippedTiles([]);

        // Check Victory
        if (nextMatched.size === tiles.length) {
          handleVictory(newScore);
        }
      } else {
        // NO MATCH
        setStreak(1);
        setTimeout(() => {
          setFlippedTiles([]);
        }, 900);
      }
    }
  };

  const handleVictory = (finalScore) => {
    setGameComplete(true);
    setGameActive(false);

    if (finalScore > highScore) {
      setHighScore(finalScore);
      setIsNewHighScore(true);
      if (deck?.id) {
        localStorage.setItem(`concentration-highscore-${deck.id}`, finalScore.toString());
      }
    }
  };

  const formatTime = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const totalPairs = tiles.length / 2;
  const getStarsCount = () => {
    if (moves <= totalPairs + 2) return 3;
    if (moves <= totalPairs + 6) return 2;
    return 1;
  };

  if (!cards || cards.length === 0) {
    return (
      <div className="concentration-game" style={{ padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading flashcards for Concentration...</p>
      </div>
    );
  }

  return (
    <div className="concentration-game">
      {/* Game Header Bar */}
      <div className="concentration-header">
        <div className="concentration-stat">
          <span className="concentration-stat__label">Time</span>
          <span className="concentration-stat__value">{formatTime(seconds)}</span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">Moves</span>
          <span className="concentration-stat__value">{moves}</span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">Score</span>
          <span className="concentration-stat__value">{score}</span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">Streak</span>
          <span className="concentration-stat__value" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <FlameIcon size={16} style={{ color: 'var(--accent-warning)' }} /> x{streak}
          </span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">High Score</span>
          <span className="concentration-stat__value">{highScore}</span>
        </div>
        <button
          className="btn-secondary"
          style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          onClick={startNewGame}
        >
          <RepeatIcon size={14} /> Restart
        </button>
      </div>

      {/* Memory Grid */}
      <div className="concentration-grid">
        {tiles.map(tile => {
          const isFlipped = flippedTiles.includes(tile.id);
          const isMatched = matchedTileIds.has(tile.id);
          const showBack = isFlipped || isMatched;

          return (
            <div
              key={tile.id}
              className={`concentration-card ${showBack ? 'concentration-card--flipped' : ''} ${isMatched ? 'concentration-card--matched' : ''}`}
              onClick={() => handleTileClick(tile)}
            >
              <div className="concentration-card__inner">
                {/* Front (Hidden) Face */}
                <div className="concentration-card__face concentration-card__face--front">
                  <span className="concentration-card__backmark"><CardIcon size={28} /></span>
                </div>
                {/* Back (Revealed) Face */}
                <div className="concentration-card__face concentration-card__face--back">
                  <span className="card-tile__type">{tile.type}</span>
                  <div className="card-tile__text">{tile.text}</div>
                  {tile.audioKey && (
                    <div className="card-tile__audio-icon" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <VolumeIcon size={12} /> Audio
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Victory Modal */}
      {gameComplete && (
        <div className="game-victory-overlay">
          <div className="game-victory-card">
            <div className="game-victory__stars" style={{ display: 'inline-flex', gap: '6px', color: 'var(--accent-warning)' }}>
              {Array.from({ length: 3 }).map((_, idx) => (
                <StarIcon key={idx} size={28} filled={idx < getStarsCount()} />
              ))}
            </div>
            <h2 className="game-victory__title">
              {isNewHighScore ? 'New High Score!' : 'Board Cleared!'}
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>You matched all memory pairs.</p>

            <div className="game-victory__stats">
              <div>
                <div className="concentration-stat__label">Final Score</div>
                <div className="concentration-stat__value">{score}</div>
              </div>
              <div>
                <div className="concentration-stat__label">Time</div>
                <div className="concentration-stat__value">{formatTime(seconds)}</div>
              </div>
              <div>
                <div className="concentration-stat__label">Moves</div>
                <div className="concentration-stat__value">{moves}</div>
              </div>
            </div>

            <div className="game-victory__actions">
              <button className="btn-accent" onClick={startNewGame}>
                <RepeatIcon size={15} /> Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
