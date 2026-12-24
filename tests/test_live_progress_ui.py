import shutil
import subprocess
from pathlib import Path

import pytest


MEDIA_UI = Path(__file__).resolve().parents[1] / "static" / "logical_js" / "media-ui.js"
NODE = shutil.which("node")
pytestmark = pytest.mark.skipif(not NODE, reason="Node.js is unavailable")


def run_javascript(source):
    subprocess.run(
        [NODE, "-e", "const assert = require('assert').strict;\n" + source, str(MEDIA_UI)],
        check=True,
    )


def test_transfer_snapshots_preserve_metadata_and_report_only_meaningful_stats():
    run_javascript("""
const {deliveryReadout, mergeTransfer} = require(process.argv[1]);
const active = {job_id: 'one', title: 'News', status: 'downloading', progress: 0};
const video = mergeTransfer(active, {
    job_id: 'one', phase: 'video', progress: 37.5, progress_scope: 'item',
    progress_indeterminate: false, downloaded_bytes: 1.5 * 2**30, total_bytes: 4 * 2**30,
    total_is_estimate: true, speed: '4 MiB/s', eta: '10:40'
});
assert.equal(video.title, 'News');
assert.deepEqual(deliveryReadout(video, 'en'), {
    statusKey: 'activity.downloading_video', indeterminate: false, percent: 37.5,
    amount: '≈37.5', bytes: '1.5 GiB / ≈4 GiB', sizeHint: '', speed: '4 MiB/s', eta: '10:40'
});
const audio = {...video, phase: 'audio', downloaded_bytes: 512, total_bytes: 2048,
    total_is_estimate: false, progress_scope: 'transfer', progress_indeterminate: true};
const partial = deliveryReadout(audio);
assert.equal(partial.statusKey, 'activity.downloading_audio');
assert.equal(partial.percent, null);
assert.equal(partial.amount, '');
assert.equal(partial.bytes, '512 B / 2 KiB');
assert.equal(partial.sizeHint, 'activity.stream_size');
const unknown = deliveryReadout({...audio, progress_scope: 'item', total_bytes: null});
assert.equal(unknown.amount, '');
assert.equal(unknown.bytes, '512 B');
assert.equal(unknown.sizeHint, 'activity.total_unknown');
for (const [phase, key] of [['merging', 'history.status_merging'], ['processing', 'activity.processing'],
                           ['saving', 'activity.saving']]) {
    const step = deliveryReadout({...video, phase, progress: 100, total_is_estimate: false});
    assert.equal(step.statusKey, key);
    assert.equal(step.amount, '99');
    assert.equal(step.speed, '');
    assert.equal(step.eta, '');
}
assert.equal(deliveryReadout({...video, status: 'completed'}), null);
assert.equal(deliveryReadout({...video, status: 'canceling'}), null);
assert.equal(mergeTransfer({...active, status: 'canceling'}, video), null);
assert.equal(mergeTransfer(active, {job_id: 'other'}), null);
assert.equal(mergeTransfer(null, video), null);
const legacy = mergeTransfer({...active, progress: 42}, {speed: '1 MiB/s', eta: '00:45'});
assert.equal(deliveryReadout(legacy).amount, '42');
assert.equal(deliveryReadout(legacy).speed, '1 MiB/s');
""")


def test_courier_keeps_last_known_position_until_the_next_playlist_item():
    run_javascript("""
const {deliveryWalker} = require(process.argv[1]);
global.window = {matchMedia: () => ({matches: true, addEventListener() {}})};
const lane = {style: {}, classList: {remove() {}}, addEventListener() {}};
const move = deliveryWalker(lane, {style: {}});
move('job:1', 87);
move('job:1', null, false, true);
assert.equal(lane.style.transform, 'translateX(87%)');
move('job:2', null, false, true);
assert.equal(lane.style.transform, 'translateX(0%)');
""")
