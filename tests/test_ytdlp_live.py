"""Exercise the real yt-dlp CLI against a throttled, local-only media source."""

import json
import os
import shutil
import subprocess
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import pytest
from yt_dlp import parse_options

from test_collections import REAL_FETCH_MEDIA_METADATA, isolated_backend, server


MEDIA = bytes(range(256)) * 4096
LOCAL_OPTIONS = ["--ignore-config", "--no-cache-dir", "--no-plugin-dirs", "--retries", "0"]


@pytest.fixture
def media_dir(tmp_path):
    directory = tmp_path / "origin"
    directory.mkdir()
    return directory


@pytest.fixture
def media_origin(monkeypatch, isolated_backend, media_dir):
    for name in ("known.mp4", "unknown.mp4"):
        (media_dir / name).write_bytes(MEDIA)

    class Media(SimpleHTTPRequestHandler):
        def send_header(self, keyword, value):
            if self.path != "/unknown.mp4" or keyword.lower() != "content-length":
                super().send_header(keyword, value)

        def copyfile(self, source, outputfile):
            try:
                super().copyfile(source, outputfile)
            except (BrokenPipeError, ConnectionResetError):
                # The generic extractor may close a probe after seeing its headers.
                pass

    # Use the same yt-dlp as pytest, even when the venv isn't activated.
    monkeypatch.setenv("PATH", str(Path(sys.executable).parent), prepend=os.pathsep)
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    monkeypatch.setattr(server, "YDLNAS_ALLOW_PRIVATE_SOURCES", True)
    monkeypatch.setattr(server, "load_auth_data", lambda: {})
    monkeypatch.setattr(server, "fetch_media_metadata", REAL_FETCH_MEDIA_METADATA)
    # Spread 1 MiB over multiple progress intervals without external bandwidth.
    monkeypatch.setattr(
        server, "YTDLP_EXTRA_ARGS",
        " ".join(LOCAL_OPTIONS) + " --limit-rate 512K --no-resize-buffer --buffer-size 32K",
    )
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Media, directory=media_dir)) as origin:
        thread = Thread(target=origin.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{origin.server_port}"
        finally:
            origin.shutdown()
            thread.join(timeout=5)


def test_legacy_after_move_silences_progress_even_with_newline(media_origin, tmp_path):
    # Preserve the relevant 26.1221 options independently of the fixed builder.
    output = tmp_path / "legacy.mp4"
    cmd = [
        "yt-dlp", *LOCAL_OPTIONS, "--newline", "-o", str(output),
        "--print", f"after_move:{server.YTDLP_ITEM_PREFIX}{server.YTDLP_ITEM_TEMPLATE}",
        f"{media_origin}/known.mp4",
    ]
    opts = parse_options(cmd[1:]).ydl_opts
    assert opts["progress_with_newline"] and opts["quiet"] and opts["noprogress"]
    result = subprocess.run(
        cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
        env=server.child_process_environment(), timeout=20,
    )
    assert output.read_bytes() == MEDIA
    assert "[download]" not in result.stdout
    assert any(server.parse_completed_output_line(line) for line in result.stdout.splitlines())


def run_worker(url, isolated_backend, monkeypatch):
    downloads, _ = isolated_backend
    job = server.create_queue_job(url, "best", "web")
    manager = server.download_manager
    progress = []
    transfers = []
    saved_at_100 = []

    def saved_on_disk():
        # Inspect durable state at the instant the legacy client sees 100%.
        path = Path(manager.history_file)
        rows = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []
        return any(
            row["job_id"] == job["id"] and row["status"] == "completed" and row["progress"] == 100
            and (downloads / row["relative_path"]).is_file()
            for row in rows
        )

    def observe(message):
        kind, _, payload = message.partition(", ")
        if kind == "[PROGRESS]":
            progress.append(float(payload))
            if progress[-1] == 100:
                saved_at_100.append(saved_on_disk())
        elif kind == "[TRANSFER]" and manager.active_process and manager.active_process.poll() is None:
            snapshot = json.loads(payload)
            # Reconnecting and polling clients read this same state.
            assert snapshot.items() <= manager.current_download.items()
            transfers.append(snapshot)

    monkeypatch.setattr(manager, "broadcast_to_all_clients", observe)
    server.download(job)

    item, = manager.download_history
    assert item["status"] == "completed" and item["progress"] == 100
    assert saved_at_100 == [True]
    assert all(t["job_id"] == job["id"] and 0 <= t["progress"] < 100 for t in transfers)
    assert progress == sorted(progress)

    opts = parse_options(server.build_youtube_dl_cmd(job)[1:]).ydl_opts
    assert opts["progress_with_newline"] and not opts["noprogress"]
    assert "after_move" in opts["forceprint"]
    return downloads / item["relative_path"], progress, transfers


@pytest.mark.parametrize("source", ["known", "unknown"])
def test_real_worker_reports_live_bytes_and_saves_final_file(media_origin, isolated_backend, monkeypatch, source):
    output, progress, transfers = run_worker(f"{media_origin}/{source}.mp4", isolated_backend, monkeypatch)
    assert server.download_manager.download_history[0]["media_id"] == source
    assert output.read_bytes() == MEDIA
    # Count only intermediate samples observed while the child was still running.
    live = [t for t in transfers if 0 < (t.get("downloaded_bytes") or 0) < len(MEDIA)]
    counts = [t["downloaded_bytes"] for t in live]
    assert counts == sorted(counts) and len(set(counts)) >= 3
    assert all(t["status"] == "downloading" and t["phase"] == "video" for t in live)
    assert any(t["speed"] for t in live)
    if source == "unknown":
        assert all(t["progress_indeterminate"] and t["total_bytes"] is None and not t["eta"] for t in live)
        return

    assert any(t["speed"] and t["eta"] for t in live)
    assert len({p for p in progress if 0 < p < 100}) >= 3
    for sample in live:
        assert sample["total_bytes"] == len(MEDIA)
        assert not sample["progress_indeterminate"]
        assert sample["progress"] == pytest.approx(100 * sample["downloaded_bytes"] / len(MEDIA), abs=1)


@pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="needs FFmpeg tools")
def test_real_dash_progress_through_merge(media_dir, media_origin, isolated_backend, monkeypatch):
    video, audio = media_dir / "video.mp4", media_dir / "audio.m4a"
    subprocess.run([
        "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=160x90:rate=10:duration=12",
        "-f", "lavfi", "-i", "sine=duration=12",
        "-map", "0:v", "-c:v", "mpeg4", "-q:v", "6", video,
        "-map", "1:a", "-c:a", "aac", "-b:a", "128k", audio,
    ], check=True, timeout=20)
    video_size, audio_size = video.stat().st_size, audio.stat().st_size
    total = video_size + audio_size
    # Expose exact sizes to yt-dlp before it starts the first track.
    (media_dir / "split.mpd").write_text(f"""
        <MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:yt="http://youtube.com/yt/2012/10/10"
             mediaPresentationDuration="PT12S"><Period>
          <AdaptationSet><Representation id="v" mimeType="video/mp4" codecs="mp4v.20">
            <BaseURL yt:contentLength="{video_size}">video.mp4</BaseURL></Representation></AdaptationSet>
          <AdaptationSet><Representation id="a" mimeType="audio/mp4" codecs="mp4a.40.2">
            <BaseURL yt:contentLength="{audio_size}">audio.m4a</BaseURL></Representation></AdaptationSet>
        </Period></MPD>
    """, encoding="utf-8")
    output, _, transfers = run_worker(f"{media_origin}/split.mpd", isolated_backend, monkeypatch)
    last_video = [t for t in transfers if t["phase"] == "video"][-1]
    first_audio = next(t for t in transfers if t["phase"] == "audio")
    assert last_video["downloaded_bytes"] == video_size < first_audio["downloaded_bytes"] < total
    for sample in (last_video, first_audio):
        assert sample["total_bytes"] == total and not sample["progress_indeterminate"]
        assert sample["progress"] == pytest.approx(100 * sample["downloaded_bytes"] / total, abs=0.1)
    assert any(t["phase"] == "merging" and t["progress"] == 99 for t in transfers)
    probe = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "json", output,
    ], timeout=10)
    assert sorted(s["codec_type"] for s in json.loads(probe)["streams"]) == ["audio", "video"]


def test_real_yt_dlp_download_uses_the_requested_output_pattern(media_origin, isolated_backend):
    job = server.create_queue_job(
        f"{media_origin}/known.mp4", "best", "api",
        yt_dlp_args=["-o", "Workshop - %(title)s.%(ext)s", "-r", "2M", "--retries", "2"],
    )
    result = subprocess.run(
        server.build_youtube_dl_cmd(job), check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, env=server.child_process_environment(), timeout=20,
    )
    rows = [server.parse_completed_output_line(line) for line in result.stdout.splitlines()]
    [output] = [row for row in rows if row]
    final = Path(output["filepath"])
    assert final.parent.resolve() == isolated_backend[0].resolve()
    assert final.name.startswith("Workshop - known__Generic_") and final.suffix == ".mp4"
    assert final.read_bytes() == MEDIA
    assert server.PROGRESS_PREFIX in result.stdout
