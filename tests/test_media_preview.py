"""Opt-in, browser-local media preview position handling."""
import shutil
import subprocess
from pathlib import Path

import pytest

from test_trusted_devices import browser  # noqa: F401


SCRIPT = Path(__file__).resolve().parents[1] / "static" / "logical_js" / "media-ui.js"
NODE = shutil.which("node")


def run_javascript(source):
    if not NODE:
        pytest.skip("Node.js is unavailable")
    setup = """
const assert = require('node:assert/strict');
const {playbackStart, playbackStore, playbackTime} = require(process.argv[1]);
const saved = new Map();
const storage = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key)
};
const scope = 'a'.repeat(32);
const store = playbackStore(scope, storage);
const item = {
    uuid: 'file-72b423ad-3ead-4079-833c-a8df3cb5a327', file_size_bytes: 24576,
    title: 'Private title', url: 'https://example.org/private', filename: 'private.mp4'
};
"""
    subprocess.run([NODE, "-e", setup + source, str(SCRIPT)], check=True)


def test_account_scope_is_shared_by_library_and_collections(browser, monkeypatch):
    scopes = set()
    for page in ("/youtube-dl", "/youtube-dl/collections"):
        body = browser.get(page).html.body
        scopes.add(body["data-preview-scope"])
    assert len(scopes) == 1
    scope = scopes.pop()
    assert len(scope) == 32 and all(c in "0123456789abcdef" for c in scope)
    monkeypatch.setenv("MY_ID", "new_account")
    browser.post("/login", {"id": "new_account", "myPw": "secret"}, status=302)
    assert browser.get("/youtube-dl").html.body["data-preview-scope"] != scope


def test_opt_in_is_per_account_and_clearing_takes_effect_in_other_tabs():
    run_javascript("""
assert.equal(playbackStore('', storage), null);
assert.equal(playbackStore('tester', storage), null);
const otherTab = playbackStore(scope, storage);
const otherAccount = playbackStore('b'.repeat(32), storage);
store.save(item, 43, 100);
assert.equal(saved.size, 0);
store.enable(true);
store.save(item, 43.8, 100);
assert.equal(otherTab.get(item), 43);
assert.equal(otherAccount.enabled(), false);
assert.equal(otherAccount.get(item), 0);
assert.equal(otherTab.get({...item, file_size_bytes: 24577}), 0);
assert.deepEqual(JSON.parse(saved.get(store.key)), [[item.uuid, 24576, 43]]);
otherAccount.enable(true);
otherAccount.save(item, 81, 100);
store.enable(false);
otherTab.save(item, 72, 100);
assert.equal(otherTab.enabled(), false);
assert.equal(saved.has(store.key), false);
assert.equal(otherAccount.get(item), 81);
""")


def test_resume_keeps_only_the_most_recent_unfinished_items():
    run_javascript("""
store.enable(true);
for (const time of [0, 4, 95, 100]) {
    store.save(item, 12, 100);
    store.save(item, time, 100);
    assert.equal(store.get(item), 0);
}
store.save(item, 15, Infinity);
store.save(item, NaN, 100);
assert.equal(store.get(item), 0);
function track(index) {
    return {...item, uuid: String(index).padStart(8, '0') + '-3ead-4079-833c-a8df3cb5a327'};
}
for (let i = 0; i < 50; i++) store.save(track(i), 10, 100);
store.save(track(0), 60, 100);
store.save(track(50), 11, 100);
assert.equal(store.get(track(0)), 60);
assert.equal(store.get(track(1)), 0);
assert.equal(store.get(track(50)), 11);
assert.equal(JSON.parse(saved.get(store.key)).length, 50);
""")


def test_invalid_storage_never_enables_automatic_writes_or_retains_arbitrary_media_data():
    run_javascript("""
for (const invalid of ['x', '{}', 'null', '['.repeat(9000)]) {
    saved.set(store.key, invalid);
    assert.equal(store.enabled(), false);
    store.save(item, 10, 100);
    assert.equal(saved.get(store.key), invalid);
}
saved.set(store.key, JSON.stringify([[item.title, 123, 20], [item.uuid, 24576, item.url]]));
assert.equal(store.get(item), 0);
assert.equal(store.enabled(), false);
store.enable(true);
store.save({...item, uuid: item.filename}, 5, 100);
store.save(item, 7, 100);
assert.deepEqual(JSON.parse(saved.get(store.key)), [[item.uuid, 24576, 7]]);
""")


def test_subtitle_cues_including_zero_override_saved_time():
    run_javascript("""
for (const cue of [0, '0', 12.25]) {
    assert.deepEqual(playbackStart(cue, 73, 120), {seconds: Number(cue), resumed: false});
}
for (const cue of [undefined, null, '', 'bad', Infinity]) {
    assert.deepEqual(playbackStart(cue, 73, 120), {seconds: 73, resumed: true});
}
assert.deepEqual(playbackStart(150, 73, 120), {seconds: 119.9, resumed: false});
assert.deepEqual(playbackStart(undefined, 119, 120), {seconds: 0, resumed: false});
assert.deepEqual(playbackStart(undefined, 60, Infinity), {seconds: 0, resumed: false});
assert.equal(playbackTime(73), '1:13');
assert.equal(playbackTime(7206), '2:00:06');
""")
