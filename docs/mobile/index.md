---
layout: guide
section: mobile
lang: en
image: /assets/popo-social-day.jpg
title: Mobile Share Setup
---

# Mobile Share Setup

[한국어](ko.html) · [Watch the Android demo](#demo)

**Review on NAS** opens a shared link in your phone’s browser. You choose what to save and tap **Add to queue**. The shortcut needs only your NAS address and works with **Trusted devices only**.

<ul class="install-list">
  <li><strong>iPhone and iPad</strong><a href="assets/Review-on-NAS.shortcut">Signed shortcut</a><a href="#iphone-and-ipad">Setup</a></li>
  <li><strong>Android</strong><a href="assets/youtube-dl-nas-browser.zip">Download ZIP</a><a href="#android">HTTP Shortcuts setup</a></li>
</ul>

Prefer to queue a link immediately? Try the [Android web app](#android-on-https) over HTTPS or [Download to NAS](#direct) with password sign-in.

<h2 id="review">Before you share</h2>

1. Open the NAS dashboard in your phone’s default browser. Sign in and accept the terms if prompted.
2. Go to **Downloads → Options → Share through your browser**. If the option is missing, [update the NAS app](../operations/#upgrade) to 26.1227 or later.
3. Check **Address for this shortcut**. Use an address your phone can reach, such as `https://nas.example.com` or `http://192.168.0.20:8080`. Keep the port if shown. Leave out `/youtube-dl`, the trailing slash and any login details.

**Asked for a one-time code?** Each browser needs its own registration, even on the same phone.

1. In a registered browser, open **Devices → Add a device**. Confirm your password and tap **Create code**. Keep that window open.
2. On the phone, use the same NAS address. Enter your ID, password and the eight-digit code. Check **Device name** and tap **Register and sign in**. The code works once within 10 minutes.

<h2 id="iphone-and-ipad">iPhone and iPad</h2>

1. In [Share through your browser](#review), select **iPhone · iPad** and tap **Copy** next to the address. If the address is only selected, copy it manually.
2. Tap **Get iPhone or iPad shortcut** or [download Review-on-NAS.shortcut](assets/Review-on-NAS.shortcut). If it downloads to Files, tap it there to open Shortcuts.
3. Paste the NAS address when asked, then tap **Add Shortcut**. This version asks just one question. If you see password or profile fields, you opened the [direct shortcut](#direct).
4. In Safari or YouTube, tap **Share → Review on NAS**. If Shortcuts kept the file name, look for **Review-on-NAS**. [Check the link in your browser](#confirm).

<details>
  <summary>Show the iPhone setup screen</summary>
  <img loading="lazy" src="../assets/examples/apple-en.webp" alt="Example NAS address and the button to get the iPhone or iPad shortcut">
</details>

If the shortcut is missing, open it in the Shortcuts editor and turn on **Details → Show in Share Sheet**. [Apple’s share sheet guide](https://support.apple.com/guide/shortcuts/apd163eb9f95/ios). You can also copy a link and run the shortcut from Shortcuts to paste it manually.

<h2 id="android">Android with HTTP Shortcuts</h2>

1. Install [HTTP Shortcuts](https://http-shortcuts.rmy.ch/). Under [Share through your browser](#review), select **Android** and tap **Get Android shortcut**. This ZIP already contains your NAS address. Keep it private.
2. In HTTP Shortcuts, open **Import / Export** from the main menu. Import the downloaded ZIP as a file without unzipping it. [Import instructions](https://http-shortcuts.rmy.ch/import-export).
3. If you used the [public ZIP](assets/youtube-dl-nas-browser.zip) or [import link](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-browser.zip), open **NAS · Browser → NAS address** and enter the address once. Use the same action later to change it.
4. In YouTube or your browser, tap **Share → HTTP Shortcuts → Review on NAS**. If **Review on NAS** appears directly, tap it. Paste the media link if prompted.

<details>
  <summary>Show the Android setup screen</summary>
  <img loading="lazy" src="../assets/examples/android-en.webp" alt="Android setup with an example NAS address and the import button">
</details>

<h2 id="confirm">Check the link and save</h2>

1. Sign in if asked. Check **Media URL** in **New Download**. You can still close the page without starting a download.
2. Choose **Video**, **Audio** or **Subtitle** and the output you want. For a playlist or channel, choose **First 10 items** or **All items** under **Options → Playlist scope**.
3. Tap **Add to queue**. Follow progress in **Activity** and find the saved file in **Files & History**.

**Empty field?** Allow JavaScript and cookies, then share again or paste the link directly. The browser keeps the link in a signed cookie until the dashboard reads it once or 10 minutes pass.

Review takes the first HTTP or HTTPS link and drops the part starting with `#`. Links with embedded login details or more than 2,048 bytes are rejected.

<h2 id="android-on-https">Android on HTTPS</h2>

To share straight to the installed web app (PWA), use an HTTPS dashboard in Chrome. For local HTTP, [use HTTP Shortcuts](#android).

1. Sign in, then use Chrome’s **More → Install and create shortcut → Install**. Some versions show **Install app** or **Add to Home screen**. [Chrome installation help](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en).
2. In the app, choose **Options → Mobile share default**. **Ask every time** opens the link for review. **Best video**, **Compatible MP4**, **1080p**, **720p**, **MP3**, **M4A** and **Opus** queue individual links immediately.
3. Tap **Share → youtube-dl NAS**. Sign in again if prompted. Playlist and channel links still require a scope.

This preference applies only to the installed app on this device. You can undo an immediate request during the short startup check. The dashboard also reports duplicates.

<h2 id="direct">Download to NAS with password sign-in</h2>

These original shortcuts save your dashboard ID and password and send requests directly to the NAS. Keep configured copies private. **Trusted devices only** blocks these requests, including requests with an API token. Use [Review on NAS](#review) to keep the restriction in place.

For either shortcut, start with `best` or choose `compatible-mp4`, `1080p`, `720p`, `audio-mp3`, `audio-m4a` or `audio-opus`.

<h3 id="android-on-local-http">Android direct sharing</h3>

1. Install [HTTP Shortcuts](https://http-shortcuts.rmy.ch/), then [import Download to NAS](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-http-shortcut.zip) or use **Import / Export** with the [direct ZIP](assets/youtube-dl-nas-http-shortcut.zip).
2. Open **youtube-dl NAS → 1. Configure NAS**. Enter your NAS address, ID, password and profile. No API token is required.
3. Tap **Share → HTTP Shortcuts → Download to NAS**. The shortcut uses the first link in the shared title or text. Paste it if prompted.

<h3 id="smart-share-v2">iPhone and iPad with Smart Share v2</h3>

1. Open [Download-to-NAS.shortcut](assets/Download-to-NAS.shortcut) in Shortcuts. Enter your NAS address without a trailing slash, ID, password and profile. Use `ask` to choose a profile each time. Tap **Add Shortcut**.
2. Tap **Share → Download to NAS**, or run it manually and paste the URL. The NAS checks the shared text. For playlists and channels, choose a scope. For supported YouTube timestamps, choose **Full video** or **From shared timestamp**.
3. Check the result for a queue position or a message that the item is already queued or saved.

<h2 id="privacy">Privacy and remote access</h2>

GitHub Pages hosts the guide and public templates. Shared links and login details go directly from your phone to your NAS. Both Apple files use `shortcuts sign --mode anyone`. Apple receives a copy of the blank template for validation when it is signed. Anyone can import it. Your NAS still requires sign-in. [Apple’s signing guide](https://support.apple.com/guide/shortcuts-mac/apd455c82f02/mac).

<h3 id="outside-your-home-network">Outside your home network</h3>

Use HTTPS where possible. Plain HTTP leaves traffic unencrypted and identifies a registered browser by cookie alone. Away from home, use a VPN such as Tailscale or an HTTPS reverse proxy. Keep the HTTP port off the public internet. Set `COOKIE_SECURE=true` only for an HTTPS-only dashboard.

<h2 id="demo">From your phone to your NAS</h2>

<video controls playsinline preload="none" poster="assets/android-share-demo-poster.jpg" width="360" height="640" style="display: block; width: 100%; max-width: 360px; height: auto; aspect-ratio: 9 / 16;" aria-label="25-second Android sharing demonstration with English captions">
  <source src="assets/android-share-demo.mp4" type="video/mp4">
  <a href="assets/android-share-demo.mp4">Watch or download the MP4 demo</a>.
</video>

[Download MP4 (8.4 MB)](assets/android-share-demo.mp4) · [GIF (2.6 MB)](assets/android-share-demo.gif)

This 25-second silent Galaxy Z Flip demo with English captions shows the original **Download to NAS** HTTP Shortcut on `26.0922`. It follows a YouTube link through download, timestamp and playback in the mobile browser. Setup was complete before filming. Waiting and navigation are shortened and personal details are hidden.

Cropped excerpts from [Big Buck Bunny, Blender Foundation](https://peach.blender.org/about/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
(c) copyright 2008, Blender Foundation / [www.bigbuckbunny.org](https://www.bigbuckbunny.org/).
Only download material you have permission to save.
