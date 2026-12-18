package com.app.newsstudio;

import java.util.List;

public record NewsRenderSnapshot(String title, String language, String videoFormat, String sourceUrl, int durationSeconds, List<Scene> scenes, String projectType) {
    public NewsRenderSnapshot(String title, String language, String videoFormat, String sourceUrl, int durationSeconds, List<Scene> scenes) {
        this(title, language, videoFormat, sourceUrl, durationSeconds, scenes, "NEWS");
    }
    public record Scene(String headline, String narration, int durationSeconds, String imageFile) {}
}
