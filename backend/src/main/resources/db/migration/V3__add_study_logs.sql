-- Migration V3: Adds study_logs table for user progress and daily streak tracking
CREATE TABLE study_logs (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_id         BIGINT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    studied_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_study_logs_user ON study_logs(user_id);
CREATE INDEX idx_study_logs_user_studied ON study_logs(user_id, studied_at);
