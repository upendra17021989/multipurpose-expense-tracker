package com.app.newsstudio;

import com.app.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/news-studio/projects/{projectId}/exports") @RequiredArgsConstructor
public class NewsExportController {
    private final NewsExportService service;
    private final NewsProjectService projects;
    private final NewsLocalTools tools;
    public record StartRequest(boolean approved, @jakarta.validation.constraints.NotNull @jakarta.validation.constraints.PositiveOrZero Long expectedRevision) {}
    public record ExportReadiness(boolean ready, boolean ffmpeg, java.util.List<String> languages, String message, String renderer) {}
    @GetMapping("/readiness")
    public ExportReadiness ready(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId) {
        projects.get(user.getAccountId(), projectId);
        var readiness = tools.readiness();
        return new ExportReadiness(readiness.ready(), readiness.ffmpeg(), readiness.languages(), readiness.message(),
            tools.usesRemotion() ? "REMOTION" : "STATIC");
    }
    @GetMapping public java.util.List<NewsExport> list(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId) { return service.list(user.getAccountId(), projectId); }
    @PostMapping public ResponseEntity<NewsExport> start(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @jakarta.validation.Valid @RequestBody StartRequest request) { return ResponseEntity.accepted().body(service.start(user.getAccountId(), projectId, request.approved(), request.expectedRevision())); }
    @PostMapping("/{id}/cancel") public NewsExport cancel(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @PathVariable String id) { return service.cancel(user.getAccountId(), projectId, id); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @PathVariable String id) { service.delete(user.getAccountId(), projectId, id); return ResponseEntity.noContent().build(); }
    @GetMapping("/{id}/download/{kind}") public ResponseEntity<FileSystemResource> download(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @PathVariable String id, @PathVariable String kind) throws java.io.IOException {
        var file = service.download(user.getAccountId(), projectId, id, kind);
        String type = kind.equals("video") ? "video/mp4" : kind.equals("audio") ? "audio/wav" : "application/x-subrip";
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(type)).contentLength(java.nio.file.Files.size(file))
            .cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff")
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"news-" + file.getFileName() + "\"").body(new FileSystemResource(file));
    }
}
