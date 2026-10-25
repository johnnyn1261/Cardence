import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../api/client';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ConfirmModal, { useConfirmDialog } from '../components/ConfirmModal';
import { slugify, formatDuration } from '../utils/formatters';
import HotPotatoLobbyModal from '../components/HotPotatoLobbyModal';
import {
  GamepadIcon,
  GridIcon,
  RocketIcon,
  FlameIcon,
  BookOpenIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  PlusIcon,
  CardIcon,
  SearchIcon,
  FlipIcon,
  EditIcon,
  TrashIcon,
  VolumeIcon
} from '../components/Icons';

export default function DeckDetailPage() {
  const { deckId: urlDeckId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const deckId = parseInt(urlDeckId, 10);

  const [activeDeck, setActiveDeck] = useState(null);
  const [cards, setCards] = useState([]);
  const [loadingCards, setLoadingCards] = useState(false);
  const [flippedCardIds, setFlippedCardIds] = useState([]);
  const [deckFilterQuery, setDeckFilterQuery] = useState('');

  // Sorting/Toggles
  const [activeSort, setActiveSort] = useState('modified');
  const [showBothSides, setShowBothSides] = useState(() => localStorage.getItem('pref-show-both-sides') === 'true');

  // Study Dropdown Menu
  const [studyMenuOpen, setStudyMenuOpen] = useState(false);
  const studyMenuRef = useRef(null);

  // Games Dropdown Menu
  const [gamesMenuOpen, setGamesMenuOpen] = useState(false);
  const gamesMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (studyMenuRef.current && !studyMenuRef.current.contains(e.target)) {
        setStudyMenuOpen(false);
      }
      if (gamesMenuRef.current && !gamesMenuRef.current.contains(e.target)) {
        setGamesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Drag & drop
  const [draggedIndex, setDraggedIndex] = useState(null);
  const dragStartOrderRef = useRef([]);

  // Touch reordering
  const cardTouchTimeoutRef = useRef(null);
  const [activeTouchCardIndex, setActiveTouchCardIndex] = useState(null);
  const [isTouchDraggingCard, setIsTouchDraggingCard] = useState(false);
  const cardTouchStartPos = useRef({ x: 0, y: 0 });
  const [cardDragOffset, setCardDragOffset] = useState({ x: 0, y: 0 });
  const cardDragStartOrderRef = useRef([]);

  // Audio Playback
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const [audioInstance, setAudioInstance] = useState(null);
  const audioInstanceRef = useRef(null);

  // Card Modal
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [cardFrontText, setCardFrontText] = useState('');
  const [cardBackText, setCardBackText] = useState('');
  const [cardPosition, setCardPosition] = useState(0);
  const [cardAudioKey, setCardAudioKey] = useState(null);
  const [cardAudioUrl, setCardAudioUrl] = useState(null);
  const [addVoiceToBack, setAddVoiceToBack] = useState(false);

  // Audio Recording
  const [recordingState, setRecordingState] = useState('idle'); // 'idle', 'recording', 'recorded'
  const [audioBlob, setAudioBlob] = useState(null);
  const [localAudioUrl, setLocalAudioUrl] = useState(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const durationIntervalRef = useRef(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Confirm dialog state
  const [confirmDialog, showConfirm] = useConfirmDialog();

  // Hot Potato Multiplayer Game
  const [collaboratorCount, setCollaboratorCount] = useState(0);
  const [hotPotatoLobbySession, setHotPotatoLobbySession] = useState(null);
  const [hotPotatoActiveGameSession, setHotPotatoActiveGameSession] = useState(null);

  // Fetch Deck & Cards
  const fetchDeckMetadata = async () => {
    try {
      const data = await apiFetch(`/decks/${deckId}`);
      setActiveDeck(data);
      if (data && data.collectionId) {
        apiFetch(`/collections/${data.collectionId}/collaborators`)
          .then(collabs => setCollaboratorCount(collabs.length))
          .catch(() => setCollaboratorCount(0));
      } else {
        setCollaboratorCount(0);
      }
    } catch (err) {
      // console.error('Failed to fetch deck metadata:', err);
    }
  };

  const fetchCards = async () => {
    setLoadingCards(true);
    try {
      const data = await apiFetch(`/decks/${deckId}/cards`);
      const sorted = [...data].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
      setCards(sorted);
      setActiveSort('modified');
    } catch (err) {
      // console.error('Failed to fetch cards:', err);
    } finally {
      setLoadingCards(false);
    }
  };

  useEffect(() => {
    if (!isNaN(deckId)) {
      fetchDeckMetadata();
      fetchCards();
    }
    setFlippedCardIds([]);
    setDeckFilterQuery('');
  }, [deckId]);

  useEffect(() => {
    const handleJoinLobby = (e) => {
      if (e.detail) {
        setHotPotatoLobbySession(e.detail);
      }
    };
    window.addEventListener('hot-potato-join-lobby', handleJoinLobby);
    return () => window.removeEventListener('hot-potato-join-lobby', handleJoinLobby);
  }, []);

  useEffect(() => {
    const handleSharedUpdate = () => {
      if (!isNaN(deckId)) {
        fetchDeckMetadata();
        fetchCards();
      }
    };
    window.addEventListener('shared-collection-updated', handleSharedUpdate);

    return () => {
      window.removeEventListener('shared-collection-updated', handleSharedUpdate);
      if (audioInstanceRef.current) {
        audioInstanceRef.current.pause();
        audioInstanceRef.current = null;
      }
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    };
  }, [urlDeckId]);

  // FLIP Layout Animation Helper
  const reorderWithAnimation = (newOrder) => {
    const firstRects = {};
    cards.forEach(card => {
      const el = document.getElementById(`card-wrapper-${card.id}`);
      if (el) {
        firstRects[card.id] = el.getBoundingClientRect();
      }
    });

    setCards(newOrder);

    requestAnimationFrame(() => {
      newOrder.forEach(card => {
        const el = document.getElementById(`card-wrapper-${card.id}`);
        if (!el) return;

        const first = firstRects[card.id];
        if (!first) return;

        const last = el.getBoundingClientRect();
        const deltaX = first.left - last.left;
        const deltaY = first.top - last.top;

        if (deltaX !== 0 || deltaY !== 0) {
          el.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
          el.style.transition = 'none';

          el.offsetHeight; // force repaint

          el.style.transform = 'translate(0, 0)';
          el.style.transition = 'transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1)';

          el.addEventListener('transitionend', () => {
            el.style.transition = '';
            el.style.transform = '';
          }, { once: true });
        }
      });
    });
  };

  // Drag and Drop (Desktop)
  const handleDragStart = (e, index) => {
    dragStartOrderRef.current = cards.map(c => c.id);
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());

    const el = e.currentTarget;
    el.classList.add('flashcard-wrapper--dragging-source');
    setTimeout(() => {
      el.classList.remove('flashcard-wrapper--dragging-source');
    }, 0);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
  };

  const handleDragEnter = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const reordered = [...cards];
    const [draggedCard] = reordered.splice(draggedIndex, 1);
    reordered.splice(index, 0, draggedCard);

    reorderWithAnimation(reordered);
    setDraggedIndex(index);
  };

  const saveCardOrderToDb = async (updatedCards) => {
    try {
      await apiFetch(`/decks/${deckId}/cards/reorder`, {
        method: 'PUT',
        body: JSON.stringify(updatedCards.map(c => c.id))
      });
    } catch (err) {
      showToast('Failed to save card positions: ' + err.message);
      fetchCards();
    }
  };

  const handleDragEnd = async () => {
    setDraggedIndex(null);

    const currentOrder = cards.map(c => c.id);
    const orderChanged = currentOrder.some((id, idx) => id !== dragStartOrderRef.current[idx]);

    if (!orderChanged) return;

    const finalCards = [...cards];
    const updatedCards = finalCards.map((card, idx) => ({
      ...card,
      position: idx
    }));

    setActiveSort('modified');
    await saveCardOrderToDb(updatedCards);
  };

  // Touch Drag & Drop (Mobile/Tablet Reordering)
  const handleCardTouchStart = (e, index) => {
    const touch = e.touches[0];
    cardTouchStartPos.current = { x: touch.clientX, y: touch.clientY };
    setActiveTouchCardIndex(index);
    setIsTouchDraggingCard(false);

    cardTouchTimeoutRef.current = setTimeout(() => {
      setIsTouchDraggingCard(true);
      cardDragStartOrderRef.current = cards.map(c => c.id);
      if (navigator.vibrate) navigator.vibrate(50);
    }, 600);
  };

  const handleCardTouchMove = (e, index) => {
    if (activeTouchCardIndex === null) return;
    const touch = e.touches[0];

    if (!isTouchDraggingCard) {
      const dx = Math.abs(touch.clientX - cardTouchStartPos.current.x);
      const dy = Math.abs(touch.clientY - cardTouchStartPos.current.y);
      if (dx > 10 || dy > 10) {
        clearTimeout(cardTouchTimeoutRef.current);
        setActiveTouchCardIndex(null);
      }
      return;
    }

    if (e.cancelable) e.preventDefault();

    setCardDragOffset({
      x: touch.clientX - cardTouchStartPos.current.x,
      y: touch.clientY - cardTouchStartPos.current.y
    });

    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    const targetCardWrapper = element ? element.closest('.flashcard-wrapper') : null;

    if (targetCardWrapper) {
      const targetIndexStr = targetCardWrapper.getAttribute('data-card-index');
      if (targetIndexStr) {
        const targetIndex = parseInt(targetIndexStr, 10);
        if (targetIndex !== activeTouchCardIndex) {
          const reordered = [...cards];
          const [draggedCard] = reordered.splice(activeTouchCardIndex, 1);
          reordered.splice(targetIndex, 0, draggedCard);
          setCards(reordered);
          setActiveTouchCardIndex(targetIndex);
          cardTouchStartPos.current = { x: touch.clientX, y: touch.clientY };
          setCardDragOffset({ x: 0, y: 0 });
        }
      }
    }
  };

  const handleCardTouchEnd = async () => {
    clearTimeout(cardTouchTimeoutRef.current);

    if (isTouchDraggingCard) {
      const currentOrder = cards.map(c => c.id);
      const orderChanged = currentOrder.some((id, idx) => id !== cardDragStartOrderRef.current[idx]);

      if (orderChanged) {
        const finalCards = cards.map((card, idx) => ({
          ...card,
          position: idx
        }));
        setActiveSort('modified');
        await saveCardOrderToDb(finalCards);
      }
    }

    setActiveTouchCardIndex(null);
    setIsTouchDraggingCard(false);
    setCardDragOffset({ x: 0, y: 0 });
  };

  // Sorting
  const getSortedCards = (cardsList, sortType) => {
    if (sortType === 'modified') {
      return [...cardsList].sort((a, b) => {
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        if (Math.abs(timeA - timeB) < 1000) {
          return a.position - b.position;
        }
        return timeB - timeA;
      });
    } else if (sortType === 'newest') {
      return [...cardsList].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortType === 'oldest') {
      return [...cardsList].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else if (sortType === 'alpha-asc') {
      return [...cardsList].sort((a, b) => (a.frontText || '').localeCompare(b.frontText || '', undefined, { sensitivity: 'base' }));
    } else if (sortType === 'alpha-desc') {
      return [...cardsList].sort((a, b) => (b.frontText || '').localeCompare(a.frontText || '', undefined, { sensitivity: 'base' }));
    } else {
      return [...cardsList].sort((a, b) => a.position - b.position);
    }
  };

  const handleSortChange = (value) => {
    setActiveSort(value);
    const sorted = getSortedCards(cards, value);
    const updated = sorted.map((card, idx) => ({ ...card, position: idx }));
    reorderWithAnimation(updated);
    saveCardOrderToDb(updated);
  };

  const handleShuffle = () => {
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const updated = shuffled.map((card, idx) => ({ ...card, position: idx }));
    setActiveSort('modified');
    reorderWithAnimation(updated);
    saveCardOrderToDb(updated);
  };

  const handleFlipAllBackwards = () => {
    setFlippedCardIds(cards.map(c => c.id));
  };

  const handleFlipAllForwards = () => {
    setFlippedCardIds([]);
  };

  // Card Actions
  const openCreateCardModal = () => {
    setEditingCard(null);
    setCardFrontText('');
    setCardBackText('');
    setCardPosition(cards.length);
    setCardAudioKey(null);
    setCardAudioUrl(null);
    setAddVoiceToBack(false);
    setAudioBlob(null);
    setLocalAudioUrl(null);
    setRecordingState('idle');
    setRecordingDuration(0);
    setIsPaused(false);
    setError('');
    setCardModalOpen(true);
  };

  const openEditCardModal = (card, e) => {
    e.stopPropagation();
    setEditingCard(card);
    setCardFrontText(card.frontText);
    setCardBackText(card.backText);
    setCardPosition(card.position);
    setCardAudioKey(card.audioKey || null);
    setCardAudioUrl(card.audioUrl || null);
    setAddVoiceToBack(!!card.audioUrl);
    setAudioBlob(null);
    setLocalAudioUrl(null);
    setRecordingState(card.audioUrl ? 'recorded' : 'idle');
    setRecordingDuration(0);
    setIsPaused(false);
    setError('');
    setCardModalOpen(true);
  };

  const closeCardModal = () => {
    stopRecording();
    clearRecording();
    setCardModalOpen(false);
  };

  const handleDeleteCard = async (cardId, e) => {
    e.stopPropagation();
    const confirmed = await showConfirm('Are you sure you want to delete this card?');
    if (!confirmed) return;
    try {
      await apiFetch(`/cards/${cardId}`, { method: 'DELETE' });
      setCards(prev => prev.filter(c => c.id !== cardId));
      showToast('Card deleted successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete card');
    }
  };

  // Audio Recording Handlers
  const startRecording = async () => {
    setError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Microphone access is not supported. This page must be served over HTTPS or localhost.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setLocalAudioUrl(url);
        setRecordingState('recorded');

        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setRecordingState('recording');
      setRecordingDuration(0);
      setIsPaused(false);

      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

    } catch (err) {
      // console.error('Failed to start recording:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        showToast('Microphone permission denied. Please allow microphone access in your browser settings and try again.');
      } else {
        showToast(`Failed to access microphone: ${err.message}`);
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsPaused(false);
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      durationIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    }
  };

  const clearRecording = () => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (localAudioUrl) {
      URL.revokeObjectURL(localAudioUrl);
    }
    setAudioBlob(null);
    setLocalAudioUrl(null);
    setCardAudioKey(""); // reset key on edit
    setCardAudioUrl(null);
    setRecordingState('idle');
    setRecordingDuration(0);
    setIsPaused(false);
  };

  // Card Submission & upload to MinIO
  const handleCardSubmit = async (e) => {
    e.preventDefault();
    if (!cardFrontText.trim() || !cardBackText.trim()) {
      setError('Front and back text are required');
      return;
    }

    if (cardFrontText.trim().length > 140 || cardBackText.trim().length > 140) {
      setError('Front and back text must be 140 characters or less');
      return;
    }

    setLoading(true);
    setError('');

    try {
      let finalAudioKey = addVoiceToBack ? cardAudioKey : "";

      if (addVoiceToBack && audioBlob) {
        const { uploadUrl, audioKey } = await apiFetch(`/decks/${deckId}/cards/upload-url`, {
          method: 'POST'
        });

        const uploadResponse = await fetch(uploadUrl, {
          method: 'PUT',
          body: audioBlob,
          headers: {
            'Content-Type': 'audio/webm'
          }
        });

        if (!uploadResponse.ok) {
          throw new Error('Failed to upload audio file to MinIO');
        }

        finalAudioKey = audioKey;
      }

      const cardPayload = {
        frontText: cardFrontText.trim(),
        backText: cardBackText.trim(),
        audioKey: finalAudioKey || "",
        position: cardPosition
      };

      if (editingCard) {
        const updated = await apiFetch(`/cards/${editingCard.id}`, {
          method: 'PUT',
          body: JSON.stringify(cardPayload)
        });
        setCards(prev => {
          const nextCards = prev.map(c => c.id === editingCard.id ? updated : c);
          return getSortedCards(nextCards, activeSort);
        });
        showToast('Card updated successfully!', 'success');
      } else {
        const created = await apiFetch(`/decks/${deckId}/cards`, {
          method: 'POST',
          body: JSON.stringify(cardPayload)
        });
        setCards(prev => {
          const nextCards = [...prev, created];
          return getSortedCards(nextCards, activeSort);
        });
        showToast('Card created successfully!', 'success');
      }

      setCardModalOpen(false);
      clearRecording();
    } catch (err) {
      setError(err.message || 'Failed to save card');
    } finally {
      setLoading(false);
    }
  };

  // Audio Playback Handler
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

  const flippedCardSet = useMemo(() => new Set(flippedCardIds), [flippedCardIds]);

  const filteredDeckCards = useMemo(() => {
    const q = deckFilterQuery.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(card =>
      (card.frontText || '').toLowerCase().includes(q) ||
      (card.backText || '').toLowerCase().includes(q)
    );
  }, [cards, deckFilterQuery]);

  return (
    <div className="dashboard">
      <Navbar />

      <main className="dashboard__content">
        <div className="deck-detail">
          <div className="deck-detail__header">
            <div className="deck-detail__info">
              <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                <span>{activeDeck?.title}</span>
                <span style={{ fontSize: 'var(--font-lg)', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                  ({cards.length} {cards.length === 1 ? 'card' : 'cards'})
                </span>
              </h1>
              <p className="deck-detail__desc">{activeDeck?.description || 'No description provided.'}</p>
            </div>
            <div className="deck-detail__actions" style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
              {cards.length > 0 && (
                <>
                  {/* Games Dropdown Button */}
                  <div className="study-dropdown-wrapper" ref={gamesMenuRef}>
                    <button className="btn-accent btn-accent--secondary" onClick={() => setGamesMenuOpen(!gamesMenuOpen)} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <GamepadIcon size={16} />
                      <span>Games</span>
                      <span style={{ fontSize: '0.7rem', transition: 'transform 0.2s', transform: gamesMenuOpen ? 'rotate(180deg)' : 'none' }}>▾</span>
                    </button>
                    {gamesMenuOpen && (
                      <div className="study-dropdown-menu">
                        <button className="study-dropdown-item" onClick={() => { setGamesMenuOpen(false); navigate(`/decks/${deckId}/study?mode=concentration`); }}>
                          <GridIcon size={15} /> Concentration
                        </button>
                        <button className="study-dropdown-item" onClick={() => { setGamesMenuOpen(false); navigate(`/decks/${deckId}/study?mode=asteroid`); }}>
                          <RocketIcon size={15} /> Asteroid Defender
                        </button>
                        <button
                          className="study-dropdown-item"
                          disabled={collaboratorCount === 0}
                          title={collaboratorCount === 0 ? "Hot Potato requires at least 1 collaborator in this collection." : ""}
                          style={{
                            opacity: collaboratorCount === 0 ? 0.5 : 1,
                            cursor: collaboratorCount === 0 ? 'not-allowed' : 'pointer'
                          }}
                          onClick={async () => {
                            if (collaboratorCount === 0) return;
                            setGamesMenuOpen(false);
                            try {
                              const session = await apiFetch(`/hot-potato/create?deckId=${deckId}`, { method: 'POST' });
                              setHotPotatoLobbySession(session);
                            } catch (err) {
                              showToast('Failed to create Hot Potato room: ' + err.message, 'error');
                            }
                          }}
                        >
                          <FlameIcon size={15} /> Hot Potato (Multiplayer)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Study Deck Dropdown Button */}
                  <div className="study-dropdown-wrapper" ref={studyMenuRef}>
                    <button className="btn-accent" onClick={() => setStudyMenuOpen(!studyMenuOpen)} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <BookOpenIcon size={16} />
                      <span>Study Deck</span>
                      <span style={{ fontSize: '0.7rem', transition: 'transform 0.2s', transform: studyMenuOpen ? 'rotate(180deg)' : 'none' }}>▾</span>
                    </button>
                    {studyMenuOpen && (
                      <div className="study-dropdown-menu">
                        <button className="study-dropdown-item" onClick={() => { setStudyMenuOpen(false); navigate(`/decks/${deckId}/study?direction=front&mode=flashcards`); }}>
                          <ArrowRightIcon size={15} /> From the Front
                        </button>
                        <button className="study-dropdown-item" onClick={() => { setStudyMenuOpen(false); navigate(`/decks/${deckId}/study?direction=back&mode=flashcards`); }}>
                          <ArrowLeftIcon size={15} /> From the Back
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
              <button className="btn-accent" onClick={openCreateCardModal}>
                <PlusIcon size={16} /> Add Card
              </button>
            </div>
          </div>

          {loadingCards ? (
            <div style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0' }}>
              <span className="spinner" style={{ width: '40px', height: '40px' }} />
            </div>
          ) : cards.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon"><CardIcon size={36} /></div>
              <h3 className="empty-state__title">No cards in this deck</h3>
              <p className="empty-state__description">
                Start by adding flashcards with front and back text. You can also record voice annotations.
              </p>
              <button className="btn-accent" onClick={openCreateCardModal}><PlusIcon size={16} /> Add First Card</button>
            </div>
          ) : (
            <>
              {/* Sorting, Filtering and Flipping Controls */}
              <div className="deck-detail__controls">
                <div className="deck-detail__controls-group">
                  <div className="sorting-methods">
                    <select
                      value={activeSort}
                      onChange={(e) => handleSortChange(e.target.value)}
                      className="sort-select"
                    >
                      <option value="modified">Sort: Recently Modified</option>
                      <option value="newest">Sort: Newest First</option>
                      <option value="oldest">Sort: Oldest First</option>
                      <option value="alpha-asc">Sort: Alphabetical A–Z</option>
                      <option value="alpha-desc">Sort: Alphabetical Z–A</option>
                    </select>
                  </div>

                  <div className="deck-filter">
                    <input
                      type="text"
                      placeholder="Quick filter cards..."
                      value={deckFilterQuery}
                      onChange={(e) => setDeckFilterQuery(e.target.value)}
                      className="deck-filter-input"
                    />
                    {deckFilterQuery && (
                      <button
                        type="button"
                        onClick={() => setDeckFilterQuery('')}
                        className="deck-filter-clear"
                        title="Clear filter"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                <div className="deck-detail__controls-group" style={{ gap: 'var(--space-4)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'var(--space-2)' }}>
                    <label className="switch">
                      <input
                        type="checkbox"
                        id="show-both-sides-toggle"
                        checked={showBothSides}
                        onChange={(e) => {
                          const nextVal = e.target.checked;
                          setShowBothSides(nextVal);
                          localStorage.setItem('pref-show-both-sides', nextVal.toString());
                        }}
                      />
                      <span className="slider round"></span>
                    </label>
                    <label htmlFor="show-both-sides-toggle" style={{ margin: 0, fontWeight: 'normal', cursor: 'pointer', userSelect: 'none', color: 'var(--text-secondary)', fontSize: 'var(--font-sm)', whiteSpace: 'nowrap' }}>
                      Show both sides
                    </label>
                  </div>

                  <div className="btn-group" style={showBothSides ? { opacity: 0.5, pointerEvents: 'none' } : {}}>
                    <button className="btn-secondary btn-flip-all" onClick={handleFlipAllForwards} title="Flip All Cards Front" disabled={showBothSides}>
                      <FlipIcon size={14} /> Flip Front
                    </button>
                    <button className="btn-secondary btn-flip-all" onClick={handleFlipAllBackwards} title="Flip All Cards Back" disabled={showBothSides}>
                      <FlipIcon size={14} /> Flip Back
                    </button>
                  </div>
                </div>
              </div>

              {filteredDeckCards.length === 0 ? (
                <div className="empty-state" style={{ padding: '3rem 1.5rem', border: '1.5px dashed var(--border-subtle)', borderRadius: 'var(--radius-lg)', background: 'var(--bg-secondary)', margin: '2rem auto', maxWidth: '400px' }}>
                  <div className="empty-state__icon" style={{ marginBottom: 'var(--space-2)' }}><SearchIcon size={28} /></div>
                  <h4 className="empty-state__title" style={{ fontSize: 'var(--font-md)', color: 'var(--text-secondary)' }}>No matching cards</h4>
                  <p className="empty-state__description" style={{ fontSize: 'var(--font-sm)', color: 'var(--text-muted)', maxWidth: '300px', margin: 'var(--space-1) auto 0' }}>
                    Try adjusting your search terms or clearing the filter.
                  </p>
                  <button
                    className="btn-secondary"
                    onClick={() => setDeckFilterQuery('')}
                    style={{ marginTop: 'var(--space-3)', padding: 'var(--space-1-5) var(--space-4)', fontSize: 'var(--font-xs)' }}
                  >
                    Clear Filter
                  </button>
                </div>
              ) : (
                <div className={`flashcards-grid ${showBothSides ? 'flashcards-grid--both-sides' : ''} ${draggedIndex !== null ? 'flashcards-grid--dragging' : ''}`}>
                  {filteredDeckCards.map((card, index) => {
                    const isFlipped = flippedCardSet.has(card.id);
                    return (
                      <div
                        id={`card-wrapper-${card.id}`}
                        className={`flashcard-wrapper ${draggedIndex === index || (activeTouchCardIndex === index && isTouchDraggingCard) ? 'flashcard-wrapper--dragging' : ''}`}
                        key={card.id}
                        data-card-index={index}
                        draggable={!deckFilterQuery.trim()}
                        onDragStart={(e) => { if (deckFilterQuery.trim()) return; handleDragStart(e, index); }}
                        onDragOver={(e) => { if (deckFilterQuery.trim()) return; handleDragOver(e, index); }}
                        onDragEnter={(e) => { if (deckFilterQuery.trim()) return; handleDragEnter(e, index); }}
                        onDragEnd={handleDragEnd}
                        onTouchStart={(e) => { if (deckFilterQuery.trim()) return; handleCardTouchStart(e, index); }}
                        onTouchMove={(e) => { if (deckFilterQuery.trim()) return; handleCardTouchMove(e, index); }}
                        onTouchEnd={handleCardTouchEnd}
                        style={activeTouchCardIndex === index && isTouchDraggingCard ? {
                          transform: `translate(${cardDragOffset.x}px, ${cardDragOffset.y}px)`,
                          zIndex: 1000,
                          pointerEvents: 'none',
                          opacity: 0.8,
                          boxShadow: 'var(--shadow-lg)'
                        } : {}}
                      >
                        <div
                          className={`flashcard-item ${isFlipped ? 'flipped' : ''}`}
                          onClick={showBothSides ? undefined : () => setFlippedCardIds(prev =>
                            prev.includes(card.id) ? prev.filter(id => id !== card.id) : [...prev, card.id]
                          )}
                          style={showBothSides ? { cursor: 'default' } : {}}
                        >
                          {/* Front Face */}
                          <div className="flashcard-face">
                            <div className="flashcard-face__header">
                              <span className="flashcard-face__label">Front</span>
                            </div>
                            <div className="flashcard-face__content">
                              {card.frontText}
                            </div>
                            <div className="flashcard-face__footer">
                              Click to flip
                            </div>
                            <div className="flashcard-actions-row">
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={(e) => openEditCardModal(card, e)}
                                title="Edit card"
                              >
                                <EditIcon size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon--danger"
                                onClick={(e) => handleDeleteCard(card.id, e)}
                                title="Delete card"
                              >
                                <TrashIcon size={15} />
                              </button>
                            </div>
                          </div>

                          {/* Back Face */}
                          <div className="flashcard-face flashcard-back">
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
                            <div className="flashcard-actions-row">
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={(e) => openEditCardModal(card, e)}
                                title="Edit card"
                              >
                                <EditIcon size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon--danger"
                                onClick={(e) => handleDeleteCard(card.id, e)}
                                title="Delete card"
                              >
                                <TrashIcon size={15} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Card Modal */}
      {cardModalOpen && (
        <div className="modal-overlay" onClick={closeCardModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-card__header">
              <h3>{editingCard ? 'Edit Flashcard' : 'Add New Flashcard'}</h3>
              <button className="modal-card__close" onClick={closeCardModal}>×</button>
            </div>

            <form onSubmit={handleCardSubmit} className="modal-form">
              {error && <div className="modal-error">{error}</div>}

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="card-front">Front Content (Question/Term)</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: cardFrontText.length >= 140 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {cardFrontText.length}/140
                  </span>
                </div>
                <textarea
                  id="card-front"
                  value={cardFrontText}
                  onChange={(e) => setCardFrontText(e.target.value)}
                  placeholder="e.g. What is the capital of France?"
                  required
                  rows={3}
                  maxLength={140}
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="card-back">Back Content (Answer/Definition)</label>
                  <span style={{ fontSize: 'var(--font-xs)', color: cardBackText.length >= 140 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
                    {cardBackText.length}/140
                  </span>
                </div>
                <textarea
                  id="card-back"
                  value={cardBackText}
                  onChange={(e) => setCardBackText(e.target.value)}
                  placeholder="e.g. Paris"
                  required
                  rows={3}
                  maxLength={140}
                />
              </div>

              {/* Add Voice To Back Toggle Switch */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 0, marginTop: 'calc(-1 * var(--space-2))' }}>
                <label className="switch">
                  <input
                    type="checkbox"
                    id="add-voice-to-back"
                    checked={addVoiceToBack}
                    onChange={(e) => setAddVoiceToBack(e.target.checked)}
                  />
                  <span className="slider round"></span>
                </label>
                <label htmlFor="add-voice-to-back" style={{ margin: 0, fontWeight: 'normal', cursor: 'pointer', userSelect: 'none', color: 'var(--text-secondary)', fontSize: 'var(--font-sm)' }}>
                  Add voice to back content
                </label>
              </div>

              {/* Premium Audio Recorder */}
              <div
                className={`premium-recorder ${!addVoiceToBack ? 'premium-recorder--disabled' : ''}`}
                style={{
                  margin: '4px 0 0 0',
                  ...(!addVoiceToBack ? { opacity: 0.5, pointerEvents: 'none', filter: 'grayscale(1)' } : {})
                }}
              >
                <div className="premium-recorder-content">
                  {recordingState === 'idle' && (
                    <div className="recorder-idle-state">
                      <div className="recorder-mic-halo">
                        <button
                          type="button"
                          className="recorder-mic-btn"
                          onClick={startRecording}
                          title="Start Recording"
                        >
                          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" fill="currentColor" stroke="none" />
                            <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
                            <line x1="12" x2="12" y1="19" y2="22" />
                          </svg>
                        </button>
                      </div>
                      <span className="recorder-prompt-text">Tap to record</span>
                    </div>
                  )}

                  {recordingState === 'recording' && (
                    <div className="recorder-active-row">
                      <div className="recorder-pill">
                        <button
                          type="button"
                          className="recorder-pill__stop-btn"
                          onClick={stopRecording}
                          title="Stop Recording"
                        >
                          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style={{ pointerEvents: 'none' }}>
                            <rect x="5" y="5" width="14" height="14" rx="1" />
                          </svg>
                        </button>
                        <span className="recorder-pill__timer">
                          {formatDuration(recordingDuration)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`recorder-pause-btn ${isPaused ? 'recorder-pause-btn--paused' : ''}`}
                        onClick={isPaused ? resumeRecording : pauseRecording}
                        title={isPaused ? "Resume Recording" : "Pause Recording"}
                      >
                        {isPaused ? (
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ pointerEvents: 'none' }}>
                            <polygon points="6,4 20,12 6,20" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ pointerEvents: 'none' }}>
                            <rect x="5" y="4" width="4" height="16" rx="1" />
                            <rect x="15" y="4" width="4" height="16" rx="1" />
                          </svg>
                        )}
                      </button>
                    </div>
                  )}

                  {recordingState === 'recorded' && (
                    <div className="recorder-recorded-state">
                      <div className="recorder-player-container">
                        <audio src={localAudioUrl || cardAudioUrl} controls controlsList="nodownload noplaybackrate" />
                      </div>
                      <button
                        type="button"
                        className="btn-recorder-clear btn-icon btn-icon--danger"
                        onClick={clearRecording}
                        title="Clear Audio"
                        style={{ width: '36px', height: '36px', flexShrink: 0 }}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={closeCardModal}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-save"
                  disabled={loading}
                >
                  {loading && <span className="spinner" style={{ marginRight: '8px' }} />}
                  {loading ? 'Saving...' : 'Save Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hot Potato Multiplayer Lobby Modal */}
      {hotPotatoLobbySession && (
        <HotPotatoLobbyModal
          initialSession={hotPotatoLobbySession}
          onStartGame={(session) => {
            setHotPotatoLobbySession(null);
            navigate(`/decks/${deckId}/study?mode=hotpotato&roomId=${session.roomId}`);
          }}
          onClose={() => setHotPotatoLobbySession(null)}
        />
      )}

      {/* Custom Confirm Dialog */}
      <ConfirmModal dialog={confirmDialog} />
      <Footer />
    </div>
  );
}
