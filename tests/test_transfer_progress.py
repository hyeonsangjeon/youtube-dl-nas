"""State transitions not easily forced by a local HTTP media server."""

import json

import pytest

from test_collections import isolated_backend, server
from transfer_progress import PROGRESS_PREFIX, TransferProgress


def hook(tracker, **data):
    return tracker.consume(PROGRESS_PREFIX + json.dumps(data))


def download(tracker, key="v", status="downloading", **values):
    return hook(tracker, id=key, vc="none" if key == "a" else "avc1",
                transfer={"status": status, **values})


def test_combined_estimate_resume_retries_and_playlist_boundary():
    tracker = TransferProgress("best")
    hook(tracker, index=1, count=2, formats=[
        {"format_id": "v", "filesize": 8192},
        {"format_id": "a", "filesize_approx": 2048},
    ])
    video = download(tracker, downloaded_bytes=4096, speed=1024, eta=4)
    assert (video["progress"], video["speed"], video["eta"]) == (40, "1.00 KiB/s", "00:06")
    assert video["total_is_estimate"]
    retry = download(tracker, downloaded_bytes=2048)
    assert retry["downloaded_bytes"] == 4096 and retry["progress"] == 40
    # An already downloaded track can report only a total in its finished hook.
    end_video = download(tracker, status="finished", total_bytes=8192)
    assert end_video["progress"] == 80
    audio = download(tracker, "a", downloaded_bytes=128, total_bytes=4096, speed=256)
    assert audio["progress"] >= end_video["progress"]
    assert audio["phase"] == "audio" and not audio["total_is_estimate"]
    assert (audio["downloaded_bytes"], audio["total_bytes"]) == (8320, 12288)
    done = download(tracker, "a", status="finished", downloaded_bytes=4096)
    assert done["progress"] == 99 and done["speed"] == done["eta"] == ""
    assert (done["playlist_index"], done["playlist_count"]) == (1, 2)
    second = hook(tracker, index=2, count=2, formats=[])
    assert second["progress_indeterminate"] and second["downloaded_bytes"] is None
    second = download(tracker, downloaded_bytes=100, total_bytes=1000)
    assert second["progress"] == 10 and second["playlist_index"] == 2


def test_incomplete_plan_shows_track_bytes_until_whole_size_is_known():
    tracker = TransferProgress("720p")
    hook(tracker, formats=[{"format_id": "v"}, {"format_id": "a"}])
    video = download(tracker, downloaded_bytes=225, total_bytes=300, speed=25, eta=3)
    assert video["progress_indeterminate"] and video["progress_scope"] == "transfer"
    assert (video["downloaded_bytes"], video["total_bytes"], video["eta"]) == (225, 300, "")
    download(tracker, status="finished", downloaded_bytes=300)
    audio = download(tracker, "a", downloaded_bytes=20)
    assert audio["progress_indeterminate"] and audio["total_bytes"] is None
    assert audio["phase"] == "audio" and audio["downloaded_bytes"] == 20
    known = download(tracker, "a", downloaded_bytes=40, total_bytes=100)
    assert known["progress_scope"] == "item" and not known["progress_indeterminate"]
    assert (known["downloaded_bytes"], known["total_bytes"], known["progress"]) == (340, 400, 85)


def test_bad_estimate_cannot_report_more_received_than_total():
    tracker = TransferProgress("best")
    first = download(tracker, downloaded_bytes=300, total_bytes_estimate=600, speed=1, eta=3661)
    assert first["total_is_estimate"] and first["eta"] == "01:01:01"
    growing = download(tracker, downloaded_bytes=650, total_bytes_estimate=600, speed=1)
    assert growing["progress_indeterminate"] and growing["total_bytes"] is None
    assert not growing["eta"]
    corrected = download(tracker, downloaded_bytes=700, total_bytes=1000)
    assert corrected["progress"] == 70 and not corrected["total_is_estimate"]


def test_only_recognized_events_affect_transfer():
    tracker = TransferProgress("audio-mp3")
    initial = tracker.state.copy()
    assert tracker.consume("[download] 100% at 4.00MiB/s ETA 00:00") is None
    assert tracker.consume(PROGRESS_PREFIX + "{") is None
    assert hook(tracker, transfer=["invalid"]) is None
    assert hook(tracker, status="started", postprocessor="ThumbnailsConvertor") is None
    for invalid in (-1, True, "300", float("inf"), float("nan")):
        assert download(tracker, downloaded_bytes=invalid) is None
    assert tracker.state == initial
    sample = download(tracker, downloaded_bytes=1000, total_bytes=1000)
    assert sample["phase"] == "audio"
    step = hook(tracker, status="started", postprocessor="ExtractAudio")
    assert step["phase"] == "processing" and step["progress"] == 99
    assert TransferProgress("vtt|en").state["phase"] == "subtitle"


def test_cancellation_and_previous_job_cannot_be_overwritten(isolated_backend, monkeypatch):
    manager = server.download_manager
    events = []
    monkeypatch.setattr(manager, "broadcast_to_all_clients", events.append)
    manager.set_current_download({"job_id": "new", "status": "downloading", "progress": 0})
    stats = download(TransferProgress("best"), downloaded_bytes=1, total_bytes=2)
    manager.update_transfer_stats("old", stats)
    manager.request_active_cancel()
    manager.update_transfer_stats("new", stats)
    assert manager.current_download["status"] == "canceling"
    assert manager.current_download["progress"] == 0 and len(events) == 1


@pytest.mark.parametrize("filename", ["", "not-saved.mp4"])
def test_missing_output_cannot_announce_completion(isolated_backend, monkeypatch, filename):
    manager = server.download_manager
    events = []
    monkeypatch.setattr(manager, "broadcast_to_all_clients", events.append)
    manager.set_current_download({"job_id": "job", "status": "merging", "progress": 99})
    item = manager.complete_download({
        "job_id": "job", "status": "completed", "progress": 100, "relative_path": filename,
    })
    assert not item["file_exists"] and item["status"] != "completed" and item["progress"] < 100
    assert all(not msg.startswith(("[COMPLETE]", "[PROGRESS], 100")) for msg in events)


def test_failed_history_save_does_not_send_success(isolated_backend, monkeypatch):
    downloads, _ = isolated_backend
    (downloads / "saved.mp4").write_bytes(b"media")
    manager = server.download_manager
    events = []
    monkeypatch.setattr(manager, "broadcast_to_all_clients", events.append)
    manager.set_current_download({"job_id": "job", "status": "merging", "progress": 99})

    def failed_save():
        raise OSError("disk full")

    monkeypatch.setattr(manager, "save_history", failed_save)
    with pytest.raises(OSError):
        manager.complete_download({
            "job_id": "job", "status": "completed", "progress": 100, "relative_path": "saved.mp4",
        })
    assert not manager.download_history and manager.current_download["progress"] == 99
    assert len(events) == 1  # Only the initial RESTORE_ACTIVE message.
