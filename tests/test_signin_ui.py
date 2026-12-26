"""Server-rendered sign-in controls, device enrollment and recovery links."""
from urllib.parse import parse_qs, urlsplit

import pytest
from bottle import default_app
from webtest import TestApp as Browser

from test_trusted_devices import browser, enable  # noqa: F401
from i18n import CATALOGS


@pytest.mark.parametrize("locale", CATALOGS)
def test_signin_and_terms_preserve_the_requested_page_and_native_controls(browser, locale):
    translations = CATALOGS[locale]
    next_path = "/youtube-dl/collections/example"
    browser.post("/locale", {"locale": locale, "next": "/"}, status=302)
    terms = browser.get("/terms", {"next": next_path}).html
    assert terms.select_one("#termsCheckbox[required]:not([checked])")
    assert terms.select_one("#agreeBtn[disabled]")
    assert translations["terms.agree"] in terms.select_one('label[for="termsCheckbox"]').text
    login = browser.get("/", {"next": next_path}).html
    form = login.select_one('form[action="/login"][data-device-mode="false"]')
    assert form["method"].lower() == "post"
    assert form.select_one('[name="next"]')["value"] == next_path
    assert form.select_one('[name="id"][autocomplete="username"][required]')
    assert form.select_one('[name="myPw"][type="password"][autocomplete="current-password"][required]')
    reveal = form.select_one('button[type="button"][aria-controls="myPw"]')
    assert reveal["aria-label"] == translations["login.show_password"]
    assert reveal["data-hide"] == translations["login.hide_password"]
    assert not form.select('[name="device_code"], [name="device_name"]')
    assert login.select_one('script[src*="/signin.js"]')
    assert not login.select_one('script[src*="/device-keys.js"]')


def test_pairing_validation_keeps_only_nonsecret_fields_and_explains_next_steps(browser):
    enable(browser)
    guest = Browser(default_app())
    device = "포포의 <휴대폰>"
    response = guest.post("/login", {
        "id": "tester", "myPw": "wrong-password", "pair": "1",
        "device_code": "8272-9311", "device_name": device,
    }, headers={"Accept-Language": "ko-KR"})
    assert "wrong-password" not in response.text and "8272-9311" not in response.text
    form = response.html.select_one('form[data-device-enroll="true"]')
    assert form.select_one('[name="id"]')["value"] == "tester"
    assert form.select_one('[name="pair"]')["value"] == "1"
    assert form.select_one('[name="device_name"][required]')["value"] == device
    assert form.select_one('[name="device_code"][autocomplete="one-time-code"][inputmode="numeric"][required]')
    assert CATALOGS["ko-KR"]["login.device_invalid"] in form.select_one(".signin-feedback").text
    assert CATALOGS["ko-KR"]["devices.create"] in form.select_one(".signin-steps").text
    for field in form.select("input[required]"):
        assert form.find("label", attrs={"for": field["id"]})
        for description in field["aria-describedby"].split():
            assert form.find(id=description)


def test_reenrollment_after_key_loss_preserves_locale_and_deep_link(browser):
    enable(browser)
    browser.post("/logout", status=302)
    target = "/youtube-dl?item=example&shared=review"
    page = browser.get("/", {"next": target}).html
    assert page.select_one(".signin-registered")
    assert not page.select_one('[name="device_code"]')
    recovery = page.select_one(".signin-feedback a")["href"]
    assert parse_qs(urlsplit(recovery).query) == {"next": [target], "pair": ["1"]}
    new_form = browser.get(recovery).html
    back = new_form.select_one('form[action="/locale"] [name="next"]')["value"]
    localized = browser.post("/locale", {"locale": "pl-PL", "next": back}, status=302).follow().html
    assert localized.select_one('html[lang="pl-PL"] form[data-device-enroll="true"]')
    assert localized.select_one('form[action="/login"] [name="next"]')["value"] == target
