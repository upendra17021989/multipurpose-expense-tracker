package com.app.newsstudio;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "news_studio_projects")
@Getter @Setter @NoArgsConstructor
public class NewsProject {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Version @Column(nullable = false) private long revision;
    @Column(nullable = false) private Long accountId;
    @Column(nullable = false, length = 160) private String title;
    @Column(nullable = false, columnDefinition = "TEXT") private String sourceText;
    @Column(length = 2048) private String sourceUrl;
    @Column(nullable = false, columnDefinition = "TEXT") private String script;
    @Column(nullable = false, length = 12) private String language;
    @Column(nullable = false) private Integer durationSeconds;
    @Column(nullable = false, length = 12) private String videoFormat;
    @Column(nullable = false, length = 12) private String projectType = "NEWS";
    @Column(nullable = false, updatable = false) private LocalDateTime createdAt;
    @Column(nullable = false) private LocalDateTime updatedAt;
    @ElementCollection
    @CollectionTable(name = "news_studio_scenes", joinColumns = @JoinColumn(name = "project_id"))
    @OrderColumn(name = "scene_order")
    private java.util.List<NewsScene> scenes = new java.util.ArrayList<>();
    @PrePersist void create() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate void update() { updatedAt = LocalDateTime.now(); }
}
