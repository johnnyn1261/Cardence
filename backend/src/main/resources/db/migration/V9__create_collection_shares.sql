CREATE TABLE collection_shares (
    id              BIGSERIAL PRIMARY KEY,
    collection_id   BIGINT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    shared_with_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shared_by_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_collection_share UNIQUE (collection_id, shared_with_id)
);

CREATE INDEX idx_collection_shares_user ON collection_shares(shared_with_id, status);
CREATE INDEX idx_collection_shares_collection ON collection_shares(collection_id, status);
