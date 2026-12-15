package com.app.newsstudio;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface NewsExportRepository extends JpaRepository<NewsExport, String> {
    List<NewsExport> findByProjectIdOrderByCreatedAtDesc(Long projectId);
    Optional<NewsExport> findByIdAndProjectId(String id, Long projectId);
    boolean existsByProjectIdAndStatusIn(Long projectId, Collection<String> statuses);
    List<NewsExport> findByStatusAndUpdatedAtBefore(String status, java.time.LocalDateTime before, org.springframework.data.domain.Pageable page);
    List<NewsExport> findByStatusNotInAndCreatedAtBefore(Collection<String> statuses, java.time.LocalDateTime before, org.springframework.data.domain.Pageable page);
    @Query(value = "SELECT * FROM news_studio_exports WHERE status = 'QUEUED' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED", nativeQuery = true)
    Optional<NewsExport> claimNext();
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from NewsExport e where e.id = :id")
    Optional<NewsExport> lockById(@Param("id") String id);
}
