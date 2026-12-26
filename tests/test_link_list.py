"""Download form link review, with no clipboard, network or DOM dependencies."""

import shutil
import subprocess
from pathlib import Path

import pytest


MODULE = Path(__file__).resolve().parents[1] / "static" / "logical_js" / "link-list.js"
NODE = shutil.which("node")
pytestmark = pytest.mark.skipif(not NODE, reason="Node.js is unavailable")


def run_javascript(source):
    prefix = """
const assert = require('assert').strict;
const { parse, classifyPlaylistUrl, enqueue } = require(process.argv[1]);
(async () => {
"""
    subprocess.run(
        [NODE, "-e", prefix + source + "\n})().catch(err => { console.error(err); process.exitCode = 1; });", str(MODULE)],
        check=True,
    )


def test_link_review_deduplicates_copied_text_without_modifying_download_urls():
    run_javascript(r"""
const original = 'https://Example.org/watch/?v=123&signature=A%2BB&si=share#start';
const other = 'https://example.org/watch?v=456&signature=A%2BB';
const nested = 'https://example.org/redirect?to=https://example.org/movie';
const result = parse([
    'Video 1    ' + original,
    'https://example.org/watch?signature=A%2BB&v=123&utm_source=email',
    '<' + other + '> (' + nested + ')',
    'https://example.org/watch?v=123&signature=Changed'
].join('\r\n'));
assert.equal(result.duplicates, 1);
assert.equal(result.error, '');
assert.deepEqual(result.items.map(item => item.url), [
    original, other, nested, 'https://example.org/watch?v=123&signature=Changed'
]);
assert.equal(result.items[0].host, 'example.org');
""")


def test_link_review_skips_unsafe_or_expanding_links_and_never_truncates_silently():
    run_javascript(r"""
const watch = 'https://www.youtube.com/watch?v=123&list=456';
const result = parse([
   'https://www.youtube.com/@channel',
   'https://youtube.com/playlist?List=456',
   'https://example.org/playlists/name',
   'https://example.org/songs?album=456',
   'ftp://example.org/video',
   'https://user:secret@example.org/private',
   'https://example.org:badport/invalid',
   'https:///missing',
   watch,
].join('\n'));
assert.equal(result.playlists, 4);
assert.equal(result.invalid, 4);
assert.deepEqual(result.items.map(item => item.url), [watch]);
assert.equal(classifyPlaylistUrl(watch), 'video_playlist');
assert.equal(classifyPlaylistUrl('https://www.youtube.com/watch?v=123'), 'single');
assert.equal(classifyPlaylistUrl('https://youtube.com/channel/name'), 'channel');
assert.equal(classifyPlaylistUrl('https://youtu.be/abc?list=123'), 'video_playlist');
const urls = Array.from({length: 20}, (_, i) => 'https://example.org/' + i);
assert.equal(parse([...urls, urls[0]].join(' ')).items.length, 20);
const overflow = parse([...urls, 'https://example.org/extra'].join(' '));
assert.equal(overflow.error, 'links.limit');
assert.equal(overflow.items.length, 0);
assert.equal(parse('x'.repeat(65537)).error, 'links.too_long');
assert.equal(parse('Plain text with no URLs').items.length, 0);
""")


def test_sequential_link_review_keeps_profile_reports_duplicates_and_retries_only_unconfirmed_rows():
    run_javascript("""
const items = ['a', 'b', 'c', 'd'].map(url => ({url}));
const profile = {resolution: 'srt|ko', write_thumbnail: false, filename_style: 'channel-title'};
const requests = [], reports = [];
let pending = false;
const counts = await enqueue(items, profile, async data => {
  assert.equal(pending, false);
  pending = true;
  requests.push(data);
  await Promise.resolve();
  pending = false;
  if (data.url === 'a') return {duplicate: true, duplicate_type: 'history'};
  if (data.url === 'b') throw {status: 400};
  if (data.url === 'c') return {duplicate: true, duplicate_type: 'queue'};
  return {queued: true};
}, (item, status) => { if (status !== 'links.sending') reports.push(status); }, () => false);
assert.deepEqual(counts, {queued: 1, duplicate: 2, remaining: ['b']});
assert.deepEqual(requests, items.map(item => ({...profile, url: item.url, playlist_mode: 'single'})));
assert.deepEqual(reports, ['batch.status_downloaded', 'links.failed', 'batch.status_queued', 'activity.queued']);
""")


def test_link_review_stops_on_auth_capacity_and_transport_failures_or_user_request():
    run_javascript("""
const items = ['first', 'second', 'third'].map(url => ({url}));
for (const status of [0, 401, 403, 429, 500, 507]) {
  const requests = [];
  const counts = await enqueue(items, {}, async data => {
    requests.push(data.url);
    if (data.url === 'second') throw {status};
    return {queued: true};
  }, () => {}, () => false);
  assert.deepEqual(requests, ['first', 'second']);
  assert.deepEqual(counts, {queued: 1, duplicate: 0, remaining: ['second', 'third']});
}
let stopped = false;
const counts = await enqueue(items, {}, async data => {
  stopped = true;
  return {queued: true};
}, () => {}, () => stopped);
assert.deepEqual(counts, {queued: 1, duplicate: 0, remaining: ['second', 'third']});
""")
