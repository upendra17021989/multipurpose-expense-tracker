CREATE TABLE news_studio_images (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES news_studio_projects(id) ON DELETE CASCADE,
    content_type VARCHAR(20) NOT NULL,
    image_data BYTEA NOT NULL
);
CREATE INDEX news_studio_images_project_idx ON news_studio_images(project_id);
ALTER TABLE news_studio_scenes ADD COLUMN image_id BIGINT REFERENCES news_studio_images(id);
