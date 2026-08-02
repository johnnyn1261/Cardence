import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import Navbar from '../components/Navbar';
import ShareCollectionModal from '../components/ShareCollectionModal';
import Footer from '../components/Footer';

const slugify = (text) => {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')       // Replace spaces with -
    .replace(/[^\w\-]+/g, '')   // Remove all non-word chars
    .replace(/\-\-+/g, '-');    // Replace multiple - with single -
};

const getHolidayGreeting = (date) => {
  const month = date.getMonth();
  const day = date.getDate();
  const dayOfWeek = date.getDay();
  const year = date.getFullYear();

  if (month === 0 && day === 1) return "Happy New Year, {name}! 🎆";
  if (month === 1 && day === 14) return "Happy Valentine's Day, {name}! 💖";
  if (month === 2 && day === 8) return "Happy International Women's Day, {name}! ♀️✨";
  if (month === 2 && day === 17) return "Happy St. Patrick's Day, {name}! 🍀";

  let isEaster = false;
  if (year === 2026 && month === 3 && day === 5) isEaster = true;
  else if (year === 2027 && month === 2 && day === 28) isEaster = true;
  else if (year === 2028 && month === 3 && day === 16) isEaster = true;
  else if (year === 2029 && month === 3 && day === 1) isEaster = true;
  else if (year === 2030 && month === 3 && day === 21) isEaster = true;
  if (isEaster) return "Happy Easter, {name}! 🐣🐰";

  if (month === 3 && day === 22) return "Happy Earth Day, {name}! 🌍💚";
  if (month === 4 && dayOfWeek === 0 && day >= 8 && day <= 14) return "Happy Mother's Day, {name}! 💐";
  if (month === 4 && dayOfWeek === 1 && day >= 25 && day <= 31) return "Happy Memorial Day, {name}! 🇺🇸";
  if (month === 5 && dayOfWeek === 0 && day >= 15 && day <= 21) return "Happy Father's Day, {name}! 👔";
  if (month === 5 && day === 19) return "Happy Juneteenth, {name}! ❤️💛💚";
  if (month === 6 && day === 4) return "Happy Fourth of July, {name}! 🇺🇸🎆";
  if (month === 8 && dayOfWeek === 1 && day >= 1 && day <= 7) return "Happy Labor Day, {name}! 🛠️";
  if (month === 9 && day === 31) return "Happy Halloween, {name}! 🎃👻";
  if (month === 10 && day === 11) return "Happy Veterans Day, {name}! 🇺🇸";
  if (month === 10 && dayOfWeek === 4 && day >= 22 && day <= 28) return "Happy Thanksgiving, {name}! 🦃🍂";
  if (month === 11 && day === 24) return "Merry Christmas Eve, {name}! 🎄✨";
  if (month === 11 && day === 25) return "Merry Christmas, {name}! 🎄🎁";
  if (month === 11 && day === 31) return "Happy New Year's Eve, {name}! 🥳🥂";

  return null;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [decks, setDecks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [analytics, setAnalytics] = useState({ cardsPracticedPastWeek: 0, currentStreak: 0, totalStudyTimeMinutes: 0 });

  // Folder modal states
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderDescription, setFolderDescription] = useState('');
  const [editingCollection, setEditingCollection] = useState(null);

  // Deck modal states
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [deckIsPublic, setDeckIsPublic] = useState(false);
  const [deckCollectionId, setDeckCollectionId] = useState('');
  const [editingDeck, setEditingDeck] = useState(null);

  // Share modal state
  const [shareModalCollection, setShareModalCollection] = useState(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState(null);
  const showConfirm = (message) => new Promise((resolve) => {
    setConfirmDialog({
      message,
      onConfirm: () => { setConfirmDialog(null); resolve(true); },
      onCancel: () => { setConfirmDialog(null); resolve(false); },
    });
  });

  // Touch Drag & Drop states
  const deckTouchTimeoutRef = useRef(null);
  const [activeTouchDeckId, setActiveTouchDeckId] = useState(null);
  const [isTouchDraggingDeck, setIsTouchDraggingDeck] = useState(false);
  const deckTouchStartPos = useRef({ x: 0, y: 0 });
  const deckTouchCurrentPos = useRef({ x: 0, y: 0 });
  const [deckDragOffset, setDeckDragOffset] = useState({ x: 0, y: 0 });
  const lastTargetFolderRef = useRef(null);

  // Dynamic Greeting
  const [greetingTemplate] = useState(() => {
    const today = new Date();
    const holidayGreeting = getHolidayGreeting(today);
    if (holidayGreeting) return holidayGreeting;

    const hour = today.getHours();
    let timePool = [];
    if (hour >= 5 && hour < 12) {
      timePool = [
        "Good morning, {name} 👋",
        "Rise and shine, {name} 👋",
        "Top of the morning to you, {name} 👋",
        "Morning, {name} 👋",
        "Hope your morning is off to a great start, {name} 👋"
      ];
    } else if (hour >= 12 && hour < 17) {
      timePool = [
        "Good afternoon, {name} 👋",
        "Hope your day is going well, {name} 👋",
        "Afternoon, {name} 👋",
        "Happy mid-day study, {name} 👋",
        "Hope you're having a productive afternoon, {name} 👋"
      ];
    } else if (hour >= 17 && hour < 22) {
      timePool = [
        "Good evening, {name} 👋",
        "Evening, {name} 👋",
        "Winding down with some study, {name}? 👋",
        "Hope you had a great day today, {name} 👋"
      ];
    } else {
      timePool = [
        "Good night, {name} 👋",
        "Late night study session, {name}? 👋",
        "Night owl mode activated, {name} 👋",
        "Burning the midnight oil, {name}? 👋"
      ];
    }

    const generalPool = [
      "Welcome back, {name} 👋",
      "Hey there, {name} 👋",
      "Hello, {name} 👋",
      "Salutations, {name} 👋",
      "Great to see you, {name} 👋",
      "How's it going, {name}? 👋",
      "Hi, {name} 👋",
      "Greetings, {name} 👋",
      "Look who it is! {name} 👋",
      "Back for more, {name}? 👋",
      "Ready to study, {name}? 👋",
      "Nice to see you again, {name} 👋",
      "Hey, {name} 👋",
      "A warm welcome to you, {name} 👋",
      "Ready to learn something new, {name}? 👋",
      "Hope you're having a wonderful day, {name} 👋"
    ];

    const fullPool = [...timePool, ...generalPool];
    const randomIndex = Math.floor(Math.random() * fullPool.length);
    return fullPool[randomIndex];
  });

  // Fetch functions
  const fetchDecks = async () => {
    try {
      const data = await apiFetch('/decks');
      const sorted = [...data].sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
      });
      setDecks(sorted);
    } catch (err) {
      console.error('Failed to fetch decks:', err);
    }
  };

  const fetchCollections = async () => {
    try {
      const data = await apiFetch('/collections');
      const sorted = [...data].sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
      });
      setCollections(sorted);
    } catch (err) {
      console.error('Failed to fetch collections:', err);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const data = await apiFetch('/study/analytics');
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to fetch analytics:', err);
    }
  };

  useEffect(() => {
    fetchDecks();
    fetchCollections();
    fetchAnalytics();

    const handleSharedUpdate = () => {
      fetchDecks();
      fetchCollections();
    };
    window.addEventListener('shared-collection-updated', handleSharedUpdate);
    return () => window.removeEventListener('shared-collection-updated', handleSharedUpdate);
  }, []);

  // Move Deck to Folder Integration
  const handleMoveDeckToFolder = async (deckId, folderId) => {
    const deck = decks.find(d => d.id === deckId);
    if (!deck) return;

    // Case-insensitive duplicate name check in the target collection
    const targetCollection = collections.find(c => c.id === folderId);
    const conflict = decks.find(d =>
      d.id !== deckId &&
      d.collectionId === folderId &&
      d.title.toLowerCase() === deck.title.toLowerCase()
    );
    if (conflict) {
      const collectionName = targetCollection?.name || `collection #${folderId}`;
      showToast(`A deck named "${conflict.title}" already exists in the "${collectionName}" collection.`);
      return;
    }

    try {
      const payload = {
        title: deck.title,
        description: deck.description || '',
        isPublic: deck.isPublic,
        collectionId: folderId
      };

      const updatedDeck = await apiFetch(`/decks/${deckId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });

      // Update local decks state
      setDecks(prev => prev.map(d => d.id === deckId ? updatedDeck : d));

      // Refresh collections to update deck counts
      await fetchCollections();
    } catch (err) {
      console.error('Failed to move deck to folder:', err);
      showToast('Failed to move deck to folder: ' + err.message);
    }
  };

  // Drag and Drop (Desktop)
  const handleDeckDragStart = (e, deckId) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', deckId.toString());
    e.currentTarget.classList.add('deck-card--dragging');
  };

  const handleDeckDragEnd = (e) => {
    e.currentTarget.classList.remove('deck-card--dragging');
  };

  const handleFolderDragOver = (e) => {
    e.preventDefault();
  };

  const handleFolderDragEnter = (e) => {
    e.preventDefault();
    e.currentTarget.classList.add('folder-card--drag-over');
  };

  const handleFolderDragLeave = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('folder-card--drag-over');
  };

  const handleFolderDrop = async (e, folderId) => {
    e.preventDefault();
    e.currentTarget.classList.remove('folder-card--drag-over');
    const deckIdStr = e.dataTransfer.getData('text/plain');
    if (!deckIdStr) return;
    const deckId = parseInt(deckIdStr, 10);
    if (!isNaN(deckId)) {
      await handleMoveDeckToFolder(deckId, folderId);
    }
  };

  // Touch Drag and Drop (Mobile/Tablet)
  const handleDeckTouchStart = (e, deckId) => {
    const touch = e.touches[0];
    deckTouchStartPos.current = { x: touch.clientX, y: touch.clientY };
    deckTouchCurrentPos.current = { x: touch.clientX, y: touch.clientY };
    setActiveTouchDeckId(deckId);
    setIsTouchDraggingDeck(false);

    deckTouchTimeoutRef.current = setTimeout(() => {
      setIsTouchDraggingDeck(true);
      if (navigator.vibrate) navigator.vibrate(50);
    }, 600);
  };

  const handleDeckTouchMove = (e, deckId) => {
    if (!activeTouchDeckId) return;
    const touch = e.touches[0];
    deckTouchCurrentPos.current = { x: touch.clientX, y: touch.clientY };

    if (!isTouchDraggingDeck) {
      const dx = Math.abs(touch.clientX - deckTouchStartPos.current.x);
      const dy = Math.abs(touch.clientY - deckTouchStartPos.current.y);
      if (dx > 10 || dy > 10) {
        clearTimeout(deckTouchTimeoutRef.current);
        setActiveTouchDeckId(null);
      }
      return;
    }

    if (e.cancelable) e.preventDefault();

    setDeckDragOffset({
      x: touch.clientX - deckTouchStartPos.current.x,
      y: touch.clientY - deckTouchStartPos.current.y
    });

    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    const folderCard = element ? element.closest('.folder-card') : null;

    if (lastTargetFolderRef.current && lastTargetFolderRef.current !== folderCard) {
      lastTargetFolderRef.current.classList.remove('folder-card--drag-over');
    }

    if (folderCard) {
      folderCard.classList.add('folder-card--drag-over');
      lastTargetFolderRef.current = folderCard;
    } else {
      lastTargetFolderRef.current = null;
    }
  };

  const handleDeckTouchEnd = async (e, deckId) => {
    clearTimeout(deckTouchTimeoutRef.current);

    if (isTouchDraggingDeck) {
      const touch = e.changedTouches[0];
      const element = document.elementFromPoint(touch.clientX, touch.clientY);
      const folderCard = element ? element.closest('.folder-card') : null;

      if (folderCard) {
        folderCard.classList.remove('folder-card--drag-over');
        const folderIdStr = folderCard.getAttribute('data-folder-id');
        if (folderIdStr) {
          const folderId = parseInt(folderIdStr, 10);
          await handleMoveDeckToFolder(deckId, folderId);
        }
      }
    }

    setActiveTouchDeckId(null);
    setIsTouchDraggingDeck(false);
    setDeckDragOffset({ x: 0, y: 0 });
    lastTargetFolderRef.current = null;
  };

  // Deck Submissions
  const openCreateDeckModal = () => {
    setEditingDeck(null);
    setDeckTitle('');
    setDeckDescription('');
    setDeckIsPublic(false);
    setDeckCollectionId('');
    setError('');
    setDeckModalOpen(true);
  };

  const openEditDeckModal = (deck, e) => {
    if (e) e.stopPropagation();
    setEditingDeck(deck);
    setDeckTitle(deck.title);
    setDeckDescription(deck.description || '');
    setDeckIsPublic(deck.isPublic);
    setDeckCollectionId(deck.collectionId ? deck.collectionId.toString() : '');
    setError('');
    setDeckModalOpen(true);
  };

  const handleDeckSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = deckTitle.trim();
    if (!trimmedTitle) return;
    setLoading(true);
    setError('');

    const targetCollectionId = deckCollectionId ? parseInt(deckCollectionId) : null;
    const sibling = decks.find(d =>
      d.title.toLowerCase() === trimmedTitle.toLowerCase() &&
      d.collectionId === targetCollectionId &&
      d.id !== editingDeck?.id
    );
    if (sibling) {
      if (targetCollectionId) {
        const targetCollection = collections.find(c => c.id === targetCollectionId);
        const collectionName = targetCollection?.name || `collection #${targetCollectionId}`;
        setError(`A deck named "${sibling.title}" already exists in the "${collectionName}" collection.`);
      } else {
        setError(`A deck named "${sibling.title}" already exists.`);
      }
      setLoading(false);
      return;
    }

    try {
      const payload = {
        title: trimmedTitle,
        description: deckDescription.trim(),
        isPublic: deckIsPublic,
        collectionId: targetCollectionId
      };

      if (editingDeck) {
        const updatedDeck = await apiFetch(`/decks/${editingDeck.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setDecks(prev => prev.map(d => d.id === editingDeck.id ? updatedDeck : d));
        showToast('Deck updated successfully!', 'success');
      } else {
        const newDeck = await apiFetch('/decks', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setDecks(prev => [newDeck, ...prev]);
        showToast('Deck created successfully!', 'success');
      }
      setDeckModalOpen(false);
      setDeckTitle('');
      setDeckDescription('');
      setDeckIsPublic(false);
      setDeckCollectionId('');
      setEditingDeck(null);

      await fetchCollections();
    } catch (err) {
      setError(err.message || 'Failed to save deck');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDeck = async (deckId, e) => {
    e.stopPropagation();
    const confirmed = await showConfirm('Are you sure you want to delete this deck? All cards inside will be permanently deleted.');
    if (!confirmed) return;
    try {
      await apiFetch(`/decks/${deckId}`, { method: 'DELETE' });
      setDecks(prev => prev.filter(d => d.id !== deckId));
      showToast('Deck deleted successfully!', 'success');
      await fetchCollections();
    } catch (err) {
      showToast(err.message || 'Failed to delete deck');
    }
  };

  // Collection Submissions
  const openEditFolderModal = (collection, e) => {
    if (e) e.stopPropagation();
    setEditingCollection(collection);
    setFolderName(collection.name);
    setFolderDescription(collection.description || '');
    setError('');
    setFolderModalOpen(true);
  };

  const handleFolderSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = folderName.trim();
    if (!trimmedName) return;
    setLoading(true);
    setError('');

    const duplicate = collections.find(c =>
      c.name.toLowerCase() === trimmedName.toLowerCase() &&
      c.id !== editingCollection?.id
    );
    if (duplicate) {
      setError(`A collection named "${duplicate.name}" already exists.`);
      setLoading(false);
      return;
    }

    try {
      const payload = {
        name: trimmedName,
        description: folderDescription.trim()
      };

      if (editingCollection) {
        const updated = await apiFetch(`/collections/${editingCollection.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setCollections(prev => prev.map(c => c.id === editingCollection.id ? updated : c));
        showToast('Collection updated successfully!', 'success');
      } else {
        const newFolder = await apiFetch('/collections', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setCollections(prev => [newFolder, ...prev]);
        showToast('Collection created successfully!', 'success');
      }
      setFolderModalOpen(false);
      setFolderName('');
      setFolderDescription('');
      setEditingCollection(null);
    } catch (err) {
      setError(err.message || 'Failed to save collection');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCollection = async (collectionId, e) => {
    e.stopPropagation();
    const collection = collections.find(c => c.id === collectionId);
    let message = 'Are you sure you want to delete this collection? The decks inside will NOT be deleted.';
    if (collection && collection.isShared && collection.collaboratorCount > 0) {
      message = `Are you sure you want to delete '${collection.name}'? ${collection.collaboratorCount} collaborator(s) will also lose access to this collection.`;
    }
    const confirmed = await showConfirm(message);
    if (!confirmed) return;
    try {
      await apiFetch(`/collections/${collectionId}`, { method: 'DELETE' });
      showToast('Collection deleted successfully!', 'success');
      await fetchCollections();
      await fetchDecks();
    } catch (err) {
      showToast(err.message || 'Failed to delete collection');
    }
  };

  const handleToggleCollectionFavorite = async (collectionId, e) => {
    if (e) e.stopPropagation();
    try {
      const updated = await apiFetch(`/collections/${collectionId}/favorite`, { method: 'PUT' });
      setCollections(prev => prev.map(c => c.id === collectionId ? updated : c));
    } catch (err) {
      showToast(err.message || 'Failed to toggle favorite');
    }
  };

  const handleToggleDeckFavorite = async (deckId, e) => {
    if (e) e.stopPropagation();
    try {
      const updated = await apiFetch(`/decks/${deckId}/favorite`, { method: 'PUT' });
      setDecks(prev => prev.map(d => d.id === deckId ? updated : d));
    } catch (err) {
      showToast(err.message || 'Failed to toggle favorite');
    }
  };

  const standaloneDecks = decks.filter(d => d.collectionId === null);
  const ownedCollections = collections.filter(c => c.isOwner !== false);
  const sharedCollections = collections.filter(c => c.isOwner === false);

  return (
    <div className="dashboard">
      <Navbar />

      <main className="dashboard__content">
        <div className="dashboard__header">
          <div className="dashboard__welcome">
            {(() => {
              const name = user?.displayName || user?.username || 'Student';
              const parts = greetingTemplate.split('{name}');
              return (
                <h2>
                  {parts[0]}
                  <span>{name}</span>
                  {parts[1]}
                </h2>
              );
            })()}
          </div>
          <div className="dashboard__actions">
            <button className="btn-accent" onClick={() => {
              setFolderName('');
              setFolderDescription('');
              setError('');
              setEditingCollection(null);
              setFolderModalOpen(true);
            }}>
              📁 Create Collection
            </button>
            <button className="btn-accent" onClick={openCreateDeckModal}>
              🃏 Create Deck
            </button>
          </div>
        </div>

        <div className="dashboard__stats dashboard__analytics">
          <div className="stat-card analytics-card">
            <div className="stat-card__icon">🔥</div>
            <div className="stat-card__info">
              <div className="stat-card__value">{analytics.currentStreak} {analytics.currentStreak === 1 ? 'day' : 'days'}</div>
              <div className="stat-card__label">Daily Streak</div>
            </div>
          </div>
          <div className="stat-card analytics-card">
            <div className="stat-card__icon">⏱️</div>
            <div className="stat-card__info">
              <div className="stat-card__value">{analytics.totalStudyTimeMinutes || 0} {analytics.totalStudyTimeMinutes === 1 ? 'min' : 'mins'}</div>
              <div className="stat-card__label">Time Spent Studying</div>
            </div>
          </div>
        </div>

        {collections.length === 0 && decks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">🎴</div>
            <h3 className="empty-state__title">No collections or decks yet</h3>
            <p className="empty-state__description">
              Create a collection to organize your work or start by creating a standalone deck.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
              <button className="btn-accent" onClick={() => {
                setFolderName('');
                setFolderDescription('');
                setError('');
                setEditingCollection(null);
                setFolderModalOpen(true);
              }}>📁 Create Collection</button>
              <button className="btn-accent" onClick={openCreateDeckModal}>✨ Create First Deck</button>
            </div>
          </div>
        ) : (
          <div className="dashboard__sections">
            {ownedCollections.length > 0 && (
              <div className="dashboard__section">
                <h3 className="section-title">Collections</h3>
                <p className="section-subtitle">A Collection can contain one or more decks of flashcards</p>
                <div className="folders-grid">
                  {ownedCollections.map(folder => (
                    <div
                      className="folder-card"
                      key={folder.id}
                      onClick={() => navigate(`/collections/${folder.id}-${slugify(folder.name)}`)}
                      data-folder-id={folder.id}
                      onDragOver={handleFolderDragOver}
                      onDragEnter={handleFolderDragEnter}
                      onDragLeave={handleFolderDragLeave}
                      onDrop={(e) => handleFolderDrop(e, folder.id)}
                    >
                      <div className="folder-card__icon-row">
                        <span className="folder-card__icon">📁</span>
                        <button
                          type="button"
                          className={`btn-favorite ${folder.isFavorite ? 'btn-favorite--active' : ''}`}
                          onClick={(e) => handleToggleCollectionFavorite(folder.id, e)}
                          title={folder.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                        >
                          {folder.isFavorite ? '★' : '☆'}
                        </button>
                      </div>
                      <h4 className="folder-card__title">{folder.name}</h4>
                      <p className="folder-card__desc">{folder.description || 'No description provided.'}</p>
                      <div className="folder-card__footer">
                        <span className="folder-card__count">{folder.deckCount || 0} decks</span>
                        <div className="folder-card__actions">
                          <button
                            className="btn-icon share-btn"
                            onClick={(e) => { e.stopPropagation(); setShareModalCollection(folder); }}
                            title="Share collection"
                          >
                            👥
                            {folder.collaboratorCount > 0 && (
                              <span className="share-btn__badge" title={`${folder.collaboratorCount} collaborator(s)`}>
                                {folder.collaboratorCount}
                              </span>
                            )}
                          </button>
                          <button
                            className="btn-icon"
                            onClick={(e) => openEditFolderModal(folder, e)}
                            title="Edit collection"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn-icon btn-icon--danger"
                            onClick={(e) => handleDeleteCollection(folder.id, e)}
                            title="Delete collection"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {sharedCollections.length > 0 && (
              <div className="dashboard__section" style={{ marginTop: ownedCollections.length > 0 ? 'var(--space-8)' : '0' }}>
                <h3 className="section-title shared-section-header">Shared With Me</h3>
                <p className="section-subtitle">Collections shared with you by other users</p>
                <div className="folders-grid">
                  {sharedCollections.map(folder => (
                    <div
                      className="folder-card"
                      key={folder.id}
                      onClick={() => navigate(`/collections/${folder.id}-${slugify(folder.name)}`)}
                      data-folder-id={folder.id}
                      onDragOver={handleFolderDragOver}
                      onDragEnter={handleFolderDragEnter}
                      onDragLeave={handleFolderDragLeave}
                      onDrop={(e) => handleFolderDrop(e, folder.id)}
                    >
                      <div className="folder-card__icon-row">
                        <span className="folder-card__icon">📁</span>
                        <button
                          type="button"
                          className={`btn-favorite ${folder.isFavorite ? 'btn-favorite--active' : ''}`}
                          onClick={(e) => handleToggleCollectionFavorite(folder.id, e)}
                          title={folder.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                        >
                          {folder.isFavorite ? '★' : '☆'}
                        </button>
                      </div>
                      <h4 className="folder-card__title">{folder.name}</h4>
                      <p className="folder-card__desc">{folder.description || 'No description provided.'}</p>
                      <div className="folder-card__footer">
                        <span className="folder-card__count">{folder.deckCount || 0} decks • By {folder.ownerDisplayName || folder.ownerUsername}</span>
                        <div className="folder-card__actions">
                          <button
                            className="btn-icon"
                            onClick={(e) => openEditFolderModal(folder, e)}
                            title="Edit collection"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn-icon btn-icon--danger leave-btn"
                            onClick={(e) => { e.stopPropagation(); setShareModalCollection(folder); }}
                            title="Leave collection"
                          >
                            🚪
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="dashboard__section" style={{ marginTop: (ownedCollections.length > 0 || sharedCollections.length > 0) ? 'var(--space-8)' : '0' }}>
              <h3 className="section-title">Other Decks</h3>
              <p className="section-subtitle">Decks of flashcards not associated with a collection</p>
              {standaloneDecks.length === 0 ? (
                <div className="empty-substate">
                  <p>No other decks. Decks are either inside collections or none have been created yet.</p>
                </div>
              ) : (
                <div className="decks-grid">
                  {standaloneDecks.map(deck => (
                    <div
                      className={`deck-card ${activeTouchDeckId === deck.id && isTouchDraggingDeck ? 'deck-card--dragging' : ''}`}
                      key={deck.id}
                      onClick={() => navigate(`/decks/${deck.id}-${slugify(deck.title)}`)}
                      draggable={true}
                      onDragStart={(e) => handleDeckDragStart(e, deck.id)}
                      onDragEnd={handleDeckDragEnd}
                      onTouchStart={(e) => handleDeckTouchStart(e, deck.id)}
                      onTouchMove={(e) => handleDeckTouchMove(e, deck.id)}
                      onTouchEnd={(e) => handleDeckTouchEnd(e, deck.id)}
                      style={activeTouchDeckId === deck.id && isTouchDraggingDeck ? {
                        transform: `translate(${deckDragOffset.x}px, ${deckDragOffset.y}px)`,
                        zIndex: 1000,
                        pointerEvents: 'none',
                        opacity: 0.8,
                        boxShadow: 'var(--shadow-lg)'
                      } : {}}
                    >
                      <button
                        type="button"
                        className={`btn-favorite btn-favorite--card ${deck.isFavorite ? 'btn-favorite--active' : ''}`}
                        onClick={(e) => handleToggleDeckFavorite(deck.id, e)}
                        title={deck.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        {deck.isFavorite ? '★' : '☆'}
                      </button>
                      <div className="deck-card__header">
                        <h3 className="deck-card__title">{deck.title}</h3>
                      </div>
                      <p className="deck-card__desc">{deck.description || 'No description provided.'}</p>
                      <div className="deck-card__footer">
                        <span className="deck-card__count">{deck.cardCount || 0} cards</span>
                        <div className="deck-card__actions">
                          <button
                            className="btn-icon"
                            onClick={(e) => openEditDeckModal(deck, e)}
                            title="Edit deck"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn-icon btn-icon--danger"
                            onClick={(e) => handleDeleteDeck(deck.id, e)}
                            title="Delete deck"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Share Modal */}
      {shareModalCollection && (
        <ShareCollectionModal
          collection={shareModalCollection}
          isOwner={shareModalCollection.isOwner !== false}
          onClose={() => {
            setShareModalCollection(null);
            fetchCollections();
          }}
        />
      )}

      {/* Deck Modal */}
      {deckModalOpen && (
        <div className="modal-overlay" onClick={() => setDeckModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-card__header">
              <h3>{editingDeck ? 'Edit Deck' : 'Create New Deck'}</h3>
              <button className="modal-card__close" onClick={() => setDeckModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleDeckSubmit} className="modal-form">
              {error && <div className="modal-error">{error}</div>}

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="deck-title">Deck Title</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: (deckTitle || '').length >= 50 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {(deckTitle || '').length}/50
                  </span>
                </div>
                <input
                  id="deck-title"
                  type="text"
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder="e.g. Spanish Vocabulary"
                  required
                  maxLength={50}
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="deck-desc">Description</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: (deckDescription || '').length >= 140 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {(deckDescription || '').length}/140
                  </span>
                </div>
                <textarea
                  id="deck-desc"
                  value={deckDescription}
                  onChange={(e) => setDeckDescription(e.target.value)}
                  placeholder="Describe what this deck is about..."
                  rows={3}
                  maxLength={140}
                />
              </div>

              <div className="form-group">
                <label htmlFor="deck-folder">Collection</label>
                <select
                  id="deck-folder"
                  value={deckCollectionId}
                  onChange={(e) => setDeckCollectionId(e.target.value)}
                  className="modal-select"
                >
                  <option value="">None</option>
                  {collections.map(folder => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setDeckModalOpen(false)}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-save"
                  disabled={loading}
                >
                  {loading ? 'Saving...' : editingDeck ? 'Save Changes' : 'Create Deck'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Folder Modal */}
      {folderModalOpen && (
        <div className="modal-overlay" onClick={() => { setFolderModalOpen(false); setEditingCollection(null); }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-card__header">
              <h3>{editingCollection ? 'Edit Collection' : 'Create New Collection'}</h3>
              <button className="modal-card__close" onClick={() => { setFolderModalOpen(false); setEditingCollection(null); }}>×</button>
            </div>

            <form onSubmit={handleFolderSubmit} className="modal-form">
              {error && <div className="modal-error">{error}</div>}

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="folder-name">Collection Name</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: (folderName || '').length >= 50 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {(folderName || '').length}/50
                  </span>
                </div>
                <input
                  id="folder-name"
                  type="text"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="e.g. Language Learning"
                  required
                  maxLength={50}
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="folder-desc">Description</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: (folderDescription || '').length >= 140 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {(folderDescription || '').length}/140
                  </span>
                </div>
                <textarea
                  id="folder-desc"
                  value={folderDescription}
                  onChange={(e) => setFolderDescription(e.target.value)}
                  placeholder="Describe what this collection contains..."
                  rows={3}
                  maxLength={140}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => { setFolderModalOpen(false); setEditingCollection(null); }}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-save"
                  disabled={loading}
                >
                  {loading ? 'Saving...' : editingCollection ? 'Save Changes' : 'Create Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirm Dialog */}
      {confirmDialog && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="confirm-dialog">
            <div className="confirm-dialog__header">
              <h3 className="confirm-dialog__title" id="confirm-title">Are you sure?</h3>
              <p className="confirm-dialog__message">{confirmDialog.message}</p>
            </div>
            <div className="confirm-dialog__actions">
              <button className="confirm-dialog__cancel" onClick={confirmDialog.onCancel}>Cancel</button>
              <button className="confirm-dialog__confirm" onClick={confirmDialog.onConfirm}>Delete</button>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}
