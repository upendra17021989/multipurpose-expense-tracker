package com.app.newsstudio;

import jakarta.persistence.*;
import lombok.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDateTime;

@Entity @Table(name = "news_studio_exports") @Getter @Setter @NoArgsConstructor
public class NewsExport {
    @Id @Column(length = 36) private String id;
    @Column(nullable = false) private Long projectId;
    @Column(nullable = false, length = 16) private String status;
    @Column(nullable = false) private Integer progress = 0;
    @Column(nullable = false, length = 500) private String message;
    @JsonIgnore @Column(nullable = false, columnDefinition = "TEXT") private String snapshot;
    @Column(nullable = false) private LocalDateTime createdAt = LocalDateTime.now();
    @Column(nullable = false) private LocalDateTime updatedAt = LocalDateTime.now();
    @PreUpdate void update() { updatedAt = LocalDateTime.now(); }
}
