package com.app.newsstudio;

import com.app.exception.ValidationException;
import org.springframework.stereotype.Component;
import javax.imageio.ImageIO;
import javax.sound.sampled.AudioSystem;
import java.awt.*;
import java.awt.font.*;
import java.awt.image.BufferedImage;
import java.text.AttributedString;
import java.nio.file.*;
import java.util.*;
import java.util.List;
import java.util.function.*;

@Component
public class NewsVideoRenderer {
    private record VideoCaption(double start, double end, String text) {}
    private record VideoScene(String headline, int durationSeconds, String imageFile, List<VideoCaption> captions) {}
    private record VideoInput(String videoFormat, int durationSeconds, String source, List<VideoScene> scenes) {}
    private final NewsLocalTools tools;
    public NewsVideoRenderer(NewsLocalTools tools) { this.tools = tools; }

    public void render(NewsRenderSnapshot snapshot, Path folder, BooleanSupplier cancelled, BiConsumer<Integer, String> progress) throws Exception {
        var frames = new StringBuilder("ffconcat version 1.0\n");
        var audio = new StringBuilder("ffconcat version 1.0\n");
        var captions = new StringBuilder();
        boolean remotion = tools.usesRemotion();
        List<VideoScene> videoScenes = new ArrayList<>();
        int number = 0, subtitle = 1;
        double offset = 0;
        String lastFrame = null;
        long deadline = System.nanoTime() + java.util.concurrent.TimeUnit.MINUTES.toNanos(10);
        BooleanSupplier stop = () -> cancelled.getAsBoolean() || System.nanoTime() > deadline;
        for (int i = 0; i < snapshot.scenes().size(); i++) {
            if (stop.getAsBoolean()) throw new java.util.concurrent.CancellationException();
            var scene = snapshot.scenes().get(i);
            List<VideoCaption> videoCaptions = new ArrayList<>();
            progress.accept(5 + i * 80 / snapshot.scenes().size(), "Narrating scene " + (i + 1));
            Path text = folder.resolve("speech-" + i + ".txt"), raw = folder.resolve("raw-" + i + ".wav");
            Files.writeString(text, scene.narration());
            tools.speak(snapshot.language(), text, raw, folder, stop);
            double spoken;
            try (var stream = AudioSystem.getAudioInputStream(raw.toFile())) {
                spoken = stream.getFrameLength() / (double) stream.getFormat().getFrameRate();
            }
            if (!Double.isFinite(spoken) || spoken <= 0) throw new ValidationException("Local voice produced no audio for scene " + (i + 1));
            double speed = Math.max(1, spoken / scene.durationSeconds());
            if (speed > 1.35) throw new ValidationException("Scene " + (i + 1) + " narration is too long. Shorten its text or increase its duration, then save and export again.");
            String wave = "scene-" + i + ".wav";
            tools.run(List.of(tools.ffmpeg(), "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i", raw.toString(), "-af", "atempo=" + decimal(speed) + ",apad", "-t", Integer.toString(scene.durationSeconds()), "-ar", "48000", "-ac", "1", folder.resolve(wave).toString()), folder, folder.resolve("audio.log"), 60, stop);
            audio.append("file '").append(wave).append("'\n");
            List<String> chunks = captionChunks(scene.narration());
            int characters = chunks.stream().mapToInt(String::length).sum();
            double within = 0;
            for (int c = 0; c < chunks.size(); c++) {
                double seconds = (spoken / speed) * chunks.get(c).length() / characters;
                if (c == chunks.size() - 1) seconds = scene.durationSeconds() - within;
                if (remotion) {
                    videoCaptions.add(new VideoCaption(within, within + seconds, chunks.get(c)));
                } else {
                    String name = "frame-" + number++ + ".png";
                    draw(snapshot, scene, chunks.get(c), folder, name, i + 1);
                    frames.append("file '").append(name).append("'\nduration ").append(decimal(seconds)).append('\n');
                    lastFrame = name;
                }
                captions.append(subtitle++).append('\n').append(timestamp(offset + within)).append(" --> ").append(timestamp(offset + within + seconds)).append('\n').append(chunks.get(c)).append("\n\n");
                within += seconds;
            }
            if (remotion) videoScenes.add(new VideoScene(scene.headline(), scene.durationSeconds(), scene.imageFile(), videoCaptions));
            offset += scene.durationSeconds();
        }
        if (!remotion) {
            frames.append("file '").append(lastFrame).append("'\n");
            Files.writeString(folder.resolve("frames.txt"), frames);
        }
        Files.writeString(folder.resolve("audio.txt"), audio);
        Files.writeString(folder.resolve("captions.srt"), captions);
        if (remotion) {
            progress.accept(86, "Rendering animated scenes with Remotion");
            tools.renderRemotion(new VideoInput(snapshot.videoFormat(), snapshot.durationSeconds(), sourceHost(snapshot.sourceUrl()), videoScenes), folder, stop);
        }
        progress.accept(95, "Encoding MP4 and narration download");
        tools.run(List.of(tools.ffmpeg(), "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-f", "concat", "-safe", "1", "-i", "audio.txt", "-c:a", "pcm_s16le", "narration.wav"), folder, folder.resolve("narration.log"), 60, stop);
        var encode = new ArrayList<>(List.of(tools.ffmpeg(), "-hide_banner", "-loglevel", "error", "-nostdin", "-y"));
        encode.addAll(remotion ? List.of("-i", "remotion.mp4") : List.of("-f", "concat", "-safe", "1", "-i", "frames.txt"));
        encode.addAll(List.of("-i", "narration.wav", "-t", Integer.toString(snapshot.durationSeconds())));
        encode.addAll(remotion ? List.of("-c:v", "copy") : List.of("-r", "25", "-c:v", "libx264", "-threads", "2", "-preset", "ultrafast", "-crf", "23", "-pix_fmt", "yuv420p"));
        encode.addAll(List.of("-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "video.mp4"));
        tools.run(encode, folder, folder.resolve("video.log"), 240, stop);
        if (!Files.isRegularFile(folder.resolve("video.mp4")) || Files.size(folder.resolve("video.mp4")) == 0) throw new ValidationException("Renderer produced no video");
    }

    public static List<String> captionChunks(String text) {
        List<String> result = new ArrayList<>();
        StringBuilder chunk = new StringBuilder();
        for (String word : text.trim().split("\\s+")) {
            if (word.length() > 90) {
                if (chunk.length() > 0) { result.add(chunk.toString()); chunk.setLength(0); }
                int start = 0;
                while (start < word.length()) {
                    int end = Math.min(start + 90, word.length());
                    if (end < word.length() && Character.isHighSurrogate(word.charAt(end - 1))) end--;
                    result.add(word.substring(start, end)); start = end;
                }
                continue;
            }
            if (chunk.length() > 0 && chunk.length() + word.length() > 90) { result.add(chunk.toString()); chunk.setLength(0); }
            if (chunk.length() > 0) chunk.append(' ');
            chunk.append(word);
        }
        if (chunk.length() > 0) result.add(chunk.toString());
        return result;
    }

    public static String timestamp(double seconds) {
        long ms = Math.round(seconds * 1000);
        return String.format(Locale.ROOT, "%02d:%02d:%02d,%03d", ms / 3600000, ms / 60000 % 60, ms / 1000 % 60, ms % 1000);
    }
    private static String decimal(double value) { return String.format(Locale.ROOT, "%.6f", value); }

    private static String sourceHost(String url) {
        if (url == null || url.isBlank()) return "";
        try { return Objects.toString(java.net.URI.create(url).getHost(), ""); }
        catch (IllegalArgumentException ignored) { return ""; }
    }

    private void draw(NewsRenderSnapshot snapshot, NewsRenderSnapshot.Scene scene, String caption, Path folder, String file, int number) throws Exception {
        boolean vertical = snapshot.videoFormat().equals("VERTICAL");
        int w = vertical ? 720 : 1280, h = vertical ? 1280 : 720;
        BufferedImage canvas = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = canvas.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setColor(new Color(20, 34, 55)); g.fillRect(0, 0, w, h);
            if (scene.imageFile() != null) {
                BufferedImage image = ImageIO.read(folder.resolve(scene.imageFile()).toFile());
                if (image == null) throw new ValidationException("Unable to decode scene image");
                double scale = Math.max(w / (double) image.getWidth(), h / (double) image.getHeight());
                int iw = (int) (image.getWidth() * scale), ih = (int) (image.getHeight() * scale);
                g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih, null);
            }
            g.setColor(new Color(7, 15, 28, 225)); g.fillRect(0, h / 2, w, h / 2);
            int pad = 44;
            g.setColor(new Color(180, 30, 55)); g.fillRect(pad, h / 2 + 25, 220, 40);
            g.setColor(Color.WHITE); g.setFont(new Font("SansSerif", Font.BOLD, 22)); g.drawString("NEWS • " + number, pad + 12, h / 2 + 53);
            drawText(g, scene.headline(), pad, h / 2 + 92, w - pad * 2, new Font("SansSerif", Font.BOLD, vertical ? 36 : 32), vertical ? 4 : 2);
            drawText(g, caption, pad, vertical ? h - 280 : h - 150, w - pad * 2, new Font("SansSerif", Font.PLAIN, vertical ? 30 : 28), vertical ? 5 : 3);
            String source = sourceHost(snapshot.sourceUrl());
            g.setColor(new Color(215, 225, 240)); g.setFont(new Font("SansSerif", Font.PLAIN, 17));
            g.drawString("Synthetic narration • Illustrative visuals", pad, h - 48);
            drawText(g, source == null || source.isBlank() ? "Review source material before sharing" : "Source: " + source, pad, h - 27, w - pad * 2, g.getFont(), 1);
        } finally { g.dispose(); }
        ImageIO.write(canvas, "png", folder.resolve(file).toFile());
    }

    private void drawText(Graphics2D g, String text, int x, int y, int width, Font font, int lines) {
        if (text == null || text.isBlank()) return;
        List<TextLayout> layouts = new ArrayList<>();
        for (int size = font.getSize(); size >= 12; size--) {
            layouts.clear();
            AttributedString attributed = new AttributedString(text.replace('\n', ' '));
            attributed.addAttribute(TextAttribute.FONT, font.deriveFont((float) size));
            var iterator = attributed.getIterator();
            var measurer = new LineBreakMeasurer(iterator, g.getFontRenderContext());
            while (measurer.getPosition() < iterator.getEndIndex()) layouts.add(measurer.nextLayout(width));
            if (layouts.size() <= lines) break;
        }
        g.setColor(Color.WHITE);
        for (int i = 0; i < Math.min(lines, layouts.size()); i++) {
            var layout = layouts.get(i); y += (int) layout.getAscent(); layout.draw(g, x, y); y += (int) (layout.getDescent() + layout.getLeading() + 5);
        }
    }
}
