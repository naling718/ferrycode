CREATE TABLE history_items(
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type VARCHAR(10) NOT NULL CHECK ( type IN ('SHARED', 'CLAIMED')),
    object_key VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(255) NOT NULL,
    size BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_history_items_user_created ON history_items (user_id, created_at DESC);
CREATE INDEX idx_history_items_user_object_key ON history_items (object_key);
CREATE UNIQUE INDEX uq_history_items_user_object ON history_items (user_id, object_key);