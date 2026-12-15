# Local narration and video export

## Run on this computer

FFmpeg is installed inside `tools/news-video/node_modules/ffmpeg-static/ffmpeg.exe`. No global installation or paid API is used. For a fresh checkout:

```powershell
cd D:\multipurpose-expense-tracker\tools\news-video
npm ci
```

Start the backend from the repository root or `backend` directory so it can discover this binary. Restart the backend after installing tools. Starting the backend applies Flyway migrations V61–V64, including project revision tracking and the export queue. Run only one backend renderer instance with this local storage configuration.

Windows narration uses the installed System.Speech voices. English was detected and tested on this computer. Hindi and Marathi are offered only when a matching voice is detected; the app never silently substitutes English. The bundled speech script is invoked with a process-scoped execution policy; it does not change the computer's execution policy. No microphone, system audio playback or external speech service is used.

## Use the site

1. Open Individual → AI News Studio and save a project.
2. Import/create scenes and assign images. Make scene durations total the project duration (30–60 seconds).
3. Review the **scene narration**, which is what the exporter speaks. The independent full-script field is not used for audio.
4. Review facts and image permissions, then tick the approval checkbox.
5. Click **Save and export MP4**. The site saves edits, checks the saved revision and queues an immutable copy of the storyboard and images.
6. Watch progress or return to the project later. Download MP4, WAV narration and SRT captions when finished.
7. Cancel an active job, or delete older exports. For a failed job, correct the cause and start a new export.

## Output and limits

- Vertical: 720×1280; landscape: 1280×720; 25 fps; H.264 video and AAC audio in MP4.
- The browser preview uses the animated Remotion composition. With Remotion export enabled, the MP4 uses that composition with timed captions and narration. The default Java renderer uses a static news-card template.
- Narration is generated per scene and padded to the scene duration. Small overruns speed up by at most 1.35×; longer narration fails with a scene-specific instruction to shorten it. Speech is never silently cut off.
- Caption timing is estimated from text length and speech duration, not word alignment. The matching SRT is downloadable for further editing.
- One active export per project, five stored exports per project, one rendering process chain at a time per backend. Subprocess timeouts and a ten-minute total processing limit bound work.
- Terminal exports expire 24 hours after creation. Cleanup runs each minute; it also removes orphan directories after project/export deletion and stops work when its job disappears. Queued jobs survive a backend restart; interrupted running jobs become failed/retryable after 15 minutes without progress. Automatic retry is not implemented.
- Media lives under `backend/uploads/news-renders` when launched from `backend`, or `uploads/news-renders` from the repository root. The database stores job state and the text snapshot; local files store copied image inputs, temporary frames, speech and outputs. Temporary files are removed after success; failed inputs/logs remain until expiry for diagnosis.
- Downloads require the owning active Individual account and are not exposed as public file paths. An export always represents its own saved version; later project edits do not change its content.

## Configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `NEWS_STUDIO_FFMPEG` | Project binary, then `ffmpeg` on PATH | Absolute executable path when launching elsewhere |
| `NEWS_STUDIO_REMOTION_SCRIPT` | Unset | Absolute path to `frontend/render-news.mjs` to enable animated MP4 exports |
| `NEWS_STUDIO_REMOTION_BROWSER` | Remotion-managed browser | Optional absolute path to a Chromium or Chrome executable |
| `NEWS_STUDIO_REMOTION_LICENSE_KEY` | Unset | Remotion license key when applicable |
| `NEWS_STUDIO_SPEECH_ENGINE` | `windows` | `windows` for System.Speech, or `espeak` for eSpeak NG |
| `NEWS_STUDIO_SPEECH_COMMAND` | `powershell.exe` or `espeak-ng` | Absolute speech executable path if required |
| `NEWS_STUDIO_RENDER_DIR` | `./uploads/news-renders` | Writable private local media directory |

The readiness panel reports missing tools and installed supported languages. It caches checks for 30 seconds. On Linux, install FFmpeg, eSpeak NG and fonts for the desired languages, then set `NEWS_STUDIO_SPEECH_ENGINE=espeak`. Linux/eSpeak narration has not been verified in this Windows session.

### Enable animated exports

Install the frontend dependencies on the backend host and make Node.js available on its PATH. From the repository root in PowerShell, point the backend to the render script before starting it:

```powershell
npm.cmd --prefix frontend ci
$env:NEWS_STUDIO_REMOTION_SCRIPT = (Resolve-Path frontend/render-news.mjs).Path
```

Restart the backend from the shell or service environment with that variable. FFmpeg and a supported local voice are still required. Remotion can use a locally installed Chrome via `NEWS_STUDIO_REMOTION_BROWSER`. The first render may take longer while Remotion prepares its browser and bundle. Review the [Remotion license terms](https://www.remotion.dev/docs/terms) before enabling server-side rendering for a hosted service.

The existing general-purpose Docker image does not bundle these tools. A remote/cloud backend cannot use programs installed on your laptop. Run this backend locally for the no-new-service-cost workflow, or install tools and persistent storage on the chosen backend host. Cloud Run's ephemeral filesystem and multiple replicas are not supported by this initial local worker design; hosted-site/local-worker pairing remains a later step.

## Verification

From `backend`, run the focused tests plus optional actual local renders:

```powershell
mvn.cmd "-Dtest=NewsProjectServiceTest,NewsImageServiceTest,NewsExportServiceTest,NewsVideoRendererTest,NewsLocalToolsTest" "-Dnews.render.integration=true" test
```

The integration test writes sample videos under `backend/target/news-render-smoke`, checks 30-second narration, decodes each MP4 and verifies audio/video streams and portrait/landscape dimensions. Run it with `NEWS_STUDIO_REMOTION_SCRIPT` set to test animated exports. It also tests subprocess cancellation and timeout. Database queue claiming, migration execution, restart recovery and browser interaction require a running PostgreSQL-backed installation and remain integration checks.

Software references: [FFmpeg documentation](https://ffmpeg.org/ffmpeg.html), [Windows speech synthesis](https://learn.microsoft.com/en-us/dotnet/api/system.speech.synthesis.speechsynthesizer.setoutputtowavefile), and [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static). The downloaded binary retains its license and readme beside the executable; preserve those notices if distributing it.
