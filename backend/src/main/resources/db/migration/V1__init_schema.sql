-- Cardence Initial Schema
-- Flyway migration V1: Creates core tables for users, decks, and cards

CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(100),
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE decks (
    id              BIGSERIAL PRIMARY KEY,
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    is_public       BOOLEAN NOT NULL DEFAULT FALSE,
    owner_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE cards (
    id              BIGSERIAL PRIMARY KEY,
    deck_id         BIGINT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    front_text      TEXT NOT NULL,
    back_text       TEXT NOT NULL,
    audio_key       VARCHAR(500),  -- MinIO object key for the audio file
    position        INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE deck_shares (
    id              BIGSERIAL PRIMARY KEY,
    deck_id         BIGINT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    shared_with_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    permission      VARCHAR(20) NOT NULL DEFAULT 'VIEW',  -- VIEW or EDIT
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(deck_id, shared_with_id)
);

-- Indexes for common query patterns
CREATE INDEX idx_decks_owner ON decks(owner_id);
CREATE INDEX idx_decks_public ON decks(is_public) WHERE is_public = TRUE;
CREATE INDEX idx_cards_deck ON cards(deck_id);
CREATE INDEX idx_deck_shares_user ON deck_shares(shared_with_id);
CREATE INDEX idx_users_email ON users(email);

