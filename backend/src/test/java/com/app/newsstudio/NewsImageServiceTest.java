package com.app.newsstudio;

import com.app.exception.ResourceNotFoundException;
import com.app.exception.ValidationException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NewsImageServiceTest {
    private final NewsProjectService projects = mock(NewsProjectService.class);
    private final NewsImageRepository images = mock(NewsImageRepository.class);
    private final NewsProjectRepository projectRepository = mock(NewsProjectRepository.class);
    private final NewsImageService service = new NewsImageService(projects, images, projectRepository);

    @Test void ownershipIsCheckedBeforeImageAccess() {
        when(projects.get(1L, 2L)).thenThrow(new ResourceNotFoundException("Missing"));
        assertThrows(ResourceNotFoundException.class, () -> service.get(1L, 2L, 3L));
        verifyNoInteractions(images);
    }

    @Test void ownershipIsCheckedBeforeUpload() {
        when(projects.lockOwned(1L, 2L)).thenThrow(new ResourceNotFoundException("Missing"));
        assertThrows(ResourceNotFoundException.class, () -> service.upload(1L, 2L, new MockMultipartFile("file", new byte[]{1})));
        verifyNoInteractions(images);
    }

    @Test void rejectsForgedContentAndOversizedFiles() {
        assertThrows(ValidationException.class, () -> service.upload(1L, 2L, new MockMultipartFile("file", "fake.png", "image/png", "not an image".getBytes())));
        assertThrows(ValidationException.class, () -> service.upload(1L, 2L, new MockMultipartFile("file", new byte[2 * 1024 * 1024 + 1])));
        verify(images, never()).save(any());
    }

    @Test void enforcesProjectImageLimit() {
        when(images.countByProjectId(2L)).thenReturn(20L);
        assertThrows(ValidationException.class, () -> service.upload(1L, 2L, new MockMultipartFile("file", new byte[]{1})));
        verify(images, never()).save(any());
    }

    @Test void detectsActualImageTypeRatherThanFilename() throws Exception {
        var bytes = new ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", bytes);
        when(images.save(any())).thenAnswer(call -> { NewsImage image = call.getArgument(0); image.setId(7L); return image; });
        assertEquals(7L, service.upload(1L, 2L, new MockMultipartFile("file", "wrong.jpg", "image/jpeg", bytes.toByteArray())));
        var captor = org.mockito.ArgumentCaptor.forClass(NewsImage.class);
        verify(images).save(captor.capture());
        assertEquals("image/png", captor.getValue().getContentType());
        assertEquals(2L, captor.getValue().getProjectId());
    }

    @Test void deleteDetachesEverySavedReferenceBeforeRemovingImage() {
        var project = new NewsProject();
        var scene = new NewsScene("Headline", "News", "Visual", 45); scene.setImageId(7L);
        project.getScenes().add(scene);
        var image = new NewsImage();
        when(projects.lockOwned(1L, 2L)).thenReturn(project);
        when(images.findByIdAndProjectId(7L, 2L)).thenReturn(Optional.of(image));
        service.delete(1L, 2L, 7L);
        assertNull(scene.getImageId());
        var order = inOrder(projectRepository, images);
        order.verify(projectRepository).flush();
        order.verify(images).delete(image);
    }
}
