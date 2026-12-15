package com.app.newsstudio;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

@Embeddable @Getter @Setter @NoArgsConstructor
public class NewsScene {
    @NotBlank @Size(max = 160) @Column(length = 160, nullable = false)
    private String headline;
    @NotBlank @Size(max = 3000) @Column(length = 3000, nullable = false)
    private String narration;
    @NotNull @Size(max = 2000) @Column(length = 2000, nullable = false)
    private String visualPrompt;
    @NotNull @Min(1) @Max(60) @Column(nullable = false)
    private Integer durationSeconds;
    @Positive private Long imageId;
    public NewsScene(String headline, String narration, String visualPrompt, Integer durationSeconds) {
        this.headline = headline; this.narration = narration; this.visualPrompt = visualPrompt; this.durationSeconds = durationSeconds;
    }
}
