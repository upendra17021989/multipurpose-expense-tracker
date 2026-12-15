package com.app.newsstudio;

import com.app.entity.Account;
import com.app.entity.AccountType;
import com.app.exception.ResourceNotFoundException;
import com.app.exception.ValidationException;
import com.app.repository.AccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NewsProjectServiceTest {
    private final NewsProjectRepository projects = mock(NewsProjectRepository.class);
    private final AccountRepository accounts = mock(AccountRepository.class);
    private final NewsImageRepository images = mock(NewsImageRepository.class);
    private final NewsProjectService service = new NewsProjectService(projects, accounts, images);

    @BeforeEach void setup() {
        when(accounts.findById(1L)).thenReturn(Optional.of(Account.builder().id(1L).accountType(AccountType.INDIVIDUAL).active(true).build()));
    }

    @Test void rejectsOtherAccountTypesBeforeReadingProjects() {
        when(accounts.findById(1L)).thenReturn(Optional.of(Account.builder().accountType(AccountType.SOCIETY).active(true).build()));
        assertThrows(ValidationException.class, () -> service.list(1L));
        verifyNoInteractions(projects);
    }

    @Test void rejectsInactiveAccounts() {
        when(accounts.findById(1L)).thenReturn(Optional.of(Account.builder().accountType(AccountType.INDIVIDUAL).active(false).build()));
        assertThrows(ValidationException.class, () -> service.list(1L));
        verifyNoInteractions(projects);
    }

    @Test void cannotReadOrDeleteAnotherAccountsProject() {
        when(projects.findByIdAndAccountId(9L, 1L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.get(1L, 9L));
        assertThrows(ResourceNotFoundException.class, () -> service.delete(1L, 9L));
        verify(projects, never()).delete(any(NewsProject.class));
    }

    @Test void cannotUpdateAnotherAccountsProject() {
        when(projects.findByIdAndAccountId(9L, 1L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.save(1L, 9L, request()));
        verify(projects, never()).saveAndFlush(any());
    }

    @Test void newDraftUsesAuthenticatedAccountAndPreservesSource() {
        when(projects.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        NewsProject result = service.save(1L, null, request());
        assertEquals(1L, result.getAccountId());
        assertEquals("Headline", result.getTitle());
        assertEquals("Original news text", result.getSourceText());
        assertEquals("", result.getScript());
        assertNull(result.getSourceUrl());
    }

    private NewsProjectRequest request() {
        return new NewsProjectRequest(" Headline ", "Original news text", null, "", "en", 45, "VERTICAL", java.util.List.of());
    }

    @Test void savesSceneOrderAndRejectsMismatchedDuration() {
        when(projects.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var scenes = java.util.List.of(new NewsScene("Opening", "News", "City", 20), new NewsScene("Closing", "More news", "Map", 25));
        var request = new NewsProjectRequest("Headline", "News source", null, "News. More news.", "en", 45, "VERTICAL", scenes);
        var project = service.save(1L, null, request);
        assertEquals("Opening", project.getScenes().get(0).getHeadline());
        assertEquals("Closing", project.getScenes().get(1).getHeadline());
        var invalid = new NewsProjectRequest("Headline", "News source", null, "", "en", 60, "VERTICAL", scenes);
        assertThrows(ValidationException.class, () -> service.save(1L, null, invalid));
    }

    @Test void validatesScenePayloadsAtApiBoundary() {
        try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            var invalid = new NewsProjectRequest("Headline", "News source", null, "", "en", 45, "VERTICAL",
                java.util.List.of(new NewsScene("", "Narration", "Visual", 0)));
            assertFalse(factory.getValidator().validate(invalid).isEmpty());
        }
    }

    @Test void rejectsAnImageFromAnotherProject() {
        var scene = new NewsScene("Headline", "News", "Visual", 45); scene.setImageId(99L);
        var request = new NewsProjectRequest("Headline", "Source", null, "", "en", 45, "VERTICAL", java.util.List.of(scene));
        var project = new NewsProject(); project.setId(9L);
        when(projects.findByIdAndAccountId(9L, 1L)).thenReturn(Optional.of(project));
        when(images.findByIdAndProjectId(99L, 9L)).thenReturn(Optional.empty());
        assertThrows(ValidationException.class, () -> service.save(1L, 9L, request));
        verify(projects, never()).saveAndFlush(any());
    }
}
