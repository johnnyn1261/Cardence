import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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

export default function CollectionDetailPage() {
  const { collectionId: urlCollectionId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const collectionId = parseInt(urlCollectionId, 10);

  const [activeCollection, setActiveCollection] = useState(null);
  const [collectionDecks, setCollectionDecks] = useState([]);
  const [loadingCollectionDecks, setLoadingCollectionDecks] = useState(false);
  const [collections, setCollections] = useState([]);

  // Modals
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderDescription, setFolderDescription] = useState('');

  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [deckIsPublic, setDeckIsPublic] = useState(false);
  const [deckCollectionId, setDeckCollectionId] = useState('');
  const [editingDeck, setEditingDeck] = useState(null);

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

  const fetchCollections = async () => {
    try {
      const data = await apiFetch('/collections');
      setCollections(data);
      const found = data.find(c => c.id === collectionId);
      if (found) setActiveCollection(found);
    } catch (err) {
      console.error('Failed to fetch collections:', err);
    }
  };

  const fetchCollectionDecks = async () => {
    setLoadingCollectionDecks(true);
    try {
      const data = await apiFetch(`/collections/${collectionId}/decks`);
      const sorted = [...data].sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
      });
      setCollectionDecks(sorted);
    } catch (err) {
      console.error('Failed to fetch collection decks:', err);
    } finally {
      setLoadingCollectionDecks(false);
    }
  };

  useEffect(() => {
    if (!isNaN(collectionId)) {
      fetchCollections();
      fetchCollectionDecks();
    }

    const handleSharedUpdate = () => {
      if (!isNaN(collectionId)) {
        fetchCollections();
        fetchCollectionDecks();
      }
    };
    window.addEventListener('shared-collection-updated', handleSharedUpdate);
    return () => window.removeEventListener('shared-collection-updated', handleSharedUpdate);
  }, [urlCollectionId]);

  // Deck Modals and Submission
  const openCreateDeckModal = () => {
    setEditingDeck(null);
    setDeckTitle('');
    setDeckDescription('');
    setDeckIsPublic(false);
    setDeckCollectionId(collectionId.toString());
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
    
    // Check duplication locally in this collection
    const duplicate = collectionDecks.find(d =>
      d.title.toLowerCase() === trimmedTitle.toLowerCase() &&
      d.id !== editingDeck?.id
    );

    if (duplicate) {
      setError(`A deck named "${duplicate.title}" already exists in this collection.`);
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
        
        // If it was moved out of this collection
        if (targetCollectionId !== collectionId) {
          setCollectionDecks(prev => prev.filter(d => d.id !== editingDeck.id));
        } else {
          setCollectionDecks(prev => prev.map(d => d.id === editingDeck.id ? updatedDeck : d));
        }
        showToast('Deck updated successfully!', 'success');
      } else {
        const newDeck = await apiFetch('/decks', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        
        if (targetCollectionId === collectionId) {
          setCollectionDecks(prev => [newDeck, ...prev]);
        }
        showToast('Deck created successfully!', 'success');
      }
      setDeckModalOpen(false);
      setDeckTitle('');
      setDeckDescription('');
      setDeckIsPublic(false);
      setDeckCollectionId('');
      setEditingDeck(null);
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
      setCollectionDecks(prev => prev.filter(d => d.id !== deckId));
      showToast('Deck deleted successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete deck');
    }
  };

  // Folder Modals and Submission
  const openEditFolderModal = (collection, e) => {
    if (e) e.stopPropagation();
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

    try {
      const payload = {
        name: trimmedName,
        description: folderDescription.trim()
      };

      const updated = await apiFetch(`/collections/${collectionId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setActiveCollection(updated);
      showToast('Collection updated successfully!', 'success');
      setFolderModalOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to save collection');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDeckFavorite = async (deckId, e) => {
    if (e) e.stopPropagation();
    try {
      const updated = await apiFetch(`/decks/${deckId}/favorite`, { method: 'PUT' });
      setCollectionDecks(prev => prev.map(d => d.id === deckId ? updated : d));
    } catch (err) {
      showToast(err.message || 'Failed to toggle favorite');
    }
  };

  return (
    <div className="dashboard">
      <Navbar />

      <main className="dashboard__content">
        <div className="collection-detail">
          <div className="deck-detail__header">
            <div className="deck-detail__info">
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                <span style={{ fontSize: '2rem', display: 'inline-flex', alignItems: 'center' }}>📁</span>
                <h1 style={{ margin: 0 }}>{activeCollection?.name}</h1>
                {activeCollection?.isShared && (
                  <span className="collection-shared-badge" style={{ marginLeft: 'var(--space-2)' }} title={`${activeCollection.collaboratorCount} collaborator(s)`}>
                    👥 {activeCollection.collaboratorCount > 0 && activeCollection.collaboratorCount}
                  </span>
                )}
              </div>
              <p className="deck-detail__desc">{activeCollection?.description || 'No description provided.'}</p>
            </div>
            <div className="deck-detail__actions" style={{ display: 'flex', gap: 'var(--space-3)' }}>
              {activeCollection?.isOwner !== false && (
                <>
                  <button className="btn-accent" onClick={() => setShareModalOpen(true)}>
                    👥 Share
                  </button>
                  <button className="btn-accent" onClick={(e) => openEditFolderModal(activeCollection, e)}>
                    ✏️ Edit Collection
                  </button>
                </>
              )}
              <button className="btn-accent" onClick={openCreateDeckModal}>
                🃏 Create Deck Here
              </button>
            </div>
          </div>

          {loadingCollectionDecks ? (
            <div style={{ display: 'flex', justifyContent: 'center', margin: '4rem 0' }}>
              <span className="spinner" style={{ width: '40px', height: '40px' }} />
            </div>
          ) : collectionDecks.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon">🃏</div>
              <h3 className="empty-state__title">No decks in this collection</h3>
              <p className="empty-state__description">
                Create a deck inside this collection to start organizing your flashcards.
              </p>
              <button className="btn-accent" onClick={openCreateDeckModal}>🃏 Create First Deck</button>
            </div>
          ) : (
            <div className="decks-grid">
              {collectionDecks.map(deck => (
                <div
                  className="deck-card"
                  key={deck.id}
                  onClick={() => navigate(`/decks/${deck.id}-${slugify(deck.title)}`)}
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
      </main>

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
        <div className="modal-overlay" onClick={() => setFolderModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-card__header">
              <h3>Edit Collection</h3>
              <button className="modal-card__close" onClick={() => setFolderModalOpen(false)}>×</button>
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
                  onClick={() => setFolderModalOpen(false)}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-save"
                  disabled={loading}
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {shareModalOpen && activeCollection && (
        <ShareCollectionModal
          collection={activeCollection}
          isOwner={activeCollection.isOwner !== false}
          onClose={() => {
            setShareModalOpen(false);
            fetchCollections();
          }}
        />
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
