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
SCRIPTS = ROOT / "static" / "logical_js"
NODE = shutil.which("node")


def run_javascript(source):
    if not NODE:
        pytest.skip("Node.js is unavailable")
    completed = subprocess.run(
        [NODE, "-e", source, str(SCRIPTS)],
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(completed.stdout)


def test_delivery_uses_live_transfer_progress_only():
    result = run_javascript("""
const { deliveryProgress } = require(process.argv[1] + '/media-ui.js');
const states = [
    null, 'checking', 'ready', 'extracting_info', 'queued', 'canceling', 'canceled',
    'failed', 'duplicate', 'completed', 'downloading', 'downloading_file', 'merging'
];
const percentages = [0, '33.5', -20, 120, 'unknown'];
process.stdout.write(JSON.stringify([
    states.map(status => deliveryProgress(status && {status, progress: 45})),
    percentages.map(progress => deliveryProgress({status: 'downloading', progress}))
]));
""")
    assert result == [[None] * 10 + [45, 45, 45], [0, 33.5, 0, 100, 0]]


def test_delivery_walker_retargets_and_stops_between_downloads():
    result = run_javascript("""
const { deliveryWalker } = require(process.argv[1] + '/media-ui.js');
let now = 0, next, finishStep, changeMotion;
const classes = new Set();
const reduced = {matches: false, addEventListener: (_, fn) => { changeMotion = fn; }};
global.window = {
    matchMedia: () => reduced, performance: { now: () => now },
    requestAnimationFrame: cb => { next = cb; return 1; },
    cancelAnimationFrame: () => { next = null; }
};
const lane = {style: {}, classList: {add: x => classes.add(x), remove: x => classes.delete(x)},
              addEventListener: (_, fn) => { finishStep = fn; }};
const fill = {style: {}};
const move = deliveryWalker(lane, fill);
const progress = () => parseFloat(lane.style.transform.slice('translateX('.length));
function tick(ms) {
    const cb = next;
    next = null;
    cb(now += ms);
    return progress();
}
move('a', 10);
const start = progress();
move('a', 30);
const first = tick(100);
move('a', 65);
const second = tick(100);
for (let i = 0; next && i < 150; i++) tick(16);
const end = progress();
finishStep({animationName: 'courier-step'});
const resting = !next && !classes.size && fill.style.transform === 'translateX(-35%)';
move('a', 80);
const resumed = tick(2400) === 80 && !next;
move('a', 3);
const restarted = progress() === 3 && !next && !classes.size;
move('a', 90);
tick(100);
move('b', 5);
const restored = resumed && restarted && progress() === 5 && !next && !classes.size;
move('b', 70);
tick(50);
move('b', 70, true);
const paused = progress() === 70 && !next;
move('b', 81);
reduced.matches = true;
changeMotion();
move('b', 89);
const still = progress() === 89 && !next && !classes.size;
move(null, null);
process.stdout.write(JSON.stringify([start, first, second, end, resting, restored, paused, still, progress()]));
""")
    start, first, second, end, resting, restored, paused, still, cleared = result
    assert start == 10 and start < first < 30 and first < second < end == 65
    assert resting and restored and paused and still and cleared == 0


def test_delivery_counts_each_saved_output_once_per_job():
    result = run_javascript("""
const count = require(process.argv[1] + '/media-ui.js').deliveryCounter();
const first = {uuid: 'mp4', job_id: 'one', status: 'completed'};
const items = [
    {...first, status: 'failed'}, {...first, status: 'canceled'}, first, first,
    {...first, uuid: 'srt'}, first, {...first, job_id: 'two'},
    {uuid: 'legacy', status: 'completed'}, {...first, file_exists: false}
];
process.stdout.write(JSON.stringify(items.map(count)));
""")
    assert result == [0, 0, 1, 0, 2, 0, 1, 1, 0]


def test_preview_selection_never_includes_invalid_or_out_of_range_candidates():
    result = run_javascript("""
const workspace = require(process.argv[1] + '/workspace.js');
const items = [
  {id: 'new', status: 'new'},
  {id: 'existing', status: 'already_downloaded'},
  {id: 'queued', status: 'already_queued'},
  {id: 'unknown', status: 'date_unknown'},
  {id: 'outside', status: 'outside_date_range'},
  {id: 'invalid', status: 'invalid'}
];
process.stdout.write(JSON.stringify([
  workspace.selectionForPlan(items, ['new', 'existing', 'queued', 'outside', 'invalid']),
  workspace.selectionForPlan(items, ['unknown', 'unknown', 'outside']),
  workspace.selectionForPlan(items, [])
]));
""")
    assert result == [
        {
            "selected_item_ids": ["new", "existing", "queued"],
            "include_unknown_dates": [],
        },
        {
            "selected_item_ids": ["unknown"],
            "include_unknown_dates": ["unknown"],
        },
        {"selected_item_ids": [], "include_unknown_dates": []},
    ]


def test_collection_progress_handles_failed_and_missing_items_without_nan():
    result = run_javascript("""
const workspace = require(process.argv[1] + '/workspace.js');
process.stdout.write(JSON.stringify([
  workspace.progressSummary({queued: 2, running: 1, completed: 3, skipped: 2, failed: 1, missing: 1}),
  workspace.progressSummary({queued: -2, running: 'not-a-number', completed: Infinity}),
  workspace.progressSummary(null)
]));
""")
    assert result[0]["total"] == 10
    assert result[0]["percent"] == 70
    assert result[0]["counts"]["missing"] == 1
    assert result[1]["total"] == result[2]["total"] == 0
    assert result[1]["percent"] == result[2]["percent"] == 0


def test_member_badge_preserves_mounted_provenance_without_changing_progress():
    result = run_javascript("""
const workspace = require(process.argv[1] + '/workspace.js');
process.stdout.write(JSON.stringify([
  workspace.memberStatus({status: 'completed', file_exists: true, source: 'mounted_folder'}),
  workspace.memberStatus({status: 'completed', file_exists: true, metadata_status: 'missing'}),
  workspace.memberStatus({status: 'completed', file_exists: true, source: 'history', metadata_status: 'saved'}),
  workspace.memberStatus({status: 'queued', file_exists: false, metadata_status: 'missing'}),
  workspace.memberStatus({status: 'failed', file_exists: true, metadata_status: 'missing'}),
  workspace.memberStatus({status: 'missing', file_exists: false, source: 'mounted_folder'}),
  workspace.progressSummary({completed: 2}).counts.completed
]));
""")
    assert result == ["file_only", "file_only", "completed", "queued", "failed", "missing", 2]


def test_six_client_configs_use_native_transports_and_client_specific_secrets():
    result = run_javascript("""
const clients = require(process.argv[1] + '/mcp-clients.js');
process.stdout.write(JSON.stringify(Object.fromEntries(clients.clientIds.map(id => [
  id, clients.setup(id, 'https://nas.example/youtube-dl/mcp')
]))));
""")
    assert set(result) == {"codex", "claude-code", "vscode", "cursor", "gemini", "opencode"}
    assert 'bearer_token_env_var = "YDLNAS_MCP_TOKEN"' in result["codex"]["config"]
    claude = json.loads(result["claude-code"]["config"])["mcpServers"]["youtube-dl-nas"]
    assert claude["type"] == "http"
    assert claude["headers"]["Authorization"] == "Bearer ${YDLNAS_MCP_TOKEN}"
    vscode = json.loads(result["vscode"]["config"])
    assert vscode["servers"]["youtube-dl-nas"]["headers"]["Authorization"] == "Bearer ${input:ydlnasToken}"
    assert vscode["inputs"][0]["password"] is True
    cursor = json.loads(result["cursor"]["config"])["mcpServers"]["youtube-dl-nas"]
    assert cursor["headers"]["Authorization"] == "Bearer ${env:YDLNAS_MCP_TOKEN}"
    gemini = json.loads(result["gemini"]["config"])["mcpServers"]["youtube-dl-nas"]
    assert gemini["httpUrl"] == "https://nas.example/youtube-dl/mcp"
    assert "url" not in gemini
    assert "trust" not in gemini
    opencode = json.loads(result["opencode"]["config"])["mcp"]["youtube-dl-nas"]
    assert opencode["type"] == "remote"
    assert opencode["oauth"] is False
    assert opencode["headers"]["Authorization"] == "Bearer {env:YDLNAS_MCP_TOKEN}"
    assert all("mcp-remote" not in entry["config"] for entry in result.values())


def test_client_setup_rejects_credentials_and_preserves_the_same_origin_prefix():
    result = run_javascript("""
const clients = require(process.argv[1] + '/mcp-clients.js');
const endpoints = [
  'https://user:password@nas.example/youtube-dl/mcp',
  'https://nas.example/youtube-dl/mcp?token=secret',
  'file:///youtube-dl/mcp',
  'https://nas.example/sse'
];
process.stdout.write(JSON.stringify({
  rejected: endpoints.map(url => {
    try { clients.setup('codex', url); return false; } catch (error) { return error instanceof TypeError; }
  }),
  lan: clients.setup('cursor', 'http://192.168.1.10:8080/youtube-dl/mcp').config
}));
""")
    assert all(result["rejected"])
    assert json.loads(result["lan"])["mcpServers"]["youtube-dl-nas"]["url"] == (
        "http://192.168.1.10:8080/youtube-dl/mcp"
    )


def test_collection_search_includes_nested_paths_and_unicode_names():
    result = run_javascript("""
const workspace = require(process.argv[1] + '/workspace.js');
const items = [
  {id: 1, name: 'Garden', description: 'Urban gardening'},
  {id: 2, title: 'A video', relative_path: 'collections/seoul--abcd/서울.mp4'},
  {id: 3, title: 'ＡＢＣ'}
];
process.stdout.write(JSON.stringify([
  workspace.searchItems(items, 'GARDEN').map(item => item.id),
  workspace.searchItems(items, 'seoul--abcd').map(item => item.id),
  workspace.searchItems(items, '서울').map(item => item.id),
  workspace.searchItems(items, 'abc').map(item => item.id)
]));
""")
    assert result == [[1], [2], [2], [2, 3]]


def test_shared_media_helpers_escape_metadata_and_use_only_uuid_file_routes():
    result = run_javascript("""
const media = require(process.argv[1] + '/media-ui.js');
process.stdout.write(JSON.stringify({
  escaped: media.escapeHtml('<img src=x onerror="alert(1)">'),
  unsafe: media.safeThumbnailUrl('javascript:alert(1)'),
  local: media.safeThumbnailUrl('/static/thumbnail/abc'),
  path: media.fileHref({uuid: '../<x>', relative_path: '/private/file'}, false),
  bytes: media.formatBytes(1024, 'en'),
  invalidBytes: media.formatBytes(Infinity, 'en')
}));
""")
    assert result["escaped"] == "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"
    assert result["unsafe"] == ""
    assert result["local"] == "/static/thumbnail/abc"
    assert result["path"] == "/static/downfolder/..%2F%3Cx%3E"
    assert result["bytes"] == "1.0 KB"
    assert result["invalidBytes"] == "0 B"


def test_subtitle_timestamps_are_stable_for_hours_and_invalid_values():
    result = run_javascript("""
const search = require(process.argv[1] + '/library-search.js');
process.stdout.write(JSON.stringify([0, 12.5, 90, 3601, -5, 'invalid', Infinity].map(search.timeLabel)));
""")
    assert result == ["0:00", "0:12", "1:30", "1:00:01", "0:00", "0:00", "0:00"]


def test_workspace_navigation_deep_links_and_shared_media_are_wired():
    template = (ROOT / "static" / "template" / "index.tpl").read_text(encoding="utf-8")
    logic = (SCRIPTS / "logic.js").read_text(encoding="utf-8")
    workspace = (SCRIPTS / "workspace.js").read_text(encoding="utf-8")

    for route in ("/youtube-dl", "/youtube-dl/collections", "/youtube-dl/ai-connect"):
        assert f'href="{route}"' in template
    assert 'aria-current="page"' in template
    assert 'href="#main-content"' in template
    assert 'src="youtube-dl/static/' not in template
    assert 'href="youtube-dl/static/' not in template
    assert template.index("media-ui.js") < template.index("logic.js")
    assert template.index("media-ui.js") < template.index("library-search.js") < template.index("logic.js")
    assert "requestedHistoryUuid = pageParams.get('item')" in logic
    assert "item.relative_path || ''" in logic
    assert "window.YDLNAS_MEDIA_UI.openPreview(item, translate, startSeconds)" in logic
    assert "media.openPreview(item, t)" in workspace
    assert "window.YDLNAS_MEDIA_UI.trapFocus(event" in logic
    assert "media.trapFocus(event, dialog)" in workspace
    assert "document.querySelector('dialog[open]')" in logic
    assert "criteriaText(plan.criteria)" in workspace


def test_ai_connect_does_not_persist_raw_tokens_in_the_browser():
    workspace = (SCRIPTS / "workspace.js").read_text(encoding="utf-8")
    template = (ROOT / "static" / "template" / "ai-connect.tpl").read_text(encoding="utf-8")

    assert "localStorage" not in workspace
    assert "sessionStorage" not in workspace
    assert "console.log" not in workspace
    assert 'id="connection-token" type="password" readonly' in template
    assert "win.addEventListener('pagehide', clearSecret)" in workspace
    assert "byId('connection-token').value = ''" in workspace
    assert "cache: 'no-store'" in workspace


WORKSPACE_ROUTES = [
    ("downloads", ""),
    ("collections", ""),
    ("collections", "test-collection"),
    ("ai-connect", ""),
]


def render_workspace(page="downloads", collection_id="", locale="en"):
    from i18n import catalog_json, get_translator, locale_options

    return template(
        "static/template/index.tpl",
        template_lookup=[str(ROOT)],
        page=page,
        collection_id=collection_id,
        locale=locale,
        locale_json=json.dumps(locale),
        locale_options=locale_options(),
        locale_next="/youtube-dl",
        translations_json=catalog_json(locale),
        shared_url_json='""',
        userNm="demo-user",
        app_version="test",
        t=get_translator(locale),
    )


@pytest.mark.parametrize("page,collection_id", WORKSPACE_ROUTES)
def test_shared_template_renders_each_route_without_losing_navigation(page, collection_id):
    rendered = render_workspace(page, collection_id)
    assert rendered.count('id="main-content"') == 1
    assert rendered.count('aria-current="page"') == 1
    assert f'data-page="{page}"' in rendered
    if page == "downloads":
        assert 'id="form1"' in rendered
        assert "/logical_js/logic.js" in rendered
        assert "/logical_js/workspace.js" not in rendered
    else:
        assert 'id="form1"' not in rendered
        assert "/logical_js/workspace.js" in rendered
        assert "/logical_js/logic.js" not in rendered
    if page == "collections":
        assert "Collect URLs" in rendered
        assert 'id="batch-plan"' in rendered
    if page == "ai-connect":
        assert "Save this token now" in rendered
        assert "YOUR_MCP_TOKEN" in rendered


@pytest.mark.parametrize("page,collection_id", WORKSPACE_ROUTES)
@pytest.mark.parametrize("locale", ["en", "ko-KR", "pl-PL", "zh-CN"])
def test_banner_scene_controls_are_localized_and_bundled(page, collection_id, locale):
    from i18n import get_translator

    t = get_translator(locale)
    doc = BeautifulSoup(render_workspace(page, collection_id, locale), "html.parser")
    camera = doc.select_one('button[aria-controls="banner-photo-dialog"]')
    assert camera["type"] == "button"
    assert camera["aria-haspopup"] == "dialog"
    assert camera["aria-label"] == t("banner.edit")
    editor = doc.find("dialog", id=camera["aria-controls"])
    assert editor.find(id=editor["aria-labelledby"]).get_text(strip=True) == t("banner.edit")
    assert editor.find(id=editor["aria-describedby"]).get_text(strip=True) == t("banner.local")

    # The shortcuts and the editor must agree on each numbered scene. Neither
    # may submit the surrounding download form.
    scenes = ["harbor", "forest", "rooftop", "moon"]
    shortcuts = doc.select(".banner-tools button[data-theme]")
    presets = editor.select("button[data-theme]")
    for buttons in (shortcuts, presets):
        assert [button["data-theme"] for button in buttons] == scenes
        assert buttons[0].find_parent(role="group")["aria-label"] == t("banner.scenes")
        for button in buttons:
            assert button["type"] == "button"
            assert button["aria-pressed"] in ("true", "false")
            assert t("banner." + button["data-theme"]) in button["aria-label"]

    for preset in presets:
        filename = preset["data-theme"] + ".webp"
        assert preset.img["src"].partition("?")[0] == "/youtube-dl/static/images/" + filename
        assert (ROOT / "static" / "images" / filename).stat().st_size > 0
    scripts = [script["src"].partition("?")[0] for script in doc.select("script[src]")]
    assert "/youtube-dl/static/logical_js/banner-photo.js" in scripts
    assert (SCRIPTS / "banner-photo.js").stat().st_size > 0
    theme = doc.select_one('#theme-selector')
    assert theme.find_parent("label").select_one("span").get_text(strip=True) == t("theme.label")
    assert [(option["value"], option.get_text(strip=True)) for option in theme.select("option")] == [
        (value, t("theme." + value)) for value in ("system", "light", "dark")
    ]
    assert "/youtube-dl/static/logical_js/theme.js" in scripts
    assert (ROOT / "static/images/harbor-night.webp").stat().st_size > 0
    assert doc.select_one('link[rel="icon"]')["href"].startswith("/youtube-dl/static/pwa/favicon-32.png")
    assert doc.select_one('link[rel="apple-touch-icon"]')["sizes"] == "180x180"


@pytest.mark.parametrize("locale", ["en", "ko-KR", "pl-PL", "zh-CN"])
def test_download_form_order_and_accessible_tools(locale):
    from i18n import get_translator

    t = get_translator(locale)
    page = BeautifulSoup(render_workspace(locale=locale), "html.parser")
    assert page.select_one('#progress-container[hidden] .delivery-panda[aria-hidden="true"]')
    assert page.select_one('#progress-bar[role="progressbar"]')["aria-labelledby"] == "activity-title"
    pause = page.select_one('button#delivery-motion[hidden]')
    assert pause["type"] == "button"
    assert pause["aria-label"] == t("activity.pause_motion")
    assert pause.get_text(strip=True) == t("activity.motion")
    assert [el["id"] for el in page.select(".composer-grid :is(input, select, button)")] == [
        "url", "open-link-list", "selResolution", "selSubtitleLanguage", "send",
    ]
    trigger = page.select_one("#open-link-list")
    assert trigger["aria-label"] == t("links.heading")
    assert trigger["type"] == "button" and trigger["aria-haspopup"] == "dialog"
    review = page.select_one("dialog#" + trigger["aria-controls"])
    assert review.find_parent("form") is None
    assert review.select_one("#" + review["aria-labelledby"]).get_text(strip=True) == t("links.heading")
    assert review.select_one("#link-list-submit[disabled]")
    assert page.select_one('#storage-toggle[aria-controls="storage-details"][aria-expanded="false"]')
    assert page.select_one("#storage-details[hidden]")
    assert page.select_one('#selResolution option[value="best"]').get_text(strip=True) == t("composer.best")
    assert [group["label"] for group in page.select("#selResolution optgroup")] == [
        t("composer.video"), t("composer.audio"), t("composer.subtitle")
    ]
    assert page.select_one("#subtitleLanguageContainer").has_attr("hidden")
    assert [el["data-download-mode"] for el in page.select('.mode-tabs [aria-pressed="true"]')] == ["video"]
    assert page.select_one("#send").get_text(strip=True) == t("composer.submit")
    assert page.select_one("#clear-history").get_text(strip=True) == t("history.clear_rows")
    assert page.select_one("#history-search-scope")["aria-label"] == t("search.scope")
    assert [el["value"] for el in page.select("#history-search-scope option")] == ["files", "subtitles"]
    assert page.select_one("#subtitle-search-results").has_attr("hidden")
    for control, key in [("history-search-button", "history.search"), ("refresh-history", "history.refresh")]:
        assert page.select_one("#" + control)["aria-label"] == t(key)


@pytest.mark.parametrize("locale", ["en", "ko-KR", "pl-PL", "zh-CN"])
def test_new_connections_default_to_labeled_read_only_access_in_each_locale(locale):
    from i18n import get_translator

    t = get_translator(locale)
    page = BeautifulSoup(template(
        "static/template/ai-connect.tpl", template_lookup=[str(ROOT)], t=t,
    ), "html.parser")
    options = page.select("#connection-access option")
    assert options[0]["value"] == "search"
    assert options[0].get_text(strip=True) == t("connect.search_only")
    assert options[1].get_text(strip=True) == t("connect.manage_downloads")
    assert page.select_one("#connection-collection option")["value"] == ""
    for control in ("connection-name", "connection-access", "connection-collection"):
        assert page.select_one("#" + control).find_parent("label").select_one("span").get_text(strip=True)
    assert t("connect.search_privacy") in page.get_text()


@pytest.mark.parametrize("page,collection_id", WORKSPACE_ROUTES)
@pytest.mark.parametrize("locale", ["en", "ko-KR", "pl-PL", "zh-CN"])
def test_trusted_device_dialog_is_localized_and_outside_download_forms(page, collection_id, locale):
    from i18n import get_translator

    t = get_translator(locale)
    doc = BeautifulSoup(render_workspace(page, collection_id, locale), "html.parser")
    trigger = doc.select_one("#devices-open")
    assert trigger["type"] == "button"
    assert trigger["aria-label"] == t("devices.open")
    assert trigger["aria-haspopup"] == "dialog"
    # Banner preferences continue to use the username alone.
    assert trigger.select_one(".user-chip").get_text(strip=True) == "demo-user"

    dialog = doc.find("dialog", id=trigger["aria-controls"])
    assert dialog.find_parent("form") is None
    assert dialog.find(id=dialog["aria-labelledby"]).get_text(strip=True) == t("devices.title")
    assert dialog.find(id="devices-impact").get_text(strip=True) == t("devices.impact")
    assert dialog.find(id="devices-recovery").summary.get_text(strip=True) == t("devices.recovery")
    password = dialog.select_one("#devices-password")
    assert password["type"] == "password"
    assert password["autocomplete"] == "current-password"
    assert password.has_attr("required")
    assert password.find_parent("form")["method"] == "post"
    assert dialog.select_one("#devices-code").has_attr("readonly")
    scripts = [tag["src"].partition("?")[0].split("/")[-1] for tag in doc.select("script[src]")]
    for helper in ("device-name.js", "device-keys.js"):
        assert scripts.index(helper) < scripts.index("trusted-devices.js")


def test_workspace_session_checks_are_lightweight_and_stop_when_hidden():
    result = run_javascript("""
const { pollWorkspace } = require(process.argv[1] + '/workspace.js');
function simulate(page) {
    const actions = [];
    let tick;
    const win = {
        document: { visibilityState: 'visible' },
        dispatchEvent: event => actions.push(event.type),
        setInterval: (fn, ms) => { tick = fn; actions.push(ms); }
    };
    const state = {};
    pollWorkspace(win, page, state, () => actions.push('refresh'));
    tick(); tick(); tick();
    win.document.visibilityState = 'hidden';
    tick(); tick(); tick();
    win.document.visibilityState = 'visible';
    state.mutating = true;
    tick();
    return actions;
}
process.stdout.write(JSON.stringify([simulate('collections'), simulate('ai-connect')]));
""")
    check = "ydlnas:check-session"
    assert result == [
        [5000, "refresh", "refresh", "refresh", check],
        [5000, check, check, "refresh", check],
    ]
