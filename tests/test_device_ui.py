import shutil
import subprocess
from pathlib import Path

import pytest


SCRIPTS = Path(__file__).resolve().parents[1] / "static" / "logical_js"
NODE = shutil.which("node")
pytestmark = pytest.mark.skipif(not NODE, reason="Node.js is unavailable")


def run_script(body):
    source = """
const assert = require('node:assert/strict');
const {enroll} = require(process.argv[1] + '/trusted-devices.js');
(async () => {
""" + body + """
})().catch(error => { console.error(error); process.exitCode = 1; });
"""
    subprocess.run([NODE, "-e", source, str(SCRIPTS)], check=True)


def test_device_names_are_short_editable_suggestions():
    run_script("""
global.window = {};
require(process.argv[1] + '/device-name.js');
const suggest = (userAgent, maxTouchPoints = 0) => window.suggestDeviceName({userAgent, maxTouchPoints});
assert.equal(suggest('iPhone Mobile Safari/604.1'), 'iPhone · Safari');
assert.equal(suggest('iPhone CriOS/145 Mobile Safari/604.1'), 'iPhone · Chrome');
assert.equal(suggest('Macintosh Safari/605.1', 5), 'iPad · Safari');
assert.equal(suggest('Macintosh Safari/605.1'), 'Mac · Safari');
assert.equal(suggest('Android Chrome/144 SamsungBrowser/24 Safari/537'), 'Android · Samsung Internet');
assert.equal(suggest('Android Chrome/144 Mobile Safari/537'), 'Android · Chrome');
assert.equal(suggest('Windows Chrome/144 Edg/144'), 'Windows · Edge');
assert.equal(suggest('Unexpected/<device-name>'), '');
""")


def test_restricted_mode_requires_confirmed_cookie_and_browser_key():
    run_script("""
const calls = [];
const request = async body => {
    calls.push(body);
    if (!body) return {current_id: 'phone', device_key: 'public', device_challenge: 'fresh'};
    if (body.action === 'register') return {current_id: 'phone', device_challenge: 'initial'};
    return {enabled: true};
};
const keys = {
    create: async () => 'public',
    prove: async (key, challenge) => {
        assert.equal(key, 'public');
        assert.equal(challenge, 'fresh');
        return 'signed';
    }
};
const result = await enroll(request, keys, 'phone', 'reauth');
assert.equal(result.enabled, true);
assert.deepEqual(calls, [
    {action: 'register', name: 'phone', password: 'reauth', public_key: 'public'},
    undefined,
    {action: 'enable', password: 'reauth', device_challenge: 'fresh', device_signature: 'signed'}
]);
""")


def test_failed_registration_must_never_enable_restricted_mode():
    run_script("""
for (const [id, key, failure] of [
    ['', 'public', 'device_required'],
    ['other-tab', 'public', 'device_required'],
    ['phone', '', 'device_key_error'],
    ['phone', 'another-key', 'device_key_error'],
    ['phone', 'public', 'device_key_error']
]) {
    const calls = [];
    const request = async body => {
        calls.push(body?.action || 'read');
        if (body) return {current_id: 'phone'};
        return {current_id: id, device_key: key, device_challenge: 'challenge'};
    };
    const keys = {create: async () => 'public', prove: async () => {throw new Error('store unavailable');}};
    await assert.rejects(enroll(request, keys, 'phone', 'reauth'), {message: failure});
    assert.deepEqual(calls, ['register', 'read']);
}
""")


def test_cookie_only_registration_still_confirms_receipt_before_enabling():
    run_script("""
const calls = [];
const request = async body => {
    calls.push(body?.action || 'read');
    return {current_id: 'phone', device_key: '', device_challenge: '', enabled: body?.action === 'enable'};
};
const keys = {create: async () => '', prove: async () => ''};
assert.equal((await enroll(request, keys, 'phone', 'reauth')).enabled, true);
assert.deepEqual(calls, ['register', 'read', 'enable']);
""")
