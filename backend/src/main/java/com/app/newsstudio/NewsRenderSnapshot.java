package com.app.newsstudio;

import java.util.List;

public record NewsRenderSnapshot(String title, String language, String videoFormat, String sourceUrl, int durationSeconds, List<Scene> scenes) {
    public record Scene(String headline, String narration, int durationSeconds, String imageFile) {}
}
