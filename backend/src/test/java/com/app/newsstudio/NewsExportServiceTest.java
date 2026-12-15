package com.app.newsstudio;

import com.app.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NewsExportServiceTest {
    @TempDir Path temp;
    private final NewsProjectService projects = mock(NewsProjectService.class);
    private final NewsImageRepository images = mock(NewsImageRepository.class);
    private final NewsExportRepository exports = mock(NewsExportRepository.class);
    private final NewsLocalTools tools = mock(NewsLocalTools.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final NewsExportService service = new NewsExportService(projects, images, exports, tools, mapper);
    private NewsProject project;

    @BeforeEach void setup() {
        project = new NewsProject(); project.setId(2L); project.setAccountId(1L); project.setTitle("News"); project.setLanguage("en"); project.setVideoFormat("VERTICAL"); project.setDurationSeconds(45);
        project.getScenes().add(new NewsScene("Headline", "Scene narration", "Illustration", 45));
        when(projects.lockOwned(1L, 2L)).thenReturn(project);
        when(tools.readiness()).thenReturn(new NewsLocalTools.Readiness(true, true, List.of("en"), "Ready"));
        when(tools.folder(anyString())).thenAnswer(call -> temp.resolve(call.getArgument(0, String.class)));
        when(exports.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
    }

    @Test void rejectsUnapprovedAndDuplicateExports() {
        assertThrows(ValidationException.class, () -> service.start(1L, 2L, false, 0));
        when(exports.existsByProjectIdAndStatusIn(eq(2L), any())).thenReturn(true);
        assertThrows(ValidationException.class, () -> service.start(1L, 2L, true, 0));
        verify(exports, never()).saveAndFlush(any());
    }

    @Test void rejectsMissingVoiceInsteadOfUsingAnotherLanguage() {
        project.setLanguage("hi");
        assertThrows(ValidationException.class, () -> service.start(1L, 2L, true, 0));
        verify(exports, never()).saveAndFlush(any());
    }

    @Test void copiesImagesAndNarrationToImmutableExportInputs() throws Exception {
        project.getScenes().get(0).setImageId(7L);
        var image = new NewsImage(); image.setContentType("image/png"); image.setImageData(new byte[]{1, 2, 3});
        when(images.findByIdAndProjectId(7L, 2L)).thenReturn(Optional.of(image));
        var job = service.start(1L, 2L, true, 0);
        project.getScenes().get(0).setNarration("Changed after export");
        var snapshot = mapper.readValue(job.getSnapshot(), NewsRenderSnapshot.class);
        assertEquals("QUEUED", job.getStatus());
        assertEquals("Scene narration", snapshot.scenes().get(0).narration());
        assertArrayEquals(new byte[]{1, 2, 3}, Files.readAllBytes(temp.resolve(job.getId()).resolve(snapshot.scenes().get(0).imageFile())));
    }

    @Test void cancellationCannotOverwriteFinishedJob() {
        var job = new NewsExport(); job.setId("job"); job.setStatus("SUCCEEDED");
        when(exports.findByIdAndProjectId("job", 2L)).thenReturn(Optional.of(job));
        when(exports.lockById("job")).thenReturn(Optional.of(job));
        when(exports.save(job)).thenReturn(job);
        assertEquals("SUCCEEDED", service.cancel(1L, 2L, "job").getStatus());
        job.setStatus("RUNNING");
        assertEquals("CANCELLED", service.cancel(1L, 2L, "job").getStatus());
    }

    @Test void deniesCrossAccountDownloadsBeforeReadingJob() {
        when(projects.get(1L, 2L)).thenThrow(new ResourceNotFoundException("Missing"));
        assertThrows(ResourceNotFoundException.class, () -> service.download(1L, 2L, "job", "video"));
        verifyNoInteractions(exports);
    }

    @Test void onlySuccessfulExportsCanBeDownloaded() {
        var job = new NewsExport(); job.setStatus("RUNNING");
        when(exports.findByIdAndProjectId("job", 2L)).thenReturn(Optional.of(job));
        assertThrows(ValidationException.class, () -> service.download(1L, 2L, "job", "video"));
        verify(tools, never()).folder(anyString());
    }

    @Test void refusesAProjectChangedAfterApproval() {
        project.setRevision(2);
        assertThrows(ValidationException.class, () -> service.start(1L, 2L, true, 1));
        verifyNoInteractions(exports);
    }
}
