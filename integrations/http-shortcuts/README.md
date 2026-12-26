# Android HTTP Shortcuts

[Mobile guide](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/#android) · [한국어 설치 안내](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/ko.html#android)

Install [HTTP Shortcuts](https://http-shortcuts.rmy.ch/), then choose a template. Both support HTTPS and local HTTP. Use HTTPS whenever possible.

- [**Review on NAS**](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/youtube-dl-nas-browser.zip) opens your browser. It works with **Trusted devices only** and needs just the NAS address.
- [**Download to NAS**](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/youtube-dl-nas-http-shortcut.zip) sends the link directly with your saved ID and password. It requires **Password sign-in**.

## Review on NAS

1. On your phone, sign in to youtube-dl-nas 26.1227 or later. Open **Downloads → Options → Share through your browser**, choose **Android** and tap **Get Android shortcut**. Keep this ZIP private. It includes the address of the NAS you opened, with no password or token.
2. In HTTP Shortcuts, open **Import / Export** from the main menu and import the ZIP as a file. Leave it compressed. [HTTP Shortcuts import guide](https://http-shortcuts.rmy.ch/import-export).
3. If you used [the public ZIP](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/youtube-dl-nas-browser.zip) or [direct import link](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-browser.zip), run **NAS · Browser → NAS address** once. Paste **Address for this shortcut**, for example `https://nas.example.com` or `http://192.168.0.20:8080`. Omit login details and paths. Run the same action to change the address.
4. From YouTube or a browser, tap **Share → HTTP Shortcuts → Review on NAS**. If Android offers the shortcut directly, select it. Paste the link if prompted.
5. Sign in if asked. To register the browser, open **Devices → Add a device** in a registered browser. Confirm your password and tap **Create code**. On the phone, enter your credentials and the eight-digit code within 10 minutes, check the device name and tap **Register and sign in**.
6. Check **Media URL**, choose an output and tap **Add to queue**. A playlist or channel also needs a **Playlist scope**.

The actions in [review.json](review.json) extract the first HTTP or HTTPS link, open `/youtube-dl/review#…` in the browser and cancel the template’s placeholder request. The browser removes the fragment from the address bar and posts the link to your NAS for review. The link’s own fragment is dropped. Avoid embedded logins and URLs over 2,048 bytes. Allow JavaScript and cookies. The dashboard reads the link once, within 10 minutes. Share again if it expires.

## Download to NAS

1. [Import the direct shortcut](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-http-shortcut.zip) or use **Import / Export** with [the direct ZIP](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/youtube-dl-nas-http-shortcut.zip).
2. Run **youtube-dl NAS → 1. Configure NAS**. Enter your NAS address, dashboard ID, password and default profile. Choose `best`, `compatible-mp4`, `1080p`, `720p`, `audio-mp3`, `audio-m4a` or `audio-opus`.
3. Tap **Share → HTTP Shortcuts → Download to NAS**. Check the dashboard for progress.

[shortcuts.json](shortcuts.json) uses the first HTTP or HTTPS URL in the share title or text and prompts for a URL if needed. Incomplete setup stops before a request is sent. HTTP Shortcuts saves your settings, including the password, and posts to `/youtube-dl/rest`. No API token is required. **Trusted devices only** blocks direct requests even from a phone with a registered browser.

## Build and verify

From the repository root, rebuild the public review ZIP with the standard Python library. [mobile_share.py](../../mobile_share.py) leaves the address blank in both public copies. The authenticated dashboard fills in the address only when the user downloads a ZIP from their NAS.

```sh
python3 mobile_share.py
```

To rebuild the original direct ZIP after changing `shortcuts.json`, run these commands from the repository root.

```sh
python3 -m zipfile -c integrations/http-shortcuts/youtube-dl-nas-http-shortcut.zip integrations/http-shortcuts/shortcuts.json
cp integrations/http-shortcuts/youtube-dl-nas-http-shortcut.zip docs/mobile/assets/
```

Each ZIP must contain one file named `shortcuts.json`. Run `python3 -m pytest tests/test_http_shortcut.py tests/test_mobile_review.py` in the project test environment. These tests check the packaged sources, browser handoff and NAS-specific ZIP. Test the share menu on Android after changing actions.
