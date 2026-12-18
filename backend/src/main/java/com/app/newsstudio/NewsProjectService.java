package com.app.newsstudio;

import com.app.entity.AccountType;
import com.app.exception.ResourceNotFoundException;
import com.app.exception.ValidationException;
import com.app.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service @RequiredArgsConstructor @Transactional
public class NewsProjectService {
    private final NewsProjectRepository projects;
    private final AccountRepository accounts;
    private final NewsImageRepository images;

    private void requireIndividual(Long accountId) {
        accounts.findById(accountId)
            .filter(a -> a.getAccountType() == AccountType.INDIVIDUAL && Boolean.TRUE.equals(a.getActive()))
            .orElseThrow(() -> new ValidationException("AI News Studio requires an active Individual account"));
    }

    @Transactional(readOnly = true)
    public List<NewsProject> list(Long accountId) {
        requireIndividual(accountId);
        return projects.findByAccountIdOrderByUpdatedAtDesc(accountId);
    }

    @Transactional(readOnly = true)
    public NewsProject get(Long accountId, Long id) {
        requireIndividual(accountId);
        return projects.findByIdAndAccountId(id, accountId)
            .orElseThrow(() -> new ResourceNotFoundException("News project not found"));
    }

    public NewsProject save(Long accountId, Long id, NewsProjectRequest request) {
        requireIndividual(accountId);
        NewsProject project = id == null ? new NewsProject() : get(accountId, id);
        project.setAccountId(accountId);
        project.setTitle(request.title().trim());
        project.setSourceText(request.sourceText().trim());
        project.setSourceUrl(request.sourceUrl() == null || request.sourceUrl().isBlank() ? null : request.sourceUrl().trim());
        project.setScript(request.script().trim());
        project.setLanguage(request.language());
        project.setDurationSeconds(request.durationSeconds());
        project.setVideoFormat(request.videoFormat());
        project.setProjectType(request.projectType() == null ? "NEWS" : request.projectType());
        var scenes = request.scenes() == null ? java.util.List.<NewsScene>of() : request.scenes();
        if (!scenes.isEmpty() && scenes.stream().mapToInt(NewsScene::getDurationSeconds).sum() != request.durationSeconds()) {
            throw new ValidationException("Scene durations must add up to the project duration");
        }
        for (var scene : scenes) {
            if (scene.getImageId() != null && (id == null || images.findByIdAndProjectId(scene.getImageId(), id).isEmpty())) {
                throw new ValidationException("Scene image must belong to this project");
            }
        }
        project.getScenes().clear();
        project.getScenes().addAll(scenes);
        return projects.saveAndFlush(project);
    }

    public void delete(Long accountId, Long id) { projects.delete(get(accountId, id)); }

    public NewsProject lockOwned(Long accountId, Long id) {
        requireIndividual(accountId);
        return projects.lockOwned(id, accountId).orElseThrow(() -> new ResourceNotFoundException("News project not found"));
    }
}
