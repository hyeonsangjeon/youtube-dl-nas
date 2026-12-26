"""Build the credential-free Android browser handoff, optionally for this origin."""
import io
import json
import re
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "integrations" / "http-shortcuts" / "review.json"
FILENAME = "youtube-dl-nas-browser.zip"


def android_archive(origin=""):
    if origin and not re.fullmatch(r"https?://(?:[a-z0-9._-]+|\[[0-9a-f:]+\])(?::\d{1,5})?", origin, re.I):
        raise ValueError("Invalid dashboard origin")
    source = TEMPLATE.read_bytes()
    if origin:
        profile = json.loads(source)
        for variable in profile["variables"]:
            if variable["key"] == "review_nas_url":
                variable["value"] = origin
        source = json.dumps(profile, ensure_ascii=False, indent=2).encode("utf-8")
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w") as output:
        output.writestr(zipfile.ZipInfo("shortcuts.json"), source, compress_type=zipfile.ZIP_DEFLATED)
    return archive.getvalue()


if __name__ == "__main__":
    archive = android_archive()
    for target in (TEMPLATE.parent, ROOT / "docs" / "mobile" / "assets"):
        (target / FILENAME).write_bytes(archive)
