---
layout: guide
section: dashboard
lang: en
image: /assets/popo-social-day.jpg
title: Dashboard Guide
---

# Dashboard Guide

[한국어](ko.html) · youtube-dl NAS `26.1227`

Sign in with your usual ID and password. Open **Downloads** to save media on
the NAS or play a file you already have. On a phone, the tabs sit at the
bottom of the screen.

[Add several links](#add-multiple-links) · [Register a phone](#trusted-devices) ·
[Share from a phone](#share-from-a-phone) · [Resume playback](#preview-and-resume)

## New Download

1. Choose **Video**, **Audio**, or **Subtitle**. Select the quality or format
   and, for subtitles, the language.
2. Paste a link into **Media URL**. Open **Options** if you want to change
   the filename or **Save thumbnail** as a JPG beside a video or audio file.
3. Select **Add to queue**. Follow the transfer in **Activity**.

The browser remembers the last profile successfully queued from this form.
While the page is open, switching between video, audio, and subtitles keeps
your choice for each. The default is **Best**. Choose **Compatible MP4** for
a player that needs H.264 video and AAC audio. If the source lacks that
combination, the request fails without transcoding.

**Playlist scope** appears for a playlist or channel. Choose **First 10 items**
or **All items**. A video link with a playlist attached defaults to **Current
video only**. Each saved item gets its own row in **Files & History**.

## Add multiple links

1. Paste several links straight into **Media URL** or select **Multiple**
   beside it. You can paste notes with links separated by spaces or line
   breaks. Include `https://` or `http://` on each link.
2. Review up to **20 distinct links**. The app counts repeated, invalid,
   and skipped playlist or channel links. Expand **Source links** to edit
   the text. Split a longer list into smaller groups.
3. Uncheck anything you want to skip. Choose one **Format** for all selected
   items, then select **Add to queue**. The review itself sends no download
   requests.

Each link goes to the queue separately. **Stop after this link** lets the
current request finish and leaves earlier requests in the queue. If a
request fails or you stop, the button shows how many links remain.
Select **Review remaining (2)**, for example, to edit those two links
before closing the window. After a lost connection,
check **Activity** for a request the NAS may already have accepted.

A video with a playlist attached contributes only that video. Submit a
whole playlist or channel separately under **New Download**. To organize
a set by topic or publication date, use [Collections](#collections-and-ai-connect).

## File naming

In **Options → File naming**, choose **Original title**, **Channel + title**,
or **Request date + title**. The request date follows the NAS time zone
and stays the same on retry. For a single link, **Custom title (optional)**
replaces the title portion. A list of links keeps each item's own title.

To build your own filename, choose **Custom pattern**.

1. Enter an optional prefix such as `Travel` and choose a separator.
2. In **Field order**, remove fields with × or move them with the arrows.
   Use **Add a field** to include the channel, upload date, playlist,
   track number, or video height. Keep at least one field.
3. Check **Example filename**. With an underscore, **Date (YYYY-MM-DD)**
   and **Title**, the example starts with `Travel_2026-12-25_Harbor walk`.
   This date comes from the source. Actual names depend on the available
   metadata. The NAS adds the source, media ID, and extension automatically.

<details>
  <summary>Show the custom filename example</summary>
  <img loading="lazy" src="../assets/examples/pattern-en.webp" alt="The prefix Travel followed by the date and title separated by underscores">
</details>

**Reset** restores the initial pattern. The prefix and separators share
80 UTF-8 bytes, and the complete pattern can use up to 160 bytes. If a
warning appears, shorten the prefix or remove a field. A single custom
title has a separate limit of 80 characters and 160 UTF-8 bytes. Leave
out paths and reserved filename characters.

Set the pattern before opening **Multiple** to apply it to the whole list.
Existing files keep their names and the NAS still checks for duplicates.
Collection batches keep their usual naming rules. For automation, see
[File naming and download options](../api/).

## Trusted devices

**Password sign-in** remains the default after an update. To restrict
sign-in, register a **browser profile** at your usual NAS address. Safari
and Chrome on one phone each need a registration. You still use the
account ID and password. The app does not identify a physical handset by
its serial number.

**Before switching on Trusted devices only**, check how you share links.
Other signed-in sessions will end. Direct Android and Apple shortcuts
that call the REST API, bearer tokens, and MCP clients will stop working.
You can still inspect and revoke existing connections in **AI Connect**.
To keep sharing from a phone, use [Review on NAS](#share-from-a-phone)
in a registered browser.

### Register the first browser

1. In a regular browser window, open the NAS using the HTTPS address you
   intend to keep. Allow cookies and site data.
2. Sign in and open **Devices** in the header. Give the browser a name
   you will recognize, such as `My iPhone · Safari`.
3. Confirm your password and select **Register and restrict sign-in**.
   Check that **Trusted devices only** and **This browser** appear.

<details>
  <summary>Show the registration screen</summary>
  <img loading="lazy" src="../assets/examples/device-en.webp" alt="Register a named browser and confirm the password in Devices">
</details>

On HTTPS, the browser keeps a registration cookie and a browser key that
it uses at sign-in. On an ordinary HTTP LAN address, **Cookie only**
identifies the browser and HTTP leaves your password unencrypted. Use the
same scheme, host, and port on your devices. Once a browser key has been
registered, new registrations also require a key.

### Add another phone or computer

1. In a registered browser, open **Devices → Add a device**, confirm the
   password and select **Create code**. Keep this window open.
2. On the new device, open the same NAS address in the browser you will
   use. Enter the ID, password, eight-digit **One-time code**, and a
   device name. Select **Register and sign in**.
3. Check **Registered browsers** on the first device. You can register up
   to 20 browsers. Keep a second one available for recovery.

A code works once within 10 minutes. Closing the window hides the code
without canceling it. Select **Cancel code** before generating a replacement.
Signing out keeps the registration. Clearing cookies or site data, losing
the key, or changing browser profiles may require a new code.

### Remove a browser or recover access

- **Lost a phone?** In another registered browser, open **Devices**, find
  its name, select **Remove device**, and confirm your password. This ends
  that browser's access and cancels any unused code. You can also **Rename**
  a browser here.
- **Lost a browser key?** Try the original browser profile and address.
  If prompted, select **Register with a new code** and get a code from
  a second registered browser.
- **Want password sign-in again?** Choose **Switch back to password sign-in**,
  enter the password, then select **Remove devices and switch back**.
  This removes registrations and codes and ends the other sessions.
  Existing, still-valid shortcuts, API tokens, and MCP connections can
  work again. Revoke any unwanted connections first.

If you have lost **all** registered browsers, the NAS administrator can
run the following command on the NAS. Substitute the actual running
container name for `youtube-dl-nas`. This clears registrations, invitations,
and all dashboard sessions and restores password sign-in. Your password,
media, queue and history stay in place. Previously valid integrations can
connect again.

```shell
docker exec youtube-dl-nas python trusted_devices.py reset
```

Sign in again and register your browsers. If the container will not start,
see [Trusted device recovery](../operations/#trusted-device-recovery).

## Share from a phone

For a link you want to check before saving, open **Downloads → Options →
Share through your browser** on the phone. **Review on NAS** opens a
prefilled form in the browser and requires no password in the shortcut.

- Choose **iPhone · iPad**, copy **Address for this shortcut**, and install
  the [signed Review on NAS shortcut](../mobile/assets/Review-on-NAS.shortcut).
  Paste the address when asked. Register your default browser if access
  is restricted.
- Choose **Android** and **Get Android shortcut**. Import the
  ZIP into HTTP Shortcuts. Keep the ZIP private because it includes your
  NAS address.

Share a link to **Review on NAS**. Sign in if asked, check the format
and select **Add to queue**. If the browser asks for a code, register
the browser that opened the link.

An installed Android PWA uses **Options → Mobile share default**. Choose
**Ask every time** to review links. Other profiles queue individual links
immediately after sign-in. The installed app may need its own registration.
See [Mobile Share Setup](../mobile/) for installation and direct API shortcuts.

On a computer, drag **Send to youtube-dl-nas** from **Options** onto the
bookmarks bar. Click it on a media page to review the URL in your signed-in
browser. The bookmark contains no password.

## Download progress

**Activity** shows the title, channel, thumbnail and transfer phase. **Up next**
lists waiting jobs in order. During the initial check, use × to undo a
request without a canceled history row. The NAS checks metadata and
existing files during a three-second grace period. Once both the checks
and the grace period finish, transfer starts automatically. The square
**Stop** button retains compatible partial data for retry.

If the media already exists, **Already on NAS** offers preview, download,
and details for a minute. If the source cannot provide metadata, the NAS
can still attempt the download.

Popo walks toward the lighthouse as video and audio arrive. The readout
combines both tracks when possible and shows transferred bytes, speed and
ETA when available. The ≈ symbol marks an estimate. A striped bar means
there is no reliable overall percentage. **Sizes for the current file**
means the counts cover only the current track. Progress stays below 100%
until merging, saving, and the history update finish.

**Animation** pauses Popo while the transfer continues. Reduced motion
keeps Popo still. Every banner uses the same courier, including your photos.

### Check space and recover a transfer

Select the free-space indicator in **Activity** for used and total space
on the download volume. By default, a warning appears at 10 GiB free or
less. At 2 GiB or less, the NAS pauses new queue additions. Free space on
that volume before trying again.

The metadata volume holds the queue. On restart, the interrupted job
returns first, followed by waiting jobs marked **Restored after restart**.
Resuming a partial transfer depends on the source.

Open a failed item's details for **Retry with another profile** or **Open
cookies settings** when applicable. **Copy safe diagnostics** includes
versions, failure category, profile and storage status. It excludes source
URLs, titles, filenames, paths, cookies, and raw logs.

For a source you are authorized to access, **Options → yt-dlp cookies**
accepts a Netscape cookies file up to 1 MiB. Treat it like a password.
The app stores it in the private metadata volume, where you can replace
or remove it through **Options**. A file mounted with `YTDLP_COOKIES_FILE`
takes precedence and is read-only in the dashboard.

## Files and history

In **Files & History**, choose **Files** to filter by title, channel,
filename, path or metadata state as you type. Switch between **List** and
**Grid**, sort by title or quality, or filter by status and media type.
On a phone, open **Filters**. Each page shows up to 20 items.

Select a title for details or the chart button for **Library overview**.
The overview includes storage totals, recent downloads, a 14-day chart,
file types, and recorded failures. Select a type or failure group to filter
the library. Mounted files count toward storage totals.

**Download File** saves a copy to your device. Under **More actions**,
**Delete History** removes one record, while **Delete File** removes the
physical file and its thumbnail sidecar. **Clear Rows** keeps files and
collections. Files still in `/downfolder` can reappear as **Mounted**
with **No metadata** and their modification date. The app cannot recover
their original URL from the file alone.

### Preview and resume

Select **Preview** on a video or audio file. Jump back or forward 10 seconds
or choose **Playback speed** from 0.5× to 2×. If the browser cannot play
the file, use **Download File** and try another player.

**Remember playback positions in this browser** is off by default. Enable
it to resume up to 50 recent files for this account in this browser.
Positions in the first or last five seconds are skipped. **Start over**
goes back to the beginning. Turning the option off clears those saved
positions. Each entry contains only a file identifier, its size and the
playback time.

The dashboard reloads history from the NAS. It keeps the view, sort and
filters in browser storage and removes recognized older copies of the
library and saved search text on the next visit to **Downloads**. It no
longer writes media URLs or search terms to local storage. A link shared
for review can use a temporary cookie for up to ten minutes.

## Search subtitle content

1. In **Files & History**, change **Files** to **Subtitles**.
2. Enter a word or phrase and press **Search** or Enter. Results show
   excerpts and timestamps from saved SRT, VTT, ASS and SSA files.
3. Select a time to start there, even if the player has a saved position.
   This requires one matching media file. Use **Read transcript** for context
   or **Related files** in the details panel to check the pairing.
4. Return to **Files** for normal sorting and file actions.

The NAS searches literal text locally without regard to case. Download
subtitles first or place a matching sidecar beside the media, such as
`lesson.mp4` and `lesson.en.srt`. A similar title alone cannot establish
the link. Check the reported coverage and follow additional pages.
Files over 2 MiB, symbolic links, unreadable files and unsupported encodings
are skipped. Use UTF-8 or UTF-16 with a byte order mark.

### Subtitle QA

Open **More actions → Subtitle QA**, paste the verified **Reference transcript**,
and optionally add comma- or line-separated **Keywords**. Select **Analyze**
for character accuracy, character and word error rates, edit counts, and
keyword preservation. The analyzer processes the text on the NAS.

## Collections and AI Connect

In **Collections → Collect URLs**, enter a name and purpose and paste one
direct link per line. You can set publication dates. The default limit is
25 candidates. **Preview candidates** checks dates, existing files, and
queued jobs before creating a folder or starting transfers. Items outside
the range are unavailable. Select items with unknown dates explicitly.

Choose a suggested collection or create a new one and select **Approve
and collect** within 30 minutes. Existing files are linked and matching
jobs join the collection. Repeating the same approval returns the same
batch. Use **Details → Manage in Downloads** for file actions. Editing
the collection leaves its folder in place. **Remove collection** keeps
its files and approved downloads.

In **AI Connect**, choose **Search and read only** to let a client search
the whole library or one collection. Only subtitles included in that
collection are in scope. The client can receive filenames, metadata and
subtitle text. Choose **Search and queue downloads** only for a client
that should submit jobs. Save the token when shown, keep it out of chat
and use **Revoke** to end access. Approved jobs continue.

**Trusted devices only** pauses external connections and token creation.
See [MCP setup](../mcp/) for client instructions and permission details.

## Change the banner

Use the numbered buttons for **1 Little harbor**, **2 Forest station**,
**3 Rooftop cinema** or **4 Moon base**. Your choice applies across all
three tabs. For your own picture, select the camera, then **Choose photo**.
Pick a JPEG, PNG, WebP or AVIF up to 20 MB. Drag or use the slider to
adjust the crop and select **Save changes**.

The browser keeps your photo and crop for this account. Selecting a
numbered scene replaces the saved photo. Clearing site data restores the
default harbor and can also remove your device registration.

Use **Theme** for **Use system setting**, **Light**, or **Dark**. At night,
lights come on in the harbor and along Popo's pier. Choose English, Korean,
Simplified Chinese, or Polish before sign-in or in the dashboard header.
The app remembers your choice.

## Update the container

Let active transfers finish and keep the existing download and metadata
mounts. With the supplied Compose file, run these commands in its directory.

```shell
docker compose pull youtube-dl-nas
docker compose up -d --no-deps youtube-dl-nas
```

The `latest` and `26.1227` images support `linux/amd64` and `linux/arm64`.
Existing media, dates, and collections require no manual migration.
