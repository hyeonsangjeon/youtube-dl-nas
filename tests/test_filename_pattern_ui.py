"""Filename field selection and queue payloads, without a browser dependency."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
from bottle import template
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import download_options
from i18n import CATALOGS, get_translator


SCRIPTS = ROOT / "static" / "logical_js"
NODE = shutil.which("node")


@pytest.mark.parametrize("locale", CATALOGS)
def test_initial_form_keeps_presets_and_a_localized_opt_in_builder(locale):
    t = get_translator(locale)
    page = template("static/template/filename-pattern.tpl", template_lookup=[str(ROOT)], t=t)
    doc = BeautifulSoup(page, "html.parser")
    choices = doc.select("#filename-style option")
    assert [choice["value"] for choice in choices] == ["default", "channel-title", "date-title", "custom"]
    assert choices[-1].get_text(strip=True) == t("naming.custom")
    assert not doc.select("#filename-style [selected]:not([value=default])")
    assert doc.select_one("#filename-title:not([disabled])")
    assert doc.select_one("#filename-extras[hidden]")
    assert doc.select_one("#filename-builder[hidden] #filename-preview").get_text() == "__Extractor_ID.ext"
    assert all(button["type"] == "button" for button in doc.select("button"))
    for key in ["title", "channel", "upload_date", "iso_date", "uploader", "playlist_title", "playlist_index",
                "height", "up", "down", "remove", "long", "literals", "invalid", "start", "dots", "required"]:
        assert CATALOGS[locale]["naming." + key]


def run_script(body):
    if not NODE:
        pytest.skip("Node.js is unavailable")
    source = """
const assert = require('node:assert/strict');
const {prepare} = require(process.argv[1] + '/filename-pattern.js');
const {enqueue} = require(process.argv[1] + '/link-list.js');
const custom = {style: 'custom', title: 'Hidden title', parts: ['upload_date', 'title']};
(async () => {
""" + body + """
})().catch(error => { console.error(error); process.exitCode = 1; });
"""
    return subprocess.run([NODE, "-e", source, str(SCRIPTS)], check=True, text=True, stdout=subprocess.PIPE).stdout


def test_presets_preserve_single_titles_and_skip_them_for_link_lists():
    run_script("""
for (const style of ['default', 'date-title', 'channel-title']) {
    const form = {style, title: ' My %(id)s title ', prefix: '../ignored', parts: []};
    assert.deepEqual(prepare(form).fields, {filename_style: style, filename_title: 'My %(id)s title'});
    assert.deepEqual(prepare(form, true).fields, {filename_style: style});
}
""")


def test_custom_list_and_single_requests_use_the_same_server_accepted_expression():
    requests = json.loads(run_script("""
const profile = prepare(custom);
assert.deepEqual(profile.fields, {
    filename_style: 'default', filename_title: '', filename_template: '%(upload_date)s - %(title)s'
});
const form = {...custom, prefix: '  포포  ', separator: '_', parts: ['iso_date','channel','title']};
const first = prepare(form).fields;
assert.equal(first.filename_template, '포포_%(upload_date>%Y-%m-%d)s_%(channel)s_%(title)s');
const items = [{url: 'one'}, {url: 'two'}];
const sent = [];
await enqueue(items, prepare(form, true).fields, async data => {
    sent.push(data);
    return {queued: true};
}, () => {}, () => false);
assert.deepEqual(sent, items.map(item => ({...first, url: item.url, playlist_mode: 'single'})));
const parts = ['title','channel','upload_date','iso_date','uploader','playlist_title','playlist_index','height'];
const all = [' - ', '_', ' ', '.', ''].map(separator => prepare({...custom, parts, separator}).fields);
console.log(JSON.stringify([profile.fields, first, ...sent, ...all]));
"""))
    for request in requests:
        assert download_options.normalize(request, "best") == {"filename_template": request["filename_template"]}


def test_pattern_blocks_raw_tokens_paths_unsafe_prefixes_and_bad_field_selection():
    run_script(r"""
for (const prefix of ['a/b', 'a\\b', 'a:b', '*', '?', '"', '<', '>', '|', '%', '$HOME',
    '%(title)s', '\n', '\t', '\u0000', '\u202e', '\u0080', '\uD800']) {
    assert.equal(prepare({...custom, prefix}).error, 'naming.invalid', prefix);
}
for (const prefix of ['..', '.x', ' -o', ' ~name']) {
    assert.equal(prepare({...custom, prefix}).error, 'naming.start');
}
assert.equal(prepare({...custom, prefix: 'a..b'}).error, 'naming.dots');
assert.equal(prepare({...custom, separator: '.', prefix: 'a.'}).error, 'naming.dots');
assert.equal(prepare({...custom, separator: '/'}).error, 'naming.invalid');
assert.equal(prepare({...custom, parts: []}).error, 'naming.required');
for (const parts of [['id'], ['__proto__'], ['title','title'], Array(9).fill('height')]) {
    assert.equal(prepare({...custom, parts}).error, 'naming.invalid');
}
""")


def test_pattern_uses_utf8_byte_limits_including_automatic_separators():
    run_script("""
const utf8 = '한'.repeat(26);
const boundary = {...custom, separator: '_', prefix: utf8};
assert.ok(prepare(boundary).fields); // 78 bytes of text and two underscores.
assert.deepEqual(prepare({...boundary, prefix: utf8 + '1'}), {error:'naming.literals', bytes:81});
const parts = ['title','channel','upload_date','iso_date','uploader','playlist_title','playlist_index','height'];
const form = {...custom, parts, prefix:'1'};
const remaining = 160 - Buffer.byteLength(prepare(form).fields.filename_template);
const prefix = 'x'.repeat(remaining + 1);
assert.ok(prepare({...form, prefix}).fields);
assert.deepEqual(prepare({...form, prefix: prefix + 'x'}), {error:'naming.long', bytes:161});
""")
