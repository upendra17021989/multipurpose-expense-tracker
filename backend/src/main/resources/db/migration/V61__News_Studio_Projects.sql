CREATE TABLE news_studio_projects (
    id BIGSERIAL PRIMARY KEY,
    account_id BIGINT NOT NULL REFERENCES accounts(id),
    title VARCHAR(160) NOT NULL,
    source_text TEXT NOT NULL,
    source_url VARCHAR(2048),
    script TEXT NOT NULL,
    language VARCHAR(12) NOT NULL,
    duration_seconds INTEGER NOT NULL CHECK (duration_seconds BETWEEN 30 AND 60),
    video_format VARCHAR(12) NOT NULL CHECK (video_format IN ('VERTICAL', 'LANDSCAPE')),
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);
CREATE INDEX news_studio_projects_account_idx ON news_studio_projects(account_id, updated_at DESC);
