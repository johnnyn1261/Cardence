import { useState, useEffect, useRef } from 'react';
import { ShieldIcon, BoltIcon, RepeatIcon, RocketIcon, GridIcon } from './Icons';
import '../styles/asteroid.css';

export default function AsteroidDefenderGame({ deck, cards, onSwitchMode }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(1);
  const [highScore, setHighScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [gameActive, setGameActive] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [shaking, setShaking] = useState(false);

  // Active Target & Choices
  const [currentAsteroid, setCurrentAsteroid] = useState(null);
  const [choices, setChoices] = useState([]);

  // Physics State refs
  const stateRef = useRef({
    asteroids: [],
    lasers: [],
    particles: [],
    stars: [],
    turretAngle: 0,
    speed: 0.8
  });

  const audioRef = useRef(null);

  // Initialize Game
  useEffect(() => {
    if (!deck || !cards || cards.length === 0) return;

    const savedHighScore = localStorage.getItem(`asteroid-highscore-${deck.id}`);
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore, 10));
    }

    // Generate Stars
    const stars = [];
    for (let i = 0; i < 60; i++) {
      stars.push({
        x: Math.random() * 800,
        y: Math.random() * 400,
        radius: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.8 + 0.2,
        speed: Math.random() * 0.3 + 0.1
      });
    }
    stateRef.current.stars = stars;

    startNewGame();
  }, [deck?.id, cards]);

  const startNewGame = () => {
    if (!cards || cards.length === 0) return;

    setScore(0);
    setLives(3);
    setCombo(0);
    setWave(1);
    setGameOver(false);
    setGameActive(true);
    setIsNewHighScore(false);

    stateRef.current.asteroids = [];
    stateRef.current.lasers = [];
    stateRef.current.particles = [];
    stateRef.current.speed = 0.45;

    spawnAsteroid(cards);
  };

  const spawnAsteroid = (cardsList) => {
    if (!cardsList || cardsList.length === 0) return;

    const targetCard = cardsList[Math.floor(Math.random() * cardsList.length)];
    if (!targetCard) return;

    // Generate 3 distractors
    const distractors = cardsList
      .filter(c => c && c.id !== targetCard.id)
      .sort(() => 0.5 - Math.random())
      .slice(0, 3)
      .map(c => c.backText || 'Option');

    // If fewer than 3 distractors, add generic fallback
    while (distractors.length < 3) {
      distractors.push(`Option ${distractors.length + 1}`);
    }

    const allChoices = [(targetCard.backText || 'Answer'), ...distractors].sort(() => 0.5 - Math.random());

    const frontText = targetCard.frontText || '';
    // Calculate radius dynamically so text is spacious and never compressed
    const baseRadius = Math.max(50, Math.min(85, Math.ceil(frontText.length * 4.2) + 24));

    // Generate irregular 12-vertex jagged rock shape
    const numVertices = 12;
    const vertices = [];
    for (let i = 0; i < numVertices; i++) {
      const angle = (i / numVertices) * Math.PI * 2;
      const r = baseRadius * (0.82 + Math.random() * 0.36);
      vertices.push({
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r
      });
    }

    // Generate craters
    const craters = [];
    for (let i = 0; i < 3; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 0.45 * baseRadius;
      craters.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        r: Math.max(4, baseRadius * (0.08 + Math.random() * 0.12))
      });
    }

    const newAst = {
      id: Date.now() + Math.random(),
      card: targetCard,
      x: Math.max(baseRadius + 30, Math.min(800 - baseRadius - 30, 120 + Math.random() * 560)),
      y: -baseRadius,
      radius: baseRadius,
      vertices,
      craters,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.015,
      hit: false
    };

    setCurrentAsteroid(newAst);
    setChoices(allChoices);
    stateRef.current.asteroids = [newAst];
  };

  // Canvas Render Loop
  useEffect(() => {
    let animId = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw Stars
      stateRef.current.stars.forEach(star => {
        star.y += star.speed;
        if (star.y > canvas.height) star.y = 0;
        ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw Turret Base at bottom center
      const turretX = canvas.width / 2;
      const turretY = canvas.height - 20;

      ctx.save();
      ctx.translate(turretX, turretY);
      ctx.rotate(stateRef.current.turretAngle);
      // Turret Barrel
      ctx.fillStyle = 'rgb(108, 187, 175)';
      ctx.fillRect(-6, -24, 12, 24);
      // Turret Dome
      ctx.fillStyle = '#1e1e1e';
      ctx.strokeStyle = 'rgb(108, 187, 175)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Update & Draw Lasers
      stateRef.current.lasers = stateRef.current.lasers.filter(laser => {
        laser.x += laser.vx;
        laser.y += laser.vy;

        ctx.strokeStyle = '#6cbbaf';
        ctx.shadowColor = '#6cbbaf';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(laser.x, laser.y);
        ctx.lineTo(laser.x - laser.vx * 2, laser.y - laser.vy * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        return laser.y > 0 && laser.x > 0 && laser.x < canvas.width;
      });

      // Update & Draw Particles
      stateRef.current.particles = stateRef.current.particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.02;

        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        return p.alpha > 0;
      });

      // Update & Draw Asteroids
      if (gameActive && !gameOver) {
        stateRef.current.asteroids.forEach(ast => {
          if (ast.hit) return;

          ast.y += stateRef.current.speed;
          ast.rotation += ast.rotationSpeed;

          // Point turret toward asteroid
          const dx = ast.x - turretX;
          const dy = ast.y - turretY;
          stateRef.current.turretAngle = Math.atan2(dy, dx) + Math.PI / 2;

          // Draw Jagged Rocky Asteroid (Rotated)
          ctx.save();
          ctx.translate(ast.x, ast.y);
          ctx.rotate(ast.rotation);

          // Radial 3D Rock Gradient
          const rockGrad = ctx.createRadialGradient(
            -ast.radius * 0.3, -ast.radius * 0.3, ast.radius * 0.1,
            0, 0, ast.radius * 1.2
          );
          rockGrad.addColorStop(0, '#5c646c');
          rockGrad.addColorStop(0.5, '#383e44');
          rockGrad.addColorStop(1, '#1b1e22');

          ctx.fillStyle = rockGrad;
          ctx.strokeStyle = '#6cbbaf';
          ctx.lineWidth = 2.5;

          // Draw Jagged Polygon Body
          ctx.beginPath();
          if (ast.vertices && ast.vertices.length > 0) {
            ctx.moveTo(ast.vertices[0].x, ast.vertices[0].y);
            for (let i = 1; i < ast.vertices.length; i++) {
              ctx.lineTo(ast.vertices[i].x, ast.vertices[i].y);
            }
            ctx.closePath();
          } else {
            ctx.arc(0, 0, ast.radius, 0, Math.PI * 2);
          }
          ctx.fill();
          ctx.stroke();

          // Draw Craters
          if (ast.craters) {
            ctx.fillStyle = 'rgba(15, 18, 22, 0.7)';
            ctx.strokeStyle = 'rgba(92, 100, 108, 0.4)';
            ctx.lineWidth = 1.5;
            ast.craters.forEach(crater => {
              ctx.beginPath();
              ctx.arc(crater.x, crater.y, crater.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });
          }

          ctx.restore();

          // Draw Card Text on Asteroid (Horizontal & Spacious)
          const text = ast.card?.frontText || '';
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 15px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 1;

          // Wrap into 2 lines if longer than 12 chars
          if (text.length > 12 && text.includes(' ')) {
            const words = text.split(' ');
            const mid = Math.ceil(words.length / 2);
            const line1 = words.slice(0, mid).join(' ');
            const line2 = words.slice(mid).join(' ');

            ctx.fillText(line1, ast.x, ast.y - 10);
            ctx.fillText(line2, ast.x, ast.y + 10);
          } else {
            ctx.fillText(text, ast.x, ast.y);
          }

          ctx.restore();

          // Check if reached bottom defense line
          if (ast.y >= canvas.height - 40) {
            ast.hit = true;
            handleAsteroidImpact(ast);
          }
        });
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [gameActive, gameOver]);

  const playCardAudio = (audioKey) => {
    if (!audioKey) return;
    try {
      if (audioRef.current) audioRef.current.pause();
      const token = localStorage.getItem('token');
      const audioUrl = `/api/cards/audio/${audioKey}?token=${encodeURIComponent(token)}`;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.play().catch(() => {});
    } catch (e) {}
  };

  const handleChoiceClick = (choiceText, e) => {
    if (e && e.currentTarget) {
      e.currentTarget.blur();
    }
    if (!gameActive || gameOver || !currentAsteroid) return;

    if (choiceText === currentAsteroid.card.backText) {
      // CORRECT CHOICE -> Fire Laser!
      const turretX = 400;
      const turretY = 500;
      const targetX = currentAsteroid.x;
      const targetY = currentAsteroid.y;

      const angle = Math.atan2(targetY - turretY, targetX - turretX);
      const speed = 18;

      stateRef.current.lasers.push({
        x: turretX,
        y: turretY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed
      });

      // Particle Explosion
      for (let i = 0; i < 20; i++) {
        stateRef.current.particles.push({
          x: targetX,
          y: targetY,
          vx: (Math.random() - 0.5) * 8,
          vy: (Math.random() - 0.5) * 8,
          radius: Math.random() * 4 + 2,
          color: '108, 187, 175',
          alpha: 1
        });
      }

      playCardAudio(currentAsteroid.card.audioKey);

      // Smaller scoring starting at 1 (+ combo bonus)
      const points = 1 + combo;
      const newScore = score + points;
      setScore(newScore);
      setCombo(c => c + 1);

      // Progressively increase asteroid fall speed as score increases (very relaxed curve)
      stateRef.current.speed = Math.min(2.0, 0.45 + (newScore * 0.015));

      // Check High Score
      if (newScore > highScore) {
        setHighScore(newScore);
        setIsNewHighScore(true);
        if (deck?.id) {
          localStorage.setItem(`asteroid-highscore-${deck.id}`, newScore.toString());
        }
      }

      // Next Asteroid
      setTimeout(() => {
        spawnAsteroid(cards);
      }, 300);
    } else {
      // WRONG CHOICE -> Reset combo to 0 and deduct 5 points (clamped at 0)
      setCombo(0);
      setScore(s => Math.max(0, s - 5));
      setShaking(true);
      setTimeout(() => setShaking(false), 400);
    }
  };

  const handleAsteroidImpact = (ast) => {
    setShaking(true);
    setTimeout(() => setShaking(false), 400);
    setCombo(0);
    setScore(s => Math.max(0, s - 5));

    setLives(prev => {
      const nextLives = prev - 1;
      if (nextLives <= 0) {
        setGameOver(true);
        setGameActive(false);
      } else {
        spawnAsteroid(cards);
      }
      return nextLives;
    });
  };

  if (!cards || cards.length === 0) {
    return (
      <div className="asteroid-game" style={{ padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading flashcards for Asteroid Defender...</p>
      </div>
    );
  }

  return (
    <div className="asteroid-game">
      {/* Header Bar */}
      <div className="asteroid-header">
        <div className="concentration-stat">
          <span className="concentration-stat__label">Shields</span>
          <span className="concentration-stat__value" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            {Array.from({ length: 3 }).map((_, i) => (
              <ShieldIcon
                key={i}
                size={16}
                filled={i < lives}
                style={{ color: i < lives ? 'var(--accent-primary)' : 'var(--text-muted)', opacity: i < lives ? 1 : 0.35 }}
              />
            ))}
          </span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">Score</span>
          <span className="concentration-stat__value">{score}</span>
        </div>
        <div className="concentration-stat">
          <span className="concentration-stat__label">Combo</span>
          <span className="concentration-stat__value" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <BoltIcon size={15} style={{ color: 'var(--accent-warning)' }} /> x{combo}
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

      {/* Arcade Arena Box */}
      <div className={`asteroid-arena ${shaking ? 'asteroid-canvas--shake' : ''}`}>
        <canvas
          ref={canvasRef}
          width={800}
          height={520}
          className="asteroid-canvas"
        />

        {/* Defense Controls */}
        <div className="asteroid-controls-bar">
          <div className="asteroid-choices-grid">
            {choices.map((choice, index) => (
              <button
                key={index}
                className="asteroid-choice-btn"
                onClick={(e) => handleChoiceClick(choice, e)}
                disabled={gameOver || !gameActive}
              >
                {choice}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Game Over Modal */}
      {gameOver && (
        <div className="game-victory-overlay">
          <div className="game-victory-card">
            <div className="game-victory__stars" style={{ color: 'var(--accent-primary)', display: 'inline-flex', justifyContent: 'center' }}>
              <RocketIcon size={34} />
            </div>
            <h2 className="game-victory__title">
              {isNewHighScore ? 'New High Score!' : 'Shields Depleted'}
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>Your defense line was breached.</p>

            <div className="game-victory__stats">
              <div>
                <div className="concentration-stat__label">Final Score</div>
                <div className="concentration-stat__value">{score}</div>
              </div>
              <div>
                <div className="concentration-stat__label">High Score</div>
                <div className="concentration-stat__value">{highScore}</div>
              </div>
            </div>

            <div className="game-victory__actions">
              <button className="btn-accent" onClick={startNewGame}>
                <RepeatIcon size={15} /> Try Again
              </button>
              {onSwitchMode && (
                <button className="btn-secondary" onClick={() => onSwitchMode('concentration')}>
                  <GridIcon size={15} /> Switch to Memory Grid
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
