"""Browser handoff tests. No phone, external sharing or media service is required."""
import io
import json
import shutil
import subprocess
import zipfile
from pathlib import Path
from unittest.mock import patch

import pytest
from bottle import default_app
from webtest import TestApp as Browser

from test_server import server
import mobile_share


ROOT = Path(__file__).resolve().parents[1]
REVIEW = "/youtube-dl/review"
ANDROID = "/youtube-dl/mobile/android.zip"


@pytest.fixture
def browser(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "APP_STATE_FILE", str(tmp_path / "app.json"))
    return Browser(default_app())


def login(browser, **fields):
    return browser.post("/login", {"id": "tester", "myPw": "secret", **fields}, status=302)


def test_review_is_local_private_and_only_prefills_once(browser):
    bootstrap = browser.get(REVIEW)
    assert "frame-ancestors 'none'" in bootstrap.headers["Content-Security-Policy"]
    assert bootstrap.headers["Cache-Control"] == "no-store"
    assert 'method="post"' in bootstrap.text
    assert 'phone-share.js' in bootstrap.text

    shared = "https://example.org/watch?a=2&b=3%20four"
    with patch.object(server, "enqueue_download") as enqueue:
        received = browser.post(REVIEW, {"text": "Title " + shared + "#private"}, status=302)
        assert received.location.endswith("/youtube-dl?shared=review")
        assert "example.org" not in received.location
        signin = received.follow(status=302).follow()
        assert "example.org" not in signin.text
        dashboard = login(browser, next="/youtube-dl?shared=review").follow()
        assert shared in dashboard.text
        assert "#private" not in dashboard.text
        assert shared not in browser.get("/youtube-dl?shared=review").text
        assert not enqueue.called


def test_review_does_not_bypass_registration_and_survives_pairing(browser):
    login(browser)
    path = "/youtube-dl/api/v1/devices"
    for action in ("register", "enable", "invite"):
        result = browser.post_json(path, {"action": action, "name": "Desktop", "password": "secret"}).json
    phone = Browser(default_app())
    url = "https://media.example/watch?v=abc"
    with patch.object(server, "enqueue_download") as enqueue:
        page = phone.post(REVIEW, {"text": url}, status=302).follow(status=302).follow()
        assert 'name="device_code"' in page.text
        assert url not in page.text
        assert not phone.get("/youtube-dl/api/v1/session").json["authenticated"]
        final = login(phone, next="/youtube-dl?shared=review", pair="1",
                      device_code=result["invite_code"], device_name="Phone").follow()
        assert url in final.text
        assert not enqueue.called


@pytest.mark.parametrize("text", ["", "some text", "file:///not-a-url", "https://name:pass@example.org/a",
                                  "https://example.org/" + "y" * 3000])
def test_review_ignores_unsupported_or_sensitive_input(browser, text):
    result = browser.post(REVIEW, {"text": text}, status=302)
    assert result.location.endswith(("?shared=invalid", "?shared=missing"))
    assert server.SHARE_REVIEW_COOKIE not in browser.cookies


def test_review_rejects_cross_origin_posts(browser):
    browser.post(REVIEW, {"text": "https://example.org"}, headers={"Origin": "https://elsewhere.example"}, status=403)


def test_android_archive_matches_sources_and_only_includes_origin(browser):
    generic = mobile_share.android_archive()
    for folder in (ROOT / "integrations/http-shortcuts", ROOT / "docs/mobile/assets"):
        with zipfile.ZipFile(folder / mobile_share.FILENAME) as archive:
            assert archive.namelist() == ["shortcuts.json"]
            assert archive.read("shortcuts.json") == mobile_share.TEMPLATE.read_bytes()
    browser.get(ANDROID, status=403)
    browser = Browser(default_app(), extra_environ={"wsgi.url_scheme": "https", "HTTP_HOST": "nas.example:8443"})
    login(browser)
    response = browser.get(ANDROID)
    assert response.content_type == "application/zip"
    assert "no-store" in response.headers["Cache-Control"]
    with zipfile.ZipFile(io.BytesIO(response.body)) as archive:
        assert archive.namelist() == ["shortcuts.json"]
        profile = json.loads(archive.read("shortcuts.json"))
    variables = {value["key"]: value["value"] for value in profile["variables"]}
    assert variables == {"review_nas_url": "https://nas.example:8443", "review_shared_text": ""}
    assert response.body != generic
    assert "tester" not in json.dumps(profile)
    assert "secret" not in json.dumps(profile)
    assert "/youtube-dl/rest" not in json.dumps(profile)
    with pytest.raises(ValueError):
        mobile_share.android_archive("https://user:pass@example.org/path")


def test_android_share_script_uses_browser_and_discards_link_fragment():
    if not shutil.which("node"):
        pytest.skip("Node.js is unavailable")
    code = """
const source = JSON.parse(require('fs').readFileSync(process.argv[1])).categories[0].shortcuts[1].codeOnPrepare;
let destination, stopped = false;
const vars = {review_nas_url: 'https://nas.example', review_shared_text: 'Watch https://media.example/?a=2&b=3#private'};
const script = new Function('getVariable', 'openUrl', 'abort', source);
try {script(k => vars[k], url => destination = url, () => {throw new Error('abort')})}
catch(e) {if(e.message !== 'abort')throw e; stopped = true}
console.log(JSON.stringify({destination,stopped}));
"""
    result = subprocess.run(["node", "-e", code, str(mobile_share.TEMPLATE)],
                            check=True, text=True, capture_output=True)
    assert json.loads(result.stdout) == {
        "destination": "https://nas.example/youtube-dl/review#https%3A%2F%2Fmedia.example%2F%3Fa%3D2%26b%3D3",
        "stopped": True,
    }


def test_dashboard_delivers_the_publicly_signed_apple_template(browser):
    url = "/youtube-dl/mobile/Review-on-NAS.shortcut"
    browser.get(url, status=403)
    login(browser)
    result = browser.get(url)
    assert result.content_type == "application/octet-stream"
    assert "Review-on-NAS.shortcut" in result.headers["Content-Disposition"]
    assert result.body == (ROOT / "integrations/apple-shortcuts/Review-on-NAS.shortcut").read_bytes()


@pytest.mark.parametrize("language,suffix", [("ko-KR", "ko.html"), ("en", ""), ("pl-PL", ""), ("zh-CN", "")])
def test_browser_setup_links_to_the_matching_guide_without_exposing_the_nas(browser, language, suffix):
    page = login(browser).follow(headers={"Accept-Language": language})
    guides = page.html.select("a.setup-guide")
    assert {link["href"] for link in guides} == {
        f"https://hyeonsangjeon.github.io/youtube-dl-nas/mobile/{suffix}",
        f"https://hyeonsangjeon.github.io/youtube-dl-nas/dashboard/{suffix}#trusted-devices",
    }
    for link in guides:
        assert link["referrerpolicy"] == "no-referrer" and "noreferrer" in link["rel"]
        assert ".guide" not in link.get_text()


def test_review_waits_for_terms_and_login_before_opening_the_composer(browser, monkeypatch):
    monkeypatch.setenv("TERMS_ACCEPTED", "N")
    url = "https://media.example.org/lesson.mp4"
    with patch.object(server, "enqueue_download") as enqueue:
        request = browser.post(REVIEW, {"text": url}, status=302)
        terms = request.follow(status=302)
        assert "/terms?next=" in terms.location and url not in terms.location
        page = terms.follow()
        assert url not in page.text
        assert browser.post("/accept-terms").json["success"]
        assert url in login(browser, next="/youtube-dl?shared=review").follow().text
        assert url not in browser.get("/youtube-dl?shared=review").text
        enqueue.assert_not_called()
