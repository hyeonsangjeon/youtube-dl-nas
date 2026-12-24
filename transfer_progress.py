"""Small, machine-readable yt-dlp events and per-item transfer accounting."""

import json
import math


PROGRESS_PREFIX = "__YDLNAS_PROGRESS__:"
# A download hook sees only its own format. Capture the selected tracks before
# transfer, without serializing source URLs, headers or the full info dictionary.
PROGRESS_PLAN = (
    'before_dl:' + PROGRESS_PREFIX + '{"formats":%(requested_formats.:.{format_id,filesize,filesize_approx}|[])j,'
    '"index":%(playlist_index|null)j,"count":%(playlist_count,n_entries|null)j}'
)
DOWNLOAD = (
    'download:' + PROGRESS_PREFIX + '{"id":%(info.format_id|null)j,"vc":%(info.vcodec|null)j,'
    '"transfer":%(progress.{status,downloaded_bytes,total_bytes,total_bytes_estimate,speed,eta})j}'
)
POSTPROCESS = 'postprocess:' + PROGRESS_PREFIX + '%(progress.{status,postprocessor})j'
# --print implies quiet and normally suppresses progress, even with --newline.
PROGRESS_ARGS = (
    "--progress", "--progress-delta", "0.25",
    "--progress-template", DOWNLOAD, "--progress-template", POSTPROCESS,
)


def _number(value):
    if type(value) in (int, float) and 0 <= value < 2**63:
        return value
    return None


def _size(value):
    return int(_number(value) or 0) or None


def _rate(speed):
    if not speed:
        return ""
    for unit in ("B", "KiB", "MiB", "GiB", "TiB"):
        if speed < 1024 or unit == "TiB":
            return f"{speed:.2f} {unit}/s"
        speed /= 1024


def _eta(seconds):
    if _number(seconds) is None:
        return ""
    minutes, seconds = divmod(math.ceil(seconds), 60)
    hours, minutes = divmod(minutes, 60)
    return (f"{hours:02d}:" if hours else "") + f"{minutes:02d}:{seconds:02d}"


class TransferProgress:
    """Accumulate absolute hook byte counts, resetting only at a new playlist item."""

    def __init__(self, resolution):
        self.default_phase = "video"
        if resolution.startswith(("srt|", "vtt|")):
            self.default_phase = "subtitle"
        elif resolution.startswith("audio"):
            self.default_phase = "audio"
        self._start_item({})

    def _start_item(self, plan):
        self.sizes = {}
        self.estimates = set()
        self.received = {}
        for track in plan.get("formats", []):
            if isinstance(track, dict) and isinstance(track.get("format_id"), str):
                self._set_size(track["format_id"], track.get("filesize"), track.get("filesize_approx"))
        self.state = {
            "status": "downloading", "phase": self.default_phase, "progress": 0,
            "progress_indeterminate": True, "progress_scope": "item",
            "downloaded_bytes": None, "total_bytes": None, "total_is_estimate": False,
            "speed": "", "eta": "",
            "playlist_index": _size(plan.get("index")), "playlist_count": _size(plan.get("count")),
        }

    def _set_size(self, key, exact, estimate):
        size = _size(exact)
        if size:
            self.sizes[key] = size
            self.estimates.discard(key)
        elif not self.sizes.get(key) or key in self.estimates:
            self.sizes[key] = _size(estimate) or self.sizes.get(key)
            if self.sizes[key]:
                self.estimates.add(key)

    def _download(self, event):
        data = event["transfer"]
        key = event.get("id")
        if key is None:
            key = ""
        if not isinstance(key, str) or data.get("status") not in ("downloading", "finished"):
            return False
        finished = data["status"] == "finished"
        received = _number(data.get("downloaded_bytes"))
        if finished and received is None:
            received = _size(data.get("total_bytes"))
        if received is None:
            return False
        # Retries and resumed .part files report cumulative bytes, not deltas.
        self.received[key] = max(self.received.get(key, 0), int(received))
        self._set_size(key, received if finished else data.get("total_bytes"),
                       data.get("total_bytes_estimate"))
        if self.received[key] > (self.sizes[key] or 0):
            self.sizes[key] = None
            self.estimates.discard(key)

        # If a later track has no size yet, show this track's bytes without
        # pretending its percentage describes the whole video.
        known = all(self.sizes.values())
        partial = len(self.sizes) > 1 and not known
        done = sum(self.received.values()) if known else self.received[key]
        total = sum(self.sizes.values()) if known else self.sizes[key]
        speed = None if finished else _number(data.get("speed"))
        eta = None
        if known:
            # Estimates may grow between fragments. Only the worker can
            # announce 100%, after yt-dlp exits and the file is recorded.
            percent = min(99, round(100 * done / total, 1))
            self.state["progress"] = max(self.state["progress"], percent)
            if not finished and done < total:
                if len(self.sizes) == 1:
                    eta = _number(data.get("eta"))
                if speed and not eta:
                    eta = (total - done) / speed
        phase = self.default_phase
        if phase == "video" and event.get("vc") == "none":
            phase = "audio"
        self.state.update(
            status="downloading", phase=phase, downloaded_bytes=done, total_bytes=total,
            total_is_estimate=key in self.estimates if partial else bool(self.estimates),
            progress_scope="transfer" if partial else "item",
            progress_indeterminate=partial or total is None, speed=_rate(speed), eta=_eta(eta),
        )
        return True

    def consume(self, line):
        """Return a fresh snapshot for a recognized event, ignoring malformed hooks."""
        if not line.startswith(PROGRESS_PREFIX):
            return None
        try:
            event = json.loads(line[len(PROGRESS_PREFIX):])
        except (ValueError, RecursionError):
            return None
        if not isinstance(event, dict):
            return None
        if isinstance(event.get("formats"), list):
            self._start_item(event)
        elif isinstance(event.get("transfer"), dict):
            if not self._download(event):
                return None
        elif event.get("status") == "started":
            processor = event.get("postprocessor")
            if processor == "Merger":
                self.state.update(status="merging", phase="merging")
            elif processor == "MoveFiles":
                self.state.update(status="downloading", phase="saving")
            elif processor in ("ExtractAudio", "VideoConvertor", "VideoRemuxer", "FixupM4a", "FixupM3u8"):
                self.state.update(status="downloading", phase="processing")
            else:
                return None
            self.state.update(speed="", eta="")
        else:
            return None
        return self.state.copy()
