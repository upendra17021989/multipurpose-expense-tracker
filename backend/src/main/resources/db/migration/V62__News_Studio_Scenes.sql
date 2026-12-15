CREATE TABLE news_studio_scenes (
    project_id BIGINT NOT NULL REFERENCES news_studio_projects(id) ON DELETE CASCADE,
    scene_order INTEGER NOT NULL,
    headline VARCHAR(160) NOT NULL,
    narration VARCHAR(3000) NOT NULL,
    visual_prompt VARCHAR(2000) NOT NULL,
    duration_seconds INTEGER NOT NULL CHECK (duration_seconds BETWEEN 1 AND 60),
    PRIMARY KEY (project_id, scene_order)
);
