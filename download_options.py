"""Small, typed subset of per-download yt-dlp options.

API input never becomes a shell command. Compile filename fields from a fixed
vocabulary and reconstruct every argument after checking its type and range.
The NAS owns the destination, temporary paths, media identity and extension.
"""
import re
import unicodedata


INVALID_TEMPLATE = "Invalid filename template"
INVALID_ARGUMENTS = "Unsupported yt-dlp options"
IDENTITY = "__%(extractor_key)s_%(id)s"
EXTENSION = ".%(ext)s"
# Public spelling -> bounded yt-dlp expression. Variable-length metadata
# shares a byte budget with literals so long multilingual names still fit.
TEXT_FIELDS = {
    "%(title)s": "title",
    "%(channel)s": "channel,uploader|Unknown",
    "%(uploader)s": "uploader,channel|Unknown",
    "%(playlist_title)s": "playlist_title|Unknown",
    "%(album)s": "album|Unknown",
    "%(artist)s": "artist,uploader|Unknown",
}
FIXED_FIELDS = {
    "%(upload_date)s": ("%(upload_date).8B", 8),
    "%(upload_date>%Y-%m-%d)s": ("%(upload_date>%Y-%m-%d).10B", 10),
    "%(playlist_index)s": ("%(playlist_index).8B", 8),
    "%(playlist_index)02d": ("%(playlist_index)02d", 8),
    "%(playlist_index)03d": ("%(playlist_index)03d", 8),
    "%(playlist_index)04d": ("%(playlist_index)04d", 8),
    "%(height)s": ("%(height).6B", 6),
    "%(width)s": ("%(width).6B", 6),
}
FIELDS = tuple(TEXT_FIELDS) + tuple(FIXED_FIELDS)
FIELD_PATTERN = re.compile("(" + "|".join(map(re.escape, FIELDS)) + ")")
ALIASES = {"-o": "--output", "-r": "--limit-rate", "-N": "--concurrent-fragments", "-R": "--retries"}
SWITCHES = {"--embed-metadata", "--embed-chapters", "--no-embed-chapters", "--no-mtime", "--mtime"}
VALUES = {
    "--limit-rate": "64K–1G",
    "--concurrent-fragments": "1–8",
    "--retries": "0–10",
    "--fragment-retries": "0–10",
    "--audio-quality": "0–10 or 64K–320K",
    "--output": "filename_template",
}


def compile_template(value):
    if (not isinstance(value, str) or len(value) > 160
            or any(unicodedata.category(c) in {"Cc", "Cs", "Cf"} for c in value)
            or len(value.encode("utf-8")) > 160):
        raise ValueError(INVALID_TEMPLATE)
    stem = value.strip().removesuffix(EXTENSION).removesuffix(IDENTITY)
    parts = FIELD_PATTERN.split(stem)
    tokens = parts[1::2]
    literal = "".join(parts[::2])
    size = len(literal.encode("utf-8"))
    if (not stem or stem.startswith((".", "-", "~")) or stem.endswith((".", " ")) or ".." in stem
            or len(tokens) > 8 or size > 80 or re.search(r'[/\\:*?"<>|%$]', literal)):
        raise ValueError(INVALID_TEMPLATE)
    variable = [field for field in tokens if field in TEXT_FIELDS]
    space = 156 - size - sum(FIXED_FIELDS[field][1] for field in tokens if field in FIXED_FIELDS)
    if variable:
        width = min(space // len(variable), 120)
        if width < 4:
            raise ValueError(INVALID_TEMPLATE)
    for index in range(1, len(parts), 2):
        field = parts[index]
        if field in TEXT_FIELDS:
            parts[index] = f"%({TEXT_FIELDS[field]}).{width}B"
        else:
            parts[index] = FIXED_FIELDS[field][0]
    return "".join(parts)


def validate_value(flag, value):
    if flag == "--limit-rate":
        match = re.fullmatch(r"([0-9]{1,10}(?:\.[0-9]{1,3})?)([KMG]?)", value.upper())
        if match:
            rate = float(match[1]) * {"": 1, "K": 1024, "M": 1024**2, "G": 1024**3}[match[2]]
            return 65536 <= rate <= 1073741824
        return False
    if flag == "--concurrent-fragments":
        return bool(re.fullmatch("[1-8]", value))
    if flag == "--audio-quality" and re.fullmatch("[0-9]{2,3}[kK]", value):
        return 64 <= int(value[:-1]) <= 320
    return bool(re.fullmatch(r"[0-9]|10", value))


def normalize(payload, resolution):
    """Return only non-default settings. Called before enqueue and on state restore."""
    args = payload.get("yt_dlp_args", [])
    if not isinstance(args, list) or len(args) > 20 or any(not isinstance(a, str) or len(a) > 180 for a in args):
        raise ValueError(INVALID_ARGUMENTS)
    supplied = set()
    compiled = []
    template = payload.get("filename_template", "")
    if "filename_template" in payload and not template:
        raise ValueError(INVALID_TEMPLATE)
    remaining = iter(args)
    for argument in remaining:
        name, separator, value = argument.partition("=")
        flag = ALIASES.get(name, name)
        if flag in supplied or (flag not in SWITCHES and flag not in VALUES):
            raise ValueError(INVALID_ARGUMENTS)
        supplied.add(flag)
        if flag in SWITCHES:
            if separator:
                raise ValueError(INVALID_ARGUMENTS)
            compiled.append(flag)
            continue
        if not separator:
            value = next(remaining, None)
        if not value:
            raise ValueError(INVALID_ARGUMENTS)
        if flag == "--output":
            if template:
                raise ValueError(INVALID_TEMPLATE)
            template = value
        else:
            if not validate_value(flag, value):
                raise ValueError(INVALID_ARGUMENTS)
            compiled.extend((flag, value))
    if ({"--embed-chapters", "--no-embed-chapters"} <= supplied or {"--mtime", "--no-mtime"} <= supplied
            or ("--audio-quality" in supplied and not resolution.startswith("audio"))
            or (resolution.startswith(("vtt|", "srt|")) and any("embed" in flag for flag in supplied))):
        raise ValueError(INVALID_ARGUMENTS)
    options = {}
    if template:
        title = payload.get("filename_title", "")
        if payload.get("filename_style", "default") != "default" or not isinstance(title, str) or title.strip():
            raise ValueError(INVALID_TEMPLATE)
        compile_template(template)
        options["filename_template"] = template.strip()
    if compiled:
        options["yt_dlp_args"] = compiled
    return options


def saved(job):
    return {key: job[key] for key in ("filename_template", "yt_dlp_args") if job.get(key)}


def capabilities():
    return {
        "filename_template_fields": list(FIELDS),
        "filename_suffix": IDENTITY + EXTENSION,
        "yt_dlp_args": {**VALUES, **{flag: True for flag in sorted(SWITCHES)}},
        "aliases": ALIASES,
    }
