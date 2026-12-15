package com.app.newsstudio;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface NewsImageRepository extends JpaRepository<NewsImage, Long> {
    Optional<NewsImage> findByIdAndProjectId(Long id, Long projectId);
    long countByProjectId(Long projectId);
    @org.springframework.data.jpa.repository.Query("select i.id from NewsImage i where i.projectId = :projectId order by i.id")
    java.util.List<Long> listIds(@org.springframework.data.repository.query.Param("projectId") Long projectId);
}
