package com.app.newsstudio;

import com.app.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import java.nio.file.*;
import java.util.*;

@Service
public class NewsExportService {
    private final NewsProjectService projects;
    private final NewsImageRepository images;
    private final NewsExportRepository exports;
    private final NewsLocalTools tools;
    private final ObjectMapper mapper;
    public NewsExportService(NewsProjectService projects, NewsImageRepository images, NewsExportRepository exports, NewsLocalTools tools, ObjectMapper mapper) {
        this.projects = projects; this.images = images; this.exports = exports; this.tools = tools; this.mapper = mapper;
    }

    @Transactional
    public NewsExport start(Long accountId, Long projectId, boolean approved, long expectedRevision) {
        var project = projects.lockOwned(accountId, projectId);
        if (!approved) throw new ValidationException("Review the scene narration and approve it before exporting");
        if (project.getRevision() != expectedRevision) throw new ValidationException("This project changed after approval. Reopen it, review the latest scenes, and export again.");
        if (exports.existsByProjectIdAndStatusIn(projectId, List.of("QUEUED", "RUNNING"))) throw new ValidationException("This project already has an active export");
        if (exports.findByProjectIdOrderByCreatedAtDesc(projectId).size() >= 5) throw new ValidationException("Delete an older export before starting another (maximum 5 per project)");
        if ("COMEDY".equals(project.getProjectType()) && !tools.usesRemotion()) {
            throw new ValidationException("Animated comedy export requires the Remotion renderer.");
        }
        var ready = tools.readiness();
        if (!ready.ready() || !ready.languages().contains(project.getLanguage())) throw new ValidationException(ready.message() + ". Selected language must have an installed local voice.");
        if (project.getScenes().isEmpty() || project.getScenes().stream().anyMatch(s -> s.getNarration().isBlank()) || project.getScenes().stream().mapToInt(NewsScene::getDurationSeconds).sum() != project.getDurationSeconds()) throw new ValidationException("Save a storyboard with narration and valid scene durations before exporting");
        String id = UUID.randomUUID().toString();
        Path directory = tools.folder(id);
        try {
            Files.createDirectories(directory);
            // Filesystem inputs belong to the immutable export, not the mutable project.
            if (TransactionSynchronizationManager.isSynchronizationActive()) TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) { if (status != STATUS_COMMITTED) tools.clean(directory, false); }
            });
            List<NewsRenderSnapshot.Scene> scenes = new ArrayList<>();
            for (int i = 0; i < project.getScenes().size(); i++) {
                var scene = project.getScenes().get(i);
                String imageFile = null;
                if (scene.getImageId() != null) {
                    var image = images.findByIdAndProjectId(scene.getImageId(), projectId).orElseThrow(() -> new ValidationException("A scene image is missing. Save the storyboard again."));
                    imageFile = "image-" + i + (image.getContentType().equals("image/png") ? ".png" : ".jpg");
                    Files.write(directory.resolve(imageFile), image.getImageData());
                }
                scenes.add(new NewsRenderSnapshot.Scene(scene.getHeadline(), scene.getNarration(), scene.getDurationSeconds(), imageFile));
            }
            NewsExport job = new NewsExport();
            job.setId(id); job.setProjectId(projectId); job.setStatus("QUEUED"); job.setMessage("Queued for local rendering");
            job.setSnapshot(mapper.writeValueAsString(new NewsRenderSnapshot(project.getTitle(), project.getLanguage(), project.getVideoFormat(), project.getSourceUrl(), project.getDurationSeconds(), scenes, project.getProjectType())));
            return exports.saveAndFlush(job);
        } catch (java.io.IOException ex) { tools.clean(directory, false); throw new ValidationException("Cannot prepare local export storage. Check the backend render directory."); }
    }

    @Transactional(readOnly = true)
    public List<NewsExport> list(Long accountId, Long projectId) { projects.get(accountId, projectId); return exports.findByProjectIdOrderByCreatedAtDesc(projectId); }

    @Transactional(readOnly = true)
    public NewsExport get(Long accountId, Long projectId, String id) {
        projects.get(accountId, projectId);
        return exports.findByIdAndProjectId(id, projectId).orElseThrow(() -> new ResourceNotFoundException("Export not found"));
    }

    @Transactional
    public NewsExport cancel(Long accountId, Long projectId, String id) {
        get(accountId, projectId, id);
        var job = exports.lockById(id).orElseThrow(() -> new ResourceNotFoundException("Export not found"));
        if (List.of("QUEUED", "RUNNING").contains(job.getStatus())) { job.setStatus("CANCELLED"); job.setMessage("Export cancelled"); }
        return exports.save(job);
    }

    @Transactional
    public void delete(Long accountId, Long projectId, String id) {
        get(accountId, projectId, id);
        var job = exports.lockById(id).orElseThrow(() -> new ResourceNotFoundException("Export not found"));
        if (List.of("QUEUED", "RUNNING").contains(job.getStatus())) throw new ValidationException("Cancel this export and wait for processing to stop before deleting it");
        exports.delete(job);
        // The worker's cleanup removes orphaned files after cancellation has stopped processes.
    }

    @Transactional(readOnly = true)
    public Path download(Long accountId, Long projectId, String id, String kind) {
        var job = get(accountId, projectId, id);
        if (!job.getStatus().equals("SUCCEEDED")) throw new ValidationException("Export is not ready to download");
        String name = switch (kind) { case "video" -> "video.mp4"; case "audio" -> "narration.wav"; case "captions" -> "captions.srt"; default -> throw new ResourceNotFoundException("Download not found"); };
        Path file = tools.folder(id).resolve(name);
        if (!Files.isRegularFile(file)) throw new ResourceNotFoundException("Export file has expired or is unavailable on this backend host. Export again.");
        return file;
    }
}
