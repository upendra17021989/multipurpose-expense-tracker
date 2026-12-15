package com.app.newsstudio;

import jakarta.persistence.*;
import lombok.*;

@Entity @Table(name = "news_studio_images") @Getter @Setter @NoArgsConstructor
public class NewsImage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private Long projectId;
    @Column(nullable = false, length = 20) private String contentType;
    @Column(nullable = false, columnDefinition = "BYTEA") private byte[] imageData;
}
