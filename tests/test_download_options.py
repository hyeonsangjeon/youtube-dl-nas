"""Public per-download option contract. Never forward caller-provided command lines."""
import json
from unittest.mock import patch

import pytest
from yt_dlp import YoutubeDL, parse_options

from test_collections import (
    AUTH, BASE, client, isolated_backend, login, restart_backend, server, stable_public_source_network,
)
import download_options as options


ENDPOINTS = ("/youtube-dl/q", "/youtube-dl/rest", BASE + "/downloads")
URL = "https://media.example.org/video"
PATTERN = "%(upload_date>%Y-%m-%d)s - %(channel)s - %(title)s.%(ext)s"
ARGS = ["-o", PATTERN, "-r", "4.2M", "-N", "3", "--embed-metadata", "--no-mtime"]
CANONICAL = ["--limit-rate", "4.2M", "--concurrent-fragments", "3", "--embed-metadata", "--no-mtime"]


@pytest.mark.parametrize("endpoint", ENDPOINTS)
def test_supported_args_are_preserved_through_restart_completion_and_retry(client, isolated_backend, monkeypatch, endpoint):
    login(client)
    result = client.post_json(endpoint, {"url": URL, "resolution": "best", "yt_dlp_args": ARGS}, headers=AUTH)
    assert result.json["queued"]
    before = server.pending_queue_jobs()[0]
    restart_backend(monkeypatch)
    job = server.pending_queue_jobs()[0]
    for snapshot in (before, job, server.public_queue_job(job)):
        assert snapshot["filename_template"] == PATTERN and snapshot["yt_dlp_args"] == CANONICAL

    cmd = server.build_youtube_dl_cmd(job)
    assert cmd.count("-o") == 1
    assert cmd[-1] == URL and "--progress" in cmd and "--no-embed-info-json" in cmd
    parsed = parse_options(cmd[1:]).ydl_opts
    assert parsed["concurrent_fragment_downloads"] == 3 and not parsed["noprogress"]
    assert abs(parsed["ratelimit"] - 4.2 * 1024 ** 2) < 1
    with YoutubeDL(parsed) as downloader:
        result = downloader.prepare_filename({
            "title": "Harbor", "upload_date": "20261227", "channel": "Studio",
            "extractor_key": "Test", "id": "p001", "ext": "mp4",
        })
        assert result.endswith("2026-12-27 - Studio - Harbor__Test_p001.mp4")

    item = server.build_completed_history_item(job, {
        "filepath": str(isolated_backend[0] / "saved__Test_p001.mp4"), "id": "p001", "extractor_key": "Test",
    }, {})
    assert item["yt_dlp_args"] == CANONICAL
    server.download_manager.download_history = [{**item, "status": "failed", "failure_code": "format_unavailable"}]
    server.download_manager.save_history()
    with server.dl_q.mutex:
        server.dl_q.queue.clear()
    server.persist_queue_state()
    assert client.post_json("/youtube-dl/history/retry/" + item["uuid"], {"resolution": "720p"}).json["queued"]
    retried = server.pending_queue_jobs()[0]
    assert retried["resolution"] == "720p"
    assert retried["yt_dlp_args"] == CANONICAL and retried["filename_template"] == PATTERN


@pytest.mark.parametrize("endpoint", ENDPOINTS)
@pytest.mark.parametrize("payload,code", [
    ({"filename_template": "folder/%(title)s"}, "invalid_filename_template"),
    ({"yt_dlp_args": ["--output", "%(not_supported)s"]}, "invalid_filename_template"),
    ({"yt_dlp_args": ["--paths", "test"]}, "invalid_yt_dlp_args"),
    ({"yt_dlp_args": "--limit-rate 2M"}, "invalid_yt_dlp_args"),
    ({"yt_dlp_args": ["--audio-quality", "192K"]}, "invalid_yt_dlp_args"),
    ({"yt_dlp_args": ["-o", "%(title)s"], "filename_title": "Ambiguous"}, "invalid_filename_template"),
])
def test_api_rejects_invalid_options_without_enqueueing(client, endpoint, payload, code):
    login(client)
    with patch.object(server, "enqueue_download") as enqueue:
        result = client.post_json(endpoint, {"url": URL, "resolution": "best", **payload}, headers=AUTH, status=400)
        assert result.json["code"] == code
        assert not enqueue.called


@pytest.mark.parametrize("pattern", [
    "", None, False, 12, {}, [], "   ", "x" * 81, "한" * 28, "%(title)s" * 9, ".hidden", "name.",
    "~home", "$HOME", "one..two", "-bad", "%(title)s/%(id)s", "a\\b", "a\x00", "not\nallowed",
    "one\u202etwo", "a:", "a|b", "wrong.%(ext)s.bak", "%(title)300s", "%(title|custom)s", "%(foo)s",
])
def test_template_validation_is_applied_to_stored_jobs(pattern):
    job = {"url": URL, "resolution": "720p", "filename_template": pattern}
    assert server.normalize_queue_job(job, restored=True) is None
    with pytest.raises(ValueError):
        server.build_youtube_dl_cmd(job)


@pytest.mark.parametrize("args", [
    [None], [1], [["-o"]], ["--limit-rate", "0K"], ["-r", "10G"], ["-N", "20"], ["--retries", "infinite"],
    ["--no-mtime", "--mtime"], ["--no-embed-chapters", "--embed-chapters"], ["--embed-metadata=true"],
    ["--output"], ["-o", "one", "--output=two"], ["-r", "1M", "--limit-rate=2M"], ["-o", "x" * 181],
    ["--exec", "ignored"], ["--config-locations", "ignored"], ["--print", "ignored"], ["--no-progress"],
    ["--"], ["--proxy", "ignored"], ["--fragment-retries", "11"], ["--audio-quality", "600K"],
])
def test_option_validation_is_applied_to_stored_jobs(args):
    assert server.normalize_queue_job({"url": URL, "resolution": "audio-mp3", "yt_dlp_args": args}, restored=True) is None


def test_capabilities_and_common_aliases(client):
    data = client.get(BASE + "/capabilities", headers=AUTH).json["download_options"]
    assert data["aliases"]["-o"] == "--output"
    assert "%(title)s" in data["filename_template_fields"]
    assert "--exec" not in json.dumps(data)
    spec = {"yt_dlp_args": ["--output=Lesson.%(ext)s", "-R", "2", "--fragment-retries=5",
                            "--audio-quality", "192K", "--limit-rate=65536"]}
    normalized = options.normalize(spec, "audio-mp3")
    assert normalized["filename_template"] == "Lesson.%(ext)s"
    assert normalized["yt_dlp_args"] == [
        "--retries", "2", "--fragment-retries", "5", "--audio-quality", "192K", "--limit-rate", "65536",
    ]


@pytest.mark.parametrize("resolution", ["vtt|en", "audio-mp3", "best"])
def test_custom_templates_keep_a_bounded_filename_and_identity(resolution):
    job = server.create_queue_job("https://youtu.be/abc?t=24", resolution, "web", section_mode="from_timestamp",
                                  filename_template="수업 %(playlist_index)03d - %(uploader)s - %(title)s")
    template = server.download_output_template(job)
    with YoutubeDL({"outtmpl": template, "quiet": True, "windowsfilenames": True}) as ydl:
        filename = ydl.prepare_filename({
            "title": "한" * 400, "uploader": "現" * 400, "playlist_index": 3,
            "extractor_key": "Test", "id": "p001", "ext": "mp4",
        })
        assert filename.startswith("수업 003 - ")
        assert filename.endswith("__from_24s__Test_p001.mp4")
        assert len(filename.encode()) < 255


def test_optional_fields_do_not_change_old_jobs():
    job = server.create_queue_job(URL, "best", "web")
    assert not options.saved(job)
    assert server.download_output_template(job) == server.YTDLP_OUTPUT_TEMPLATE
