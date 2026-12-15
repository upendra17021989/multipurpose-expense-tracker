package com.app.newsstudio;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import javax.sound.sampled.AudioSystem;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class NewsVideoRendererTest {
    @Test void formatsCaptionTimesWithoutLocaleDependence() {
        assertEquals("00:00:01,234", NewsVideoRenderer.timestamp(1.234));
        assertEquals("01:01:01,000", NewsVideoRenderer.timestamp(3661));
    }

    @Test void captionChunksPreserveNarrationInOrder() {
        String text = "A local news report gives readers the original source. ".repeat(5).trim();
        var chunks = NewsVideoRenderer.captionChunks(text);
        assertTrue(chunks.size() > 1);
        assertEquals(text, String.join(" ", chunks));
        assertTrue(chunks.stream().allMatch(chunk -> chunk.length() <= 90));
    }

    @Test void splitsLongTokensWithoutBreakingSurrogatePairs() {
        String word = "😀".repeat(100);
        var chunks = NewsVideoRenderer.captionChunks(word);
        assertEquals(word, String.join("", chunks));
        assertTrue(chunks.stream().allMatch(chunk -> chunk.length() <= 90 && !Character.isHighSurrogate(chunk.charAt(chunk.length() - 1))));
    }

    @Test @EnabledIfSystemProperty(named = "news.render.integration", matches = "true")
    void rendersRealLocalNarrationAndDecodableMp4() throws Exception {
        var tools = new NewsLocalTools("", "", "windows", "target/news-render-smoke", new ObjectMapper());
        String remotionScript = System.getenv("NEWS_STUDIO_REMOTION_SCRIPT");
        if (remotionScript != null && !remotionScript.isBlank()) {
            org.springframework.test.util.ReflectionTestUtils.setField(tools, "remotionScript", remotionScript);
        }
        assertTrue(tools.readiness().ready(), tools.readiness().message());
        assertTrue(tools.readiness().languages().contains("en"));
        var renderer = new NewsVideoRenderer(tools);
        for (String format : List.of("VERTICAL", "LANDSCAPE")) {
            Path folder = tools.folder(UUID.randomUUID().toString()); Files.createDirectories(folder);
            var image = new java.awt.image.BufferedImage(600, 400, java.awt.image.BufferedImage.TYPE_INT_RGB);
            var graphics = image.createGraphics();
            graphics.setPaint(new java.awt.GradientPaint(0, 0, new java.awt.Color(32, 92, 154), 600, 400, new java.awt.Color(12, 30, 55)));
            graphics.fillRect(0, 0, 600, 400); graphics.dispose();
            javax.imageio.ImageIO.write(image, "png", folder.resolve("image-0.png").toFile());
            var snapshot = new NewsRenderSnapshot("Local render check", "en", format, "https://example.com/news", 30,
                List.of(new NewsRenderSnapshot.Scene("Local news studio is ready", "This is a local narration and video export check. No external AI service is used.", 15, "image-0.png"),
                    new NewsRenderSnapshot.Scene("Review sources before sharing", "Review the facts and images before publishing your news video. This voice is generated on this computer.", 15, null)));
            renderer.render(snapshot, folder, () -> false, (percent, message) -> {});
            if (tools.usesRemotion()) assertTrue(Files.size(folder.resolve("remotion.mp4")) > 0);
            assertTrue(Files.size(folder.resolve("video.mp4")) > 10000);
            assertTrue(Files.readString(folder.resolve("captions.srt")).contains("00:00:30,000"));
            try (var stream = AudioSystem.getAudioInputStream(folder.resolve("narration.wav").toFile())) {
                assertEquals(30, stream.getFrameLength() / (double) stream.getFormat().getFrameRate(), 0.1);
            }
            tools.run(List.of(tools.ffmpeg(), "-hide_banner", "-nostdin", "-i", "video.mp4", "-f", "null", "-"), folder, folder.resolve("decode-check.log"), 60, () -> false);
            String decoded = Files.readString(folder.resolve("decode-check.log"));
            assertTrue(decoded.contains("Video: h264"));
            assertTrue(decoded.contains("Audio: aac"));
            assertTrue(decoded.contains(format.equals("VERTICAL") ? "720x1280" : "1280x720"));
            System.out.println("Rendered local sample: " + folder.resolve("video.mp4"));
        }
    }
}
