package com.app.newsstudio;

import com.app.exception.ValidationException;
import com.app.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.file.Files;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.Semaphore;

@RestController
@RequestMapping("/news-studio/projects/{projectId}/narration-preview")
@RequiredArgsConstructor
public class NewsNarrationController {
    private final NewsProjectService projects;
    private final NewsLocalTools tools;
    private final Semaphore previewSlot = new Semaphore(1);

    public record PreviewRequest(
        @NotNull @Pattern(regexp = "en|hi|mr") String language,
        @NotBlank @Size(max = 3000) String narration,
        @NotNull @Min(1) @Max(60) Integer durationSeconds
    ) {}

    @PostMapping
    public ResponseEntity<byte[]> preview(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long projectId,
                                          @Valid @RequestBody PreviewRequest request) {
        projects.get(user.getAccountId(), projectId);
        if (!previewSlot.tryAcquire()) throw new ValidationException("A narration preview is already running. Try again shortly.");

        var folder = tools.folder(UUID.randomUUID().toString());
        try {
            if (!tools.readiness().languages().contains(request.language())) {
                throw new ValidationException("No installed voice for the selected language.");
            }
            Files.createDirectories(folder);
            var wave = folder.resolve("preview.wav");
            long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
            double spoken = tools.synthesize(request.language(), request.narration(), folder.resolve("speech.txt"),
                wave, () -> System.nanoTime() > deadline);
            double speed = spoken / request.durationSeconds();
            String timing = speed > NewsLocalTools.MAX_NARRATION_SPEED ? "overrun" : speed > 1 ? "accelerated" : "fits";
            return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType("audio/wav"))
                .header("Access-Control-Expose-Headers", "X-Narration-Seconds, X-Narration-Timing")
                .header("X-Narration-Seconds", Double.toString(spoken))
                .header("X-Narration-Timing", timing)
                .body(Files.readAllBytes(wave));
        } catch (ValidationException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ValidationException("Unable to generate narration preview. Check the installed voice or try shorter narration.");
        } finally {
            tools.clean(folder, false);
            previewSlot.release();
        }
    }
}
