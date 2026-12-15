package com.app.newsstudio;

import com.app.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController @RequestMapping("/news-studio/projects/{projectId}/images") @RequiredArgsConstructor
public class NewsImageController {
    private final NewsImageService images;
    @GetMapping public java.util.List<Long> list(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId) {
        return images.list(user.getAccountId(), projectId);
    }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @PathVariable Long id) {
        images.delete(user.getAccountId(), projectId, id);
        return ResponseEntity.noContent().build();
    }
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<java.util.Map<String, Long>> upload(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(java.util.Map.of("id", images.upload(user.getAccountId(), projectId, file)));
    }
    @GetMapping("/{id}")
    public ResponseEntity<byte[]> get(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId, @PathVariable Long id) {
        var image = images.get(user.getAccountId(), projectId, id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.getContentType()))
            .cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff").body(image.getImageData());
    }
}
