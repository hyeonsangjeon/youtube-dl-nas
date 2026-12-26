# Changelog

All notable changes to this project are documented here.

## 26.1227 - 2026-12-27

### Added

- **Trusted devices only** is optional. Register up to 20 browser profiles
  with your existing account. Use a single-use eight-digit code valid for
  ten minutes to add another browser. Rename or remove it from **Devices**.
  Use HTTPS for a browser key at sign-in. A plain HTTP LAN address relies
  on a cookie. Registration identifies a browser profile, not a hardware ID.
- **Review on NAS** opens the shared link in your browser for confirmation.
  The signed iPhone and iPad shortcut and Android HTTP Shortcuts import
  need only the NAS address. Find both in **Options → Share through your
  browser** or the [mobile guide](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/).
- Paste up to 20 direct links, choose which ones to send, see individual
  results and retry unfinished rows. Playlist and channel links still
  require a separate scope choice.
- Build a filename from fields and check a sample before downloading.
  [Discussion #81](https://github.com/hyeonsangjeon/youtube-dl-nas/discussions/81)
  prompted support for `filename_template` and selected `yt_dlp_args`,
  including `-o`, rate limits and retries. The NAS controls directories,
  IDs and extensions. See [API examples](https://hyeonsangjeon.github.io/youtube-dl-nas/api/).
  Single MCP downloads accept the template field.
- Jump ten seconds, adjust playback speed and optionally remember where
  you stopped on this browser. A subtitle match opens at its cue.

### Changed

- Refreshed sign-in, pairing, the download form and library in all four
  languages. The activity panel expands to show storage usage. Filters
  and queue actions fit narrow screens.
- Reopening the dashboard reconnects to the live progress indicator without
  showing a second, outdated percentage in a notification.
- The browser no longer caches full download history and search terms in
  local storage. Optional playback positions use identifiers scoped to the
  account and installation. They contain no media titles or URLs.
- [SECURITY.md](SECURITY.md) links directly to private reporting and
  explains how to request a private contact if the button is missing.

### Upgrade notes

- Keep the download and metadata mounts. Password sign-in remains the
  default. Existing shortcuts, update policies and network settings are
  unchanged. The image includes the Python dependency for browser keys.
- Enabling trusted devices ends other sessions and pauses direct REST
  shortcuts, bearer tokens and MCP. Use **Review on NAS** with a registered
  browser. Turning the restriction off clears registrations and re-enables
  existing integrations. See [operator recovery](https://hyeonsangjeon.github.io/youtube-dl-nas/operations/#trusted-device-recovery)
  if all registered browsers become unavailable.

## 26.1224 - 2026-12-24

### Fixed

- Downloads could stay at 5% until the file was saved. The dashboard now
  reads live byte counts, speed and estimated time remaining from yt-dlp.
  Refreshing the page restores the current transfer.
- Video and audio share one progress bar when both sizes are known. An ≈
  marks estimates. When the total is unknown, the dashboard shows the
  current transfer and bytes received without a percentage or ETA.
- The dashboard distinguishes downloading, merging and saving. Progress
  stays below 100% until the output exists and its history is saved.
- Subtitle history now points to the saved file after yt-dlp moves it out
  of the temporary download directory.

### Upgrading

Replace the application container and keep both existing mounts and all
settings. No new dependencies, data migration or shortcut updates are needed.

## 26.1221 - 2026-12-21

### Added

- Meet Popo, the red panda courier on the new app icon. Popo walks along
  the pier with download progress and waves once per successful job. Pause
  the animation or use the device’s reduced-motion setting.
- Choose the harbor, forest station, rooftop cinema, moon base, or a photo
  from your device. The browser stores the scene and framing for each account.
- Follow the device theme or select light or dark mode across sign-in, terms,
  downloads, collections, and AI connections.

### Changed

- Use bottom navigation, larger controls, and file and photo sheets on phones.
  The dashboard bundles its fonts and artwork for self-hosted use.
- Restrict service worker cleanup to this app’s static caches. Recheck the
  session when returning to a cached dashboard after sign-out.
- Keep live transfer updates ahead of late status replies and handle browser
  storage limits without losing completion feedback.

### Upgrading

Keep both existing mounts and environment settings. No data migration is needed.

## 26.1105 - 2026-11-05

### Added

- Local subtitle-content search shared by the dashboard and MCP, with timestamped
  matches, paginated transcript reading, and playback at a matched time when a
  media file can be linked unambiguously. Supports saved SRT, VTT, ASS and SSA;
  no LLM API key, transcription service, vector database or background scan.
- Search-only AI connections, optionally limited to selected collections. The
  server rejects write requests and hides unavailable MCP tools. Existing tokens
  retain their permissions; new connections in AI Connect default to read-only.
- Related files in the detail drawer, using source identity or an unambiguous
  same-directory subtitle sidecar name. Existing files and history are unchanged.

### Changed

- Give the library the full desktop width and open overview/details only on demand.
  Put filenames first, remove repeated mounted-file badges, compact empty thumbnail
  cards, and move technical fields behind File details. Preserve one-submit mobile
  sharing and the existing 20-item file pages.
- Add search/read controls and connection permissions in all four interface languages.

### Fixed

- Decode non-ASCII HTTP search queries correctly in the library API.

### Limits

- Subtitle reads are bounded to 2 MiB per file; the on-demand in-memory cache is
  limited to 16 MiB/64 files. Search pages report skipped and truncated files.
  Subtitle contents returned through MCP are visible to the connected AI client.
- Native Codex CLI and Claude Code search/read flows were exercised against an
  isolated NAS container. ChatGPT web and the other native clients are not
  certified for this workflow.

### Upgrade

- Pull `26.1105` or `latest` and recreate the container with both existing mounts.
  No manual migration, new environment variable, database, or LLM key is required.
- Existing MCP connections keep their permissions. Newly created dashboard
  connections default to search/read-only; select download access explicitly
  for clients that need to queue work. Collection scopes include explicit members
  only, including subtitles. Revoking a token blocks its next request.
- Startup/hourly `yt-dlp` updates and startup `nlptutti` updates remain enabled
  by default. Mobile sharing still submits in one step.

## 26.1029 - 2026-10-29

### Added

- Desktop bookmarklet: drag **Send to youtube-dl-nas** from **Options** to the bookmarks bar, then click it on any page to open the dashboard with that URL ready to review. It stores no credentials and never queues on its own, because any site can open its address. Closes #15.
- Download notifications through `YDLNAS_WEBHOOK_URL`: Discord, Slack, ntfy, and Telegram are detected from the host, any other URL receives JSON, and a `ntfy+`/`slack+` prefix covers self-hosted servers. `YDLNAS_WEBHOOK_EVENTS` selects outcomes (default `completed,failed`), `YDLNAS_WEBHOOK_URL_FILE` reads a secret file, and `python webhooks.py --test` sends a sample. Each webhook has its own retry queue, redirects are refused instead of silently dropping the POST, and broadcast mentions in titles are neutralized.

### Changed

- The collections backend now depends on an explicit `QueueRuntime` interface instead of the web server's `globals()` dict. Behavior is unchanged; a missing or renamed queue operation now fails at start-up instead of on the first collection request.
- `yt-dlp` and the tools it starts no longer inherit the dashboard ID, password, API token, session secret, or webhook URL.

### Upgrade

- Pull `26.1029` or `latest` and recreate the container with both existing mounts. No manual migration is required, existing sessions stay signed in, and the webhook variables are optional.

## 26.1026 - 2026-10-26

### Security

- Slow down repeated failed sign-ins per client address and account on the dashboard form and the legacy `id`/`pw` REST path: five free attempts, then delays that double from 10 seconds up to 5 minutes. Throttled requests answer HTTP 429 with `Retry-After`; Bearer-token and MCP authentication are unchanged. Behind a reverse proxy, `YDLNAS_TRUSTED_PROXIES` keys the limit on the real client instead of the proxy address, and a flood of other addresses cannot evict an active lock.
- Expire signed dashboard sessions after `YDLNAS_SESSION_MAX_AGE_DAYS` (default 30; `0` disables), renew them on any authenticated dashboard activity once half the lifetime has passed, and invalidate every existing session when the configured ID or password changes. Sign-out now uses `POST`; cross-site `GET` links and `POST` forms to `/logout` no longer end the session.
- Apply the same same-origin check already used by the v1 API to the dashboard's cookie-authenticated `POST` actions. Clients that send no `Origin`/`Referer` header, such as Android HTTP Shortcuts and iOS Smart Share, are unaffected; `YDLNAS_TRUSTED_ORIGINS` covers proxies that cannot forward the public host.

### Changed

- Serve jQuery 3.7.1, Bootstrap 3.4.1 JavaScript/CSS, and the Glyphicons fonts from the container instead of public CDNs, so the sign-in page and dashboard also load on networks without internet access.

### Fixed

- Preset the WSGI `SERVER_NAME` so the web server no longer performs a reverse DNS lookup before its first request; on some resolvers that lookup delayed the first response by 30 seconds or more.

### Upgrade

- Pull `26.1026` or `latest` and recreate the container with both existing mounts. No manual migration is required; the three new environment variables are optional.
- Devices that were signed in before this upgrade sign in once more because the session cookie format changed. No volume, environment, or manual migration is required; `YDLNAS_SESSION_MAX_AGE_DAYS` is optional.

## 26.1012 - 2026-10-12

### Added

- Safe filename options for new dashboard, REST, and MCP downloads: original title, channel + title, or request date + title, with an optional custom title. Keep the media identity suffix and extension; preserve the original request date on retry. No arbitrary output paths, existing-file renaming, or duplicate-check bypass.
- Failed downloads can open cookies settings, retry another compatible profile, or copy allowlisted diagnostics containing versions, status, failure category, profile, and storage state. No URLs, filenames, paths, cookies, or raw logs are included.

### Improved

- Keep mobile search visible, collapse optional filters with an active-filter count, and shorten empty activity panels without hiding duplicate receipts.
- Keep preview and file download directly accessible; move destructive list/grid actions into a named More dialog with the existing confirmations. Preserve keyboard focus and the underlying detail drawer when closing a dialog.
- Refresh desktop/mobile screenshots, the dashboard GIF, and English/Korean usage and upgrade guidance.

### Fixed

- Load existing queue and collection records after private-source access is disabled. New requests, retries, and actual transfers still enforce the current source policy, including redirects.
- Avoid a macOS shutdown failure when an already-exited updater's process group returns EPERM. Permission failures for live children are still reported.
- Recognize the existing Opus profile when restoring the dashboard audio mode.
- Keep the submitted URL and custom title available after validation or network failure, and do not clear a newer draft while an earlier request completes.

### Upgrade

- Pull `26.1012` or `latest` and recreate the container with both existing mounts. No manual migration or new environment variables are required. Existing filenames and download dates remain unchanged.
- Startup/hourly yt-dlp updates and startup nlptutti updates remain enabled by default. No database or additional service was added.

## 26.0922 - 2026-09-22

### Improved

- MCP and REST library lookup now support cursor pagination beyond 500 files, with newest/oldest download-time ordering and deterministic ties. Missing dates sort last; mounted files keep their modification-time provenance.
- Library cursors are bound to the search and sort order. Newly completed downloads do not shift subsequent pages or repeat already returned rows; restart traversal to include items inserted before the cursor.
- Named MCP tokens still check persisted credentials and revocation on every request, but coalesce last-authentication writes to at most once per minute. No authentication cache or database was added.
- Expired, unapproved previews are removed after a 24-hour inspection grace period during startup, reconciliation, or a later state write. Approved plans, stable receipts, batches, and recovery journals are preserved.
- AI Connect now distinguishes server readiness from actual client authentication in all four languages and refreshes server health after outages without a full page reload.

### Verification And Documentation

- Added regression coverage for multi-page libraries, tied and missing timestamps, concurrent library changes, malformed cursors, token write coalescing, immediate revocation, clock rollback, and safe preview cleanup.
- Updated README, the MCP manual, Docker Hub overview, and the client-validation record. Native-client results are reported separately from protocol tests; six-client certification is not implied.
- Container footprint comparison now uses the previous stable MCP release, `26.0906`; its version-specific RSS exception does not authorize an exception for this release.

### Upgrade

- Pull `26.0922` or `latest` and recreate the container while keeping both existing mounts. No environment changes or manual migration are required. Startup and hourly `yt-dlp` updates and startup `nlptutti` updates remain unchanged.

## 26.0906 - 2026-09-06

### Added

- Added persistent topic collections with immutable nested download folders, shared file memberships, missing-file visibility, and metadata-only collection editing and removal.
- Added versioned collection, library, download, preview-plan, and batch APIs. Bounded previews enforce publication-date policy, expire after 30 minutes, suggest existing collections, and commit idempotently with restart recovery.
- Added always-on Streamable HTTP MCP using the official Python SDK. An nginx front end serves the dashboard, WebSocket, and MCP endpoint on the existing public port while the web application remains the sole state writer.
- Added dashboard-issued named MCP connections with hashed tokens, one-time secret display, per-request authentication, immediate revocation, and existing `YDLNAS_API_TOKEN` compatibility.
- Added cohesive Downloads, Collections, and AI Connect navigation, a manual preview-and-approve flow, live collection and batch views, client setup snippets, and four-language interface copy.

### Changed

- Preserve original root files and use validated relative paths for nested scans, media previews, downloads, sidecars, retries, and file actions.
- Keep files, collections, memberships, and batches when clearing history, and make that boundary explicit in the confirmation.
- Share media-preview and formatting helpers between Downloads and Collections, use a keyboard-accessible native preview dialog, and support deep links back to download details.
- Supervise the web, MCP, nginx, and enabled updater processes together; check both public web health and MCP readiness.

### Fixed

- Keep every nginx temporary directory inside the prepared runtime directory and use inherited stderr so Debian images start correctly with a non-root `PUID`/`PGID`.
- Treat a fatal queue-worker state failure as an unhealthy web process and exit nonzero for supervised restart. Publish active-queue transitions only after persistence succeeds; never restart the failed worker against memory-only state.
- Rebind reused-file memberships and their batch entries when a missing file is retried, including already queued replacements, multiple collections, and older history identifiers.
- Reuse an existing membership when the same media and download profile/scope are collected again after file removal. Preserve each batch's date policy and keep distinct media identities and profiles separate.

### Documentation

- Added MCP client setup, the research-preview-approve workflow, API and token boundaries, and an explicit release-gate checklist. Native-client and image measurements must not be inferred from protocol tests alone.
- Publish container smoke and same-platform footprint evidence with the image workflow. Native setup examples are documented for six primary clients, but a complete six-client end-to-end certification is not claimed for this release.
- Document the measured official-SDK/process overhead: the first Linux/AMD64 image comparison grew by 51.4 MB and idle process RSS by 107.1 MB. The exceeded RSS review trigger has a bounded, version-specific design review rather than an unqualified budget-pass claim.

## 26.0830 - 2026-08-30

### Added

- Added Smart Preflight Queue states that inspect metadata and existing NAS files while a three-second undo window runs, then start the requested profile automatically without another confirmation screen.
- Added an actionable, short-lived **Already on NAS** receipt with preview, file download, and detail actions when a stable media identity is already stored.
- Added localized Checking, Ready, countdown, Undo, metadata-warning, and duplicate-receipt UI in English, Korean, Simplified Chinese, and Polish.

### Changed

- Treat cancellation before file transfer as an Undo that removes the active request without adding a canceled history row; cancellation after transfer begins keeps the existing partial-file and retry behavior.
- Persist preflight state and resolved metadata in the file-backed queue so restart recovery remains backward compatible without adding a database.

### Fixed

- Keep the latest duplicate result available through authenticated status polling for one minute so a missed WebSocket event does not hide the existing-file actions.
- Continue to the real `yt-dlp` attempt with a visible warning when preliminary metadata extraction is unavailable.

## 26.0822 - 2026-08-22

### Added

- Added a lightweight Library Overview to the existing history drawer with stored-file totals, 7-day and 14-day activity, media-type distribution, and recorded failure summaries computed from the current history response.
- Added an accessible statistics drawer for compact and mobile layouts, with direct links from type and failure aggregates into existing history filters.
- Remember the last successfully queued dashboard profile on each device while keeping submission explicit and falling back to Best for new or invalid local preferences.
- Added an explicit Compatible MP4 profile that requires H.264 video and AAC audio without changing the existing Best and resolution profiles.
- Added optional Docker secret-file inputs for the login ID, password, and API token while preserving direct environment variables as the default and precedence winner.
- Added an explicit Opus audio profile across the dashboard, REST API, mobile sharing, and downloadable shortcut templates.
- Added authenticated Netscape cookies status, upload, replacement, and deletion under Options, with bounded validation, owner-only storage, and read-only handling for external mounts.

### Security

- Restricted new source URLs to HTTP(S) public-network destinations by default, with DNS and bounded redirect checks plus an explicit `YDLNAS_ALLOW_PRIVATE_SOURCES=true` administrator opt-in for trusted internal sources.

## 26.0817 - 2026-08-17

### Added

- Added download-volume capacity status with configurable warning and critical thresholds; new queue requests pause before the mounted volume is exhausted.
- Added an authenticated active-download stop control that terminates the yt-dlp process group, retains compatible partial data, records a canceled row, and continues the queue.
- Added localized, actionable failure categories for authentication, rate limits, networking, storage, formats, extractors, and post-processing without persisting raw diagnostics.
- Added a Docker CI smoke job that starts the built image and verifies its live health and sign-in endpoints before publish jobs can run.
- Added Smart Share context discovery for mobile clients, including first-URL extraction, profile aliases, playlist or channel scope, and YouTube timestamp detection.
- Added a signed Smart Share v2 iOS Shortcut with one-time import questions, manual URL fallback, optional per-share profile selection, Playlist Guard choices, timestamp choices, and concise queue receipts.
- Added `section_mode=from_timestamp` support with persistent queue, restart, duplicate, history, and yt-dlp download-section handling.

### Changed

- Added bounded yt-dlp format fallbacks for video and audio profiles and removed full command, source URL, and mounted-path output from runtime logs.
- Return stable queued and duplicate receipt codes with the selected profile, queue position, and queue count from REST downloads.
- Let the Android HTTP Shortcuts setup save Best, 1080p, 720p, MP3, or M4A as its default profile and identify the client in REST requests.
- Keep an editable deterministic Apple Shortcut plist and builder beside the signed installable artifacts.

### Documentation

- Reworked the English and Korean mobile guides so iPhone and iPad setup no longer requires editing Shortcut actions.
- Added direct installation, operations, mobile-sharing, and issue-reporting paths for search and publisher visitors, and removed stale sample applications.

## 26.0806 - 2026-08-06

### Added

- Added a per-device mobile share default with Best, 1080p, 720p, MP3, M4A, and Ask every time profiles.
- Added Playlist Guard with explicit Current video, First 10, and All items scopes for playlist and channel URLs.
- Added optional JPG thumbnail sidecars for video and audio downloads, authenticated local thumbnail previews, and sidecar-aware file deletion.

### Changed

- Persist playlist scope and thumbnail choices through the file-backed queue, restart recovery, queue display, and failed-job retry.
- Record each completed playlist output as its own history item using item-specific yt-dlp metadata.
- Publish `latest` and the pinned version tag together from one release-tag Docker build instead of rebuilding on both merge and tag pushes.

### Fixed

- Refresh history and activity when a mobile browser returns to the foreground or reconnects its WebSocket, without resetting filters, paging, or the selected item.
- Reuse an existing history row for the same physical file or extractor/media ID and preserve its original download timestamp.
- Keep thumbnail sidecars out of mounted-file rows and remove them with their associated media file.

### Documentation

- Updated the README, Docker Hub overview, dashboard guide, mobile sharing guide, and REST examples for the `26.0806` workflow.

## 26.0804 - 2026-08-04

### Added

- Added first-class internationalization for English, Korean, Simplified Chinese, and Polish across sign-in, terms, dashboard, queue, history, file actions, and Subtitle QA.
- Added language selectors before sign-in and in the authenticated dashboard, with a one-year preference cookie.
- Added stable API error codes and optional interpolation parameters while preserving existing English `msg` fields for REST compatibility.

### Changed

- Detect the first supported browser language on new devices and fall back to English for unsupported locales.
- Format dashboard dates, numbers, file sizes, status labels, and subtitle language names for the selected locale.
- Versioned the PWA cache for the localized application shell.

### Fixed

- Localized dynamic success, warning, validation, and download-failure messages that previously remained in English after switching languages.
- Prevented an internal terms-persistence error from being exposed in the browser response.

### Documentation

- Updated the dashboard manual and container tag examples for the multilingual `26.0804` release.

## 26.0731 - 2026-07-31

### Added

- Added a database-free safe queue that atomically persists the active request and waiting jobs under the metadata volume.
- Added restart recovery that restores the interrupted active request first and marks restored jobs in the dashboard.
- Added duplicate guards for normalized share URLs and stable extractor/media IDs, with an explicit REST force override.
- Added controls to remove waiting jobs before they become active.

### Changed

- Enabled explicit `yt-dlp --continue` behavior for compatible partial downloads.
- Exposed safe-queue persistence and restored-job counts through `/health`.

### Fixed

- Prevented shutdown from consuming the next waiting job or recording the interrupted active job as failed, while retaining it for restart recovery.
- Prevented different media with the same extracted title, especially Instagram Reels, from reusing an existing download by including the extractor and stable media ID in every new filename.
- Added the Reel ID to generic Instagram titles so separate downloads remain distinguishable in activity and history views.

### Documentation

- Added Awesome Selfhosted recognition to the leading README badges.
- Documented safe-queue persistence, restart recovery, duplicate handling, and waiting-job controls.

## 26.0714 - 2026-07-14

### Added

- Added authenticated Subtitle QA for downloaded or mounted SRT, VTT, ASS, and SSA files, with `nlptutti` CER, WER, CRR, edit counts, and keyword preservation results.
- Added a responsive Subtitle QA workflow to list, grid, card, and detail actions without exposing reference transcripts outside the NAS container.

### Changed

- Install or upgrade `nlptutti` once at new-container startup with an isolated timeout and keep the main download queue available if the package index cannot be reached.
- Report Subtitle QA availability and the installed `nlptutti` version from `/health`.

### Documentation

- Added English and Korean dashboard guides covering queue activity, list/grid history views, previews, mounted files, and container updates.
- Documented Subtitle QA usage, supported subtitle formats, runtime updater controls, and local-only transcript processing.

## 26.0713 - 2026-07-13

### Added

- Added compact list and thumbnail grid history views with persisted view preference, duration overlays, and graceful media-type placeholders when thumbnails are unavailable.
- Added authenticated inline video and audio previews for files already stored in `/downfolder`.
- Added an ordered **Up next** queue with request source and quality details, plus live transfer speed and ETA in Current Activity.
- Persisted thumbnail and duration metadata for newly completed, failed, and errored downloads.

### Changed

- Replaced the history type dropdown with a compact segmented filter that remains usable on mobile.
- Increased dashboard status polling frequency from ten to five seconds for faster queue and activity updates.
- Ignored local Python virtual environments used for development and tests.

### Documentation

- Added a dedicated Docker Hub overview with current screenshots, persistent-volume guidance, mobile sharing, multi-architecture tags, health checks, and release history.
- Added a reproducible, manually dispatched Docker Hub description workflow sourced from `DOCKERHUB.md`.

### Fixed

- Fixed the Android HTTP Shortcuts template prompting only for a password while leaving the NAS URL and login ID empty.
- Added a one-time **1. Configure NAS** shortcut that validates and stores the NAS URL, ID, and password before any download request is sent.
- Added clear setup and missing-URL errors, and normalized shared text to its first HTTP or HTTPS URL.
- Split raw Android share input from the JSON-encoded request URL so YouTube share data can be inspected before request-body encoding.
- Read both Android share title and text, with a manual URL prompt as a fallback for devices that omit the link from the share payload.

## 26.0710 - 2026-07-10

### Added

- Added an Android-installable PWA manifest with a Web Share Target for HTTPS deployments.
- Added an importable Android HTTP Shortcuts template for local HTTP NAS deployments.
- Added a signed, installable iOS Share Sheet shortcut with safe endpoint and credential placeholders.
- Added English and Korean mobile sharing guides prepared for GitHub Pages.
- Added optional Bearer authentication through `YDLNAS_API_TOKEN` while keeping ID/password REST authentication as the default.
- Added `compose.yaml` and `.env.example` with persistent download and application-state mounts.
- Added `/health` for container health checks.
- Added `PUID`, `PGID`, and `UMASK` container options.
- Added cookie-file and administrator-controlled extra argument support for `yt-dlp`.
- Added HTTP regression tests for login, REST authentication, queue protection, PWA assets, and share-target handling.

### Changed

- Preserved startup and hourly `yt-dlp` updates while isolating timeout and package-index failures from the application process.
- Persisted terms acceptance and the signed-cookie secret beside download history under the metadata volume.
- Unified dashboard and REST jobs through the same tracked worker so mobile/API downloads appear in activity and history.
- Reduced metadata extraction from three `yt-dlp` subprocesses to one JSON request.
- Replaced shell-based final-file moves with `yt-dlp` home/temp paths and an explicit post-processing filepath marker.
- Restricted queue and WebSocket endpoints to authenticated dashboard sessions.
- Added secure cookie attributes with optional HTTPS-only cookies.
- Simplified the container package set and removed unused legacy `youtube-dl` and `nlptutti` dependencies.
- Updated the runtime and CI baseline to Python 3.12 for current `yt-dlp` compatibility.
- Added Deno and matching `yt-dlp-ejs` components for current YouTube JavaScript challenge support, including hourly component updates.
- Added Docker image OCI labels, a persistent metadata volume, and a health check.
- Limited default-branch image builds to runtime-affecting paths.
- Polished README documentation for the `26.0710` mobile sharing and NAS installation release.

### Fixed

- Prevented empty REST credentials from matching an unconfigured account.
- Preserved a pending Android share target through terms acceptance and login.
- Changed the PWA share target to POST and kept pending URLs in a short-lived signed cookie instead of a side-effecting query string.
- Prevented a normal HTTP request to `/websocket` from dereferencing a missing WebSocket connection.
- Ignored unresolved `Auth.json` template placeholders during direct local execution.
- Standardized the MIT license text so repository metadata can identify it correctly.

## 26.0704 - 2026-07-04

### Changed

- Polished README documentation for the dashboard release, numbered history pages, explicit search, mounted file metadata states, and Docker publishing behavior.

### Added

- Added a logout route and dashboard logout button.
- Added mounted `/downfolder` file discovery so files that predate metadata history appear in the dashboard.
- Added explicit `No metadata` labels for mounted files discovered without saved history rows.
- Added a dashboard-style web UI for download management.
- Added a current activity panel with active download state, queue count, thumbnail, and progress.
- Added mobile history cards so the history view is usable without horizontal table scrolling.
- Added a history detail drawer with source URL, filename, UUID, downloaded time, size, and actions.
- Added history search, status/type filters, expanded sort options, and reset filters.
- Added numbered 20-item client-side history pages and an explicit history search button.
- Added `GET /youtube-dl/status` as a cookie-authenticated read-only dashboard status API.
- Added retry support for failed/error history rows.
- Added separate history-only delete and physical-file delete flows.
- Added refreshed README screenshots and an animated dashboard demo GIF.
- Added a GitHub Actions Docker workflow that validates pull requests and pushes images from release branches/tags.

### Changed

- Centralized the displayed app version as `26.0704` with an `APP_VERSION` environment override.
- Reloaded the file list after clearing saved history rows so kept files remain visible.
- Normalized history rows with stable metadata fields such as `timestamp`, `file_exists`, `file_size_bytes`, and `download_type`.
- Updated the dashboard JavaScript to keep table rows, mobile cards, and the detail drawer in sync from one history state.
- Improved responsive layout to prevent body-level horizontal overflow on mobile.
- Improved mobile history layout so card rows are shown without the desktop table.
- Compacted mobile history cards so long mounted filenames wrap cleanly and action buttons stay visible.
- Compacted the mobile history detail panel and scroll it into view after selecting a card.
- Updated cache-busting query strings for the dashboard CSS and JavaScript assets.
- Improved server-side download worker cleanup so failures do not leave the worker in a broken state.
- Fixed `run.sh` scheduler PID handling.
- Added `.dockerignore` to keep Git metadata, caches, and runtime history out of Docker build contexts.
- Updated the Dockerfile to create required runtime directories during image build.
- Updated the Dockerfile dependency install step so source-built Python packages can compile on slim ARM images without keeping build tools in the final layer.
- Reordered Dockerfile layers so Python dependency installation can be reused when only app code, docs, or screenshots change.

### Fixed

- Prevented invalid subtitle REST/API requests from being accepted without a language code.
- Fixed history clear behavior so it clears history rows without deleting downloaded files.
- Hardened file download serving by resolving files through normalized history metadata.
- Guarded dashboard JavaScript so it does not initialize on non-dashboard pages such as login.

## 25.0706 - 2025-07-06

### Added

- Added first-run Terms of Use agreement screen.
- Added subtitle download support.
- Added dynamic secret key generation for signed session cookies.
- Added copyright compliance guidance in the app flow.

### Changed

- Moved `download_history.json` to `./metadata/` for volume mount persistence.
- Updated `Auth.json` to include `TERMS_ACCEPTED` and `SECRET_KEY`.
- Improved Chrome download handling for filenames with special characters.

## 2025-06-13

### Changed

- Updated Python base version.
- Switched the download engine from `youtube-dl` to `yt-dlp`.
- Improved UI/UX and real-time progress display.
- Added optional proxy support.
- Added 2160p, 1440p, and audio-only download options.
- Added WebSocket queue updates.
- Improved HTTPS compatibility.

### Added

- Added file download and delete functionality from the UI.
- Added REST API for programmatic queueing.
- Added scheduled `yt-dlp` updates.

## Older Changes

- 2025-06-12: Kept selected options stable when clearing the URL input after submit.
- 2025-06-11: Added retry delay to handle transient network failures.
- 2023-02-19: Replaced `youtube-dl` with `yt-dlp` to resolve uploader extraction failures and improve speed.
- 2022-09-29: Added first-start package update checks.
- 2022-09-28: Cleared URL input after form submission.
- 2021-12-09: Fixed proxy settings.
- 2021-05-03: Fixed random MKV/MP4 format behavior when selecting resolution.
- 2020-11-13: Added Docker proxy environment support.
- 2020-08-12: Added MP3 audio option.
- 2020-04-07: Added audio-only support for web UI and REST calls.
- 2020-02-10: Improved HTTPS reverse-proxy compatibility.
- 2019-04-25: Added scheduled downloader update support in the Docker image.
- 2019-02-13: Rebuilt Docker image for downloader extractor errors.
- 2018-11-08: Improved YouTube short URL handling and Docker host-network app port support.
- 2018-10-06: Improved worker survival around WebSocket errors and added REST API.
- 2018-10-01: Fixed worker thread death during browser navigation and added 1440p/2160p options.
- 2018-09-28: Added selectable resolution and download result table.
