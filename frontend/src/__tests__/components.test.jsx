import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import * as Icons from '../components/Icons';
import Footer from '../components/Footer';
import ConfirmModal, { useConfirmDialog } from '../components/ConfirmModal';
import ErrorBoundary from '../components/ErrorBoundary';
import ProtectedRoute from '../components/ProtectedRoute';
import Navbar from '../components/Navbar';
import FriendsModal from '../components/FriendsModal';
import ShareCollectionModal from '../components/ShareCollectionModal';
import HotPotatoLobbyModal from '../components/HotPotatoLobbyModal';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

// Mock useAuth when needed or wrap with providers
vi.mock('../context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: vi.fn()
  };
});

describe('Icons', () => {
  it('renders all exported icon components with default and custom props', () => {
    const iconEntries = Object.entries(Icons);
    expect(iconEntries.length).toBeGreaterThan(25);

    iconEntries.forEach(([name, IconComp]) => {
      const { container, unmount } = render(
        <IconComp size={24} className="custom-icon-class" filled={true} />
      );
      const svg = container.querySelector('svg');
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveAttribute('width', '24');
      expect(svg).toHaveAttribute('height', '24');
      expect(svg).toHaveClass('ui-icon', 'custom-icon-class');
      unmount();
    });

    // Also test StarIcon and ShieldIcon with filled={false}
    const { container } = render(
      <div>
        <Icons.StarIcon filled={false} />
        <Icons.ShieldIcon filled={false} />
      </div>
    );
    expect(container.querySelectorAll('svg').length).toBe(2);
  });
});

describe('Footer', () => {
  it('renders copyright with current year', () => {
    render(<Footer />);
    const year = new Date().getFullYear();
    expect(screen.getByText(new RegExp(`© ${year} Cardence`))).toBeInTheDocument();
  });
});

describe('ConfirmModal and useConfirmDialog', () => {
  function TestConfirmHost({ onResult }) {
    const [dialog, showConfirm] = useConfirmDialog();
    return (
      <div>
        <button
          onClick={async () => {
            const res = await showConfirm('Delete this item?', 'Remove Now');
            onResult(res);
          }}
        >
          Trigger Confirm
        </button>
        <ConfirmModal dialog={dialog} />
      </div>
    );
  }

  it('returns null when dialog is null, opens on showConfirm, and resolves true/false on confirm/cancel', async () => {
    const onResult = vi.fn();
    render(<TestConfirmHost onResult={onResult} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open modal and confirm
    fireEvent.click(screen.getByText('Trigger Confirm'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Delete this item?')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Remove Now'));
    await waitFor(() => {
      expect(onResult).toHaveBeenCalledWith(true);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open modal again and cancel
    fireEvent.click(screen.getByText('Trigger Confirm'));
    fireEvent.click(screen.getByText('Cancel'));
    await waitFor(() => {
      expect(onResult).toHaveBeenCalledWith(false);
    });
  });
});

describe('ErrorBoundary', () => {
  function ProblemChild({ shouldThrow }) {
    if (shouldThrow) {
      throw new Error('Test crash');
    }
    return <div>Healthy Content</div>;
  }

  it('renders children normally when no error is thrown', () => {
    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={false} />
      </ErrorBoundary>
    );
    expect(screen.getByText('Healthy Content')).toBeInTheDocument();
  });

  it('renders fallback UI when error is thrown and handles Refresh Page button', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload: reloadMock },
      writable: true
    });

    render(
      <ErrorBoundary>
        <ProblemChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Refresh Page/i));
    expect(reloadMock).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});

describe('ProtectedRoute', () => {
  it('renders spinner while loading', () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    const { container } = render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Secret</div>
        </ProtectedRoute>
      </MemoryRouter>
    );
    expect(container.querySelector('.spinner')).toBeInTheDocument();
    expect(screen.queryByText('Secret')).not.toBeInTheDocument();
  });

  it('redirects to /login when unauthenticated', () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Secret Dashboard</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('renders children when authenticated', () => {
    useAuth.mockReturnValue({ user: { username: 'alice' }, loading: false });
    render(
      <MemoryRouter>
        <ProtectedRoute>
          <div>Secret Dashboard</div>
        </ProtectedRoute>
      </MemoryRouter>
    );
    expect(screen.getByText('Secret Dashboard')).toBeInTheDocument();
  });
});

describe('FriendsModal', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('loads friends and pending requests, searches users, sends/accepts/declines/unfriends', async () => {
    const mockFriends = [
      {
        friendshipId: 1,
        userId: 10,
        username: 'bob',
        displayName: 'Bob Smith',
        email: 'bob@test.com',
        avatar: 'https://example.com/bob.png'
      }
    ];
    const mockPending = [
      {
        friendshipId: 2,
        userId: 20,
        username: 'charlie',
        displayName: 'Charlie',
        email: 'charlie@test.com',
        status: 'PENDING_RECEIVED',
        avatar: '🦊'
      },
      {
        friendshipId: 3,
        userId: 30,
        username: 'dave',
        displayName: 'Dave',
        email: 'dave@test.com',
        status: 'PENDING_SENT',
        avatar: null
      }
    ];

    globalThis.fetch.mockImplementation((url, opts) => {
      if (url === '/api/friends') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockFriends) });
      }
      if (url === '/api/friends/pending') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockPending) });
      }
      if (url.startsWith('/api/friends/search-users')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                userId: 40,
                username: 'eve',
                displayName: 'Eve',
                email: 'eve@test.com',
                status: 'NONE'
              }
            ])
        });
      }
      if (url === '/api/friends/request/40' && opts?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              friendshipId: 4,
              userId: 40,
              username: 'eve',
              displayName: 'Eve',
              status: 'PENDING_SENT'
            })
        });
      }
      if (url === '/api/friends/accept/2' && opts?.method === 'PUT') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              friendshipId: 2,
              userId: 20,
              username: 'charlie',
              displayName: 'Charlie',
              email: 'charlie@test.com'
            })
        });
      }
      if (url.startsWith('/api/friends/') && opts?.method === 'DELETE') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    });

    const onClose = vi.fn();
    render(
      <ToastProvider>
        <FriendsModal onClose={onClose} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    });
    expect(screen.getByText('Charlie')).toBeInTheDocument();
    expect(screen.getByText('Dave')).toBeInTheDocument();

    // Test avatar error fallback
    const bobImg = screen.getByAltText('Bob Smith');
    fireEvent.error(bobImg);

    // Approve incoming request from Charlie
    fireEvent.click(screen.getByText('Approve'));
    await waitFor(() => {
      expect(screen.getByText('Friend request accepted!')).toBeInTheDocument();
    });

    // Cancel outgoing request to Dave
    fireEvent.click(screen.getByText('Cancel'));
    await waitFor(() => {
      expect(screen.getByText('Request cancelled')).toBeInTheDocument();
    });

    // Unfriend Bob Smith (opens ConfirmModal)
    const unfriendBtns = screen.getAllByText('Unfriend');
    fireEvent.click(unfriendBtns[0]);
    expect(screen.getByText(/Are you sure you want to unfriend Bob Smith/i)).toBeInTheDocument();
    // Confirm Unfriend in modal
    const confirmUnfriendBtn = screen.getAllByText('Unfriend').find(el => el.classList.contains('confirm-dialog__confirm'));
    fireEvent.click(confirmUnfriendBtn);
    await waitFor(() => {
      expect(screen.getByText('Friend removed')).toBeInTheDocument();
    });

    // Search users
    const searchInput = screen.getByPlaceholderText('Search by username...');
    fireEvent.change(searchInput, { target: { value: 'eve' } });

    await waitFor(() => {
      expect(screen.getByText('Eve')).toBeInTheDocument();
    });

    // Send Friend Request to Eve
    fireEvent.click(screen.getByText(/Add Friend/i));
    await waitFor(() => {
      expect(screen.getByText('Requested')).toBeInTheDocument();
    });
  });
});

describe('ShareCollectionModal', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
    useAuth.mockReturnValue({ user: { username: 'alice', displayName: 'Alice' }, loading: false });
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders collaborators and available friends for owner, shares and removes collaborator', async () => {
    globalThis.fetch.mockImplementation((url, opts) => {
      if (url === '/api/collections/5/collaborators') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify([
                {
                  shareId: 100,
                  sharedWithUserId: 10,
                  sharedWithUsername: 'bob',
                  sharedWithDisplayName: 'Bob',
                  sharedWithAvatar: 'https://example.com/bob.png'
                }
              ])
            )
        });
      }
      if (url === '/api/friends') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify([
                { userId: 10, username: 'bob', displayName: 'Bob', avatar: null },
                { userId: 20, username: 'charlie', displayName: 'Charlie', avatar: '🐱' }
              ])
            )
        });
      }
      if (url === '/api/collections/5/share/20' && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('{}') });
      }
      if (url === '/api/collection-shares/100' && opts?.method === 'DELETE') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('') });
      }
      return Promise.resolve({ ok: true, text: () => Promise.resolve('[]') });
    });

    const onClose = vi.fn();
    render(
      <ToastProvider>
        <ShareCollectionModal collection={{ id: 5, name: 'Biology' }} isOwner={true} onClose={onClose} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Bob')).toBeInTheDocument();
    });
    expect(screen.getByText('Charlie')).toBeInTheDocument();

    // Share with Charlie
    fireEvent.click(screen.getByText('Share'));
    await waitFor(() => {
      expect(screen.getByText('Collection shared successfully!')).toBeInTheDocument();
    });

    // Remove Bob
    fireEvent.click(screen.getByText('Remove'));
    const confirmRemove = screen.getAllByText('Remove').find(el => el.classList.contains('confirm-dialog__confirm'));
    fireEvent.click(confirmRemove);
    await waitFor(() => {
      expect(screen.getByText('Collaborator removed')).toBeInTheDocument();
    });
  });

  it('allows non-owner collaborator to leave collection', async () => {
    globalThis.fetch.mockImplementation((url, opts) => {
      if (url === '/api/collections/5/collaborators') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify([
                {
                  shareId: 101,
                  sharedWithUserId: 1,
                  sharedWithUsername: 'alice',
                  sharedWithDisplayName: 'Alice'
                }
              ])
            )
        });
      }
      if (url === '/api/friends') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('[]') });
      }
      if (url === '/api/collection-shares/101' && opts?.method === 'DELETE') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('') });
      }
      return Promise.resolve({ ok: true, text: () => Promise.resolve('[]') });
    });

    const onClose = vi.fn();
    render(
      <ToastProvider>
        <ShareCollectionModal collection={{ id: 5, name: 'Biology' }} isOwner={false} onClose={onClose} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Leave Collection')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Leave Collection'));
    fireEvent.click(screen.getByText('Leave'));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });
});

describe('HotPotatoLobbyModal', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.setItem('token', 'test-token');
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  const mockSession = {
    roomId: 'room-123',
    hostUsername: 'alice',
    deckTitle: 'Spanish Vocab',
    collectionName: 'Languages',
    timerDurationSeconds: 60,
    status: 'WAITING',
    players: [
      { username: 'alice', displayName: 'Alice', isHost: true, avatar: 'https://example.com/a.png' },
      { username: 'bob', displayName: 'Bob', isHost: false, avatar: null }
    ]
  };

  it('renders host view, changes timer, starts game (Pass Potato), and leaves room', async () => {
    useAuth.mockReturnValue({ user: { username: 'alice', displayName: 'Alice' }, loading: false });
    const onStartGame = vi.fn();
    const onClose = vi.fn();

    globalThis.fetch.mockImplementation((url, opts) => {
      if (url.includes('/settings?durationSeconds=120')) {
        return Promise.resolve({
          ok: true,
          text: () => Promise.resolve(JSON.stringify({ ...mockSession, timerDurationSeconds: 120 }))
        });
      }
      if (url.includes('/start') && opts?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          text: () => Promise.resolve(JSON.stringify({ ...mockSession, status: 'COUNTDOWN' }))
        });
      }
      if (url.includes('/leave') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, text: () => Promise.resolve('{}') });
      }
      return Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify(mockSession)) });
    });

    render(
      <ToastProvider>
        <HotPotatoLobbyModal initialSession={mockSession} onStartGame={onStartGame} onClose={onClose} />
      </ToastProvider>
    );

    expect(screen.getByText('Spanish Vocab')).toBeInTheDocument();
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();

    // Change timer
    fireEvent.click(screen.getByText('2 min'));
    await waitFor(() => {
      expect(screen.getByText('Timer set to 2 min')).toBeInTheDocument();
    });

    // Click Pass Potato (start game)
    fireEvent.click(screen.getByText('Pass Potato'));
    await waitFor(() => {
      expect(onStartGame).toHaveBeenCalled();
    });

    // Click Leave Room and confirm
    fireEvent.click(screen.getByText('Leave Room'));
    const confirmLeave = screen.getAllByText('Leave Room').find(el => el.classList.contains('confirm-dialog__confirm'));
    fireEvent.click(confirmLeave);
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('renders guest view and handles SSE room updates, polling, and disband event', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useAuth.mockReturnValue({ user: { username: 'bob', displayName: 'Bob' }, loading: false });
    const onStartGame = vi.fn();
    const onClose = vi.fn();

    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ ...mockSession, status: 'COUNTDOWN' }))
    }).mockResolvedValueOnce({
      ok: false,
      text: () => Promise.resolve(JSON.stringify({ message: 'Room not found' }))
    });

    render(
      <ToastProvider>
        <HotPotatoLobbyModal initialSession={mockSession} onStartGame={onStartGame} onClose={onClose} />
      </ToastProvider>
    );

    expect(screen.getByText(/Waiting for the host to start the game/i)).toBeInTheDocument();

    // Advance 2s to trigger backup poll -> COUNTDOWN
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(onStartGame).toHaveBeenCalled();

    // Advance another 2s to trigger backup poll error -> disbanded for guest
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(onClose).toHaveBeenCalled();

    // Dispatch SSE room update starting game
    act(() => {
      window.dispatchEvent(
        new CustomEvent('hot-potato-room-update', {
          detail: { ...mockSession, status: 'COUNTDOWN' }
        })
      );
    });

    // Dispatch SSE room disbanded
    act(() => {
      window.dispatchEvent(
        new CustomEvent('hot-potato-room-disbanded', {
          detail: { roomId: 'room-123' }
        })
      );
    });
    vi.useRealTimers();
  });
});

describe('Navbar', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'jwt-token');
    window.EventSource.instances = [];
    useAuth.mockReturnValue({
      user: {
        username: 'alice',
        displayName: 'Alice Wonderland',
        email: 'alice@test.com',
        avatar: 'https://example.com/alice.png'
      },
      logout: vi.fn()
    });
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders user menu, notifications drawer, global search, and handles SSE events and share accept/decline', async () => {
    globalThis.fetch.mockImplementation((url, opts) => {
      if (url === '/api/friends/pending') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { friendshipId: 11, displayName: 'Bob', username: 'bob', status: 'PENDING_RECEIVED' }
            ])
        });
      }
      if (url === '/api/collection-shares/pending') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                shareId: 22,
                sharedByDisplayName: 'Charlie',
                collectionName: 'Physics 101'
              }
            ])
        });
      }
      if (url === '/api/collections') {
        return Promise.resolve({
          ok: true,
          text: () => Promise.resolve(JSON.stringify([{ id: 1, name: 'Science Collection' }]))
        });
      }
      if (url === '/api/decks') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify([{ id: 2, title: 'Chemistry Deck', description: 'Atoms', cardCount: 1, updatedAt: 'now' }])
            )
        });
      }
      if (url === '/api/decks/2/cards') {
        return Promise.resolve({
          ok: true,
          text: () =>
            Promise.resolve(
              JSON.stringify([{ id: 3, frontText: 'Hydrogen', backText: 'H' }])
            )
        });
      }
      if (url.startsWith('/api/collection-shares/22/accept')) {
        return Promise.resolve({ ok: true });
      }
      if (url.startsWith('/api/collection-shares/22') && opts?.method === 'DELETE') {
        return Promise.resolve({ ok: true });
      }
      if (url.includes('/hot-potato/room-99/join')) {
        return Promise.resolve({
          ok: true,
          text: () => Promise.resolve(JSON.stringify({ roomId: 'room-99', deckId: 2 }))
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]), text: () => Promise.resolve('[]') });
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <Navbar />
        </ToastProvider>
      </MemoryRouter>
    );

    // Wait for pending requests fetch
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/friends/pending', expect.any(Object));
    });

    // Global search bar focus and query
    const searchInput = screen.getByPlaceholderText(/Search collections, decks, or cards/i);
    fireEvent.focus(searchInput);
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/collections', expect.any(Object));
    });

    fireEvent.change(searchInput, { target: { value: 'Science' } });
    await waitFor(() => {
      expect(screen.getByText('Science Collection')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Science Collection'));

    // Also search for deck and card
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Chemistry' } });
    await waitFor(() => {
      expect(screen.getByText('Chemistry Deck')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Chemistry Deck'));

    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Hydrogen' } });
    await waitFor(() => {
      expect(screen.getByText('Hydrogen')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Hydrogen'));

    // Open user dropdown menu -> Settings
    const userTrigger = screen.getByRole('button', { name: /Alice Wonderland/i });
    fireEvent.click(userTrigger);
    fireEvent.click(screen.getByText('Settings'));

    // Open user dropdown menu
    fireEvent.click(userTrigger);

    // Open notifications drawer
    fireEvent.click(screen.getAllByText('Notifications')[0]);
    expect(screen.getByText(/Physics 101/i)).toBeInTheDocument();

    // Accept share
    fireEvent.click(screen.getByText('Accept'));
    await waitFor(() => {
      expect(screen.getByText('Collection share accepted!')).toBeInTheDocument();
    });

    // Decline share
    fireEvent.click(screen.getByText('Decline'));
    await waitFor(() => {
      expect(screen.getByText('Collection share declined')).toBeInTheDocument();
    });

    // Trigger SSE events on MockEventSource instance
    const sse = window.EventSource.instances[window.EventSource.instances.length - 1];
    expect(sse).toBeDefined();

    act(() => {
      sse.emit('FRIEND_REQUEST_RECEIVED', { displayName: 'Dave', username: 'dave' });
      sse.emit('FRIEND_REQUEST_ACCEPTED', { displayName: 'Eve', username: 'eve' });
      sse.emit('FRIEND_RELATION_REMOVED', {});
      sse.emit('COLLECTION_SHARE_RECEIVED', { sharedByDisplayName: 'Frank', collectionName: 'History' });
      sse.emit('COLLECTION_SHARE_ACCEPTED', { sharedWithDisplayName: 'Grace', collectionName: 'Math' });
      sse.emit('SHARED_COLLECTION_UPDATED', {
        collectionId: 10,
        collectionName: 'Math',
        deckId: 2,
        deckTitle: 'Algebra',
        targetType: 'CARD',
        action: 'added a card',
        actorDisplayName: 'Grace'
      });
      sse.emit('HOT_POTATO_INVITE', {
        roomId: 'room-99',
        deckId: 2,
        deckTitle: 'Chemistry Deck',
        hostDisplayName: 'Charlie'
      });
      sse.emit('HOT_POTATO_ROOM_UPDATED', { roomId: 'room-99' });
      sse.emit('HOT_POTATO_STARTED', { roomId: 'room-99', deckId: 2 });
      sse.emit('HOT_POTATO_GAME_OVER', { roomId: 'room-99' });
      sse.emit('HOT_POTATO_DISCONNECTED', { roomId: 'room-99', deckId: 2 });
    });

    // Join Hot Potato Invite from notifications drawer
    const joinBtn = await screen.findByText('Join Game');
    fireEvent.click(joinBtn);

    // Click activity notification
    const activityItem = await screen.findByText('added a card');
    fireEvent.click(activityItem);

    // Sign out
    fireEvent.click(userTrigger);
    fireEvent.click(screen.getByText('Sign Out'));
    expect(useAuth().logout).toHaveBeenCalled();
  });
});
