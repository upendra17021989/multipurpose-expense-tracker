package com.app.newsstudio;

import jakarta.validation.constraints.*;

public record NewsProjectRequest(
    @NotBlank @Size(max = 160) String title,
    @NotBlank @Size(max = 30000) String sourceText,
    @Size(max = 2048) @Pattern(regexp = "(?i)^(https?://[^\\s]+)?$", message = "Source URL must use HTTP or HTTPS") String sourceUrl,
    @NotNull @Size(max = 15000) String script,
    @NotNull @Pattern(regexp = "en|hi|mr") String language,
    @NotNull @Min(30) @Max(60) Integer durationSeconds,
    @NotNull @Pattern(regexp = "VERTICAL|LANDSCAPE") String videoFormat,
    @Size(max = 20) java.util.List<@NotNull @jakarta.validation.Valid NewsScene> scenes
) {}
