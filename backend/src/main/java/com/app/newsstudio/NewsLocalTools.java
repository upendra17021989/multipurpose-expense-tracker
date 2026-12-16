package com.app.newsstudio;

import com.app.exception.ValidationException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import javax.sound.sampled.AudioSystem;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;

@Component
public class NewsLocalTools {
    static final double MAX_NARRATION_SPEED = 1.35;
    private final String ffmpeg;
    private final String speechCommand;
    private final String speechEngine;
    private final Path root;
    private final ObjectMapper mapper;
    @Value("${app.news-studio.remotion-script:}")
    private String remotionScript = "";
    private volatile Readiness cached;
    private volatile long checkedAt;
    private boolean scriptReady;
    public record Readiness(boolean ready, boolean ffmpeg, List<String> languages, String message) {}

    public NewsLocalTools(@Value("${app.news-studio.ffmpeg:}") String ffmpeg,
            @Value("${app.news-studio.speech-command:}") String speechCommand,
            @Value("${app.news-studio.speech-engine:windows}") String speechEngine,
            @Value("${app.news-studio.render-dir:./uploads/news-renders}") String directory, ObjectMapper mapper) {
        this.root = Path.of(directory).toAbsolutePath().normalize();
        this.mapper = mapper;
        this.speechEngine = speechEngine;
        this.speechCommand = speechCommand.isBlank() ? (speechEngine.equals("windows") ? "powershell.exe" : "espeak-ng") : speechCommand;
        String binary = System.getProperty("os.name").toLowerCase(Locale.ROOT).contains("win") ? "ffmpeg.exe" : "ffmpeg";
        Path local = Path.of("tools/news-video/node_modules/ffmpeg-static", binary).toAbsolutePath();
        if (!Files.isRegularFile(local)) local = Path.of("../tools/news-video/node_modules/ffmpeg-static", binary).toAbsolutePath();
        this.ffmpeg = ffmpeg.isBlank() ? (Files.isRegularFile(local) ? local.toString() : "ffmpeg") : ffmpeg;
    }

    public Path folder(String id) {
        if (!UUID.fromString(id).toString().equals(id)) throw new ValidationException("Invalid export identifier");
        return root.resolve(id);
    }
    public Path root() { return root; }
    public String ffmpeg() { return ffmpeg; }
    public boolean usesRemotion() { return !remotionScript.isBlank(); }

    public void renderRemotion(Object input, Path folder, BooleanSupplier cancelled) throws Exception {
        Path manifest = folder.resolve("remotion-input.json");
        mapper.writeValue(manifest.toFile(), input);
        run(List.of("node", Path.of(remotionScript).toAbsolutePath().toString(), manifest.toString()),
            folder, folder.resolve("remotion.log"), 420, cancelled);
    }

    private synchronized Path speechScript() throws java.io.IOException {
        Files.createDirectories(root);
        Path script = root.resolve("speech.ps1");
        if (scriptReady) return script;
        try (var input = getClass().getResourceAsStream("/news-studio/speech.ps1")) {
            if (input == null) throw new java.io.IOException("Speech script missing");
            Files.copy(input, script, StandardCopyOption.REPLACE_EXISTING);
        }
        scriptReady = true;
        return script;
    }

    public synchronized Readiness readiness() {
        if (cached != null && System.currentTimeMillis() - checkedAt < 30000) return cached;
        boolean video = false;
        List<String> languages = new ArrayList<>();
        try {
            Files.createDirectories(root);
            run(List.of(ffmpeg, "-version"), root, root.resolve("ffmpeg-check.log"), 10, () -> false);
            video = true;
        } catch (Exception ignored) { }
        try {
            Path output = root.resolve("voice-check.log");
            if (speechEngine.equals("windows")) {
                run(List.of(speechCommand, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", speechScript().toString(), "-ListVoices"), root, output, 15, () -> false);
                for (var value : mapper.readTree(Files.readString(output).replace("\uFEFF", "").trim())) {
                    if (Set.of("en", "hi", "mr").contains(value.asText())) languages.add(value.asText());
                }
            } else if (speechEngine.equals("espeak")) {
                for (String language : List.of("en", "hi", "mr")) {
                    run(List.of(speechCommand, "--voices=" + language), root, output, 10, () -> false);
                    if (Files.readAllLines(output).size() > 1) languages.add(language);
                }
            }
        } catch (Exception ignored) { }
        boolean remotionReady = true;
        if (usesRemotion()) {
            try {
                remotionReady = Files.isRegularFile(Path.of(remotionScript));
                if (remotionReady) run(List.of("node", "--version"), root, root.resolve("node-check.log"), 10, () -> false);
            } catch (Exception ignored) { remotionReady = false; }
        }
        String message = !video ? "FFmpeg is unavailable. Install tools/news-video dependencies or configure NEWS_STUDIO_FFMPEG on the backend host."
            : !remotionReady ? "Remotion needs Node.js and a valid NEWS_STUDIO_REMOTION_SCRIPT path."
            : languages.isEmpty() ? "No supported local speech voice found. Configure Windows installed voices or eSpeak NG on the backend host."
            : (usesRemotion() ? "Remotion rendering configured. " : "Local rendering ready. ") + "Available narration languages: " + String.join(", ", languages);
        cached = new Readiness(video && remotionReady && !languages.isEmpty(), video, List.copyOf(languages), message);
        checkedAt = System.currentTimeMillis();
        return cached;
    }

    public void speak(String language, Path text, Path wave, Path directory, BooleanSupplier cancelled) throws Exception {
        List<String> args = speechEngine.equals("windows")
            ? List.of(speechCommand, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", speechScript().toString(), "-TextPath", text.toString(), "-OutputPath", wave.toString(), "-Language", language)
            : List.of(speechCommand, "-v", language, "-s", "155", "-f", text.toString(), "-w", wave.toString());
        run(args, directory, directory.resolve("speech.log"), 120, cancelled);
    }

    public double synthesize(String language, String narration, Path text, Path wave, BooleanSupplier cancelled) throws Exception {
        Files.writeString(text, narration.strip());
        speak(language, text, wave, wave.getParent(), cancelled);
        try (var stream = AudioSystem.getAudioInputStream(wave.toFile())) {
            double seconds = stream.getFrameLength() / (double) stream.getFormat().getFrameRate();
            if (Double.isFinite(seconds) && seconds > 0) return seconds;
        }
        throw new ValidationException("Local voice produced no audio. Check the scene narration.");
    }

    public void run(List<String> command, Path directory, Path log, int timeoutSeconds, BooleanSupplier cancelled) throws Exception {
        // Drain through Java instead of inherited file handles, which can remain locked on Windows.
        // Continue draining after the log cap so a noisy child cannot block on a full pipe.
        try (var output = Files.newOutputStream(log)) {
            Process process = new ProcessBuilder(command).directory(directory.toFile()).redirectErrorStream(true).start();
            Thread drain = new Thread(() -> {
                try (var input = process.getInputStream()) {
                    byte[] buffer = new byte[8192]; int count, written = 0;
                    while ((count = input.read(buffer)) != -1) {
                        int keep = Math.min(count, Math.max(0, 1024 * 1024 - written));
                        if (keep > 0) { output.write(buffer, 0, keep); written += keep; }
                    }
                } catch (java.io.IOException ignored) { }
            }, "news-tool-output");
            drain.setDaemon(true); drain.start();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(timeoutSeconds);
            try {
                while (!process.waitFor(500, TimeUnit.MILLISECONDS)) {
                    if (cancelled.getAsBoolean() || Thread.currentThread().isInterrupted()) throw new java.util.concurrent.CancellationException();
                    if (System.nanoTime() > deadline) throw new ValidationException("Local processing timed out. Shorten narration or reduce scene complexity.");
                }
                if (cancelled.getAsBoolean()) throw new java.util.concurrent.CancellationException();
                if (process.exitValue() != 0) throw new ValidationException("Local processing failed. Check installed tools and voices; see server render logs.");
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt(); throw new java.util.concurrent.CancellationException();
            } finally {
                boolean interrupted = Thread.interrupted();
                try {
                    if (process.isAlive()) {
                        var children = process.descendants().toList();
                        children.forEach(ProcessHandle::destroyForcibly); process.destroyForcibly();
                        if (!process.waitFor(10, TimeUnit.SECONDS)) throw new ValidationException("Unable to stop local renderer. Check the backend host before retrying.");
                        for (var child : children) if (child.isAlive()) child.onExit().get(5, TimeUnit.SECONDS);
                    }
                    process.getOutputStream().close();
                    drain.join(5000);
                    if (drain.isAlive()) { process.getInputStream().close(); drain.join(1000); }
                } finally {
                    process.getInputStream().close(); process.getErrorStream().close();
                    if (interrupted) Thread.currentThread().interrupt();
                }
            }
        }
    }

    public void clean(Path folder, boolean keepOutputs) {
        if (!folder.getParent().equals(root)) return;
        try (var files = Files.list(folder)) {
            files.filter(Files::isRegularFile).filter(p -> !keepOutputs || !Set.of("video.mp4", "narration.wav", "captions.srt").contains(p.getFileName().toString()))
                .forEach(p -> { try { Files.deleteIfExists(p); } catch (java.io.IOException ignored) { } });
        } catch (java.io.IOException ignored) { }
        if (!keepOutputs) try { Files.deleteIfExists(folder); } catch (java.io.IOException ignored) { }
    }
}
