# AI News Studio implementation plan

## Goal and cost requirement
Add AI News Studio as an independent module inside the Individual account. No paid APIs, new subscriptions, credit cards, or trial-dependent services are required. The user's existing ChatGPT subscription can optionally be used through manual copy/import. Run narration and rendering on the user's existing computer using local software. Hardware, electricity, internet and optional public hosting are not guaranteed free. Do not silently fall back to paid providers.

## User workflow
1. Open Individual → AI News Studio.
2. Create a project and paste news text with an optional source URL.
3. Select language, 30–60 second duration and vertical or landscape format.
4. Copy/import a script through ChatGPT, or write it manually, inspect source references and edit it. Automatic local AI remains optional future work.
5. Approve the script before generation.
6. Generate local narration, scene cards, captions and video.
7. Preview, revise and download MP4.

## Website video editor requirement
Users must be able to create the complete video from the website without editing project files or running developer commands for each video. Initial installation/configuration of local processing tools is an administrator task.

- [ ] Guided creation wizard: source → script → scenes → narration → preview → export.
- [x] Browser script editor with source references and scene-narration approval before export.
- [ ] Scene editor: add/remove/reorder scenes; edit headline, narration, duration and layout.
- [x] Upload and reuse owned PNG/JPEG images from the site.
- [ ] Configure crop/position, colors, logo and text styling.
- [ ] Caption editor with timing and readable safe areas for vertical/landscape formats.
- [x] Language selection backed by an installed default local voice; show unsupported selections clearly.
- [ ] Select among multiple installed voices for the same language.
- [x] Silent interactive storyboard preview using saved scene data, images and timing.
- [ ] Share preview templates with the final renderer when export is implemented.
- [ ] Save and reopen complete projects; preserve script and scene versions.
- [x] Start/cancel export and view persistent progress from the site; download completed MP4.
- [x] Show local worker readiness in the editor with useful setup instructions for administrators.

### Editor data and rendering boundary
Store a versioned, validated scene document (text, asset IDs, timing, template IDs and style values). Feed this data to trusted React/Remotion templates or the FFmpeg renderer. Users edit video content and settings through the site; arbitrary uploaded JavaScript execution is outside this feature's scope.

### Free local processing and hosted website
A locally hosted installation can run the API and render worker on the same computer. If the website is publicly hosted while processing stays on the user's computer, implement a paired local worker that initiates an authenticated outbound connection and polls for its owner's jobs. Do not assume a remote server can access a user's local AI runtime or FFmpeg. Keep pairing revocable, scope jobs/assets to the owner, and upload/download media through authenticated endpoints. An always-on hosted processing service has infrastructure costs even when the software has no license fee.

### Implementation sequence for the editor
1. Persist scene documents and owned assets with validation and account isolation.
2. Add browser scene controls and preview for one trusted template.
3. Connect installed local AI and speech tools to site-triggered jobs.
4. Add local MP4 export, job progress, cancellation and downloads.
5. Add hosted-site/local-worker pairing if using that deployment model.

## Phases and acceptance criteria

### 1. Foundation — initial development
- [x] Individual navigation entry and account-restricted page.
- [x] Database migration and account-owned project CRUD APIs.
- [x] Create, reopen, edit and delete saved project drafts.
- [x] Capture source text, source URL, script, duration, language and format.
- [ ] Verify against a running PostgreSQL database and browser session.

### 2. Local script generation
- [ ] Evaluate a locally runnable model and runtime after checking current hardware requirements and model licensing.
- [ ] Configure an explicit local endpoint; no external paid fallback.
- [ ] Generate only from source text; preserve source snapshot and publication date.
- [ ] Store script versions, source references and approval state.
- [ ] Flag unsupported claims for review; never claim automated fact verification.
- [ ] Begin with pasted text. Add article importing later with public-URL validation, SSRF protection, timeouts and response-size limits.

### 3. Local video generation
- [ ] Evaluate Remotion for React scene templates and in-app previews, with a separate local Node rendering worker. It handles composition/rendering; script generation and speech still need local tools.
- Remotion is a conditional option: its current free license covers individuals and organizations/teams up to three people, subject to terms. Larger commercial organizations require a paid license. Preserve a direct FFmpeg rendering path for deployments that cannot satisfy the free license. Check eligibility before adopting. Sources checked December 15, 2026: https://www.remotion.dev/pricing and https://www.remotion.dev/docs/license/faq.
- [ ] Select local text-to-speech software and a redistributable voice after checking licenses and language support.
- [x] Render through FFmpeg subprocesses on a dedicated background worker thread.
- [x] Start with one template: headlines, source attribution, scene cards and captions.
- [ ] Support user-owned images and optionally licensed media; retain license metadata.
- [x] Use no music by default; owned/licensed music uploads remain future work.
- [x] Store rendered media on local disk behind authenticated downloads; store metadata in PostgreSQL.
- [x] Produce 30–60 second vertical and landscape MP4 exports.

### 4. Reliable jobs and operational controls
- [x] Persist queued/running/succeeded/failed/cancelled jobs and stage progress.
- [x] Run generation outside HTTP requests; resume queued jobs and fail abandoned running jobs after restart.
- [ ] Add bounded retries, idempotency, cancellation, process timeouts and concurrency limits.
- [ ] Apply disk quotas, duration limits, retention and complete project/media deletion.
- [x] Show dependency readiness and actionable errors when local tools are unavailable.
- [x] Keep files private and verify account ownership for every operation.
- [x] Label synthetic narration and illustrative visuals.

### 5. Optional expansion
- [ ] Additional local languages and voices after quality testing.
- [ ] More templates and reusable branding.
- [ ] News feeds and duplicate detection.
- [ ] Scheduling and explicitly authorized publishing integrations.
- [ ] Local avatars only if hardware and licensing permit.

## Architecture
React → Spring Boot account-protected API → PostgreSQL.
Spring Boot → persisted job queue → local generation worker → local media storage.
Worker stages: script → approval → narration → scenes/captions → FFmpeg → MP4.
Existing login and Individual workspace are reused. Separate module package: `com.app.newsstudio`.
Frontend routes: `/personal/news-studio`, `/personal/news-studio/new`, `/personal/news-studio/:projectId`.
API base: `/api/news-studio/projects` (the application supplies the `/api` context path).
Initial schema: `news_studio_projects`; later add sources, script versions, scenes, assets and jobs with independent migrations.

## Validation
- Test account ownership, non-Individual account rejection, missing projects and invalid inputs.
- Build frontend and run focused backend tests.
- Later verify actual local model/TTS availability, render output, captions, retries, cancellation and restart recovery.
- MVP complete when an Individual user can approve a sourced script, render locally and download their own captioned video without a paid service.

## Current boundary
The current increment manages drafts, manual ChatGPT copy/import, image uploads, silent storyboard preview and local narration/MP4 exports. Automatic AI script generation, article importing, precise word-aligned captions and hosted-site/local-worker pairing remain future work. Source URLs are saved as references and are not fetched.

## Local narration and export — implemented
- Project-local FFmpeg and Windows installed voices require no paid API. Default voice is selected by language; English was detected on this computer. eSpeak NG is an optional configurable backend for Linux, not verified here.
- Save-and-export checks explicit approval and saved revision, then copies scene text and image bytes into immutable job inputs. Jobs use scene narration, not the separate full-script field.
- Persistent queue, stage progress, cancellation, timeouts, one active job per project, five retained jobs per project and a single background renderer per backend instance.
- Download MP4, WAV narration and approximate timed SRT captions. Outputs use a fixed Java-rendered news template, distinct from the browser storyboard approximation.
- Queued jobs survive restart; running jobs abandoned for fifteen minutes become failed and can be retried by creating a new export. Automatic retry and request-key idempotency remain future work.
- Local media expires after 24 hours; cleanup also removes files orphaned by project/export deletion. Broader disk quotas remain future work.
- See [setup and deployment limits](AI_NEWS_STUDIO_SETUP.md). This initial implementation requires one local backend renderer with persistent local storage; pairing a remote site to a laptop is not yet implemented.

## Images and preview — implemented
- Save a draft, then upload PNG/JPEG images from scene controls. Images are checked by actual decoder format, not filename or claimed MIME type.
- Limits: 2 MB per upload, 4 million pixels per image, 20 images per project. Uploads take a project row lock to serialize quota checks.
- Choose an existing project image, detach it, or delete it from the image library. Deletion removes saved scene references; deleting a project cascades to its media.
- Image access and assignments are scoped to the owning Individual account and project. Downloads use authenticated requests and no-store responses; no public media URL is exposed.
- Initial storage choice: bounded image bytes in PostgreSQL, avoiding an external service and filesystem deployment configuration. This differs from the longer-term local media store: migrate larger video/audio assets to a worker media directory later. Database storage and backups grow with uploads (up to approximately 40 MB of input images per project).
- Uploaded images persist immediately; scene assignments require Save draft. Imports may detach scenes but retain reusable images in the project library.
- Preview: play/pause, restart, scrub and jump to scenes, with vertical/landscape frames, headlines, narration excerpts and source hostname. Long narration is visually truncated; this is a storyboard layout, not a final timed caption track.
- Apply Flyway migrations V61–V64 by starting the updated backend. Database/browser integration remains to be checked on a running installation.

## ChatGPT subscription workflow — implemented
- Copy a source-bound prompt with language, duration, format and a defined JSON storyboard schema.
- Review the prompt and open ChatGPT separately. No account linking, API key, session cookie access or automatic submission.
- Paste ChatGPT's JSON response (optionally fenced), or plain narration text, into the website.
- Validate scene fields, size limits and total duration before replacing existing content; confirm replacement of existing work.
- Edit scene headlines, narration, illustrative image prompts and duration; add, remove and move scenes up.
- Optionally rebuild the full script from scene narration. Script and scene text remain independently editable.
- Save/reopen the ordered storyboard using account-protected project APIs and the V62 migration.
- Manual ChatGPT use remains subject to the user's subscription limits; no paid API is invoked by this workflow.
- Next: live database/browser verification, caption/style controls, optional local AI automation and hosted-site/local-worker pairing.

## Validation of implemented increments
- Frontend production build passed.
- Twenty-seven backend tests passed: project/image ownership, input validation, export approval/revision checks, immutable inputs, cancellation rules, captions and subprocess cleanup. Real local 30-second portrait and landscape renders passed with image inputs, Windows narration, expected audio duration, H.264/AAC streams and successful MP4 decoding.
- Seven frontend tests passed: prompt/import validation and storyboard timeline boundaries.
- Database migration and browser interaction still need a live integration check.
