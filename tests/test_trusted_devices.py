"""Device policy, browser sign-in and integration boundaries."""
import base64
import json
import os
import stat
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from bottle import default_app
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from webtest import TestApp as Browser

from test_server import server
import trusted_devices as devices
from login_throttle import LoginThrottle


BASE = "/youtube-dl/api/v1"
PATH = BASE + "/devices"
AUTH = {"Authorization": "Bearer integration-token"}


def sign_in(client, status=302, **fields):
    form = {"id": "tester", "myPw": "secret", "next": "/youtube-dl", **fields}
    return client.post("/login", form, status=status)


def change(client, action, status=200, **fields):
    request = {"action": action, "password": "secret", **fields}
    return client.post_json(PATH, request, status=status).json


def enable(client):
    change(client, "register", name="Laptop")
    registered = client.get(PATH).json
    assert not registered["enabled"] and registered["current_id"]
    return change(client, "enable")


def pair(client, code, status=302, **fields):
    return sign_in(client, status, device_code=code, device_name="Phone", pair="1", **fields)


@pytest.fixture
def browser(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "APP_STATE_FILE", str(tmp_path / "app_state.json"))
    monkeypatch.setattr(server, "connections_store", server.ConnectionStore(str(tmp_path / "connections.json")))
    monkeypatch.setattr(server, "login_throttle", LoginThrottle())
    monkeypatch.setattr(server, "device_throttle", LoginThrottle())
    monkeypatch.delenv("COOKIE_SECURE", raising=False)
    web = Browser(default_app())
    sign_in(web)
    return web


def test_ordinary_login_is_unchanged_until_explicit_consent(browser):
    assert not browser.get(PATH).json["enabled"]
    other = Browser(default_app())
    sign_in(other)
    pending = change(browser, "register", name="Desktop")
    assert not pending["enabled"] and pending["current_id"]
    other.get("/youtube-dl")
    assert change(other, "enable", 403)["code"] == "device_required"
    result = change(browser, "enable")
    assert result["enabled"] and len(result["devices"]) == 1
    assert browser.get(BASE + "/session").json["authenticated"]
    assert not other.get(BASE + "/session").json["authenticated"]
    assert "/?next=" in other.get("/youtube-dl", status=302).location
    other.get("/youtube-dl/q", status=403)
    other.get(BASE + "/library", status=401)
    other.get("/static/preview/example", status=403)
    other.get("/static/thumbnail/example", status=403)
    other.get("/static/downfolder/example", status=403)
    assert set(other.get("/health").json) == {"app", "status", "version"}
    assert "storage" in browser.get("/health").json
    assert 'name="device_code"' in sign_in(other, 200).text


def test_management_reauth_and_origin_and_cookie_only(browser):
    guest = Browser(default_app())
    guest.get(PATH, status=401)
    guest.get(PATH, headers=AUTH, status=401)
    browser.post_json(PATH, {"action": "enable", "password": "secret"}, headers=AUTH, status=401)
    remote = {"Origin": "https://elsewhere.example"}
    assert browser.post_json(PATH, {"action": "register", "password": "secret", "name": "No"},
                             headers=remote, status=403).json["code"] == "cross_origin_request"
    guest.post("/login", {"id": "tester", "myPw": "secret"}, headers=remote, status=403)
    browser.post(PATH, {"action": "register", "name": "No", "password": "secret"}, status=415)
    assert change(browser, "register", 403, name="Desk", password="wrong")["code"] == "invalid_password"
    assert browser.get(PATH).json["devices"] == []
    enable(browser)
    for action in ("disable", "invite", "revoke", "cancel_invite", "rename", "register"):
        assert change(browser, action, 403, password="")["code"] == "invalid_password"
    delayed = browser.post_json(PATH, {"action": "disable", "password": "secret"}, status=429)
    assert int(delayed.headers["Retry-After"]) > 0
    assert browser.get(PATH).json["enabled"]


def test_browser_pair_sign_out_revoke_and_disable(browser):
    owner = enable(browser)
    original = owner["current_id"]
    invite = change(browser, "invite")
    other = Browser(default_app())
    code = invite["invite_code"]
    assert len(code) == 8 and code.isdigit()
    assert browser.get(PATH).headers["Cache-Control"] == "no-store"
    assert "invite_code" not in browser.get(PATH).json
    assert "digest" not in json.dumps(invite)
    assert 599 <= invite["invite_expires_at"] - invite["server_time"] <= 600
    pair(other, code[:4] + " " + code[4:])
    state = other.get(PATH).json
    phone = state["current_id"]
    assert state["invite_expires_at"] == 0 and phone != original
    assert len(state["devices"]) == 2
    renamed = change(browser, "rename", id=phone, name="아이폰 · Safari")
    assert renamed["devices"][1]["name"] == "아이폰 · Safari"
    assert change(browser, "revoke", 409, id=original)["code"] == "device_self"
    assert change(browser, "revoke", 404, id="unknown")["code"] == "device_not_found"
    other.post("/logout", status=302)
    assert devices.COOKIE in other.cookies and "account" not in other.cookies
    sign_in(other)
    other.get("/youtube-dl")
    pair(Browser(default_app()), code, 200)
    change(other, "invite")
    result = change(browser, "revoke", id=phone)
    assert not result["invite_expires_at"]
    other.get(PATH, status=401)
    sign_in(other, 200)
    assert "device_code" in other.get("/").text
    result = change(browser, "disable")
    assert not result["enabled"] and not result["devices"]
    assert devices.COOKIE not in browser.cookies
    browser.get("/youtube-dl")
    # Old, revoked sessions must not spring back to life when the feature is turned off.
    other.get(PATH, status=401)
    sign_in(other)


def test_only_a_registered_browser_can_access_an_active_session(browser, monkeypatch):
    before = browser.cookies["account"]
    enable(browser)
    other = Browser(default_app())
    other.set_cookie("account", browser.cookies["account"])
    other.get(PATH, status=401)
    other.set_cookie(devices.COOKIE, "x" * 43)
    other.get(PATH, status=401)
    other.set_cookie("account", before)
    other.set_cookie(devices.COOKIE, browser.cookies[devices.COOKIE])
    other.get(PATH, status=401)
    later = server.session_now() + server.SESSION_MAX_AGE_SECONDS // 2 + 10
    monkeypatch.setattr(server, "session_now", lambda: later)
    renewed = browser.get("/youtube-dl").headers.getall("Set-Cookie")
    assert {header.split("=", 1)[0] for header in renewed} == {"account", devices.COOKIE}
    browser.get(PATH)
    monkeypatch.setenv("MY_PW", "다른 비밀번호")
    browser.get(PATH, status=401)
    sign_in(browser, myPw="다른 비밀번호")
    browser.get(PATH)


def test_device_credentials_are_private_and_invitation_is_not_persisted(browser):
    result = browser.post_json(PATH, {"action": "register", "password": "secret", "name": "NAS"})
    header = result.headers["Set-Cookie"]
    assert all(item in header for item in ("HttpOnly", "SameSite=lax", "Max-Age=31536000", "Path=/"))
    change(browser, "enable")
    code = change(browser, "invite")["invite_code"]
    path = Path(server.APP_STATE_FILE)
    assert stat.S_IMODE(path.stat().st_mode) == 0o600
    text = path.read_text()
    state = json.loads(text)[devices.FIELD]
    assert state["invite"]["digest"] != code
    assert state["devices"][0]["digest"] != browser.cookies[devices.COOKIE]
    assert browser.cookies[devices.COOKIE] not in text
    assert '"secret"' not in text
    assert "digest" not in browser.get(PATH).text


def test_legacy_api_tokens_connections_and_mcp_follow_device_mode(browser):
    created = browser.post_json(BASE + "/connections", {"name": "Home"})
    token = {"Authorization": "Bearer " + created.json["token"]}
    external = Browser(default_app())
    for headers in (token, AUTH):
        assert external.get(BASE + "/mcp/auth", headers=headers).json["authenticated"]
    enable(browser)
    assert browser.get(BASE + "/connections").json["devices_only"]
    browser.post_json(BASE + "/connections", {"name": "Blocked"}, status=403)
    for headers in (token, AUTH):
        for path in ("/mcp/auth", "/library", "/collections", "/downloads"):
            external.get(BASE + path, headers=headers, status=401)
    for path in ("/youtube-dl/rest", "/youtube-dl/share/context"):
        for headers in ({}, AUTH):
            external.post_json(path, {"id": "tester", "pw": "secret"}, headers=headers, status=403)
    browser.get(BASE + "/capabilities")
    browser.get(BASE + "/collections")
    change(browser, "disable")
    assert external.get(BASE + "/mcp/auth", headers=token).json["authenticated"]


def test_pending_share_and_bookmarklet_still_require_a_registered_browser(browser):
    enable(browser)
    guest = Browser(default_app())
    share = guest.post("/youtube-dl/share-target", {"url": "https://youtu.be/example"}, status=302)
    assert "pending_share" in guest.cookies and "next=" in share.location
    guest.get("/youtube-dl/share-target/complete", status=302)
    review = guest.get("/youtube-dl/bookmarklet?url=https%3A%2F%2Fyoutu.be%2Fexample", status=302)
    guest.get(review.location, status=302)
    assert not guest.get(BASE + "/session").json["authenticated"]


@pytest.mark.parametrize("bad", ["", "     ", "n" * 49, "line\nbreak", "\x00", "\u202etest", 1, {}, None])
def test_invalid_device_name_does_not_create_a_record(browser, bad):
    assert change(browser, "register", 400, name=bad)["code"] == "device_name_invalid"
    assert not browser.get(PATH).json["devices"]


def test_invites_can_be_canceled_rotated_and_expire(browser, monkeypatch):
    enable(browser)
    other = Browser(default_app())
    numbers = iter((1, 2, 3))
    monkeypatch.setattr(devices.secrets, "randbelow", lambda _limit: next(numbers))
    first = change(browser, "invite")["invite_code"]
    assert first == "00000001"
    second = change(browser, "invite")["invite_code"]
    pair(other, first, 200)
    change(browser, "cancel_invite")
    pair(other, second, 200)
    final = change(browser, "invite")
    monkeypatch.setattr(devices.time, "time", lambda: final["invite_expires_at"])
    assert not browser.get(PATH).json["invite_expires_at"]
    pair(other, final["invite_code"], 200)
    assert len(browser.get(PATH).json["devices"]) == 1


def test_persistent_invitation_guess_limit_and_correct_password_required(browser):
    enable(browser)
    code = change(browser, "invite")["invite_code"]
    wrong = "12345678" if code != "12345678" else "87654321"
    for n in range(devices.MAX_ATTEMPTS):
        other = Browser(default_app(), extra_environ={"REMOTE_ADDR": f"192.0.2.{n + 1}"})
        pair(other, wrong, 200)
    assert not browser.get(PATH).json["invite_expires_at"]
    pair(other, code, 200)
    code = change(browser, "invite")["invite_code"]
    pair(other, code, 200, myPw="incorrect")
    pair(other, code)


def test_simultaneous_pair_requests_consume_one_invite(browser):
    enable(browser)
    code = change(browser, "invite")["invite_code"]

    def use_invitation(_):
        client = Browser(default_app())
        return client.post("/login", {"id": "tester", "myPw": "secret", "device_name": "New",
                                      "device_code": code, "pair": "1"}, status="*").status_int

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(use_invitation, range(2))) == [200, 302]
    assert len(browser.get(PATH).json["devices"]) == 2


def test_operator_recovery_retains_other_state_and_invalidates_sessions(browser):
    enable(browser)
    change(browser, "invite")
    server.save_app_state({"TERMS_ACCEPTED": "Y", "custom": "unrelated"})
    path = Path(server.APP_STATE_FILE)
    before = json.loads(path.read_text())
    assert before[devices.FIELD]["enabled"]
    result = subprocess.run([sys.executable, devices.__file__, "reset"], check=True,
                            env=dict(os.environ, STATE_DIR=str(path.parent)), capture_output=True, text=True)
    assert "secret" not in result.stdout
    after = json.loads(path.read_text())
    assert after.pop(devices.FIELD)["devices"] == []
    before.pop(devices.FIELD)
    assert after == before
    browser.get(PATH, status=401)
    sign_in(browser)
    assert not browser.get(PATH).json["enabled"]


def test_unreadable_device_policy_fails_closed(browser):
    enable(browser)
    path = Path(server.APP_STATE_FILE)
    state = json.loads(path.read_text())
    state[devices.FIELD] = {"enabled": False}
    path.write_text(json.dumps(state))
    browser.get(PATH, status=503)
    sign_in(browser, 503)
    browser.get(BASE + "/mcp/auth", headers=AUTH, status=503)
    assert browser.get("/health", status=503).json["status"] == "unavailable"
    devices.reset(path)
    sign_in(browser)


def generate_key():
    key = ec.generate_private_key(ec.SECP256R1())
    public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return key, base64.b64encode(public).decode("ascii")


def proof(key, challenge):
    data = ("youtube-dl-nas:device:" + challenge).encode()
    signature = key.sign(data, ec.ECDSA(hashes.SHA256()))
    parts = decode_dss_signature(signature)
    raw = b"".join(n.to_bytes(32, "big") for n in parts)
    return {"device_challenge": challenge, "device_signature": base64.b64encode(raw).decode("ascii")}


def test_key_verification_rejects_replay_missing_wrong_and_unbound_browsers(browser):
    key, public = generate_key()
    other_key, _ = generate_key()
    change(browser, "register", name="iPhone", public_key=public)
    assert change(browser, "enable", 403)["code"] == "device_key_error"
    challenge = browser.get(PATH).json["device_challenge"]
    assert change(browser, "enable", 403, **proof(other_key, challenge))["code"] == "device_key_error"
    assert change(browser, "enable", 403, **proof(key, challenge))["code"] == "device_key_error"
    challenge = browser.get(PATH).json["device_challenge"]
    change(browser, "enable", **proof(key, challenge))
    assert browser.get(PATH).json["devices"][0]["key_bound"]
    code = change(browser, "invite")["invite_code"]
    pair(Browser(default_app()), code, 200)
    browser.post("/logout", status=302)
    sign_in(browser, 200)
    challenge = browser.get("/").html.select_one("form[data-device-mode]")["data-device-challenge"]
    fields = proof(key, challenge)
    sign_in(browser, **fields)
    browser.post("/logout", status=302)
    sign_in(browser, 200, **fields)
    assert not browser.get(BASE + "/session").json["authenticated"]


def test_https_registration_cannot_silently_downgrade(browser):
    tls = Browser(default_app(), extra_environ={"wsgi.url_scheme": "https", "HTTP_HOST": "nas.example"})
    assert "Secure" in sign_in(tls).headers["Set-Cookie"]
    assert change(tls, "register", 400, name="Phone")["code"] == "device_key_error"
    assert change(tls, "register", 400, name="Phone", public_key="123")["code"] == "device_key_error"
    _, public = generate_key()
    registered = tls.post_json(PATH, {"action": "register", "password": "secret", "name": "Phone", "public_key": public})
    assert "Secure" in registered.headers["Set-Cookie"]


def test_last_slot_and_registration_replacement(browser):
    owner = enable(browser)
    for _ in range(devices.LIMIT - 1):
        code = change(browser, "invite")["invite_code"]
        phone = Browser(default_app())
        pair(phone, code)
    state = browser.get(PATH).json
    assert len(state["devices"]) == state["limit"] == 20
    assert change(browser, "invite", 409)["code"] == "device_limit"
    change(browser, "revoke", id=phone.get(PATH).json["current_id"])
    phone.get(PATH, status=401)
    code = change(browser, "invite")["invite_code"]
    pair(phone, code)
    assert len(browser.get(PATH).json["devices"]) == 20
    assert browser.get(PATH).json["current_id"] == owner["current_id"]


def test_lost_key_repair_replaces_browser_and_preserves_other_registrations(browser):
    owner = enable(browser)
    mobile = Browser(default_app())
    _, public = generate_key()
    pair(mobile, change(browser, "invite")["invite_code"], public_key=public)
    first = mobile.get(PATH).json["current_id"]
    cookie = mobile.cookies[devices.COOKIE]
    mobile.post("/logout", status=302)
    _, new_public = generate_key()
    pair(mobile, change(browser, "invite")["invite_code"], public_key=new_public)
    repaired = mobile.get(PATH).json
    assert len(repaired["devices"]) == 2 and repaired["device_key"] == new_public
    assert cookie != mobile.cookies[devices.COOKIE]
    assert first not in [item["id"] for item in repaired["devices"]]
    assert browser.get(PATH).json["current_id"] == owner["current_id"]
