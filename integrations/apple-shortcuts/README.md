# Apple Shortcuts for iPhone and iPad

[Mobile guide](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/#iphone-and-ipad) · [한국어 설치 안내](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/ko.html#iphone-and-ipad)

- [**Review on NAS**](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/Review-on-NAS.shortcut) opens the dashboard in your default browser and asks you to confirm each download. It works with **Trusted devices only**.
- [**Download to NAS**](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/Download-to-NAS.shortcut) sends the request directly with your saved ID and password. It requires **Password sign-in**.

## Review on NAS

1. Sign in to your NAS in the phone’s default browser. Open **Downloads → Options → Share through your browser**. Select **iPhone · iPad** and tap **Copy** next to **Address for this shortcut**.
2. Tap **Get iPhone or iPad shortcut** or [download the signed file](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/Review-on-NAS.shortcut). Open it in Shortcuts from Files. Paste the address, for example `https://nas.example.com`. Include the port if needed. Omit any path, login details and trailing slash. Tap **Add Shortcut**.
3. In Safari or YouTube, tap **Share → Review on NAS**. To paste a link instead, run the shortcut in Shortcuts without input.
4. Sign in if asked. If registration is required, use **Devices → Add a device** in a registered browser. Confirm your password and tap **Create code**. On the phone, enter your credentials and the eight-digit code within 10 minutes, check the device name and tap **Register and sign in**.
5. Check **Media URL**, choose the output and tap **Add to queue**. A playlist or channel also needs a **Playlist scope**.

Requires youtube-dl-nas 26.1227 or later, JavaScript and cookies. If the action is missing from Share, check [Show in Share Sheet](https://support.apple.com/guide/shortcuts/apd163eb9f95/ios).

The shortcut opens `/youtube-dl/review#…` with URL-encoded input. The browser clears the fragment and posts the first HTTP or HTTPS link to the same NAS, dropping the link’s own fragment. The dashboard reads the signed cookie once, within 10 minutes. Share again if it expires. Avoid sensitive text, embedded credentials and links over 2,048 bytes. The shortcut stores only the NAS address for setup. It never calls the queue API.

## Download to NAS (Smart Share v2)

1. Open [the direct shortcut](https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/assets/Download-to-NAS.shortcut) in Shortcuts. Enter the NAS base URL without a trailing slash, dashboard ID, password and default profile. Tap **Add Shortcut**. No action editing is needed.
2. Use `best`, `compatible-mp4`, `1080p`, `720p`, `audio-mp3`, `audio-m4a` or `audio-opus`. Use `ask` for a profile menu each time.
3. Tap **Share → Download to NAS** or run the shortcut manually and paste a URL. It sends the shared text to `/youtube-dl/share/context` on your NAS. Choose **First 10 items** or **All items** for a playlist or channel. For supported YouTube timestamp links, choose **Full video** or **From shared timestamp**.
4. The shortcut submits your choices to `/youtube-dl/rest`. Check the result for the queue position or a duplicate message.

Keep configured shortcuts private. The direct version saves your password in the shortcut. Use HTTPS. **Trusted devices only** blocks both API calls even if your browser is registered.

For a single video, the direct shortcut sends a JSON request like this to the queue endpoint.

```json
{
  "url": "https://example.org/video",
  "resolution": "best",
  "playlist_mode": "single",
  "section_mode": "full",
  "id": "YOUR_ID",
  "pw": "YOUR_PASSWORD",
  "client": "ios-shortcut",
  "client_version": "2.1"
}
```

## Build and verify

[build_shortcut.py](build_shortcut.py) generates both editable property lists. From the repository root, run these read-only checks. They compare the generated source to [Review-on-NAS.plist](Review-on-NAS.plist) and [Download-to-NAS.plist](Download-to-NAS.plist).

```sh
python3 integrations/apple-shortcuts/build_shortcut.py --browser --check
python3 integrations/apple-shortcuts/build_shortcut.py --check
```

Omit `--check` to regenerate the selected plist locally. Signing is a separate step on macOS. The builder runs `shortcuts sign --mode anyone` and copies the signed file to `docs/mobile/assets/`. Anyone can import the file. Apple receives a copy for validation during signing. Sign only the blank templates with placeholder values. [Apple’s signing documentation](https://support.apple.com/guide/shortcuts-mac/apd455c82f02/mac).

```sh
python3 integrations/apple-shortcuts/build_shortcut.py --browser --sign
python3 integrations/apple-shortcuts/build_shortcut.py --sign
```

Run `python3 -m pytest tests/test_apple_shortcut.py tests/test_mobile_review.py` in the project test environment. These tests check template structure, matching distribution copies and the browser handoff. Test the share sheet on an iPhone or iPad after changing actions.
