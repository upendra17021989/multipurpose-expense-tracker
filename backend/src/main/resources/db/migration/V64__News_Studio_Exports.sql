ALTER TABLE news_studio_projects ADD COLUMN revision BIGINT NOT NULL DEFAULT 0;
CREATE TABLE news_studio_exports (
    id VARCHAR(36) PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES news_studio_projects(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    message VARCHAR(500) NOT NULL,
    snapshot TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);
CREATE INDEX news_studio_exports_queue_idx ON news_studio_exports(status, created_at);
CREATE INDEX news_studio_exports_project_idx ON news_studio_exports(project_id, created_at DESC);
CREATE UNIQUE INDEX news_studio_exports_one_active ON news_studio_exports(project_id) WHERE status IN ('QUEUED', 'RUNNING');
