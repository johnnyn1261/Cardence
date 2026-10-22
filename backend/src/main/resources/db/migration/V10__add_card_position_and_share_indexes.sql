-- Migration V10: Composite index on cards(deck_id, position) for fast ordered card lookups
CREATE INDEX IF NOT EXISTS idx_cards_deck_position ON cards(deck_id, position);
CREATE INDEX IF NOT EXISTS idx_collection_shares_shared_by ON collection_shares(shared_by_id);
