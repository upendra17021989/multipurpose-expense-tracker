package com.app.newsstudio;

import com.app.exception.ResourceNotFoundException;
import com.app.exception.ValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;

@Service @RequiredArgsConstructor @Transactional
public class NewsImageService {
    private final NewsProjectService projects;
    private final NewsImageRepository images;
    private final NewsProjectRepository projectRepository;

    public Long upload(Long accountId, Long projectId, MultipartFile file) {
        projects.lockOwned(accountId, projectId);
        if (images.countByProjectId(projectId) >= 20) throw new ValidationException("A project supports up to 20 uploaded images");
        if (file.isEmpty() || file.getSize() > 2 * 1024 * 1024) throw new ValidationException("Upload a PNG or JPEG image up to 2 MB");
        try {
            byte[] data = file.getBytes();
            try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw new ValidationException("File is not a supported image");
                var reader = readers.next();
                try {
                    reader.setInput(input);
                    String format = reader.getFormatName();
                    if (!format.equalsIgnoreCase("png") && !format.equalsIgnoreCase("jpeg")) throw new ValidationException("Only PNG and JPEG images are supported");
                    int width = reader.getWidth(0), height = reader.getHeight(0);
                    if (width < 1 || height < 1 || (long) width * height > 4_000_000) throw new ValidationException("Image must contain at most 4 million pixels");
                    if (reader.read(0) == null) throw new ValidationException("Unable to decode image");
                    NewsImage image = new NewsImage();
                    image.setProjectId(projectId);
                    image.setContentType(format.equalsIgnoreCase("png") ? "image/png" : "image/jpeg");
                    image.setImageData(data);
                    return images.save(image).getId();
                } finally { reader.dispose(); }
            }
        } catch (java.io.IOException ex) { throw new ValidationException("Unable to read image. Upload a valid PNG or JPEG."); }
    }

    @Transactional(readOnly = true)
    public NewsImage get(Long accountId, Long projectId, Long id) {
        projects.get(accountId, projectId);
        return images.findByIdAndProjectId(id, projectId).orElseThrow(() -> new ResourceNotFoundException("News image not found"));
    }

    @Transactional(readOnly = true)
    public java.util.List<Long> list(Long accountId, Long projectId) {
        projects.get(accountId, projectId);
        return images.listIds(projectId);
    }

    public void delete(Long accountId, Long projectId, Long id) {
        var project = projects.lockOwned(accountId, projectId);
        var image = images.findByIdAndProjectId(id, projectId).orElseThrow(() -> new ResourceNotFoundException("News image not found"));
        project.getScenes().stream().filter(scene -> id.equals(scene.getImageId())).forEach(scene -> scene.setImageId(null));
        projectRepository.flush();
        images.delete(image);
    }
}
