import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import DeckDetailPage from '../pages/DeckDetailPage';
import StudyPage from '../pages/StudyPage';
import { apiFetch } from '../api/client';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../api/client', () => ({
  apiFetch: vi.fn(),
}));

const mockShowToast = vi.fn();
let mockUser = { username: 'johndoe', displayName: 'John Doe', email: 'john@example.com' };

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('../context/ToastContext', () => ({
  useToast: () => ({ showToast: mockShowToast, dismissToast: vi.fn() }),
}));

vi.mock('../components/Navbar', () => ({
  default: () => <nav data-testid="mock-navbar">Navbar</nav>,
}));

vi.mock('../components/Footer', () => ({
  default: () => <footer data-testid="mock-footer">Footer</footer>,
}));

vi.mock('../components/HotPotatoLobbyModal', () => ({
  default: ({ initialSession, onStartGame, onClose }) => (
    <div data-testid="mock-hotpotato-lobby">
      <span>Lobby Room: {initialSession?.roomId}</span>
      <button onClick={() => onStartGame(initialSession)}>Start Hot Potato Game</button>
      <button onClick={onClose}>Close Lobby</button>
    </div>
  ),
}));

vi.mock('../components/ConcentrationGame', () => ({
  default: ({ deck, cards }) => (
    <div data-testid="mock-concentration-game">
      Concentration Mode: {deck?.title} ({cards?.length} cards)
    </div>
  ),
}));

vi.mock('../components/AsteroidDefenderGame', () => ({
  default: ({ deck, cards }) => (
    <div data-testid="mock-asteroid-game">
      Asteroid Mode: {deck?.title} ({cards?.length} cards)
    </div>
  ),
}));

vi.mock('../components/HotPotatoGame', () => ({
  default: ({ deck, roomId, onBackToDeck }) => (
    <div data-testid="mock-hotpotato-game">
      <span>Hot Potato Game Room: {roomId} ({deck?.title})</span>
      <button onClick={onBackToDeck}>Back To Deck</button>
    </div>
  ),
}));

const sampleDeck = {
  id: 55,
  title: 'Spanish 101',
  description: 'Essential conversational phrases',
  collectionId: 10,
  isPublic: false,
};

const sampleCards = [
  {
    id: 1,
    frontText: 'Hola',
    backText: 'Hello',
    position: 0,
    audioUrl: 'https://cdn.example.com/hola.webm',
    audioKey: 'audio/hola.webm',
    createdAt: '2026-10-20T10:00:00Z',
    updatedAt: '2026-10-21T10:00:00Z',
  },
  {
    id: 2,
    frontText: 'Adiós',
    backText: 'Goodbye',
    position: 1,
    audioUrl: null,
    audioKey: null,
    createdAt: '2026-10-21T09:00:00Z',
    updatedAt: '2026-10-20T09:00:00Z',
  },
  {
    id: 3,
    frontText: 'Gracias',
    backText: 'Thank you',
    position: 2,
    audioUrl: null,
    audioKey: null,
    createdAt: '2026-10-19T08:00:00Z',
    updatedAt: '2026-10-19T08:00:00Z',
  },
];

describe('DeckDetailPage & StudyPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockUser = { username: 'johndoe', displayName: 'John Doe', email: 'john@example.com' };

    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    );
  });

  describe('DeckDetailPage', () => {
    const renderDeckDetail = (initialPath = '/decks/55-spanish-101') =>
      render(
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/decks/:deckId" element={<DeckDetailPage />} />
          </Routes>
        </MemoryRouter>
      );

    const setupDeckDetailMock = (
      deck = sampleDeck,
      cards = sampleCards,
      collaborators = [{ id: 1, username: 'partner' }]
    ) => {
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/55' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(deck);
        }
        if (endpoint === '/decks/55/cards' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(cards);
        }
        if (endpoint === '/collections/10/collaborators') {
          return Promise.resolve(collaborators);
        }
        if (endpoint === '/decks/55/cards/reorder' && options.method === 'PUT') {
          return Promise.resolve({});
        }
        return Promise.resolve({});
      });
    };

    it('renders empty state when deck has no cards', async () => {
      setupDeckDetailMock(sampleDeck, []);
      renderDeckDetail();

      await waitFor(() => {
        expect(screen.getByText('Spanish 101')).toBeInTheDocument();
        expect(screen.getByText('No cards in this deck')).toBeInTheDocument();
      });
    });

    it('displays deck info and cards, supports filtering, sorting, flipping cards, and show-both-sides toggle', async () => {
      setupDeckDetailMock();
      renderDeckDetail();

      await waitFor(() => {
        expect(screen.getByText('Spanish 101')).toBeInTheDocument();
        expect(screen.getByText('Hola')).toBeInTheDocument();
        expect(screen.getByText('Adiós')).toBeInTheDocument();
        expect(screen.getByText('Gracias')).toBeInTheDocument();
      });

      // Flip individual card on click
      const holaCardItem = screen.getByText('Hola').closest('.flashcard-item');
      expect(holaCardItem).not.toHaveClass('flipped');
      fireEvent.click(holaCardItem);
      expect(holaCardItem).toHaveClass('flipped');

      // Flip All Back & Flip All Front
      fireEvent.click(screen.getByTitle('Flip All Cards Back'));
      const adiosCardItem = screen.getByText('Adiós').closest('.flashcard-item');
      expect(adiosCardItem).toHaveClass('flipped');

      fireEvent.click(screen.getByTitle('Flip All Cards Front'));
      expect(adiosCardItem).not.toHaveClass('flipped');

      // Show both sides toggle
      const showBothToggle = screen.getByLabelText('Show both sides');
      fireEvent.click(showBothToggle);
      expect(localStorage.getItem('pref-show-both-sides')).toBe('true');
      fireEvent.click(showBothToggle);
      expect(localStorage.getItem('pref-show-both-sides')).toBe('false');

      // Sorting options
      const sortSelect = document.querySelector('.sort-select');
      fireEvent.change(sortSelect, { target: { value: 'alpha-asc' } });
      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith(
          '/decks/55/cards/reorder',
          expect.objectContaining({ method: 'PUT' })
        );
      });

      fireEvent.change(sortSelect, { target: { value: 'alpha-desc' } });
      fireEvent.change(sortSelect, { target: { value: 'newest' } });
      fireEvent.change(sortSelect, { target: { value: 'oldest' } });
      fireEvent.change(sortSelect, { target: { value: 'modified' } });

      // Filtering cards
      const filterInput = screen.getByPlaceholderText('Quick filter cards...');
      fireEvent.change(filterInput, { target: { value: 'Gracias' } });
      expect(screen.getByText('Gracias')).toBeInTheDocument();
      expect(screen.queryByText('Hola')).not.toBeInTheDocument();

      // Filter with no matching results
      fireEvent.change(filterInput, { target: { value: 'NonexistentTermXYZ' } });
      expect(screen.getByText('No matching cards')).toBeInTheDocument();

      // Clear filter button
      fireEvent.click(screen.getByRole('button', { name: 'Clear Filter' }));
      expect(screen.getByText('Hola')).toBeInTheDocument();
    });

    it('adds a new card with recorded voice audio, edits a card, deletes a card, and plays audio', async () => {
      setupDeckDetailMock();

      // Mock MediaRecorder & getUserMedia for voice recording
      const stopTrackMock = vi.fn();
      Object.defineProperty(navigator, 'mediaDevices', {
        writable: true,
        configurable: true,
        value: {
          getUserMedia: vi.fn(() =>
            Promise.resolve({
              getTracks: () => [{ stop: stopTrackMock }],
            })
          ),
        },
      });

      class MockMediaRecorder {
        constructor(stream) {
          this.stream = stream;
          this.state = 'inactive';
          this.ondataavailable = null;
          this.onstop = null;
        }
        start() {
          this.state = 'recording';
        }
        pause() {
          this.state = 'paused';
        }
        resume() {
          this.state = 'recording';
        }
        stop() {
          this.state = 'inactive';
          if (this.ondataavailable) {
            this.ondataavailable({ data: new Blob(['audio-bytes'], { type: 'audio/webm' }) });
          }
          if (this.onstop) {
            this.onstop();
          }
        }
      }
      global.MediaRecorder = MockMediaRecorder;

      renderDeckDetail();

      await waitFor(() => {
        expect(screen.getByText('Hola')).toBeInTheDocument();
      });

      // Play audio annotation on existing card
      const playAudioBtn = screen.getByTitle('Play voice annotation');
      fireEvent.click(playAudioBtn);
      expect(playAudioBtn).toHaveClass('btn-audio-emoji--playing');
      // Clicking again pauses audio
      fireEvent.click(playAudioBtn);
      expect(playAudioBtn).not.toHaveClass('btn-audio-emoji--playing');

      // Open Add Card modal
      fireEvent.click(screen.getByRole('button', { name: /Add Card/i }));
      expect(screen.getByText('Add New Flashcard')).toBeInTheDocument();

      // Fill front and back text
      fireEvent.change(screen.getByLabelText(/^Front Content/i), {
        target: { value: 'Buenos días' },
      });
      fireEvent.change(screen.getByLabelText(/^Back Content/i), {
        target: { value: 'Good morning' },
      });

      // Enable voice recording and record audio
      fireEvent.click(screen.getByLabelText('Add voice to back content'));
      fireEvent.click(screen.getByTitle('Start Recording'));

      await waitFor(() => {
        expect(screen.getByTitle('Pause Recording')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTitle('Pause Recording'));
      expect(screen.getByTitle('Resume Recording')).toBeInTheDocument();

      fireEvent.click(screen.getByTitle('Resume Recording'));
      expect(screen.getByTitle('Stop Recording')).toBeInTheDocument();

      fireEvent.click(screen.getByTitle('Stop Recording'));
      await waitFor(() => {
        expect(screen.getByTitle('Clear Audio')).toBeInTheDocument();
      });

      // Mock upload-url and card creation
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/55/cards/upload-url' && options.method === 'POST') {
          return Promise.resolve({
            uploadUrl: 'http://minio/upload-card-audio',
            audioKey: 'audio/buenos-dias.webm',
          });
        }
        if (endpoint === '/decks/55/cards' && options.method === 'POST') {
          return Promise.resolve({
            id: 4,
            frontText: 'Buenos días',
            backText: 'Good morning',
            audioKey: 'audio/buenos-dias.webm',
            audioUrl: 'https://cdn.example.com/buenos-dias.webm',
            position: 3,
            createdAt: '2026-10-25T10:00:00Z',
            updatedAt: '2026-10-25T10:00:00Z',
          });
        }
        return Promise.resolve({});
      });

      fireEvent.click(screen.getByRole('button', { name: 'Save Card' }));

      await waitFor(() => {
        expect(screen.getByText('Buenos días')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Card created successfully!', 'success');
      });

      // Edit existing card
      const editCardBtns = screen.getAllByTitle('Edit card');
      fireEvent.click(editCardBtns[0]);
      expect(screen.getByText('Edit Flashcard')).toBeInTheDocument();

      apiFetch.mockResolvedValueOnce({
        id: 4,
        frontText: 'Buenas noches',
        backText: 'Good night',
        position: 3,
        createdAt: '2026-10-25T10:00:00Z',
        updatedAt: '2026-10-25T11:00:00Z',
      });

      fireEvent.change(screen.getByLabelText(/^Front Content/i), {
        target: { value: 'Buenas noches' },
      });
      fireEvent.change(screen.getByLabelText(/^Back Content/i), {
        target: { value: 'Good night' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save Card' }));

      await waitFor(() => {
        expect(screen.getByText('Buenas noches')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Card updated successfully!', 'success');
      });

      // Delete card via ConfirmModal
      const deleteCardBtns = screen.getAllByTitle('Delete card');
      fireEvent.click(deleteCardBtns[0]);
      expect(screen.getByText('Are you sure you want to delete this card?')).toBeInTheDocument();

      apiFetch.mockResolvedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(screen.queryByText('Buenas noches')).not.toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Card deleted successfully!', 'success');
      });
    });

    it('launches Study mode (front/back), Concentration game, Asteroid game, and Hot Potato multiplayer lobby', async () => {
      setupDeckDetailMock();
      renderDeckDetail();

      await waitFor(() => {
        expect(screen.getByText('Spanish 101')).toBeInTheDocument();
      });

      // Study Deck -> From the Front
      fireEvent.click(screen.getByRole('button', { name: /Study Deck/i }));
      fireEvent.click(screen.getByRole('button', { name: /From the Front/i }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55/study?direction=front&mode=flashcards');

      // Study Deck -> From the Back
      fireEvent.click(screen.getByRole('button', { name: /Study Deck/i }));
      fireEvent.click(screen.getByRole('button', { name: /From the Back/i }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55/study?direction=back&mode=flashcards');

      // Games -> Concentration
      fireEvent.click(screen.getByRole('button', { name: /Games/i }));
      fireEvent.click(screen.getByRole('button', { name: /Concentration/i }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55/study?mode=concentration');

      // Games -> Asteroid Defender
      fireEvent.click(screen.getByRole('button', { name: /Games/i }));
      fireEvent.click(screen.getByRole('button', { name: /Asteroid Defender/i }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55/study?mode=asteroid');

      // Games -> Hot Potato (Multiplayer)
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/hot-potato/create?deckId=55' && options.method === 'POST') {
          return Promise.resolve({ roomId: 'ROOM-777', hostUsername: 'johndoe' });
        }
        return Promise.resolve({});
      });

      fireEvent.click(screen.getByRole('button', { name: /Games/i }));
      const hotPotatoBtn = screen.getByRole('button', { name: /Hot Potato \(Multiplayer\)/i });
      expect(hotPotatoBtn).not.toBeDisabled();
      fireEvent.click(hotPotatoBtn);

      await waitFor(() => {
        expect(screen.getByTestId('mock-hotpotato-lobby')).toBeInTheDocument();
        expect(screen.getByText('Lobby Room: ROOM-777')).toBeInTheDocument();
      });

      // Start Hot Potato game from lobby modal
      fireEvent.click(screen.getByRole('button', { name: 'Start Hot Potato Game' }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55/study?mode=hotpotato&roomId=ROOM-777');
    });

    it('handles desktop & touch drag-and-drop card reordering, modal validation errors, mic permission errors, and custom events', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      setupDeckDetailMock();
      renderDeckDetail();

      await waitFor(() => {
        expect(screen.getByText('Hola')).toBeInTheDocument();
        expect(screen.getByText('Adiós')).toBeInTheDocument();
      });

      // Desktop drag-and-drop reorder between card index 0 and index 1
      const wrappers = document.querySelectorAll('.flashcard-wrapper');
      const dataTransfer = {
        effectAllowed: '',
        setData: vi.fn(),
      };

      fireEvent.dragStart(wrappers[0], { dataTransfer });
      fireEvent.dragOver(wrappers[1], { dataTransfer });
      fireEvent.dragEnter(wrappers[1], { dataTransfer });
      fireEvent.dragEnd(wrappers[0], { dataTransfer });

      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith(
          '/decks/55/cards/reorder',
          expect.objectContaining({ method: 'PUT' })
        );
      });

      // Touch drag-and-drop card reorder
      document.elementFromPoint = vi.fn(() => wrappers[1]);
      fireEvent.touchStart(wrappers[0], { touches: [{ clientX: 50, clientY: 50 }] });
      act(() => {
        vi.advanceTimersByTime(650);
      });
      fireEvent.touchMove(wrappers[0], { touches: [{ clientX: 80, clientY: 120 }] });
      fireEvent.touchEnd(wrappers[0]);

      // Card Modal validation errors & Microphone permission denied
      Object.defineProperty(navigator, 'mediaDevices', {
        writable: true,
        configurable: true,
        value: {
          getUserMedia: vi.fn(() =>
            Promise.reject(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }))
          ),
        },
      });

      fireEvent.click(screen.getByRole('button', { name: /Add Card/i }));
      fireEvent.change(screen.getByLabelText(/^Front Content/i), { target: { value: '   ' } });
      fireEvent.change(screen.getByLabelText(/^Back Content/i), { target: { value: '   ' } });
      fireEvent.submit(document.querySelector('.modal-form'));
      expect(screen.getByText('Front and back text are required')).toBeInTheDocument();

      // Test microphone permission denied toast
      fireEvent.click(screen.getByLabelText('Add voice to back content'));
      fireEvent.click(screen.getByTitle('Start Recording'));
      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith(
          expect.stringContaining('Microphone permission denied')
        );
      });

      // Close modal
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      // Trigger hot-potato-join-lobby and shared-collection-updated events
      act(() => {
        window.dispatchEvent(
          new CustomEvent('hot-potato-join-lobby', { detail: { roomId: 'JOINED-123' } })
        );
        window.dispatchEvent(new Event('shared-collection-updated'));
      });

      await waitFor(() => {
        expect(screen.getByText('Lobby Room: JOINED-123')).toBeInTheDocument();
      });

      vi.useRealTimers();
    });
  });

  describe('StudyPage', () => {
    const renderStudyPage = (initialEntry = '/decks/55/study?direction=front&mode=flashcards') =>
      render(
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/decks/:deckId/study" element={<StudyPage />} />
          </Routes>
        </MemoryRouter>
      );

    const setupStudyMock = (deck = sampleDeck, cards = sampleCards) => {
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/55') return Promise.resolve(deck);
        if (endpoint === '/decks/55/cards') return Promise.resolve(cards);
        if (endpoint === '/study/log' && options.method === 'POST') return Promise.resolve({});
        if (endpoint === '/study/session' && options.method === 'POST') return Promise.resolve({});
        return Promise.resolve({});
      });
    };

    it('renders flashcards, flips cards, navigates next/previous, loops with Repeat, and logs session stats', async () => {
      localStorage.setItem('pref-daily-goal-type', 'cards');
      localStorage.setItem('pref-daily-goal-value', '2');
      setupStudyMock();

      const { unmount } = renderStudyPage('/decks/55/study?direction=front&mode=flashcards');

      await waitFor(() => {
        expect(screen.getByText('Studying: Spanish 101')).toBeInTheDocument();
        expect(screen.getByText('1/3')).toBeInTheDocument();
        expect(screen.getByText('Hola')).toBeInTheDocument();
      });

      // Verify initial card practice logged
      expect(apiFetch).toHaveBeenCalledWith(
        '/study/log',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ cardId: 1 }),
        })
      );

      // Previous button is disabled on first card when repeat is off
      const prevBtn = screen.getByRole('button', { name: /Previous/i });
      const nextBtn = screen.getByRole('button', { name: /Next/i });
      expect(prevBtn).toBeDisabled();

      // Flip first card (1 of 2 towards daily card goal)
      const cardItem = screen.getByText('Hola').closest('.flashcard-item');
      fireEvent.click(cardItem);
      expect(cardItem).toHaveClass('flipped');
      expect(screen.getByText('1 of 2 cards daily flip goal')).toBeInTheDocument();

      // Play audio on back of first card
      const audioBtn = screen.getByTitle('Play voice annotation');
      fireEvent.click(audioBtn);
      expect(audioBtn).toHaveClass('btn-audio-emoji--playing');
      fireEvent.click(audioBtn);

      // Advance to second card
      fireEvent.click(nextBtn);
      await waitFor(() => {
        expect(screen.getByText('2/3')).toBeInTheDocument();
        expect(screen.getByText('Adiós')).toBeInTheDocument();
      });

      // Flip second card -> achieves 2/2 daily goal and triggers fireworks!
      const secondCardItem = screen.getByText('Adiós').closest('.flashcard-item');
      fireEvent.click(secondCardItem);
      await waitFor(() => {
        expect(screen.getByText('Daily Goal Achieved')).toBeInTheDocument();
        expect(screen.getByText('100%')).toBeInTheDocument();
      });

      // Toggle daily goal collapse/expand
      fireEvent.click(screen.getByText('Daily Goal Achieved'));
      expect(screen.getByText('2 of 2 cards daily flip goal')).toBeInTheDocument();

      // Advance to third (last) card
      fireEvent.click(nextBtn);
      await waitFor(() => {
        expect(screen.getByText('3/3')).toBeInTheDocument();
        expect(screen.getByText('Gracias')).toBeInTheDocument();
      });
      expect(nextBtn).toBeDisabled();

      // Enable Repeat Loop so Next wraps around to card 1 and Previous wraps to card 3
      const repeatBtn = screen.getByLabelText('Toggle Repeat');
      fireEvent.click(repeatBtn);
      expect(mockShowToast).toHaveBeenCalledWith('Repeat enabled', 'info');
      expect(nextBtn).not.toBeDisabled();

      fireEvent.click(nextBtn);
      await waitFor(() => {
        expect(screen.getByText('1/3')).toBeInTheDocument();
      });

      fireEvent.click(prevBtn);
      await waitFor(() => {
        expect(screen.getByText('3/3')).toBeInTheDocument();
      });

      // Navigate to Study Settings and Exit Study
      fireEvent.click(screen.getByLabelText('Study Settings'));
      expect(mockNavigate).toHaveBeenCalledWith('/settings', { state: { defaultTab: 'study' } });

      fireEvent.click(screen.getByLabelText('Exit Study'));
      expect(mockNavigate).toHaveBeenCalledWith(-1);

      unmount();
    });

    it('supports Autoplay mode and renders Concentration, Asteroid, and Hot Potato game modes', async () => {
      setupStudyMock();

      // Test Autoplay toggle in flashcards mode
      const { unmount } = renderStudyPage('/decks/55/study?direction=back&mode=flashcards');
      await waitFor(() => {
        expect(screen.getByText('Studying: Spanish 101')).toBeInTheDocument();
      });

      const autoplayBtn = screen.getByLabelText('Start Autoplay');
      fireEvent.click(autoplayBtn);
      expect(screen.getByLabelText('Pause Autoplay')).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('Pause Autoplay'));
      unmount();

      // Concentration game mode
      const { unmount: unmountConc } = renderStudyPage('/decks/55/study?mode=concentration');
      await waitFor(() => {
        expect(screen.getByTestId('mock-concentration-game')).toBeInTheDocument();
      });
      unmountConc();

      // Asteroid Defender game mode
      const { unmount: unmountAst } = renderStudyPage('/decks/55/study?mode=asteroid');
      await waitFor(() => {
        expect(screen.getByTestId('mock-asteroid-game')).toBeInTheDocument();
      });
      unmountAst();

      // Hot Potato game mode
      renderStudyPage('/decks/55/study?mode=hotpotato&roomId=ROOM-99');
      await waitFor(() => {
        expect(screen.getByTestId('mock-hotpotato-game')).toBeInTheDocument();
        expect(screen.getByText(/Hot Potato Game Room: ROOM-99/i)).toBeInTheDocument();
      });
      fireEvent.click(screen.getByRole('button', { name: 'Back To Deck' }));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/55');
    });

    it('advances cards automatically when Autoplay is active, auto-plays audio on flip, and logs session heartbeats', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      localStorage.setItem('pref-daily-goal-type', 'time');
      localStorage.setItem('pref-daily-goal-value', '1');
      localStorage.setItem('pref-autoplay-duration', '1');
      localStorage.setItem('pref-play-audio-on-flip', 'true');

      setupStudyMock();

      const { unmount } = renderStudyPage('/decks/55/study?direction=front&mode=flashcards');

      await waitFor(() => {
        expect(screen.getByText('Hola')).toBeInTheDocument();
      });

      // Start Autoplay
      fireEvent.click(screen.getByLabelText('Start Autoplay'));

      // Advance 1s -> flips card 1 and triggers playAudioOnFlip after 500ms
      act(() => {
        vi.advanceTimersByTime(1100);
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });

      // Advance another 1s -> moves to card 2
      act(() => {
        vi.advanceTimersByTime(1100);
      });

      await waitFor(() => {
        expect(screen.getByText('2/3')).toBeInTheDocument();
      });

      // Advance 15s -> triggers /study/session heartbeat
      await act(async () => {
        vi.advanceTimersByTime(15000);
      });

      expect(apiFetch).toHaveBeenCalledWith(
        '/study/session',
        expect.objectContaining({ method: 'POST' })
      );

      // Trigger visibilitychange event
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });

      unmount();
      vi.useRealTimers();
    });
  });
});
