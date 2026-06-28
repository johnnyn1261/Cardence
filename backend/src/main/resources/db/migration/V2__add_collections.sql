-- Migration V2: Adds collections (folders) table and associates decks to collections
CREATE TABLE collections (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    owner_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

ALTER TABLE decks ADD COLUMN collection_id BIGINT REFERENCES collections(id) ON DELETE SET NULL;

CREATE INDEX idx_decks_collection ON decks(collection_id);
CREATE INDEX idx_collections_owner ON collections(owner_id);
