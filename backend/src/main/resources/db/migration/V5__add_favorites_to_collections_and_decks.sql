-- Migration V5: Adds is_favorite columns to collections and decks
ALTER TABLE collections ADD COLUMN is_favorite BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE decks ADD COLUMN is_favorite BOOLEAN DEFAULT FALSE NOT NULL;
