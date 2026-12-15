package com.app.newsstudio;

import com.app.exception.ValidationException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.junit.jupiter.api.io.TempDir;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.CancellationException;
import static org.junit.jupiter.api.Assertions.*;

class NewsLocalToolsTest {
    @TempDir Path temp;
    @Test void confinesExportsToUuidFolders() {
        var tools = new NewsLocalTools("", "", "windows", temp.toString(), new ObjectMapper());
        assertThrows(IllegalArgumentException.class, () -> tools.folder("../outside"));
        String id = UUID.randomUUID().toString();
        assertEquals(temp.resolve(id), tools.folder(id));
    }

    @Test @EnabledIfSystemProperty(named = "news.render.integration", matches = "true")
    void terminatesLocalProcessOnCancellationAndTimeout() throws Exception {
        var tools = new NewsLocalTools("", "", "windows", "target/news-render-smoke", new ObjectMapper());
        var command = List.of(tools.ffmpeg(), "-hide_banner", "-loglevel", "error", "-nostdin", "-f", "lavfi", "-i", "color=c=black:s=16x16:r=1", "-f", "null", "-");
        assertThrows(CancellationException.class, () -> tools.run(command, temp, temp.resolve("cancel.log"), 10, () -> true));
        assertThrows(ValidationException.class, () -> tools.run(command, temp, temp.resolve("timeout.log"), 1, () -> false));
    }
}
