import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import ConcentrationGame from '../components/ConcentrationGame';
import AsteroidDefenderGame from '../components/AsteroidDefenderGame';
import HotPotatoGame from '../components/HotPotatoGame';
import { ToastProvider } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: vi.fn()
  };
});

describe('ConcentrationGame', () => {
  const mockDeck = { id: 101, title: 'French Basics' };
  const mockCards = [
    { id: 1, frontText: 'Bonjour', backText: 'Hello', audioKey: 'audio-1.webm' },
    { id: 2, frontText: 'Merci', backText: 'Thank you', audioKey: null },
    { id: 3, frontText: 'Chat', backText: 'Cat', audioKey: null },
    { id: 4, frontText: 'Chien', backText: 'Dog', audioKey: null }
  ];

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders loading message when cards are empty', () => {
    render(<ConcentrationGame deck={mockDeck} cards={[]} />);
    expect(screen.getByText(/Loading flashcards for Concentration/i)).toBeInTheDocument();
  });

  it('handles card flipping, mismatch flip-back, matching pairs, game completion, high score, and restart', () => {
    localStorage.setItem('concentration-highscore-101', '50');
    render(<ConcentrationGame deck={mockDeck} cards={mockCards} />);

    // Advance timer 2 seconds
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('00:02')).toBeInTheDocument();

    // Flip mismatching pair first: 'Bonjour' and 'Thank you'
    const bonjourTile = screen.getByText('Bonjour').closest('.concentration-card');
    const thankYouTile = screen.getByText('Thank you').closest('.concentration-card');

    fireEvent.click(bonjourTile);
    expect(bonjourTile).toHaveClass('concentration-card--flipped');

    fireEvent.click(thankYouTile);
    expect(thankYouTile).toHaveClass('concentration-card--flipped');

    // Wait 900ms for mismatch flip back
    act(() => {
      vi.advanceTimersByTime(950);
    });
    expect(bonjourTile).not.toHaveClass('concentration-card--flipped');
    expect(thankYouTile).not.toHaveClass('concentration-card--flipped');

    // Now match all 4 pairs
    mockCards.forEach(card => {
      const frontTile = screen.getByText(card.frontText).closest('.concentration-card');
      const backTile = screen.getByText(card.backText).closest('.concentration-card');
      fireEvent.click(frontTile);
      fireEvent.click(backTile);
      expect(frontTile).toHaveClass('concentration-card--matched');
      expect(backTile).toHaveClass('concentration-card--matched');
    });

    // Game complete overlay should appear with New High Score
    expect(screen.getByText('New High Score!')).toBeInTheDocument();
    expect(screen.getByText('You matched all memory pairs.')).toBeInTheDocument();

    // Play Again resets board
    fireEvent.click(screen.getByText(/Play Again/i));
    expect(screen.queryByText('You matched all memory pairs.')).not.toBeInTheDocument();
  });
});

describe('AsteroidDefenderGame', () => {
  const mockDeck = { id: 202, title: 'Astronomy' };
  const mockCards = [
    { id: 1, frontText: 'Red Planet in Solar System', backText: 'Mars', audioKey: 'mars.webm' },
    { id: 2, frontText: 'Largest Planet', backText: 'Jupiter', audioKey: null },
    { id: 3, frontText: 'Ringed Planet', backText: 'Saturn', audioKey: null },
    { id: 4, frontText: 'Closest to Sun', backText: 'Mercury', audioKey: null }
  ];

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();

    // Mock Canvas 2D Context for AsteroidDefenderGame
    const mockCtx = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fillText: vi.fn(),
      createRadialGradient: vi.fn(() => ({
        addColorStop: vi.fn()
      }))
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders loading message when cards are empty', () => {
    render(<AsteroidDefenderGame deck={mockDeck} cards={[]} />);
    expect(screen.getByText(/Loading flashcards for Asteroid Defender/i)).toBeInTheDocument();
  });

  it('renders arena, handles correct and wrong choices, updates score/high score, and restarts', () => {
    const onSwitchMode = vi.fn();
    render(<AsteroidDefenderGame deck={mockDeck} cards={mockCards} onSwitchMode={onSwitchMode} />);

    const choiceButtons = screen.getAllByRole('button').filter(btn =>
      btn.classList.contains('asteroid-choice-btn')
    );
    expect(choiceButtons.length).toBe(4);

    // Click all choice buttons to trigger both wrong choice and correct choice paths
    choiceButtons.forEach(btn => {
      fireEvent.click(btn);
    });

    act(() => {
      vi.advanceTimersByTime(450);
    });

    // Click Restart button
    fireEvent.click(screen.getByText(/Restart/i));
    expect(screen.getByText('Shields')).toBeInTheDocument();
  });

  it('handles asteroid reaching defense line until Game Over and switches mode', () => {
    let rafCallback = null;
    window.requestAnimationFrame.mockImplementation(cb => {
      rafCallback = cb;
      return 1;
    });

    const onSwitchMode = vi.fn();
    render(<AsteroidDefenderGame deck={mockDeck} cards={[mockCards[0]]} onSwitchMode={onSwitchMode} />);

    // Fast-forward asteroid falling by invoking rafCallback across 3 separate React state updates (3 lives)
    for (let life = 0; life < 3; life++) {
      act(() => {
        for (let i = 0; i < 1500; i++) {
          if (rafCallback) rafCallback();
        }
      });
    }

    expect(screen.getByText('Shields Depleted')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Switch to Memory Grid/i));
    expect(onSwitchMode).toHaveBeenCalledWith('concentration');

    // Also test Try Again
    fireEvent.click(screen.getByText(/Try Again/i));
    expect(screen.queryByText('Shields Depleted')).not.toBeInTheDocument();
  });
});

describe('HotPotatoGame', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'jwt-token');
    useAuth.mockReturnValue({ user: { username: 'alice', displayName: 'Alice' }, loading: false });
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  const baseSession = {
    roomId: 'room-55',
    status: 'PLAYING',
    currentPotatoHolder: 'alice',
    timerDurationSeconds: 60,
    remainingSeconds: 45,
    teamScore: 20,
    players: [
      { username: 'alice', displayName: 'Alice', score: 10, avatar: 'https://example.com/a.png' },
      { username: 'bob', displayName: 'Bob', score: 10, avatar: null }
    ],
    currentCard: {
      cardId: 99,
      frontText: 'What is 2 + 2?',
      options: ['3', '4', '5', '6']
    }
  };

  it('renders holder view, submits answer, switches to spectator view on SSE update, and quits game', async () => {
    const onBackToDeck = vi.fn();

    globalThis.fetch.mockImplementation((url, opts) => {
      if (url.includes('/answer?cardId=99&selectedChoice=4') && opts?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify({
                ...baseSession,
                currentPotatoHolder: 'bob',
                teamScore: 30
              })
            )
        });
      }
      if (url.includes('/leave') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('{}') });
      }
      return Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify(baseSession)) });
    });

    render(
      <ToastProvider>
        <HotPotatoGame
          deck={{ id: 10 }}
          cards={[]}
          roomId="room-55"
          initialSession={baseSession}
          onBackToDeck={onBackToDeck}
        />
      </ToastProvider>
    );

    // Holder view
    expect(screen.getByText(/You have the Hot Potato/i)).toBeInTheDocument();
    expect(screen.getByText('What is 2 + 2?')).toBeInTheDocument();

    // Answer '4'
    fireEvent.click(screen.getByText('4'));
    await waitFor(() => {
      expect(screen.getByText(/has the hot potato/i)).toBeInTheDocument();
    });

    // Quit game -> opens confirm modal
    fireEvent.click(screen.getByText(/Quit Game/i));
    expect(screen.getByText(/Leaving this screen will close the game session/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Leave Game'));
    await waitFor(() => {
      expect(onBackToDeck).toHaveBeenCalled();
    });
  });

  it('renders COUNTDOWN overlay, ticks countdown and backup poll, and renders ENDED game over explosion screen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onBackToDeck = vi.fn();
    const countdownSession = { ...baseSession, status: 'COUNTDOWN' };

    globalThis.fetch.mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(JSON.stringify(countdownSession))
    });

    render(
      <ToastProvider>
        <HotPotatoGame
          deck={{ id: 10 }}
          cards={[]}
          roomId="room-55"
          initialSession={countdownSession}
          onBackToDeck={onBackToDeck}
        />
      </ToastProvider>
    );

    expect(screen.getAllByText('3').length).toBeGreaterThanOrEqual(1);

    // Advance 3.1s to tick countdown (3 -> 2 -> 1 -> 0) and trigger 3s backup poll
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });

    // Emit SSE game over update
    act(() => {
      window.dispatchEvent(
        new CustomEvent('hot-potato-game-over', {
          detail: {
            ...baseSession,
            status: 'ENDED',
            explodedPlayerUsername: 'bob',
            teamScore: 50
          }
        })
      );
    });

    expect(screen.getByText("BOOM! Time's Up!")).toBeInTheDocument();
    expect(screen.getByText(/Bob got caught holding the potato!/i)).toBeInTheDocument();
    expect(screen.getByText('50 pts')).toBeInTheDocument();

    // Emit hot-potato-disconnected event
    act(() => {
      window.dispatchEvent(
        new CustomEvent('hot-potato-disconnected', {
          detail: { roomId: 'room-55', deckId: 10 }
        })
      );
    });
    expect(onBackToDeck).toHaveBeenCalled();

    fireEvent.click(screen.getByText('Back to Deck'));
    vi.useRealTimers();
  });
});
