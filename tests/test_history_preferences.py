"""Only non-sensitive display settings should survive a dashboard reload."""

import shutil
import subprocess
from pathlib import Path

import pytest


NODE = shutil.which("node")
LOGIC = Path(__file__).resolve().parents[1] / "static" / "logical_js" / "logic.js"
pytestmark = pytest.mark.skipif(not NODE, reason="Node.js is unavailable")


def run_preferences_test(body):
    script = """
const assert = require('assert').strict;
// Load the dashboard's functions without starting the browser ready handler.
const page = { document: {}, $: () => ({ ready() {} }) };
require('vm').runInNewContext(require('fs').readFileSync(process.argv[1], 'utf8'), page);
const settingsKey = 'youtube-dl-nas.history-prefs.v1';
const values = new Map();
const storage = {
  getItem: key => values.get(key) || null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key)
};
const prefs = page.historyPreferences(storage);
""" + body
    subprocess.run([NODE, "-e", script, str(LOGIC)], check=True)


def test_history_migration_drops_old_urls_and_queries_but_preserves_display_preferences():
    run_preferences_test("""
const display = {sort: 'title-asc', status: 'completed', type: 'video', view: 'grid'};
values.set('downloadState', JSON.stringify({
  downloadHistory: [{title: 'My private file', url: 'https://example.org/secret'}], lastUpdate: Date.now()
}));
values.set('historyPrefs', JSON.stringify({...display, search: 'old private text'}));
values.set('ydlnasDownloadProfile:v1', 'keep');
const restored = prefs.load();
assert.deepEqual({...restored}, {...display, search: ''});
assert.equal(values.has('downloadState'), false);
assert.equal(values.has('historyPrefs'), false);
assert.equal(values.get('ydlnasDownloadProfile:v1'), 'keep');
assert.deepEqual(JSON.parse(values.get(settingsKey)), display);
prefs.save({...restored, search: 'new private text', title: 'hidden', view: 'list'});
assert.deepEqual(JSON.parse(values.get(settingsKey)), {...display, view: 'list'});
""")


def test_history_preferences_do_not_clear_unrelated_data_or_restore_unknown_values():
    run_preferences_test("""
const legacy = [['downloadState', '{"otherApp":true}'], ['historyPrefs', '{"search":"other app"}']];
for (const [key, value] of legacy) values.set(key, value);
const expected = {sort: 'date-desc', status: 'all', type: 'all', view: 'list', search: ''};
assert.deepEqual({...prefs.load()}, expected);
assert.deepEqual([...values], legacy);
values.set(settingsKey, '{"type":"unrecognized","view":"bad","sort":"name","search":"old"}');
assert.deepEqual({...prefs.load()}, expected);
values.set(settingsKey, '{bad json');
assert.deepEqual({...prefs.load()}, expected);
const blocked = page.historyPreferences(null);
assert.deepEqual({...blocked.load()}, expected);
assert.doesNotThrow(() => blocked.save(expected));
""")


def test_history_caching_is_not_reintroduced_on_browser_events():
    dashboard = LOGIC.read_text(encoding="utf-8")
    assert "saveLocalState(" not in dashboard
    assert "restoreLocalState(" not in dashboard
    assert "downloadHistory:" not in dashboard
    assert "wsEventBus.send('[REQUEST_HISTORY]')" not in dashboard
    assert 'messageType === "[HISTORY_RESTORE_COMPLETE]"' in dashboard
    assert "if (!historyLoaded && !isHistoryRestoring" in dashboard
