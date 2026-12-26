"""Opt-in browser registration for the shared NAS account.

The browser holds an opaque HttpOnly credential. In secure contexts it also
signs a fresh challenge at sign-in with a non-exportable Web Crypto key.
Only hashes and public keys go into the existing private app state file.
"""
import argparse
import base64
import fcntl
import hashlib
import hmac
import os
import re
import secrets
import time
import unicodedata
from contextlib import contextmanager
from threading import Lock

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature

from collections_backend import APIError, StateError, atomic_json_write, nonblocking_auth_io, read_state


FIELD = "DEVICE_ACCESS"
COOKIE = "ydlnas_device"
COOKIE_SECONDS = 365 * 86400
LIMIT = 20
INVITE_SECONDS = 600
MAX_ATTEMPTS = 8


def empty_policy(epoch=""):
    return {"version": 1, "epoch": epoch, "enabled": False, "devices": [], "invite": None}


def read_app_state(path):
    state = read_state(path, {})
    if not isinstance(state, dict):
        raise StateError("Invalid app state")
    return state


def policy(state):
    if FIELD not in state:
        return empty_policy()
    access = state[FIELD]
    # Never turn an unreadable, partial or newer policy into password-only access.
    try:
        if (access["version"] != 1 or type(access["enabled"]) is not bool
                or not isinstance(access["epoch"], str)
                or not isinstance(access["devices"], list)
                or len(access["devices"]) > LIMIT
                or (access["enabled"] and (not access["devices"] or not access["epoch"]))):
            raise ValueError
        ids = set()
        for item in access["devices"]:
            if (not re.fullmatch("[a-f0-9]{24}", item["id"]) or item["id"] in ids
                    or not re.fullmatch("[a-f0-9]{64}", item["digest"])
                    or not isinstance(item["name"], str) or not isinstance(item["public_key"], str)
                    or type(item["created_at"]) is not int or type(item["last_login"]) is not int):
                raise ValueError
            ids.add(item["id"])
        invite = access["invite"]
        if invite is not None and (not re.fullmatch("[a-f0-9]{64}", invite["digest"])
                                   or type(invite["expires"]) is not int
                                   or type(invite["attempts"]) is not int
                                   or invite["issuer"] not in ids):
            raise ValueError
    except (KeyError, TypeError, ValueError):
        raise StateError("Invalid device policy") from None
    return access


@contextmanager
def edit_app_state(path):
    """Serialize updates, including recovery from a separate docker exec."""
    directory = os.path.dirname(os.path.abspath(path))
    os.makedirs(directory, exist_ok=True)
    with os.fdopen(os.open(os.path.join(directory, ".auth.lock"),
                           os.O_RDWR | os.O_NOFOLLOW | os.O_CREAT, 0o600), "r+") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        state = read_app_state(path)
        yield state
        atomic_json_write(path, state, ensure_ascii=True)


def current_device(access, token):
    if not token or not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return None
    digest = hashlib.sha256(token.encode("ascii")).hexdigest()
    return next((d for d in access["devices"] if hmac.compare_digest(d["digest"], digest)), None)


def allows_session(access, session):
    if session.get("epoch", "") != access["epoch"]:
        return False
    if not access["enabled"]:
        return not session.get("device")
    return any(item["id"] == session.get("device") for item in access["devices"])


def device_name(name):
    if (not isinstance(name, str) or not name.strip() or len(name.strip()) > 48
            or any(unicodedata.category(c) in {"Cc", "Cs", "Cf"} for c in name)):
        raise APIError("device_name_invalid")
    return name.strip()


def decode_public_key(encoded):
    if not isinstance(encoded, str) or len(encoded) != 88:
        raise APIError("device_key_error")
    try:
        raw = base64.b64decode(encoded, validate=True)
        if len(raw) != 65 or raw[0] != 4:
            raise ValueError
        return ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), raw)
    except ValueError:
        raise APIError("device_key_error") from None


def enroll(access, name, public_key, require_key, now):
    if len(access["devices"]) >= LIMIT:
        raise APIError("device_limit", 409)
    if require_key or public_key != "":
        decode_public_key(public_key)
    token = secrets.token_urlsafe(32)
    device = {
        "id": secrets.token_hex(12), "name": device_name(name),
        "digest": hashlib.sha256(token.encode("ascii")).hexdigest(),
        "public_key": public_key, "created_at": now, "last_login": now,
    }
    access["devices"].append(device)
    return token, device


class Challenges:
    """One-use challenges, scoped to a browser and operation. Restart discards them."""

    def __init__(self):
        self.pending = {}
        self.lock = Lock()

    def issue(self, device, purpose):
        if not device or not device["public_key"]:
            return ""
        challenge = secrets.token_urlsafe(32)
        with self.lock:
            if len(self.pending) >= 2048:
                del self.pending[next(iter(self.pending))]
            self.pending[challenge] = (device["id"], purpose, time.monotonic() + 600)
        return challenge

    def verify(self, device, purpose, fields):
        if not device["public_key"]:
            return
        value = fields.get("device_challenge")
        signature = fields.get("device_signature")
        if not isinstance(value, str) or not isinstance(signature, str) or len(signature) != 88:
            raise APIError("device_key_error", 403)
        with self.lock:
            pending = self.pending.pop(value, None)
        if not pending or pending[:2] != (device["id"], purpose) or pending[2] < time.monotonic():
            raise APIError("device_key_error", 403)
        key = decode_public_key(device["public_key"])
        try:
            raw = base64.b64decode(signature, validate=True)
            if len(raw) != 64:
                raise ValueError
            # Web Crypto emits fixed-width r || s. cryptography takes DER.
            der = encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big"))
            key.verify(der, ("youtube-dl-nas:device:" + value).encode("ascii"), ec.ECDSA(hashes.SHA256()))
        except (InvalidSignature, ValueError):
            raise APIError("device_key_error", 403) from None


challenges = Challenges()


def describe(access, token):
    now = int(time.time())
    current = current_device(access, token)
    invite = access["invite"]
    key = current["public_key"] if current else ""
    return {
        "success": True, "enabled": access["enabled"], "limit": LIMIT, "server_time": now,
        "current_id": current["id"] if current else "", "device_key": key,
        "device_challenge": challenges.issue(current, "enable") if not access["enabled"] else "",
        "invite_expires_at": invite["expires"] if invite and invite["expires"] > now else 0,
        "devices": [
            {"id": d["id"], "name": d["name"], "created_at": d["created_at"],
             "last_login": d["last_login"], "key_bound": bool(d["public_key"])}
            for d in access["devices"]
        ],
    }


def invite_digest(credential, code):
    return hmac.digest(credential.encode("ascii"), code.encode("ascii"), "sha256").hex()


@nonblocking_auth_io
def manage(path, session, token, fields, credential, require_key):
    action = fields.get("action")
    code = None
    with edit_app_state(path) as state:
        now = int(time.time())
        access = policy(state)
        current = current_device(access, token)
        if not allows_session(access, session):
            raise APIError("unauthorized", 401)
        if access["enabled"] and (not current or current["id"] != session["device"]):
            raise APIError("device_required", 403)
        if action == "register" and not access["enabled"]:
            # Before the first browser confirms receipt, no other registration is trusted.
            access = empty_policy(access["epoch"])
            token, current = enroll(access, fields.get("name"), fields.get("public_key", ""), require_key, now)
        elif action == "enable" and not access["enabled"]:
            if not current:
                raise APIError("device_required", 403)
            if require_key and not current["public_key"]:
                raise APIError("device_key_error", 403)
            challenges.verify(current, "enable", fields)
            access.update(enabled=True, epoch=secrets.token_hex(16), devices=[current])
        elif not access["enabled"]:
            raise APIError("device_conflict", 409)
        elif action == "disable":
            access = empty_policy(secrets.token_hex(16))
            token = ""
        elif action == "invite":
            if len(access["devices"]) >= LIMIT:
                raise APIError("device_limit", 409)
            code = f"{secrets.randbelow(100_000_000):08d}"
            access["invite"] = {"digest": invite_digest(credential, code), "expires": now + INVITE_SECONDS,
                                "attempts": 0, "issuer": current["id"]}
        elif action == "cancel_invite":
            access["invite"] = None
        elif action in ("rename", "revoke"):
            target = next((item for item in access["devices"] if item["id"] == fields.get("id")), None)
            if not target:
                raise APIError("device_not_found", 404)
            if action == "rename":
                target["name"] = device_name(fields.get("name"))
            elif target is current:
                raise APIError("device_self", 409)
            else:
                access["devices"].remove(target)
                access["invite"] = None
        else:
            raise APIError("device_conflict", 409)
        state[FIELD] = access
    return access, token, code


@nonblocking_auth_io
def sign_in(path, epoch, token, fields, credential, require_key):
    with edit_app_state(path) as state:
        now = int(time.time())
        access = policy(state)
        if not access["enabled"] or epoch != access["epoch"]:
            raise APIError("device_invalid", 403)
        current = current_device(access, token)
        if current and fields.get("pair") != "1":
            challenges.verify(current, "login", fields)
            current["last_login"] = now
        else:
            invite = access["invite"]
            if not invite or now >= invite["expires"]:
                raise APIError("device_invalid", 403)
            code = re.sub(r"[ -]", "", fields.get("device_code", ""))
            if not re.fullmatch(r"[0-9]{8}", code) or not hmac.compare_digest(
                    invite_digest(credential, code), invite["digest"]):
                # Persist the attempt limit even across IP changes and server restarts.
                invite["attempts"] += 1
                if invite["attempts"] >= MAX_ATTEMPTS:
                    access["invite"] = None
                current = None
            else:
                require_key = require_key or any(d["public_key"] for d in access["devices"])
                if current:
                    # Same cookie, lost local key: require a fresh invitation and retire the old key.
                    access["devices"].remove(current)
                token, current = enroll(access, fields.get("device_name"), fields.get("public_key", ""), require_key, now)
                access["invite"] = None
    if not current:
        raise APIError("device_invalid", 403)
    return access, token, current["id"]


def reset(path):
    """Operator recovery. Rotate the session epoch and retain all unrelated state."""
    with edit_app_state(path) as state:
        state[FIELD] = empty_policy(secrets.token_hex(16))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Turn off registered-device mode and invalidate all sessions.")
    parser.add_argument("command", choices=["reset"])
    parser.parse_args()
    directory = os.path.abspath(os.environ.get("STATE_DIR") or "./metadata")
    if not os.path.isfile(os.path.join(directory, "app_state.json")):
        parser.error("No app_state.json in STATE_DIR")
    if os.geteuid() == 0:
        # docker exec defaults to root even when the web worker runs as PUID:PGID.
        owner = os.stat(directory)
        os.setgroups([])
        os.setgid(owner.st_gid)
        os.setuid(owner.st_uid)
    reset(os.path.join(directory, "app_state.json"))
    print("Registered devices and invitations cleared. Sign in again with your NAS account.")
