import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import DashboardPage from '../pages/DashboardPage';
import CollectionDetailPage from '../pages/CollectionDetailPage';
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

vi.mock('../components/ShareCollectionModal', () => ({
  default: ({ collection, isOwner, onClose }) => (
    <div data-testid="mock-share-modal">
      <span>Sharing: {collection?.name}</span>
      <span>{isOwner ? 'OwnerMode' : 'CollabMode'}</span>
      <button onClick={onClose}>Close Share Modal</button>
    </div>
  ),
}));

const sampleCollections = [
  {
    id: 10,
    name: 'Biology 101',
    description: 'Cell structure and genetics',
    deckCount: 2,
    isFavorite: true,
    isOwner: true,
    isShared: true,
    collaboratorCount: 2,
    updatedAt: '2026-10-20T10:00:00Z',
  },
  {
    id: 20,
    name: 'Shared Chemistry',
    description: 'Organic chem reactions',
    deckCount: 1,
    isFavorite: false,
    isOwner: false,
    ownerDisplayName: 'Prof. Smith',
    updatedAt: '2026-10-19T10:00:00Z',
  },
];

const sampleDecks = [
  {
    id: 101,
    title: 'Spanish Basics',
    description: 'Common greetings',
    cardCount: 12,
    isPublic: false,
    isFavorite: false,
    collectionId: null,
    updatedAt: '2026-10-21T12:00:00Z',
  },
  {
    id: 102,
    title: 'Mitosis Deck',
    description: 'Cell division stages',
    cardCount: 8,
    isPublic: false,
    isFavorite: true,
    collectionId: 10,
    updatedAt: '2026-10-20T12:00:00Z',
  },
];

const sampleAnalytics = {
  cardsPracticedPastWeek: 45,
  currentStreak: 5,
  totalStudyTimeMinutes: 30,
};

describe('DashboardPage & CollectionDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { username: 'johndoe', displayName: 'John Doe', email: 'john@example.com' };
  });

  describe('DashboardPage', () => {
    const setupDashboardMock = (
      decks = sampleDecks,
      collections = sampleCollections,
      analytics = sampleAnalytics
    ) => {
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(decks);
        }
        if (endpoint === '/collections' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(collections);
        }
        if (endpoint === '/study/analytics') {
          return Promise.resolve(analytics);
        }
        return Promise.resolve({});
      });
    };

    it('renders empty state when there are no collections or decks', async () => {
      setupDashboardMock([], [], { cardsPracticedPastWeek: 0, currentStreak: 1, totalStudyTimeMinutes: 1 });

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('No collections or decks yet')).toBeInTheDocument();
      });
      expect(screen.getByText('1 day')).toBeInTheDocument();
      expect(screen.getByText('1 min')).toBeInTheDocument();
    });

    it('displays owned collections, shared collections, standalone decks, analytics, and navigates on click', async () => {
      setupDashboardMock();

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
        expect(screen.getByText('Shared Chemistry')).toBeInTheDocument();
        expect(screen.getByText('Spanish Basics')).toBeInTheDocument();
      });

      expect(screen.getByText('5 days')).toBeInTheDocument();
      expect(screen.getByText('30 mins')).toBeInTheDocument();
      expect(screen.getByText(/By Prof. Smith/i)).toBeInTheDocument();

      // Navigate to collection detail
      fireEvent.click(screen.getByText('Biology 101'));
      expect(mockNavigate).toHaveBeenCalledWith('/collections/10-biology-101');

      // Navigate to standalone deck detail
      fireEvent.click(screen.getByText('Spanish Basics'));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/101-spanish-basics');
    });

    it('creates a new deck, prevents duplicate names, and edits an existing deck', async () => {
      setupDashboardMock();

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Spanish Basics')).toBeInTheDocument();
      });

      // Open Create Deck modal
      fireEvent.click(screen.getByRole('button', { name: /New Deck/i }));
      expect(screen.getByText('Create New Deck')).toBeInTheDocument();

      // Test duplicate standalone deck name validation
      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'Spanish Basics' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Deck' }));
      expect(screen.getByText('A deck named "Spanish Basics" already exists.')).toBeInTheDocument();

      // Test duplicate deck in collection validation
      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'Mitosis Deck' } });
      fireEvent.change(screen.getByLabelText('Collection'), { target: { value: '10' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Deck' }));
      expect(
        screen.getByText('A deck named "Mitosis Deck" already exists in the "Biology 101" collection.')
      ).toBeInTheDocument();

      // Valid deck creation
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks' && options.method === 'POST') {
          return Promise.resolve({
            id: 103,
            title: 'French Verbs',
            description: 'Regular & irregular verbs',
            cardCount: 0,
            isPublic: false,
            isFavorite: false,
            collectionId: null,
          });
        }
        if (endpoint === '/collections') return Promise.resolve(sampleCollections);
        return Promise.resolve({});
      });

      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'French Verbs' } });
      fireEvent.change(screen.getByLabelText('Description'), {
        target: { value: 'Regular & irregular verbs' },
      });
      fireEvent.change(screen.getByLabelText('Collection'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Deck' }));

      await waitFor(() => {
        expect(screen.getByText('French Verbs')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Deck created successfully!', 'success');
      });

      // Edit existing standalone deck
      const editDeckButtons = screen.getAllByTitle('Edit deck');
      fireEvent.click(editDeckButtons[0]);
      expect(screen.getByText('Edit Deck')).toBeInTheDocument();

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint.startsWith('/decks/') && options.method === 'PUT') {
          return Promise.resolve({
            id: 103,
            title: 'French Verbs Updated',
            description: 'Updated desc',
            cardCount: 0,
            isPublic: false,
            isFavorite: false,
            collectionId: null,
          });
        }
        if (endpoint === '/collections') return Promise.resolve(sampleCollections);
        return Promise.resolve({});
      });

      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'French Verbs Updated' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.getByText('French Verbs Updated')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Deck updated successfully!', 'success');
      });
    });

    it('creates and edits collections, prevents duplicate collection names, and opens Share modal', async () => {
      setupDashboardMock();

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
      });

      // Open New Collection modal
      fireEvent.click(screen.getByRole('button', { name: /New Collection/i }));
      expect(screen.getByText('Create New Collection')).toBeInTheDocument();

      // Test duplicate collection name validation
      fireEvent.change(screen.getByLabelText('Collection Name'), { target: { value: 'Biology 101' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Collection' }));
      expect(screen.getByText('A collection named "Biology 101" already exists.')).toBeInTheDocument();

      // Create valid collection
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/collections' && options.method === 'POST') {
          return Promise.resolve({
            id: 30,
            name: 'World History',
            description: 'Modern era',
            deckCount: 0,
            isOwner: true,
          });
        }
        return Promise.resolve({});
      });

      fireEvent.change(screen.getByLabelText('Collection Name'), { target: { value: 'World History' } });
      fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Modern era' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Collection' }));

      await waitFor(() => {
        expect(screen.getByText('World History')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Collection created successfully!', 'success');
      });

      // Edit collection
      const editColButtons = screen.getAllByTitle('Edit collection');
      fireEvent.click(editColButtons[0]);
      expect(screen.getByText('Edit Collection')).toBeInTheDocument();

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint.startsWith('/collections/') && options.method === 'PUT') {
          return Promise.resolve({
            id: 30,
            name: 'World History II',
            description: '20th century',
            deckCount: 0,
            isOwner: true,
          });
        }
        return Promise.resolve({});
      });

      fireEvent.change(screen.getByLabelText('Collection Name'), { target: { value: 'World History II' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.getByText('World History II')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Collection updated successfully!', 'success');
      });

      // Open Share modal on owned collection and close it
      fireEvent.click(screen.getAllByTitle('Share collection')[0]);
      expect(screen.getByTestId('mock-share-modal')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Close Share Modal' }));
      expect(screen.queryByTestId('mock-share-modal')).not.toBeInTheDocument();

      // Open Leave modal on shared collection
      fireEvent.click(screen.getByTitle('Leave collection'));
      expect(screen.getByTestId('mock-share-modal')).toBeInTheDocument();
      expect(screen.getByText('CollabMode')).toBeInTheDocument();
    });

    it('toggles favorites, deletes deck & collection via confirmation dialog, and supports drag-and-drop deck into folder', async () => {
      setupDashboardMock();

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
        expect(screen.getByText('Spanish Basics')).toBeInTheDocument();
      });

      // Toggle collection favorite
      apiFetch.mockResolvedValueOnce({
        ...sampleCollections[0],
        isFavorite: false,
      });
      const removeFavBtn = screen.getByTitle('Remove from favorites');
      fireEvent.click(removeFavBtn);
      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith('/collections/10/favorite', { method: 'PUT' });
      });

      // Toggle deck favorite
      apiFetch.mockResolvedValueOnce({
        ...sampleDecks[0],
        isFavorite: true,
      });
      const addFavBtns = screen.getAllByTitle('Add to favorites');
      fireEvent.click(addFavBtns[addFavBtns.length - 1]);
      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith('/decks/101/favorite', { method: 'PUT' });
      });

      // Drag and drop standalone deck (101) onto Biology 101 folder (10)
      const deckCard = screen.getByText('Spanish Basics').closest('.deck-card');
      const folderCard = screen.getByText('Biology 101').closest('.folder-card');

      const dataTransfer = {
        effectAllowed: '',
        data: {},
        setData(type, val) {
          this.data[type] = val;
        },
        getData(type) {
          return this.data[type];
        },
      };

      fireEvent.dragStart(deckCard, { dataTransfer });
      fireEvent.dragEnter(folderCard, { dataTransfer });
      fireEvent.dragOver(folderCard, { dataTransfer });
      fireEvent.dragLeave(folderCard, { dataTransfer });

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/101' && options.method === 'PUT') {
          return Promise.resolve({ ...sampleDecks[0], collectionId: 10 });
        }
        if (endpoint === '/collections') return Promise.resolve(sampleCollections);
        return Promise.resolve({});
      });

      fireEvent.drop(folderCard, { dataTransfer });
      fireEvent.dragEnd(deckCard, { dataTransfer });

      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith(
          '/decks/101',
          expect.objectContaining({ method: 'PUT' })
        );
      });

      // Delete collection with collaborators via ConfirmModal
      fireEvent.click(screen.getAllByTitle('Delete collection')[0]);
      expect(
        screen.getByText(/2 collaborator\(s\) will also lose access to this collection/i)
      ).toBeInTheDocument();

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/collections/10' && options.method === 'DELETE') {
          return Promise.resolve({});
        }
        if (endpoint === '/collections') return Promise.resolve([sampleCollections[1]]);
        if (endpoint === '/decks') return Promise.resolve([sampleDecks[0]]);
        return Promise.resolve({});
      });

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith('Collection deleted successfully!', 'success');
      });

      // Delete standalone deck via ConfirmModal
      await waitFor(() => {
        expect(screen.getByTitle('Delete deck')).toBeInTheDocument();
      });
      fireEvent.click(screen.getByTitle('Delete deck'));
      expect(screen.getByText(/All cards inside will be permanently deleted/i)).toBeInTheDocument();

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/101' && options.method === 'DELETE') {
          return Promise.resolve({});
        }
        if (endpoint === '/collections') return Promise.resolve([sampleCollections[1]]);
        return Promise.resolve({});
      });

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith('Deck deleted successfully!', 'success');
      });
    });

    it('handles touch drag-and-drop of deck to folder, duplicate conflict in target folder, and shared-collection-updated event', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const decksWithConflict = [
        ...sampleDecks,
        {
          id: 104,
          title: 'Mitosis Deck',
          description: 'Duplicate title standalone deck',
          cardCount: 3,
          isPublic: false,
          isFavorite: false,
          collectionId: null,
        },
      ];
      setupDashboardMock(decksWithConflict, sampleCollections, sampleAnalytics);

      render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Spanish Basics')).toBeInTheDocument();
      });

      // Drop deck 104 ('Mitosis Deck') onto folder 10 ('Biology 101') which already has 'Mitosis Deck' (102)
      const folderCard = screen.getByText('Biology 101').closest('.folder-card');
      const conflictDataTransfer = {
        getData: () => '104',
      };
      fireEvent.drop(folderCard, { dataTransfer: conflictDataTransfer });
      expect(mockShowToast).toHaveBeenCalledWith(
        'A deck named "Mitosis Deck" already exists in the "Biology 101" collection.'
      );

      // Touch drag-and-drop on 'Spanish Basics' (101)
      const spanishDeckCard = screen.getByText('Spanish Basics').closest('.deck-card');
      document.elementFromPoint = vi.fn(() => folderCard);

      fireEvent.touchStart(spanishDeckCard, {
        touches: [{ clientX: 100, clientY: 100 }],
      });

      act(() => {
        vi.advanceTimersByTime(650);
      });

      fireEvent.touchMove(spanishDeckCard, {
        touches: [{ clientX: 150, clientY: 150 }],
      });

      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/decks/101' && options.method === 'PUT') {
          return Promise.resolve({ ...sampleDecks[0], collectionId: 10 });
        }
        if (endpoint === '/collections') return Promise.resolve(sampleCollections);
        if (endpoint === '/decks') return Promise.resolve(sampleDecks);
        return Promise.resolve({});
      });

      fireEvent.touchEnd(spanishDeckCard, {
        changedTouches: [{ clientX: 150, clientY: 150 }],
      });

      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith(
          '/decks/101',
          expect.objectContaining({ method: 'PUT' })
        );
      });

      // Trigger shared-collection-updated event
      act(() => {
        window.dispatchEvent(new Event('shared-collection-updated'));
      });

      vi.useRealTimers();
    });
  });

  describe('CollectionDetailPage', () => {
    const renderCollectionDetail = (initialPath = '/collections/10-biology-101') =>
      render(
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/collections/:collectionId" element={<CollectionDetailPage />} />
          </Routes>
        </MemoryRouter>
      );

    const setupCollectionDetailMock = (
      collections = sampleCollections,
      decksInCollection = [sampleDecks[1]]
    ) => {
      apiFetch.mockImplementation((endpoint, options = {}) => {
        if (endpoint === '/collections' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(collections);
        }
        if (endpoint === '/collections/10/decks' && (!options.method || options.method === 'GET')) {
          return Promise.resolve(decksInCollection);
        }
        return Promise.resolve({});
      });
    };

    it('loads collection details and decks, or displays empty state when collection has no decks', async () => {
      setupCollectionDetailMock(sampleCollections, []);
      renderCollectionDetail();

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
        expect(screen.getByText('No decks in this collection')).toBeInTheDocument();
      });
    });

    it('creates, edits, moves, favorites, and deletes decks inside the collection', async () => {
      setupCollectionDetailMock();
      renderCollectionDetail();

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
        expect(screen.getByText('Mitosis Deck')).toBeInTheDocument();
      });

      // Navigate when clicking a deck card
      fireEvent.click(screen.getByText('Mitosis Deck'));
      expect(mockNavigate).toHaveBeenCalledWith('/decks/102-mitosis-deck');

      // Toggle favorite on deck
      apiFetch.mockResolvedValueOnce({ ...sampleDecks[1], isFavorite: false });
      fireEvent.click(screen.getByTitle('Remove from favorites'));
      await waitFor(() => {
        expect(apiFetch).toHaveBeenCalledWith('/decks/102/favorite', { method: 'PUT' });
      });

      // Open New Deck modal
      fireEvent.click(screen.getByRole('button', { name: /New Deck/i }));
      expect(screen.getByText('Create New Deck')).toBeInTheDocument();

      // Check duplicate deck title inside collection
      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'Mitosis Deck' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Deck' }));
      expect(
        screen.getByText('A deck named "Mitosis Deck" already exists in this collection.')
      ).toBeInTheDocument();

      // Create new deck in this collection
      apiFetch.mockResolvedValueOnce({
        id: 105,
        title: 'Genetics & DNA',
        description: 'Mendelian genetics',
        cardCount: 0,
        isPublic: false,
        collectionId: 10,
      });

      fireEvent.change(screen.getByLabelText('Deck Title'), { target: { value: 'Genetics & DNA' } });
      fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Mendelian genetics' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Deck' }));

      await waitFor(() => {
        expect(screen.getByText('Genetics & DNA')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Deck created successfully!', 'success');
      });

      // Edit deck and move it out of this collection (to None)
      const editButtons = screen.getAllByTitle('Edit deck');
      fireEvent.click(editButtons[0]);
      expect(screen.getByText('Edit Deck')).toBeInTheDocument();

      apiFetch.mockResolvedValueOnce({
        id: 105,
        title: 'Genetics & DNA',
        description: 'Mendelian genetics',
        cardCount: 0,
        isPublic: false,
        collectionId: null,
      });

      fireEvent.change(screen.getByLabelText('Collection'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.queryByText('Genetics & DNA')).not.toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Deck updated successfully!', 'success');
      });

      // Delete remaining deck (Mitosis Deck)
      fireEvent.click(screen.getByTitle('Delete deck'));
      apiFetch.mockResolvedValueOnce({});
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(screen.queryByText('Mitosis Deck')).not.toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Deck deleted successfully!', 'success');
      });
    });

    it('edits collection metadata and opens Share modal from CollectionDetailPage', async () => {
      setupCollectionDetailMock();
      renderCollectionDetail();

      await waitFor(() => {
        expect(screen.getByText('Biology 101')).toBeInTheDocument();
      });

      // Edit collection
      fireEvent.click(screen.getByRole('button', { name: /Edit Collection/i }));
      expect(screen.getByLabelText('Collection Name')).toHaveValue('Biology 101');

      apiFetch.mockResolvedValueOnce({
        ...sampleCollections[0],
        name: 'Advanced Biology',
        description: 'Updated description',
      });

      fireEvent.change(screen.getByLabelText('Collection Name'), { target: { value: 'Advanced Biology' } });
      fireEvent.change(screen.getByLabelText('Description'), {
        target: { value: 'Updated description' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.getByText('Advanced Biology')).toBeInTheDocument();
        expect(mockShowToast).toHaveBeenCalledWith('Collection updated successfully!', 'success');
      });

      // Open Share modal
      fireEvent.click(screen.getByRole('button', { name: /Share/i }));
      expect(screen.getByTestId('mock-share-modal')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Close Share Modal' }));
      expect(screen.queryByTestId('mock-share-modal')).not.toBeInTheDocument();
    });
  });
});
