package com.app.newsstudio;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.LocalDateTime;
import java.nio.file.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class NewsExportWorker {
    private final NewsExportRepository exports;
    private final NewsLocalTools tools;
    private final NewsVideoRenderer renderer;
    private final ObjectMapper mapper;
    private final TransactionTemplate tx;
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile String currentId;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> { var t = new Thread(r, "news-video-renderer"); t.setDaemon(true); return t; });
    public NewsExportWorker(NewsExportRepository exports, NewsLocalTools tools, NewsVideoRenderer renderer, ObjectMapper mapper, PlatformTransactionManager manager) {
        this.exports = exports; this.tools = tools; this.renderer = renderer; this.mapper = mapper; this.tx = new TransactionTemplate(manager);
    }

    @Scheduled(fixedDelay = 3000, initialDelay = 5000)
    public void poll() {
        if (!busy.compareAndSet(false, true)) return;
        try {
            String id = tx.execute(status -> exports.claimNext().map(job -> { job.setStatus("RUNNING"); job.setMessage("Preparing local narration"); exports.save(job); return job.getId(); }).orElse(null));
            if (id == null) { busy.set(false); return; }
            currentId = id;
            executor.submit(() -> { try { process(id); } finally { currentId = null; busy.set(false); } });
        } catch (RuntimeException ex) { busy.set(false); throw ex; }
    }

    private boolean stopped(String id) {
        if (Thread.currentThread().isInterrupted()) return true;
        return tx.execute(status -> exports.findById(id).map(job -> !job.getStatus().equals("RUNNING")).orElse(true));
    }
    private void update(String id, String state, int progress, String message) {
        tx.executeWithoutResult(status -> exports.lockById(id).ifPresent(job -> {
            if (!job.getStatus().equals("RUNNING")) return;
            job.setStatus(state); job.setProgress(progress); job.setMessage(message.length() > 500 ? message.substring(0, 500) : message); exports.save(job);
        }));
    }
    private void process(String id) {
        Path folder = tools.folder(id);
        try {
            String json = tx.execute(status -> exports.findById(id).orElseThrow().getSnapshot());
            renderer.render(mapper.readValue(json, NewsRenderSnapshot.class), folder, () -> stopped(id), (percent, stage) -> update(id, "RUNNING", percent, stage));
            update(id, "SUCCEEDED", 100, "MP4, narration and captions are ready. Downloads expire after 24 hours.");
            tools.clean(folder, true);
        } catch (CancellationException ex) {
            update(id, "FAILED", 0, "Export exceeded its time limit or was interrupted. Start a new export to retry.");
            tools.clean(folder, false);
        } catch (Exception ex) {
            String message = ex instanceof com.app.exception.ValidationException ? ex.getMessage() : "Local render failed. Check FFmpeg, installed voices and available disk space, then start a new export.";
            update(id, "FAILED", 0, message);
            // Keep local error logs/inputs for administrator diagnosis until retention cleanup.
            try { Files.deleteIfExists(folder.resolve("video.mp4")); Files.deleteIfExists(folder.resolve("narration.wav")); } catch (java.io.IOException ignored) { }
        }
    }

    @Scheduled(fixedDelay = 60000, initialDelay = 15000)
    public void cleanup() {
        // Max render runtime is ten minutes; abandoned jobs become retryable after fifteen.
        tx.executeWithoutResult(status -> {
            var page = org.springframework.data.domain.PageRequest.of(0, 100);
            for (var job : exports.findByStatusAndUpdatedAtBefore("RUNNING", LocalDateTime.now().minusMinutes(15), page)) {
                    exports.lockById(job.getId()).ifPresent(locked -> { if (locked.getStatus().equals("RUNNING") && locked.getUpdatedAt().isBefore(LocalDateTime.now().minusMinutes(15))) { locked.setStatus("FAILED"); locked.setMessage("Renderer stopped or restarted. Start a new export to retry."); exports.save(locked); } });
            }
            for (var job : exports.findByStatusNotInAndCreatedAtBefore(java.util.List.of("RUNNING", "QUEUED"), LocalDateTime.now().minusHours(24), page)) {
                if (!job.getId().equals(currentId)) {
                    tools.clean(tools.folder(job.getId()), false); exports.delete(job);
                }
            }
        });
        if (!Files.isDirectory(tools.root())) return;
        try (var folders = Files.list(tools.root())) {
            folders.filter(Files::isDirectory).forEach(folder -> {
                String id = folder.getFileName().toString();
                try {
                    tools.folder(id);
                    if (!id.equals(currentId) && Files.getLastModifiedTime(folder).toMillis() < System.currentTimeMillis() - 60000 && !exports.existsById(id)) tools.clean(folder, false);
                } catch (Exception ignored) { }
            });
        } catch (java.io.IOException ignored) { }
    }
    @PreDestroy public void stop() { executor.shutdownNow(); }
}
