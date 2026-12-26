---
layout: guide
section: api
lang: en
image: /assets/popo-social-day.jpg
title: File naming and download options
---

# File naming and download options

[All guides](../) · [Dashboard](../dashboard/) · [한국어 사용법](../dashboard/ko.html)

From 26.1227 you can choose a filename for each job. In the dashboard,
open **Options → File naming → Custom pattern**, add fields and check the
sample name. For automation, send JSON to the same NAS you already use.

## Start with a filename

Use the existing authentication for `POST /youtube-dl/rest` or
`POST /youtube-dl/api/v1/downloads`. Replace the example with a direct link
you have permission to save. The following request uses an environment
variable for the API token so you can keep it out of your script.

```sh
curl --fail-with-body "$NAS_URL/youtube-dl/rest" \
  -H "Authorization: Bearer $YDLNAS_API_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{
    "url": "https://example.org/lesson.mp4",
    "resolution": "best",
    "filename_template": "%(upload_date>%Y-%m-%d)s - %(channel)s - %(title)s"
  }'
```

With a publication date, channel and title, the result might be
`2026-12-27 - Harbor School - Lesson one__Test_p001.mp4`. The NAS owns the
directory, adds a source ID for matching saved files and chooses the extension
after conversion. Clips also carry a start marker. Missing or very long
metadata can change the preview. The app shortens long fields to fit.

Keep an existing `filename_style` or plain `filename_title` if you prefer.
Choose one naming method per job. An existing match still counts as a
duplicate, so a new naming pattern alone will never rename a saved file.
For a single download over MCP, `enqueue_download` also accepts
`filename_template`. Collection batch naming stays the same.

## Use selected yt-dlp options

For clients that already use `-o`, the equivalent JSON can include a rate
limit. Send an array of strings in the body. Omit `filename_template` when
using `-o` or `--output`.

```json
{
  "url": "https://example.org/lesson.mp4",
  "resolution": "best",
  "yt_dlp_args": [
    "-o", "%(upload_date>%Y-%m-%d)s - %(channel)s - %(title)s.%(ext)s",
    "--limit-rate", "4M"
  ]
}
```

| Flag | Accepted value |
| --- | --- |
| `-o`, `--output` | A filename pattern from the table below |
| `-r`, `--limit-rate` | 64K through 1G, in bytes per second. K, M and G use powers of 1024 |
| `-N`, `--concurrent-fragments` | 1 to 8 for segmented downloads |
| `-R`, `--retries`, `--fragment-retries` | 0 to 10 |
| `--audio-quality` | 0 to 10 or 64K through 320K, for audio profiles only |
| `--embed-metadata` | No value. Available for video and audio |
| `--embed-chapters`, `--no-embed-chapters` | Choose one for video or audio |
| `--mtime`, `--no-mtime` | Choose one to keep or skip the source timestamp |

Each option may appear once, with a separate value or `--flag=value`.
Use up to 20 array entries. Some options only take effect for specific media
formats or sources. The server reconstructs supported options individually.
Commands, config files, arbitrary yt-dlp flags, paths and shell strings are
outside this API. The server returns HTTP 400 for invalid patterns
(`invalid_filename_template`) and unsupported flags (`invalid_yt_dlp_args`).

## Pattern fields

| Information | Tokens |
| --- | --- |
| Video | `%(title)s`, `%(channel)s`, `%(uploader)s` |
| Date | `%(upload_date)s` or `%(upload_date>%Y-%m-%d)s` |
| Playlist | `%(playlist_title)s`, `%(playlist_index)s`, `%(playlist_index)02d`, `%(playlist_index)03d`, `%(playlist_index)04d` |
| Music | `%(artist)s`, `%(album)s` |
| Dimensions | `%(width)s`, `%(height)s` |

Use up to eight fields and at most 160 UTF-8 bytes, including up to 80 bytes
of literal text. The ending `.%(ext)s` is optional. Do not use a directory,
a leading dot, hyphen or tilde, two consecutive dots or reserved filename
characters. Omit the extension when using a fixed name such as `Week 3`.

## Check your server

Read `download_options` in the authenticated response from
`GET /youtube-dl/api/v1/capabilities` to discover fields, aliases, ranges and
the required suffix. `yt_dlp_args` is available on the download endpoints.
The MCP tool supports the template field only.

**Trusted devices only** pauses direct credentials, API tokens and MCP.
Use [Review on NAS](../mobile/) with a registered browser for phone sharing,
or keep password sign-in enabled if your automations need direct API access.
