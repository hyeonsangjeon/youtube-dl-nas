---
layout: guide
section: mobile
lang: ko
image: /assets/popo-social-day.jpg
title: 모바일 공유 설정
---

# 모바일 공유 설정

[English](./) · [Android 시연 영상](#demo)

**Review on NAS**로 링크를 공유하면 휴대폰 브라우저에서 다운로드 화면이 열립니다. 링크와 화질을 확인하고 **대기열에 추가**를 눌러야 다운로드가 시작됩니다. 단축어에는 NAS 주소만 입력하면 됩니다. **등록한 기기만 허용**을 켜도 쓸 수 있습니다.

<ul class="install-list">
  <li><strong>iPhone · iPad</strong><a href="assets/Review-on-NAS.shortcut">서명된 단축어 받기</a><a href="#iphone-and-ipad">설치 방법</a></li>
  <li><strong>Android</strong><a href="assets/youtube-dl-nas-browser.zip">ZIP 받기</a><a href="#android">HTTP Shortcuts 설정</a></li>
</ul>

공유하는 즉시 대기열에 넣고 싶다면 HTTPS에서 [Android 웹 앱](#android-on-https)을 쓰세요. 기본 로그인을 쓴다면 기존 [Download to NAS](#direct)도 가능합니다.

<h2 id="review">먼저 NAS 주소 확인하기</h2>

1. 휴대폰의 기본 브라우저에서 NAS 대시보드를 엽니다. 로그인하고 이용약관이 나오면 동의합니다.
2. **다운로드 → 옵션 → 휴대폰 브라우저로 공유하기**를 엽니다. 이 메뉴가 없으면 [NAS 앱을 26.1227 이상으로 업데이트](../operations/#upgrade)하세요.
3. **단축어에 쓸 주소**를 확인합니다. 휴대폰에서 접속할 수 있는 `https://nas.example.com` 또는 `http://192.168.0.20:8080` 같은 주소입니다. 포트 번호가 있으면 포함하고 `/youtube-dl`과 끝의 `/`, 로그인 정보는 넣지 않습니다.

**일회용 코드를 묻나요?** 같은 휴대폰에서도 브라우저마다 한 번씩 등록해야 합니다.

1. 등록한 브라우저에서 **기기 관리 → 기기 추가**를 누릅니다. 비밀번호를 입력한 뒤 **코드 만들기**를 누르고 창을 열어 둡니다.
2. 휴대폰에서 같은 NAS 주소를 열고 아이디, 비밀번호, 숫자 8자리를 입력합니다. **기기 이름**을 확인하고 **등록하고 로그인**을 누릅니다. 코드는 10분 안에 한 번만 쓸 수 있습니다.

<h2 id="iphone-and-ipad">iPhone과 iPad</h2>

1. [휴대폰 브라우저로 공유하기](#review)에서 **iPhone · iPad**를 고르고 주소 옆의 **복사**를 누릅니다. 주소가 선택만 됐다면 직접 복사하세요.
2. **iPhone · iPad 단축어 받기**를 누르거나 [Review-on-NAS.shortcut](assets/Review-on-NAS.shortcut)을 받습니다. 파일 앱에 저장됐다면 해당 파일을 눌러 단축어 앱에서 엽니다.
3. 복사한 NAS 주소를 붙여 넣고 **단축어 추가**를 누릅니다. 이 단축어는 주소만 묻습니다. 비밀번호나 기본 프로필도 물으면 [직접 전송용 단축어](#direct)를 연 것입니다.
4. Safari나 YouTube에서 **공유 → Review on NAS**를 누릅니다. 파일명으로 설치됐다면 **Review-on-NAS**를 찾으세요. [브라우저에서 링크를 확인하고 저장](#confirm)합니다.

<details>
  <summary>iPhone 설정 화면 보기</summary>
  <img loading="lazy" src="../assets/examples/apple-ko.webp" alt="예시 NAS 주소와 iPhone · iPad 단축어 받기 버튼">
</details>

공유 목록에 보이지 않으면 단축어 앱에서 해당 단축어의 편집 화면을 열고 **세부사항 → 공유 시트에서 보기**를 켜세요. [Apple 공유 시트 안내](https://support.apple.com/ko-kr/guide/shortcuts/apd163eb9f95/ios). 링크를 복사하고 단축어 앱에서 직접 실행해 붙여 넣어도 됩니다.

<h2 id="android">Android에서 HTTP Shortcuts로 공유하기</h2>

1. [HTTP Shortcuts](https://http-shortcuts.rmy.ch/)를 설치합니다. [휴대폰 브라우저로 공유하기](#review)에서 **Android**를 고르고 **Android 단축어 받기**를 누릅니다. 이 ZIP에는 내 NAS 주소가 들어 있으니 다른 사람에게 보내지 마세요.
2. HTTP Shortcuts 앱의 메인 메뉴에서 **Import / Export**를 엽니다. 파일에서 가져오기를 선택하고, 압축을 풀지 말고 내려받은 ZIP을 그대로 고릅니다. [가져오기 안내](https://http-shortcuts.rmy.ch/import-export).
3. 이 페이지의 [공개 ZIP](assets/youtube-dl-nas-browser.zip)이나 [바로 가져오기](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-browser.zip)를 썼다면 **NAS · Browser → NAS address**에서 NAS 주소를 한 번 입력하세요. 나중에 주소를 바꿀 때도 이 메뉴를 씁니다.
4. YouTube나 브라우저에서 **공유 → HTTP Shortcuts → Review on NAS**를 누릅니다. 공유 목록에 **Review on NAS**가 바로 보이면 그 항목을 누르세요. 입력창이 뜨면 미디어 링크를 붙여 넣습니다.

<details>
  <summary>Android 설정 화면 보기</summary>
  <img loading="lazy" src="../assets/examples/android-ko.webp" alt="내 NAS 주소가 자동으로 포함되는 Android 단축어 받기 화면">
</details>

<h2 id="confirm">브라우저에서 링크 확인하고 저장하기</h2>

1. 로그인 화면이 나오면 로그인합니다. **새 다운로드**의 **미디어 링크**를 확인합니다. 이때 화면을 닫으면 다운로드가 시작되지 않습니다.
2. **동영상**, **오디오**, **자막** 중에서 고르고 원하는 형식을 정합니다. 재생목록이나 채널이라면 **옵션 → 재생목록 범위**에서 **처음 10개** 또는 **전체 항목**을 고릅니다.
3. **대기열에 추가**를 누릅니다. 진행률은 **현재 작업**에서, 저장된 파일은 **파일 및 기록**에서 확인합니다.

**입력칸이 비어 있나요?** 브라우저에서 JavaScript와 쿠키를 허용한 뒤 다시 공유하거나 링크를 직접 붙여 넣으세요. 브라우저는 서명된 쿠키에 링크를 보관합니다. 대시보드가 한 번 읽거나 10분이 지나면 쿠키가 사라집니다.

HTTP 또는 HTTPS 링크 중 첫 번째만 가져옵니다. 링크에 `#`이 있으면 그 앞부분만 사용합니다. 로그인 정보가 들어 있거나 2,048바이트를 넘는 링크는 사용할 수 없습니다.

<h2 id="android-on-https">Android에서 HTTPS 웹 앱 사용하기</h2>

HTTPS로 접속할 수 있다면 Chrome에서 대시보드를 웹 앱(PWA)으로 설치해 바로 공유할 수 있습니다. 로컬 HTTP 주소라면 [HTTP Shortcuts](#android)를 쓰세요.

1. Chrome에서 대시보드에 로그인한 뒤 **더보기 → 설치 및 바로가기 만들기 → 설치**를 누릅니다. 버전에 따라 **앱 설치** 또는 **홈 화면에 추가**로 보일 수 있습니다. [Chrome 설치 안내](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=ko).
2. 설치한 앱에서 **옵션 → 모바일 공유 기본값**을 고릅니다. **항상 물어보기**는 링크를 확인할 수 있게 입력창을 엽니다. **최고 화질 영상**, **호환 MP4**, **1080p**, **720p**, **MP3**, **M4A**, **Opus**는 개별 링크를 곧바로 대기열에 넣습니다.
3. **공유 → youtube-dl NAS**를 누릅니다. 로그인 화면이 나오면 다시 로그인하세요. 재생목록과 채널은 범위를 직접 선택합니다.

이 설정은 이 기기에 설치한 웹 앱에만 적용됩니다. 바로 보낸 요청도 시작 전 점검 중에 잠시 취소할 수 있습니다. 중복된 요청은 대시보드에서 알려 줍니다.

<h2 id="direct">기본 로그인에서 Download to NAS 사용하기</h2>

기존 단축어는 대시보드 아이디와 비밀번호를 저장해 NAS로 직접 요청합니다. 설정을 마친 단축어는 다른 사람과 공유하지 마세요. **등록한 기기만 허용**을 켜면 API 토큰을 사용해도 직접 전송은 차단됩니다. 제한을 유지하면서 공유하려면 [Review on NAS](#review)를 쓰세요.

기본 프로필은 `best`로 시작해 보세요. `compatible-mp4`, `1080p`, `720p`, `audio-mp3`, `audio-m4a`, `audio-opus`도 고를 수 있습니다.

<h3 id="android-on-local-http">Android에서 직접 전송하기</h3>

1. [HTTP Shortcuts](https://http-shortcuts.rmy.ch/)를 설치하고 [Download to NAS 가져오기](https://http-shortcuts.rmy.ch/import?url=https%3A%2F%2Fhyeonsangjeon.github.io%2Fyoutube-dl-nas%2Fmobile%2Fassets%2Fyoutube-dl-nas-http-shortcut.zip)를 누릅니다. 또는 [직접 전송용 ZIP](assets/youtube-dl-nas-http-shortcut.zip)을 받아 **Import / Export**에서 가져옵니다.
2. **youtube-dl NAS → 1. Configure NAS**를 엽니다. NAS 주소, 아이디, 비밀번호, 기본 프로필을 입력합니다. API 토큰은 필요 없습니다.
3. **공유 → HTTP Shortcuts → Download to NAS**를 누릅니다. 공유 제목이나 본문에 있는 첫 링크를 보냅니다. 입력창이 뜨면 링크를 붙여 넣으세요.

<h3 id="smart-share-v2">iPhone과 iPad에서 Smart Share v2 사용하기</h3>

1. [Download-to-NAS.shortcut](assets/Download-to-NAS.shortcut)을 단축어 앱에서 엽니다. 끝에 `/`가 없는 NAS 주소와 아이디, 비밀번호, 기본 프로필을 입력하고 **단축어 추가**를 누릅니다. 매번 프로필을 고르려면 `ask`를 입력하세요.
2. **공유 → Download to NAS**를 누르거나 단축어를 직접 실행해 링크를 붙여 넣습니다. NAS가 공유한 내용을 확인합니다. 재생목록과 채널은 범위를 고릅니다. 시작 시각이 있는 YouTube 링크는 **Full video**(전체 영상) 또는 **From shared timestamp**(해당 시점부터)를 고를 수 있습니다.
3. 결과 메시지에서 대기 순서를 확인합니다. 이미 대기 중이거나 저장된 항목이면 그 사실을 알려 줍니다.

<h2 id="privacy">개인정보와 외부 접속</h2>

GitHub Pages는 안내서와 공개 파일만 제공합니다. 공유한 링크와 로그인 정보는 휴대폰에서 NAS로 직접 보냅니다. Apple 단축어 두 개 모두 `shortcuts sign --mode anyone`으로 서명했습니다. 서명할 때 Apple은 유효성 확인용으로 사용자 정보가 입력되기 전의 단축어 사본을 받습니다. 누구나 파일을 가져올 수 있고, NAS에 접속하려면 여전히 로그인해야 합니다. [Apple 단축어 서명 안내](https://support.apple.com/ko-kr/guide/shortcuts-mac/apd455c82f02/mac).

<h3 id="outside-your-home-network">집 밖에서 접속하기</h3>

가급적 HTTPS를 쓰세요. HTTP는 전송 내용을 암호화하지 않으며 등록된 브라우저를 쿠키로만 확인합니다. 외부에서는 Tailscale 같은 VPN이나 HTTPS 역방향 프록시를 쓰세요. HTTP 포트를 인터넷에 직접 노출하지 마세요. 대시보드를 HTTPS로만 제공한다면 `COOKIE_SECURE=true`로 설정합니다.

<h2 id="demo">휴대폰에서 공유하고 NAS에 저장하기</h2>

<video controls playsinline preload="none" poster="assets/android-share-demo-poster.jpg" width="360" height="640" style="display: block; width: 100%; max-width: 360px; height: auto; aspect-ratio: 9 / 16;" aria-label="영어 자막이 포함된 25초 Android 공유 시연">
  <source src="assets/android-share-demo.mp4" type="video/mp4">
  <a href="assets/android-share-demo.mp4">MP4 영상 보기 또는 다운로드</a>
</video>

[MP4 다운로드 (8.4 MB)](assets/android-share-demo.mp4) · [GIF (2.6 MB)](assets/android-share-demo.gif)

Galaxy Z Flip에서 기존 **Download to NAS** 방식으로 YouTube 링크를 공유하고 저장 시각과 재생까지 확인하는 25초 영상입니다. `26.0922` 버전에서 단축어를 미리 설정해 촬영했습니다. 음성 대신 영어 자막을 넣었습니다. 대기 시간과 화면 이동은 줄이고 개인정보는 가렸습니다.

[Big Buck Bunny, Blender Foundation](https://peach.blender.org/about/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). 일부 장면을 잘라 사용했습니다.
(c) copyright 2008, Blender Foundation / [www.bigbuckbunny.org](https://www.bigbuckbunny.org/).
저장 권한이 있는 콘텐츠만 다운로드하세요.
