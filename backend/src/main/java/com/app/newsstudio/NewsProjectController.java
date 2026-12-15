package com.app.newsstudio;

import com.app.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequestMapping("/news-studio/projects") @RequiredArgsConstructor
public class NewsProjectController {
    private final NewsProjectService service;
    @GetMapping public List<NewsProject> list(@AuthenticationPrincipal UserPrincipal user) { return service.list(user.getAccountId()); }
    @GetMapping("/{id}") public NewsProject get(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long id) { return service.get(user.getAccountId(), id); }
    @PostMapping public ResponseEntity<NewsProject> create(@AuthenticationPrincipal UserPrincipal user, @Valid @RequestBody NewsProjectRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.save(user.getAccountId(), null, request));
    }
    @PutMapping("/{id}") public NewsProject update(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long id, @Valid @RequestBody NewsProjectRequest request) {
        return service.save(user.getAccountId(), id, request);
    }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal user, @PathVariable Long id) {
        service.delete(user.getAccountId(), id);
        return ResponseEntity.noContent().build();
    }
}
