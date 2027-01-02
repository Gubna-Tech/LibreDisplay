#!/usr/bin/env python3
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, urlencode, quote, unquote, urljoin
from pathlib import Path
import hashlib
import html
import hmac
import http.client
import ipaddress
import io
import mimetypes
import json
import math
import os
import re
import secrets
import ssl
import shutil
import socket
import subprocess
import sys
import time
import threading
import weakref
import datetime
import importlib.util
import queue
import platform
import random
import tempfile
from concurrent.futures import ThreadPoolExecutor


def _env_int(name, default, *, minimum=None, maximum=None):
    raw = os.environ.get(name)
    try:
        value = int(str(raw).strip()) if raw is not None and str(raw).strip() else int(default)
    except (TypeError, ValueError, OverflowError):
        value = int(default)
    if minimum is not None:
        value = max(int(minimum), value)
    if maximum is not None:
        value = min(int(maximum), value)
    return value


def _env_float(name, default, *, minimum=None, maximum=None):
    raw = os.environ.get(name)
    try:
        value = float(str(raw).strip()) if raw is not None and str(raw).strip() else float(default)
    except (TypeError, ValueError, OverflowError):
        value = float(default)
    if not math.isfinite(value):
        value = float(default)
    if minimum is not None:
        value = max(float(minimum), value)
    if maximum is not None:
        value = min(float(maximum), value)
    return value


def _finite_float(value, default=0.0, *, minimum=None, maximum=None):
    try:
        number = float(value)
    except (TypeError, ValueError, OverflowError):
        number = float(default)
    if not math.isfinite(number):
        number = float(default)
    if not math.isfinite(number):
        number = 0.0
    if minimum is not None:
        number = max(float(minimum), number)
    if maximum is not None:
        number = min(float(maximum), number)
    return number


def _reject_nonfinite_json_constant(value):
    raise ValueError(f"Non-finite JSON number is not allowed: {value}")


def strict_json_loads(value):
    return json.loads(value, parse_constant=_reject_nonfinite_json_constant)


ROOT = Path(__file__).resolve().parent
QR_VENDOR_ARCHIVE = ROOT / "qrcode_vendor.zip"
if QR_VENDOR_ARCHIVE.is_file() and str(QR_VENDOR_ARCHIVE) not in sys.path:
    sys.path.insert(0, str(QR_VENDOR_ARCHIVE))
if str(ROOT) not in sys.path:
    sys.path.insert(1 if str(QR_VENDOR_ARCHIVE) in sys.path else 0, str(ROOT))
import qrcode
from qrcode.constants import ERROR_CORRECT_M

HOST = os.environ.get("DASHBOARD_HOST", "127.0.0.1")
PORT = _env_int("DASHBOARD_PORT", 8787, minimum=1, maximum=65535)
PROJECT_ROOT = ROOT.parent if ROOT.name == "app" else ROOT
try:
    APP_VERSION = (PROJECT_ROOT / "VERSION").read_text(encoding="utf-8").strip() or "dev"
except OSError:
    APP_VERSION = "dev"
DATA_ROOT = Path(os.environ.get("DASHBOARD_DATA_DIR", str(PROJECT_ROOT / "data"))).expanduser().resolve()
MAX_BYTES = 25 * 1024 * 1024
MAX_BACKGROUND_IMAGE_BYTES = _env_int("DASHBOARD_MAX_BACKGROUND_IMAGE_BYTES", 128 * 1024 * 1024, minimum=1, maximum=256 * 1024 * 1024)
BACKGROUND_PROXY_LOCAL = threading.BoundedSemaphore(2)
BACKGROUND_PROXY_REMOTE = threading.BoundedSemaphore(2)
MAX_STATE_BYTES = 2 * 1024 * 1024
MAX_MEDIA_FILE_BYTES = _env_int("DASHBOARD_MAX_MEDIA_FILE_BYTES", 100 * 1024 * 1024, minimum=1)
MAX_MEDIA_ITEMS = _env_int("DASHBOARD_MAX_MEDIA_ITEMS", 20000, minimum=1)
CACHE_MAX_BYTES = _env_int("DASHBOARD_CACHE_MAX_BYTES", 512 * 1024 * 1024, minimum=0)
MAX_CACHE_ITEMS = 2048
CONFIG_PATH = DATA_ROOT / "dashboard_config.json"
CONFIG_BACKUP_PATH = DATA_ROOT / "dashboard_config.previous.json"
PROFILES_PATH = DATA_ROOT / "dashboard_profiles.json"
SCENES_PATH = DATA_ROOT / "dashboard_scenes.json"
ACCESS_PATH = DATA_ROOT / "dashboard_access.json"
CACHE_DIR = DATA_ROOT / "dashboard_cache"
ENDPOINTS_PATH = DATA_ROOT / "dashboard_endpoints.json"
ENDPOINT_CONFIG_DIR = DATA_ROOT / "endpoints"
CALENDAR_FILES_DIR = DATA_ROOT / "calendar_files"
CALENDAR_UPLOAD_LOCK = threading.Lock()
MAX_CALENDAR_STORAGE_BYTES = 128 * 1024 * 1024
MAX_CALENDAR_STORAGE_FILES = 256
BROKER_DIR = DATA_ROOT / "broker"
SCENE_BASE_DIR = DATA_ROOT / "scene_base"
RESTORE_POINTS_DIR = DATA_ROOT / "restore_points"
CONFIG_RECOVERY_DIR = DATA_ROOT / "recovery" / "config"
HOUSEHOLD_PATH = DATA_ROOT / "dashboard_household.json"
PLUGINS_ROOT = PROJECT_ROOT / "plugins"
if str(PLUGINS_ROOT) not in sys.path:
    sys.path.insert(0, str(PLUGINS_ROOT))
REMOTE_COOKIE_NAME = "libredisplay_session"
REMOTE_COOKIE_MAX_AGE = _env_int("DASHBOARD_REMOTE_SESSION_SECONDS", 8 * 60 * 60, minimum=300)
DISPLAY_COOKIE_NAME = "libredisplay_display"
DISPLAY_COOKIE_MAX_AGE = _env_int("DASHBOARD_DISPLAY_SESSION_SECONDS", 365 * 24 * 60 * 60, minimum=3600)
REMOTE_NETWORKS_RAW = str(os.environ.get("DASHBOARD_REMOTE_NETWORKS", "private")).strip()
REMOTE_DEFAULT_ENABLED = str(os.environ.get("DASHBOARD_REMOTE_ENABLED", "0")).strip().lower() in {"1", "true", "yes", "on"}
LEGACY_PAIRING_ENABLED = str(os.environ.get("DASHBOARD_LEGACY_PAIRING", "0")).strip().lower() in {"1", "true", "yes", "on"}
ALLOWED_HOSTS_RAW = str(os.environ.get("DASHBOARD_ALLOWED_HOSTS", "")).strip()
REMOTE_ACCESS_PATH = DATA_ROOT / "remote_access.json"
REMOTE_SESSIONS_PATH = DATA_ROOT / "remote_sessions.json"
CONTAINER_AUTO_OWNER_SETUP = str(os.environ.get("DASHBOARD_CONTAINER_AUTO_OWNER_SETUP", "0")).strip().lower() in {"1", "true", "yes", "on"}
CONTAINER_OWNER_SETUP_PATH = DATA_ROOT / "container_owner_setup_complete.json"
USERS_PATH = DATA_ROOT / "dashboard_users.json"
REMOTE_SESSION_LOCK = threading.Lock()
REMOTE_SESSION_PERSIST_LOCK = threading.Lock()
AUTH_WORK_SLOTS = threading.BoundedSemaphore(2)
REMOTE_SESSIONS = {}
MAX_REMOTE_SESSIONS = _env_int("DASHBOARD_MAX_REMOTE_SESSIONS", 512, minimum=64, maximum=4096)
MAX_REMOTE_SESSIONS_PER_USER = _env_int("DASHBOARD_MAX_REMOTE_SESSIONS_PER_USER", 64, minimum=8, maximum=256)
OWNER_DEVICE_SESSION_SECONDS = _env_int("DASHBOARD_OWNER_DEVICE_SESSION_SECONDS", 30 * 24 * 60 * 60, minimum=3600, maximum=365 * 24 * 60 * 60)
OWNER_ENROLLMENT_TTL_SECONDS = _env_int("DASHBOARD_OWNER_ENROLLMENT_SECONDS", 600, minimum=120, maximum=1800)
OWNER_ENROLLMENT_LOCK = threading.RLock()
OWNER_ENROLLMENTS = {}
OWNER_ENROLLMENT_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
MAX_ACTIVE_OWNER_ENROLLMENTS = 8
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".bmp"}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".ogv", ".m4v", ".mov"}
MJPEG_EXTENSIONS = {".mjpg", ".mjpeg", ".mpjpg"}
BACKGROUND_MEDIA_EXTENSIONS = IMAGE_EXTENSIONS | VIDEO_EXTENSIONS | MJPEG_EXTENSIONS

os.umask(0o077)
DATA_ROOT.mkdir(parents=True, exist_ok=True)
ENDPOINT_CONFIG_DIR.mkdir(parents=True, exist_ok=True)
CALENDAR_FILES_DIR.mkdir(parents=True, exist_ok=True)
BROKER_DIR.mkdir(parents=True, exist_ok=True)
SCENE_BASE_DIR.mkdir(parents=True, exist_ok=True)
RESTORE_POINTS_DIR.mkdir(parents=True, exist_ok=True)
CONFIG_RECOVERY_DIR.mkdir(parents=True, exist_ok=True)

GOOGLE_BATCH_URL = "https://photos.google.com/u/0/_/PhotosUi/data/batchexecute"
GOOGLE_RPC_ID = "snAcKc"


BROKER_LOCK = threading.Lock()
BROKER_KEY_LOCKS = weakref.WeakValueDictionary()
MAX_BROKER_STATUS_ROWS = 2048
BROKER_STATUS = {}
BROKER_REFRESHING = set()
BROKER_REFRESH_WORKERS = _env_int("DASHBOARD_BROKER_REFRESH_WORKERS", 4, minimum=1, maximum=16)
BROKER_REFRESH_EXECUTOR = ThreadPoolExecutor(max_workers=BROKER_REFRESH_WORKERS, thread_name_prefix="libredisplay-broker")
BROKER_BACKOFF_SECONDS = (5, 15, 30, 60, 120, 300, 600)
BROKER_SOFT_TRANSIENT_KINDS = {"dns", "network", "timeout", "refused", "unreachable", "tls", "provider", "rate-limit"}
OUTBOUND_RETRY_STATUSES = {408, 425, 429, 500, 502, 503, 504}
OUTBOUND_RETRY_METHODS = {"GET", "HEAD"}
OUTBOUND_RETRY_ATTEMPTS = _env_int("DASHBOARD_OUTBOUND_RETRY_ATTEMPTS", 2, minimum=1, maximum=4)
OUTBOUND_RETRY_BASE_SECONDS = _env_float("DASHBOARD_OUTBOUND_RETRY_BASE_SECONDS", 0.35, minimum=0.05, maximum=2.0)
DNS_RESOLVE_WORKERS = _env_int("DASHBOARD_DNS_RESOLVE_WORKERS", 4, minimum=1, maximum=16)
DNS_RESOLVE_SLOTS = threading.BoundedSemaphore(DNS_RESOLVE_WORKERS)
OUTBOUND_HEALTH_LOCK = threading.Lock()
OUTBOUND_HEALTH = {
    "requests": 0, "successes": 0, "failures": 0, "retries": 0, "inFlight": 0,
    "lastLatencyMs": 0, "totalLatencyMs": 0, "lastSuccessAt": 0, "lastFailureAt": 0,
    "lastFailureKind": "", "recoverySignals": 0, "releasedBackoffs": 0,
    "failureKinds": {},
}
DEVICE_LOCK = threading.Lock()
DEVICE_STATE = {}
KIOSK_RECORD_CACHE_LOCK = threading.Lock()
KIOSK_RECORD_CACHE = {"identity": None, "value": {}}
MAX_DEVICE_ROWS = 256
MAX_EVENT_SUBSCRIBERS = 24
DEVICE_COMMAND_LOCK = threading.Lock()
DEVICE_PENDING_COMMANDS = {}
DEVICE_COMMAND_TTL_SECONDS = 180
DEVICE_LAYOUT_PREVIEWS = {}
EVENT_LOCK = threading.Lock()
EVENT_SUBSCRIBERS = {}
PLUGIN_LOCK = threading.Lock()
PLUGIN_API_VERSION = 1
TRUSTED_PRIVATE_PLUGINS = {"home-assistant", "caldav-tasks", "sonos-now-playing"}
PLUGINS = {}
SCENE_LOCK = threading.Lock()
SCENE_ACTIVE = {}
UPDATE_CHECK_LOCK = threading.Lock()
UPDATE_CHECK_CACHE = {}
UPDATE_CHECK_TTL_SECONDS = 15 * 60
UPDATE_REFRESH_LOCK = threading.Lock()
GITHUB_RELEASE_API = "https://api.github.com/repos/Gubna-Tech/LibreDisplay/releases?per_page=30"
GITHUB_RELEASE_MAX_BYTES = 1024 * 1024
UPDATE_RUN_LOCK = threading.Lock()
UPDATE_RUN_STATE = {"state": "idle", "startedAt": 0, "targetVersion": "", "error": ""}
UPDATE_LOG_PATH = DATA_ROOT / "update.log"
ROLLBACK_LOG_PATH = DATA_ROOT / "rollback.log"
ROLLBACK_ROOT = Path.home() / "libredisplay-rollbacks"
MAINTENANCE_HISTORY_PATH = DATA_ROOT / "maintenance_history.json"
KIOSK_HEARTBEAT_PATH = DATA_ROOT / "kiosk-heartbeat.json"
KIOSK_LIVENESS_PATH = DATA_ROOT / "kiosk-liveness"
KIOSK_PERFORMANCE_PATH = DATA_ROOT / "kiosk-performance.json"
KIOSK_PERFORMANCE_LOCK = threading.Lock()
KIOSK_PERFORMANCE_MAX_AGE = 100
DISPLAY_MODE_PATH = DATA_ROOT / "display-mode.json"
SERVER_MODE_PATH = DATA_ROOT / "server-mode.json"
WATCHDOG_STATE_PATH = DATA_ROOT / "watchdog-state.json"
STARTUP_INTEGRITY_PATH = DATA_ROOT / "startup-integrity.json"
CONFIG_RECOVERY_STATE_PATH = DATA_ROOT / "config-recovery-state.json"
BROWSER_LAUNCH_STATE_PATH = DATA_ROOT / "browser-launch-state.json"
BROWSER_STDERR_PATH = DATA_ROOT / "chromium-stderr.log"
PRIVILEGED_HELPER = Path("/usr/local/libexec/libredisplay-privileged")
DEVICE_REBOOT_CAP_LOCK = threading.Lock()
DEVICE_REBOOT_CAP_CACHE = {"checkedAt": 0.0, "capable": False, "reason": ""}
DEVICE_REBOOT_CAP_TTL_SECONDS = 300
DEVICE_REBOOT_STATE_LOCK = threading.Lock()
DEVICE_REBOOT_STATE = {"state": "idle", "requestedAt": 0, "startedAt": 0, "error": "", "returnCode": None}
ROLLBACK_RUN_LOCK = threading.Lock()
ROLLBACK_RUN_STATE = {"state": "idle", "startedAt": 0, "targetVersion": "", "snapshotId": "", "error": ""}




def _valid_json_object_file(path):
    try:
        with path.open("r", encoding="utf-8") as fh:
            return isinstance(json.load(fh), dict)
    except Exception:
        return False


def atomic_write_json_file(path, payload, backup_path=None, *, durable=True):
    path.parent.mkdir(parents=True, exist_ok=True)
    if backup_path and path.exists() and _valid_json_object_file(path):
        try:
            shutil.copy2(path, backup_path)
        except Exception:
            pass
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    tmp = Path(tmp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2 if durable else None, separators=None if durable else (",", ":"), allow_nan=False)
            fh.write("\n")
            fh.flush()
            if durable:
                os.fsync(fh.fileno())
        os.chmod(tmp, 0o600)
        os.replace(tmp, path)
    except Exception:
        try:
            tmp.unlink(missing_ok=True)
        except Exception:
            pass
        raise
    try:
        os.chmod(path, 0o600)
    except Exception:
        pass


def load_json_path(path, fallback=None):
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return fallback




def _env_truthy(name):
    return str(os.environ.get(name, "")).strip().lower() in {"1", "true", "yes", "on"}

def server_mode_state():
    row = load_json_path(SERVER_MODE_PATH, {})
    if not isinstance(row, dict):
        row = {}
    requested = bool(row.get("serverOnly"))
    forced = _env_truthy("DASHBOARD_NO_BROWSER")
    native_kiosk = _env_truthy("DASHBOARD_NATIVE_KIOSK")
    return {
        "serverOnly": requested,
        "effectiveServerOnly": bool(requested or forced),
        "forcedByEnvironment": forced,
        "nativeKioskManaged": native_kiosk,
        "supported": native_kiosk,
        "requestedAt": max(0, int(row.get("requestedAt") or 0)),
    }

def set_server_only_mode(enabled):
    payload = {"serverOnly": bool(enabled), "requestedAt": int(time.time())}
    atomic_write_json_file(SERVER_MODE_PATH, payload)
    return server_mode_state()

def _write_config_recovery_state(endpoint_id, recovered_from, quarantined):
    try:
        atomic_write_json_file(CONFIG_RECOVERY_STATE_PATH, {
            "recoveredAt": int(time.time()),
            "endpoint": endpoint_slug(endpoint_id or "main"),
            "recoveredFrom": str(recovered_from.name)[:160],
            "quarantinedFile": str(quarantined.name)[:160] if quarantined else "",
        })
    except Exception:
        pass


def load_endpoint_config_resilient(endpoint_id):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    path = endpoint_config_path(endpoint_id)
    backup = endpoint_backup_path(endpoint_id)
    if not path.exists():
        return None
    try:
        data = load_json_path(path, None)
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    previous = load_json_path(backup, None) if backup.exists() else None
    if not isinstance(previous, dict):
        return None
    quarantined = None
    try:
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%S")
        base = f"{endpoint_id}-{stamp}-corrupt.json"
        quarantined = CONFIG_RECOVERY_DIR / base
        counter = 2
        while quarantined.exists():
            quarantined = CONFIG_RECOVERY_DIR / f"{endpoint_id}-{stamp}-corrupt-{counter}.json"
            counter += 1
        shutil.copy2(path, quarantined)
        try:
            os.chmod(quarantined, 0o600)
        except Exception:
            pass
        atomic_write_json_file(path, previous)
        _write_config_recovery_state(endpoint_id, backup, quarantined)
        publish_event(endpoint_id, "config", {"reason": "automatic-config-recovery"})
    except Exception:
        return previous
    return previous

def restore_point_slug(value):
    value = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value or "").strip()).strip("-")[:80]
    return value


def restore_point_path(point_id):
    point_id = restore_point_slug(point_id)
    if not point_id:
        raise ValueError("Invalid restore point id")
    return RESTORE_POINTS_DIR / f"{point_id}.json"


def create_restore_point(endpoint_id="main", label=""):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    if not endpoint_by_id(endpoint_id):
        raise ValueError("Unknown display endpoint")
    stamp = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
    point_id = f"rp-{stamp.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(3)}"
    config = load_endpoint_config_resilient(endpoint_id) or {}
    profiles = load_json_path(PROFILES_PATH, {})
    if not isinstance(profiles, dict):
        profiles = {}
    scenes = normalize_scene_store(load_json_path(SCENES_PATH, {}))
    payload = {
        "product": "LibreDisplay",
        "kind": "restore-point",
        "format": 1,
        "id": point_id,
        "label": str(label or "").strip()[:100],
        "version": APP_VERSION,
        "createdUtc": stamp.isoformat(),
        "endpoint": endpoint_id,
        "config": config,
        "profiles": profiles,
        "scenes": scenes,
    }
    atomic_write_json_file(restore_point_path(point_id), payload)
    return payload


def restore_point_summary(path):
    raw = load_json_path(path, {})
    if not isinstance(raw, dict) or raw.get("product") != "LibreDisplay" or raw.get("kind") != "restore-point":
        return None
    try:
        size = path.stat().st_size
    except OSError:
        size = 0
    return {
        "id": restore_point_slug(raw.get("id") or path.stem),
        "label": str(raw.get("label") or "")[:100],
        "version": str(raw.get("version") or "unknown")[:40],
        "createdUtc": str(raw.get("createdUtc") or "")[:64],
        "endpoint": endpoint_slug(raw.get("endpoint") or "main"),
        "sizeBytes": int(size),
    }


def list_restore_points(limit=20):
    rows = []
    for path in RESTORE_POINTS_DIR.glob("*.json"):
        row = restore_point_summary(path)
        if row:
            rows.append(row)
    rows.sort(key=lambda x: x.get("createdUtc") or "", reverse=True)
    return rows[:max(1, min(100, int(limit or 20)))]


def apply_restore_point(point_id, expected_endpoint=""):
    path = restore_point_path(point_id)
    raw = load_json_path(path, None)
    if not isinstance(raw, dict) or raw.get("product") != "LibreDisplay" or raw.get("kind") != "restore-point" or int(raw.get("format") or 0) != 1:
        raise ValueError("Restore point is missing or invalid")
    endpoint_id = endpoint_slug(raw.get("endpoint") or "main")
    if expected_endpoint and endpoint_slug(expected_endpoint) != endpoint_id:
        raise ValueError("Restore point belongs to a different display")
    if not endpoint_by_id(endpoint_id):
        raise ValueError("Restore point references an unknown display")
    config = raw.get("config") if isinstance(raw.get("config"), dict) else {}
    profiles = raw.get("profiles") if isinstance(raw.get("profiles"), dict) else {}
    scenes = normalize_scene_store(raw.get("scenes") if isinstance(raw.get("scenes"), dict) else {})
    create_restore_point(endpoint_id, "Before restore")
    atomic_write_json_file(endpoint_config_path(endpoint_id), config, endpoint_backup_path(endpoint_id))
    atomic_write_json_file(PROFILES_PATH, profiles)
    atomic_write_json_file(SCENES_PATH, scenes)
    publish_event(endpoint_id, "config", {"reason": "restore-point"})
    return {"endpoint": endpoint_id, "version": str(raw.get("version") or "unknown"), "createdUtc": raw.get("createdUtc") or ""}


def prune_restore_points(keep=20):
    rows = list_restore_points(limit=100)
    for row in rows[max(1, int(keep or 20)):]:
        try:
            restore_point_path(row["id"]).unlink(missing_ok=True)
        except OSError:
            pass



def household_slug(value, prefix="item"):
    value = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value or "").strip()).strip("-")[:64]
    return value or f"{prefix}-{secrets.token_hex(4)}"




def account_password_hash(password, salt=None):
    value = str(password or "")
    if len(value) < 12 or len(value) > 256:
        raise ValueError("Password must contain 12 to 256 characters")
    salt_bytes = secrets.token_bytes(16) if salt is None else bytes.fromhex(salt)
    digest = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt_bytes, 600000)
    return f"pbkdf2-sha256$600000${salt_bytes.hex()}${digest.hex()}"


def account_password_valid(password, encoded):
    try:
        value = str(password or "")
        if len(value) < 8 or len(value) > 256:
            return False
        algo, rounds, salt, expected = str(encoded or "").split("$", 3)
        if algo != "pbkdf2-sha256":
            return False
        work = int(rounds)
        if not 100000 <= work <= 1000000 or not re.fullmatch(r"[0-9a-fA-F]{64}", expected):
            return False
        salt_bytes = bytes.fromhex(salt)
        if not 8 <= len(salt_bytes) <= 64:
            return False
        digest = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt_bytes, work).hex()
        return hmac.compare_digest(digest, expected)
    except Exception:
        return False


def normalize_user_store(raw):
    src = raw if isinstance(raw, dict) else {}
    out = {"version": 1, "users": []}
    seen = set()
    for row in (src.get("users") if isinstance(src.get("users"), list) else [])[:64]:
        if not isinstance(row, dict):
            continue
        username = re.sub(r"[^A-Za-z0-9_.-]+", "-", str(row.get("username") or "").strip()).strip("-")[:64]
        if not username or username.lower() in seen:
            continue
        role = str(row.get("role") or "viewer").lower()
        if role not in {"owner", "editor", "viewer"}:
            role = "viewer"
        endpoints = []
        for value in row.get("endpoints") or []:
            eid = endpoint_slug(value)
            if eid and eid not in endpoints:
                endpoints.append(eid)
        out["users"].append({"username": username, "passwordHash": str(row.get("passwordHash") or "")[:512], "role": role, "endpoints": endpoints[:100], "enabled": row.get("enabled") is not False})
        seen.add(username.lower())
    return out


def load_user_store():
    return normalize_user_store(load_json_path(USERS_PATH, {}))


def save_user_store(store):
    cleaned = normalize_user_store(store)
    atomic_write_json_file(USERS_PATH, cleaned)
    return cleaned


def public_users(store=None):
    store = normalize_user_store(store if store is not None else load_json_path(USERS_PATH, {}))
    return [{"username": x["username"], "role": x["role"], "endpoints": x.get("endpoints") or [], "enabled": x.get("enabled", True)} for x in store.get("users") or []]


def account_lookup(username):
    key = str(username or "").strip().lower()
    return next((x for x in load_user_store().get("users") or [] if x.get("enabled") and str(x.get("username") or "").lower() == key), None)


_DUMMY_ACCOUNT_PASSWORD_HASH = account_password_hash(secrets.token_urlsafe(24))


def authenticate_account(username, password):
    account = account_lookup(username)
    encoded = account.get("passwordHash") if account else _DUMMY_ACCOUNT_PASSWORD_HASH
    valid = account_password_valid(password, encoded)
    return account if account and valid else None


def principal_allows_endpoint(principal, endpoint_id, write=False):
    if not principal:
        return False
    role = str(principal.get("role") or "").lower()
    if role == "owner":
        return True
    if write and role != "editor":
        return False
    if not write and role not in {"editor", "viewer"}:
        return False
    allowed = {endpoint_slug(x) for x in principal.get("endpoints") or []}
    return endpoint_slug(endpoint_id or "main") in allowed

def pin_hash(pin, salt=None):
    value = str(pin or "")
    if not re.fullmatch(r"\d{4,12}", value):
        raise ValueError("PIN must contain 4 to 12 digits")
    salt_bytes = secrets.token_bytes(16) if salt is None else bytes.fromhex(salt)
    digest = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt_bytes, 200000)
    return f"pbkdf2-sha256$200000${salt_bytes.hex()}${digest.hex()}"


def pin_valid(pin, encoded):
    try:
        value = str(pin or "")
        if not re.fullmatch(r"\d{4,12}", value):
            return False
        algo, rounds, salt, expected = str(encoded or "").split("$", 3)
        if algo != "pbkdf2-sha256":
            return False
        work = int(rounds)
        if not 100000 <= work <= 1000000 or not re.fullmatch(r"[0-9a-fA-F]{64}", expected):
            return False
        salt_bytes = bytes.fromhex(salt)
        if not 8 <= len(salt_bytes) <= 64:
            return False
        digest = hashlib.pbkdf2_hmac("sha256", value.encode("utf-8"), salt_bytes, work).hex()
        return hmac.compare_digest(digest, expected)
    except Exception:
        return False


def normalize_household_store(raw, preserve_secret=True):
    src = raw if isinstance(raw, dict) else {}
    out = {"version": 1, "members": [], "chores": [], "rewards": [], "completions": {}, "history": []}
    seen = set()
    for row in (src.get("members") if isinstance(src.get("members"), list) else [])[:32]:
        if not isinstance(row, dict):
            continue
        mid = household_slug(row.get("id") or row.get("name"), "member")
        if mid in seen:
            mid = household_slug(mid + "-" + secrets.token_hex(2), "member")
        seen.add(mid)
        name = str(row.get("name") or "Member").strip()[:60] or "Member"
        emoji = str(row.get("emoji") or "").strip()[:8]
        try: points = int(row.get("points") or 0)
        except Exception: points = 0
        out["members"].append({"id": mid, "name": name, "emoji": emoji, "points": max(0, min(1000000, points))})
    member_ids = {x["id"] for x in out["members"]}
    seen = set()
    for row in (src.get("chores") if isinstance(src.get("chores"), list) else [])[:200]:
        if not isinstance(row, dict):
            continue
        cid = household_slug(row.get("id") or row.get("title"), "chore")
        if cid in seen:
            cid = household_slug(cid + "-" + secrets.token_hex(2), "chore")
        seen.add(cid)
        recurrence = str(row.get("recurrence") or "daily").lower()
        if recurrence not in {"once", "daily", "weekdays", "weekly", "custom"}:
            recurrence = "daily"
        days = []
        for d in row.get("days") or []:
            try: n = int(d)
            except Exception: continue
            if 0 <= n <= 6 and n not in days:
                days.append(n)
        try: points = int(row.get("points") or 1)
        except Exception: points = 1
        member_id = str(row.get("memberId") or "")
        if member_id not in member_ids:
            member_id = ""
        out["chores"].append({
            "id": cid,
            "title": str(row.get("title") or "Chore").strip()[:120] or "Chore",
            "memberId": member_id,
            "points": max(0, min(10000, points)),
            "recurrence": recurrence,
            "days": days,
            "active": row.get("active") is not False,
        })
    seen = set()
    for row in (src.get("rewards") if isinstance(src.get("rewards"), list) else [])[:100]:
        if not isinstance(row, dict):
            continue
        rid = household_slug(row.get("id") or row.get("title"), "reward")
        if rid in seen:
            rid = household_slug(rid + "-" + secrets.token_hex(2), "reward")
        seen.add(rid)
        member_id = str(row.get("memberId") or "")
        if member_id not in member_ids:
            member_id = ""
        try: cost = int(row.get("cost") or 0)
        except Exception: cost = 0
        out["rewards"].append({"id": rid, "title": str(row.get("title") or "Reward").strip()[:120] or "Reward", "cost": max(0, min(1000000, cost)), "memberId": member_id})
    raw_completions = src.get("completions") if isinstance(src.get("completions"), dict) else {}
    chore_ids = {x["id"] for x in out["chores"]}
    for cid, periods in raw_completions.items():
        if cid not in chore_ids or not isinstance(periods, dict):
            continue
        cleaned = {}
        for key, stamp in list(periods.items())[-120:]:
            skey = str(key)[:40]
            try: cleaned[skey] = int(stamp)
            except Exception: continue
        if cleaned:
            out["completions"][cid] = cleaned
    history = src.get("history") if isinstance(src.get("history"), list) else []
    for row in history[-500:]:
        if isinstance(row, dict):
            out["history"].append({k: row.get(k) for k in ("at", "kind", "choreId", "rewardId", "memberId", "points", "period") if k in row})
    lock = src.get("childLock") if isinstance(src.get("childLock"), dict) else {}
    out["childLock"] = {"enabled": bool(lock.get("enabled", False))}
    if preserve_secret and str(lock.get("pinHash") or ""):
        out["childLock"]["pinHash"] = str(lock.get("pinHash"))[:512]
    return out


def household_period(chore, now=None):
    now = now or datetime.datetime.now()
    recurrence = chore.get("recurrence") or "daily"
    if recurrence == "once":
        return "once"
    if recurrence == "weekly":
        year, week, _ = now.isocalendar()
        return f"{year}-W{week:02d}"
    return now.date().isoformat()


def household_chore_due(chore, now=None):
    now = now or datetime.datetime.now()
    if chore.get("active") is False:
        return False
    recurrence = chore.get("recurrence") or "daily"
    if recurrence == "weekdays" and now.weekday() >= 5:
        return False
    if recurrence == "custom":
        js_day = (now.weekday() + 1) % 7
        return js_day in (chore.get("days") or [])
    return True


def household_public_payload(store=None, include_admin=False):
    store = normalize_household_store(store if store is not None else load_json_path(HOUSEHOLD_PATH, {}), preserve_secret=True)
    now = datetime.datetime.now()
    completions = store.get("completions") or {}
    chores = []
    for chore in store.get("chores") or []:
        period = household_period(chore, now)
        chores.append(dict(chore, due=household_chore_due(chore, now), completed=period in (completions.get(chore["id"]) or {}), period=period))
    payload = {
        "version": 1,
        "members": store.get("members") or [],
        "chores": chores,
        "rewards": store.get("rewards") or [],
        "childLock": {"enabled": bool((store.get("childLock") or {}).get("enabled")), "pinSet": bool((store.get("childLock") or {}).get("pinHash"))},
    }
    if include_admin:
        admin = json.loads(json.dumps(store))
        admin["childLock"] = {"enabled": bool((store.get("childLock") or {}).get("enabled")), "pinSet": bool((store.get("childLock") or {}).get("pinHash"))}
        payload["adminStore"] = admin
    return payload


def save_household(store):
    cleaned = normalize_household_store(store, preserve_secret=True)
    atomic_write_json_file(HOUSEHOLD_PATH, cleaned)
    for endpoint in endpoint_items():
        publish_event(endpoint.get("id") or "main", "household", {"updatedAt": int(time.time() * 1000)})
    return cleaned


def household_require_pin(store, pin):
    lock = store.get("childLock") if isinstance(store.get("childLock"), dict) else {}
    if not lock.get("enabled"):
        return True
    return pin_valid(pin, lock.get("pinHash"))


def household_complete(chore_id, completed, pin=""):
    with HOUSEHOLD_LOCK:
        store = normalize_household_store(load_json_path(HOUSEHOLD_PATH, {}), preserve_secret=True)
        if not household_require_pin(store, pin):
            raise PermissionError("PIN required or incorrect")
        chore = next((x for x in store.get("chores") or [] if x.get("id") == chore_id), None)
        if not chore:
            raise ValueError("Unknown chore")
        if not household_chore_due(chore):
            raise ValueError("That chore is not due today")
        period = household_period(chore)
        periods = store.setdefault("completions", {}).setdefault(chore_id, {})
        was = period in periods
        target = bool(completed)
        if was == target:
            return store
        member = next((x for x in store.get("members") or [] if x.get("id") == chore.get("memberId")), None)
        points = int(chore.get("points") or 0)
        if target:
            periods[period] = int(time.time())
            if member:
                member["points"] = min(1000000, int(member.get("points") or 0) + points)
        else:
            periods.pop(period, None)
            if member:
                member["points"] = max(0, int(member.get("points") or 0) - points)
        store.setdefault("history", []).append({"at": int(time.time()), "kind": "complete" if target else "uncomplete", "choreId": chore_id, "memberId": chore.get("memberId") or "", "points": points if target else -points, "period": period})
        return save_household(store)


def household_redeem(reward_id, member_id, pin=""):
    with HOUSEHOLD_LOCK:
        store = normalize_household_store(load_json_path(HOUSEHOLD_PATH, {}), preserve_secret=True)
        if not household_require_pin(store, pin):
            raise PermissionError("PIN required or incorrect")
        reward = next((x for x in store.get("rewards") or [] if x.get("id") == reward_id), None)
        member = next((x for x in store.get("members") or [] if x.get("id") == member_id), None)
        if not reward or not member:
            raise ValueError("Unknown reward or household member")
        if reward.get("memberId") and reward.get("memberId") != member_id:
            raise ValueError("That reward is assigned to another household member")
        cost = int(reward.get("cost") or 0)
        if int(member.get("points") or 0) < cost:
            raise ValueError("Not enough points for that reward")
        member["points"] = int(member.get("points") or 0) - cost
        store.setdefault("history", []).append({"at": int(time.time()), "kind": "reward", "rewardId": reward_id, "memberId": member_id, "points": -cost})
        return save_household(store)


def normalize_scene_store(raw):
    src = raw if isinstance(raw, dict) else {}
    out = {"version": 1, "automatic": bool(src.get("automatic", True)), "baseProfiles": {}, "items": []}
    base = src.get("baseProfiles") if isinstance(src.get("baseProfiles"), dict) else {}
    for endpoint_id, profile_id in base.items():
        eid = endpoint_slug(endpoint_id)
        pid = str(profile_id or "").strip()[:100]
        if eid and pid:
            out["baseProfiles"][eid] = pid
    rows = src.get("items") if isinstance(src.get("items"), list) else []
    for raw_row in rows[:100]:
        if not isinstance(raw_row, dict):
            continue
        rid = re.sub(r"[^A-Za-z0-9_-]+", "-", str(raw_row.get("id") or "").strip())[:80] or secrets.token_hex(6)
        eid = endpoint_slug(raw_row.get("endpoint") or "main")
        pid = str(raw_row.get("profileId") or "").strip()[:100]
        if not pid:
            continue
        days = []
        for day in raw_row.get("days") or []:
            try:
                n = int(day)
            except Exception:
                continue
            if 0 <= n <= 6 and n not in days:
                days.append(n)
        if not days:
            days = list(range(7))
        start = str(raw_row.get("start") or "00:00")[:5]
        end = str(raw_row.get("end") or "23:59")[:5]
        if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", start):
            start = "00:00"
        if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", end):
            end = "23:59"
        out["items"].append({
            "id": rid,
            "name": str(raw_row.get("name") or "Scene").strip()[:80] or "Scene",
            "endpoint": eid,
            "profileId": pid,
            "days": days,
            "start": start,
            "end": end,
            "enabled": raw_row.get("enabled") is not False,
        })
    return out


def scene_profile_lookup():
    raw = load_json_path(PROFILES_PATH, {})
    rows = raw.get("items") if isinstance(raw, dict) and isinstance(raw.get("items"), list) else []
    return {str(x.get("id")): x for x in rows if isinstance(x, dict) and x.get("id") and isinstance(x.get("config"), dict)}


def scene_rule_matches(rule, now):
    js_day = (now.weekday() + 1) % 7
    if js_day not in (rule.get("days") or []):
        return False
    def minute(value):
        h, m = str(value).split(":", 1)
        return int(h) * 60 + int(m)
    cur = now.hour * 60 + now.minute
    start = minute(rule.get("start", "00:00"))
    end = minute(rule.get("end", "23:59"))
    if start == end:
        return True
    if start < end:
        return start <= cur < end
    return cur >= start or cur < end


def choose_scene_profiles(now=None):
    now = now or datetime.datetime.now()
    store = normalize_scene_store(load_json_path(SCENES_PATH, {}))
    if not store.get("automatic", True):
        return {}, store
    chosen = dict(store.get("baseProfiles") or {})
    for rule in store.get("items") or []:
        if rule.get("enabled") and scene_rule_matches(rule, now):
            chosen[rule["endpoint"]] = rule["profileId"]
    return chosen, store


def apply_scene_schedules(force=False):
    chosen, _ = choose_scene_profiles()
    profiles = scene_profile_lookup()
    endpoints = {x.get("id") for x in endpoint_items()}
    with SCENE_LOCK:
        known = set(SCENE_ACTIVE) | set(chosen) | {p.stem for p in SCENE_BASE_DIR.glob("*.json")}
        for endpoint_id in known:
            desired = chosen.get(endpoint_id, "")
            if endpoint_id not in endpoints:
                SCENE_ACTIVE.pop(endpoint_id, None)
                continue
            previous = SCENE_ACTIVE.get(endpoint_id, "")
            if not force and previous == desired:
                continue
            base_path = SCENE_BASE_DIR / f"{endpoint_id}.json"
            if desired and not previous and not base_path.exists():
                current = load_endpoint_config_resilient(endpoint_id)
                if isinstance(current, dict):
                    atomic_write_json_file(base_path, current)
            SCENE_ACTIVE[endpoint_id] = desired
            profile = profiles.get(desired) if desired else None
            if desired and profile:
                config = json.loads(json.dumps(profile["config"]))
                config["_savedAt"] = int(time.time() * 1000)
                config["_sceneProfileId"] = desired
                atomic_write_json_file(endpoint_config_path(endpoint_id), config, endpoint_backup_path(endpoint_id))
                publish_event(endpoint_id, "config", {"savedAt": config["_savedAt"], "sceneProfileId": desired})
            elif not desired and base_path.exists():
                baseline = load_json_path(base_path, None)
                if isinstance(baseline, dict):
                    baseline["_savedAt"] = int(time.time() * 1000)
                    baseline.pop("_sceneProfileId", None)
                    atomic_write_json_file(endpoint_config_path(endpoint_id), baseline, endpoint_backup_path(endpoint_id))
                    publish_event(endpoint_id, "config", {"savedAt": baseline["_savedAt"], "sceneProfileId": ""})
                try:
                    base_path.unlink()
                except Exception:
                    pass


def scene_scheduler_loop():
    while True:
        try:
            apply_scene_schedules()
        except Exception as exc:
            print(f"LibreDisplay scene scheduler: {exc}", file=sys.stderr)
        time.sleep(15)

def broker_lock_for(key):
    with BROKER_LOCK:
        lock = BROKER_KEY_LOCKS.get(key)
        if lock is None:
            lock = threading.Lock()
            BROKER_KEY_LOCKS[key] = lock
        return lock


def broker_paths(key):
    return BROKER_DIR / f"{key}.bin", BROKER_DIR / f"{key}.json"


def broker_load(key, max_bytes=MAX_BYTES):
    body_path, meta_path = broker_paths(key)
    try:
        if not body_path.exists() or not meta_path.exists():
            return None
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        data = body_path.read_bytes()
        if len(data) > max_bytes:
            return None
        return data, str(meta.get("contentType") or "application/octet-stream"), int(meta.get("savedAt") or 0), str(meta.get("source") or "")
    except Exception:
        return None


def broker_save(key, data, content_type, source=""):
    body_path, meta_path = broker_paths(key)
    tmp_body = body_path.with_suffix('.bin.tmp')
    tmp_meta = meta_path.with_suffix('.json.tmp')
    tmp_body.write_bytes(data)
    tmp_meta.write_text(json.dumps({
        "contentType": content_type or "application/octet-stream",
        "savedAt": int(time.time()),
        "size": len(data),
        "source": str(source or "")[:300],
    }, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp_body, body_path)
    os.replace(tmp_meta, meta_path)
    try:
        bodies = [x for x in BROKER_DIR.glob("*.bin") if x.is_file()]
        total = sum(x.stat().st_size for x in bodies)
        if total > CACHE_MAX_BYTES or len(bodies) > MAX_CACHE_ITEMS:
            bodies.sort(key=lambda x: x.stat().st_mtime)
            remaining = len(bodies)
            for body in bodies:
                if total <= CACHE_MAX_BYTES and remaining <= MAX_CACHE_ITEMS:
                    break
                size = body.stat().st_size
                body.unlink(missing_ok=True)
                body.with_suffix(".json").unlink(missing_ok=True)
                total -= size
                remaining -= 1
    except Exception:
        pass


def broker_record(key, **values):
    with BROKER_LOCK:
        row = dict(BROKER_STATUS.pop(key, {}) or {})
        row.update(values)
        BROKER_STATUS[key] = row
        while len(BROKER_STATUS) > MAX_BROKER_STATUS_ROWS:
            BROKER_STATUS.pop(next(iter(BROKER_STATUS)))


def broker_backoff_seconds(failures):
    count = max(1, int(failures or 1))
    return BROKER_BACKOFF_SECONDS[min(count - 1, len(BROKER_BACKOFF_SECONDS) - 1)]


def broker_transient_grace_active(status, cached, ttl, now=None):
    if not cached or not isinstance(status, dict):
        return False
    failures = max(0, int(status.get("consecutiveFailures") or 0))
    kind = str(status.get("errorKind") or "").strip().lower()
    if failures != 1 or kind not in BROKER_SOFT_TRANSIENT_KINDS:
        return False
    stamp = int(time.time()) if now is None else int(now)
    age = max(0, stamp - int(cached[2] or 0))
    grace_age = max(300, min(3600, int(ttl or 300) * 2))
    return age <= grace_age


def broker_release_transient_backoff():
    transient = {"dns", "network", "timeout", "refused", "unreachable", "tls"}
    released = 0
    with BROKER_LOCK:
        for key, current in list(BROKER_STATUS.items()):
            row = dict(current or {})
            if row.get("errorKind") not in transient or not int(row.get("retryAt") or 0):
                continue
            row["retryAt"] = 0
            BROKER_STATUS[key] = row
            released += 1
    with OUTBOUND_HEALTH_LOCK:
        OUTBOUND_HEALTH["recoverySignals"] += 1
        OUTBOUND_HEALTH["releasedBackoffs"] += released
    return released


def broker_refresh_once(key, ttl, fetcher, source, cached=None, max_bytes=MAX_BYTES):
    now = int(time.time())
    cached = cached or broker_load(key, max_bytes=max_bytes)
    broker_record(key, source=source, lastAttemptAt=now, refreshing=True)
    started = time.monotonic()
    try:
        data, content_type = fetcher()
        finished = int(time.time())
        broker_save(key, data, content_type, source)
        broker_record(
            key, source=source, status="fresh", savedAt=finished, age=0, error="", errorKind="",
            lastAttemptAt=now, lastSuccessAt=finished, refreshing=False,
            consecutiveFailures=0, retryAt=0, lastDurationMs=max(0, int((time.monotonic() - started) * 1000)),
        )
        return data, content_type, "fresh", 0
    except Exception as exc:
        finished = int(time.time())
        safe_error = public_integration_error(exc)
        error_kind = integration_error_kind(exc)
        with BROKER_LOCK:
            previous = dict(BROKER_STATUS.get(key) or {})
        failures = max(0, int(previous.get("consecutiveFailures") or 0)) + 1
        retry_at = finished + broker_backoff_seconds(failures)
        duration = max(0, int((time.monotonic() - started) * 1000))
        if cached:
            age = max(0, finished - cached[2])
            broker_record(
                key, source=source, status="stale", savedAt=cached[2], age=age, error=safe_error, errorKind=error_kind,
                lastAttemptAt=now, lastSuccessAt=cached[2], refreshing=False,
                consecutiveFailures=failures, retryAt=retry_at, lastDurationMs=duration,
            )
            return cached[0], cached[1], "stale", age
        broker_record(
            key, source=source, status="error", savedAt=0, age=0, error=safe_error, errorKind=error_kind,
            lastAttemptAt=now, lastSuccessAt=0, refreshing=False,
            consecutiveFailures=failures, retryAt=retry_at, lastDurationMs=duration,
        )
        raise


def broker_start_background_refresh(key, ttl, fetcher, source, cached, max_bytes=MAX_BYTES):
    with BROKER_LOCK:
        if key in BROKER_REFRESHING or len(BROKER_REFRESHING) >= BROKER_REFRESH_WORKERS * 4:
            return False
        BROKER_REFRESHING.add(key)
    def worker():
        try:
            lock = broker_lock_for(key)
            with lock:
                latest = broker_load(key, max_bytes=max_bytes) or cached
                now = int(time.time())
                if latest and now - latest[2] < ttl:
                    broker_record(key, source=source, status="fresh", savedAt=latest[2], age=now-latest[2], error="", errorKind="", lastSuccessAt=latest[2], refreshing=False, consecutiveFailures=0, retryAt=0)
                    return
                broker_refresh_once(key, ttl, fetcher, source, latest, max_bytes=max_bytes)
        except Exception:
            pass
        finally:
            with BROKER_LOCK:
                BROKER_REFRESHING.discard(key)
    try:
        BROKER_REFRESH_EXECUTOR.submit(worker)
    except RuntimeError:
        with BROKER_LOCK:
            BROKER_REFRESHING.discard(key)
        return False
    return True


def broker_fetch(key, ttl_seconds, fetcher, source="", force=False, max_bytes=MAX_BYTES):
    ttl = max(5, min(86400, int(ttl_seconds or 300)))
    cached = broker_load(key, max_bytes=max_bytes)
    now = int(time.time())
    if not force and cached and now - cached[2] < ttl:
        broker_record(key, source=source, status="fresh", savedAt=cached[2], age=now-cached[2], error="", errorKind="", lastSuccessAt=cached[2], refreshing=False, consecutiveFailures=0, retryAt=0)
        return cached[0], cached[1], "fresh", now-cached[2]

    with BROKER_LOCK:
        status = dict(BROKER_STATUS.get(key) or {})
    retry_at = max(0, int(status.get("retryAt") or 0))
    if not force and retry_at > now:
        if cached:
            age = max(0, now - cached[2])
            if broker_transient_grace_active(status, cached, ttl, now):
                broker_record(key, source=source, status="recovering", savedAt=cached[2], age=age, lastSuccessAt=cached[2], refreshing=False)
                return cached[0], cached[1], "refreshing", age
            broker_record(key, source=source, status="stale", savedAt=cached[2], age=age, lastSuccessAt=cached[2], refreshing=False)
            return cached[0], cached[1], "stale", age
        raise RuntimeError(f"Provider temporarily unavailable; automatic retry in {retry_at-now}s")

    if not force and cached and not str(source).startswith(("https://api.weather.gov/alerts/active?", "https://api.open-meteo.com/v1/forecast?")):
        age = max(0, now - cached[2])
        recovering = max(0, int(status.get("consecutiveFailures") or 0)) > 0 or bool(status.get("error"))
        soft_recovery = recovering and broker_transient_grace_active(status, cached, ttl, now)
        if soft_recovery:
            broker_record(key, source=source, status="recovering", savedAt=cached[2], age=age, lastSuccessAt=cached[2], refreshing=True)
            response_state = "refreshing"
        elif recovering:
            broker_record(key, source=source, status="stale", savedAt=cached[2], age=age, lastSuccessAt=cached[2], refreshing=True)
            response_state = "stale"
        else:
            broker_record(
                key, source=source, status="fresh", savedAt=cached[2], age=age, error="", errorKind="",
                lastSuccessAt=cached[2], refreshing=True, consecutiveFailures=0, retryAt=0,
            )
            response_state = "refreshing"
        scheduled = broker_start_background_refresh(key, ttl, fetcher, source, cached, max_bytes=max_bytes)
        if not scheduled:
            with BROKER_LOCK:
                active = key in BROKER_REFRESHING
            if not active:
                broker_record(key, refreshing=False, status="stale")
                response_state = "stale"
        return cached[0], cached[1], response_state, age

    lock = broker_lock_for(key)
    with lock:
        cached = broker_load(key, max_bytes=max_bytes)
        now = int(time.time())
        if not force and cached and now - cached[2] < ttl:
            broker_record(key, source=source, status="fresh", savedAt=cached[2], age=now-cached[2], error="", errorKind="", lastSuccessAt=cached[2], refreshing=False, consecutiveFailures=0, retryAt=0)
            return cached[0], cached[1], "fresh", now-cached[2]
        return broker_refresh_once(key, ttl, fetcher, source, cached, max_bytes=max_bytes)


def queue_device_command(endpoint_id, action, payload=None):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    now = int(time.time())
    command = {
        "action": str(action or "")[:40],
        "requestedAt": now,
        "expiresAt": now + (540 if action == "performance-benchmark" else DEVICE_COMMAND_TTL_SECONDS),
    }
    if isinstance(payload, dict):
        for key in ("requestId", "requestedAt", "targetSavedAt"):
            if key in payload:
                command[key] = payload[key]
    with DEVICE_COMMAND_LOCK:
        DEVICE_PENDING_COMMANDS[endpoint_id] = command
    return dict(command)


def pending_device_command(endpoint_id):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    now = int(time.time())
    with DEVICE_COMMAND_LOCK:
        command = DEVICE_PENDING_COMMANDS.get(endpoint_id)
        if not isinstance(command, dict):
            return None
        if int(command.get("expiresAt") or 0) <= now:
            DEVICE_PENDING_COMMANDS.pop(endpoint_id, None)
            return None
        return dict(command)


def take_device_command(endpoint_id, observed_saved_at=0):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    now = int(time.time())
    with DEVICE_COMMAND_LOCK:
        command = DEVICE_PENDING_COMMANDS.get(endpoint_id)
        if not isinstance(command, dict):
            return None
        if int(command.get("expiresAt") or 0) <= now:
            DEVICE_PENDING_COMMANDS.pop(endpoint_id, None)
            return None
        if command.get("action") == "performance-benchmark":
            return dict(command)
        target_saved_at = int(command.get("targetSavedAt") or 0)
        if target_saved_at > 0:
            if int(observed_saved_at or 0) >= target_saved_at:
                DEVICE_PENDING_COMMANDS.pop(endpoint_id, None)
                return None
            return dict(command)
        DEVICE_PENDING_COMMANDS.pop(endpoint_id, None)
        return dict(command)


def queue_layout_preview(endpoint_id, action, payload):
    with DEVICE_COMMAND_LOCK:
        old = DEVICE_LAYOUT_PREVIEWS.get(endpoint_id)
        if action == "preview-layout":
            if old and old.get("previewId") == payload.get("previewId") and old.get("previewRevision", 0) > payload.get("previewRevision", 0):
                return
            DEVICE_LAYOUT_PREVIEWS[endpoint_id] = {"action": action, **payload, "expiresAt": time.time() + 18}
        elif old and old.get("previewId") == payload.get("previewId"):
            DEVICE_LAYOUT_PREVIEWS[endpoint_id] = {"action": action, **payload, "expiresAt": time.time() + 40}


def take_layout_preview(endpoint_id, observed_saved_at):
    with DEVICE_COMMAND_LOCK:
        command = DEVICE_LAYOUT_PREVIEWS.get(endpoint_id)
        if not command:
            return None
        base = int(command.get("baseSavedAt") or 0)
        if command["expiresAt"] <= time.time() or (base and observed_saved_at > base):
            DEVICE_LAYOUT_PREVIEWS.pop(endpoint_id, None)
            return None
        if command["action"] == "clear-layout-preview":
            DEVICE_LAYOUT_PREVIEWS.pop(endpoint_id, None)
        return dict(command)


def acknowledge_device_command(endpoint_id, benchmark_state):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    if not isinstance(benchmark_state, dict):
        return False
    request_id = str(benchmark_state.get("requestId") or "")
    state = str(benchmark_state.get("state") or "").lower()
    if not request_id or state not in {"complete", "error"}:
        return False
    with DEVICE_COMMAND_LOCK:
        command = DEVICE_PENDING_COMMANDS.get(endpoint_id)
        if not isinstance(command, dict) or command.get("action") != "performance-benchmark":
            return False
        if str(command.get("requestId") or "") != request_id:
            return False
        DEVICE_PENDING_COMMANDS.pop(endpoint_id, None)
        return True


def publish_event(endpoint_id, event, payload=None):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    message = {"event": str(event or "message")[:40], "data": payload if isinstance(payload, dict) else {}, "at": int(time.time())}
    with EVENT_LOCK:
        subscribers = list(EVENT_SUBSCRIBERS.get(endpoint_id, set()))
    for q in subscribers:
        try:
            q.put_nowait(message)
        except queue.Full:
            try:
                q.get_nowait()
            except Exception:
                pass
            try:
                q.put_nowait(message)
            except Exception:
                pass


def subscribe_events(endpoint_id, local=False):
    q = queue.Queue(maxsize=32)
    q.local_client = bool(local)
    with EVENT_LOCK:
        limit = 8 if local else MAX_EVENT_SUBSCRIBERS
        if sum(1 for rows in EVENT_SUBSCRIBERS.values() for subscriber in rows
               if bool(getattr(subscriber, "local_client", False)) == bool(local)) >= limit:
            raise OverflowError("Too many live display connections")
        EVENT_SUBSCRIBERS.setdefault(endpoint_id, set()).add(q)
    return q


def unsubscribe_events(endpoint_id, q):
    with EVENT_LOCK:
        rows = EVENT_SUBSCRIBERS.get(endpoint_id)
        if rows:
            rows.discard(q)
            if not rows:
                EVENT_SUBSCRIBERS.pop(endpoint_id, None)


def plugin_slug(value):
    value = re.sub(r"[^a-z0-9_-]+", "-", str(value or "").strip().lower()).strip("-")
    return value[:48]


def plugin_setting_key(value):
    value = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value or "").strip()).strip("-")
    return value[:64]


def clean_plugin_layout_part(part):
    if not isinstance(part, dict):
        return None
    key = plugin_setting_key(part.get("key"))
    if not key:
        return None
    selector = str(part.get("selector") or part.get("selectors") or "").strip()[:320]
    if not selector or any(ch in selector for ch in "{};"):
        return None
    parent = plugin_setting_key(part.get("parent")) if part.get("parent") else ""
    try:
        order = int(part.get("order", 0))
    except Exception:
        order = 0
    return {
        "key": key,
        "label": str(part.get("label") or key).strip()[:80],
        "selector": selector,
        "parent": parent,
        "order": max(-200, min(200, order)),
        "container": bool(part.get("container", False)),
        "movable": bool(part.get("movable", True)),
        "root": bool(part.get("root", False)),
        "visibilitySetting": plugin_setting_key(part.get("visibilitySetting")) if part.get("visibilitySetting") else "",
    }


def clean_plugin_field(field):
    if not isinstance(field, dict):
        return None
    key = plugin_setting_key(field.get("key"))
    if not key:
        return None
    ftype = str(field.get("type") or "text").lower()
    if ftype not in {"text", "password", "url", "number", "checkbox", "select", "textarea", "color"}:
        ftype = "text"
    row = {
        "key": key,
        "label": str(field.get("label") or key).strip()[:80],
        "type": ftype,
        "default": field.get("default"),
        "required": bool(field.get("required", False)),
        "help": str(field.get("help") or "").strip()[:240],
        "section": str(field.get("section") or "").strip()[:80],
        "sectionHelp": str(field.get("sectionHelp") or "").strip()[:240],
        "sectionOpen": bool(field.get("sectionOpen", False)),
        "placeholder": str(field.get("placeholder") or "").strip()[:160],
        "cacheKey": bool(field.get("cacheKey", True)),
        "presentationOmitEmpty": bool(field.get("presentationOmitEmpty", False)),
    }
    response_paths = []
    for value in field.get("responsePaths") or []:
        path = str(value or "").strip()[:160]
        if re.fullmatch(r"[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*", path):
            response_paths.append(path)
    row["responsePaths"] = response_paths[:8]
    if ftype == "number":
        for attr in ("min", "max", "step"):
            value = field.get(attr)
            if value is not None:
                row[attr] = value
    if ftype == "select":
        options = []
        for option in field.get("options") or []:
            if isinstance(option, dict):
                value, label = option.get("value"), option.get("label")
            elif isinstance(option, (list, tuple)) and len(option) >= 2:
                value, label = option[0], option[1]
            else:
                value = label = option
            if value is not None:
                options.append({"value": str(value)[:120], "label": str(label if label is not None else value)[:120]})
        row["options"] = options[:60]
    return row


def load_plugins():
    found = {}
    if not PLUGINS_ROOT.exists():
        return found
    for folder in sorted(PLUGINS_ROOT.iterdir()):
        if folder.is_symlink() or not folder.is_dir() or folder.name.startswith('.'):
            continue
        source = folder / "plugin.py"
        if source.is_symlink() or not source.is_file():
            continue
        try:
            source_digest = hashlib.sha256(source.read_bytes()).hexdigest()[:24]
            module_name = "libredisplay_plugin_" + hashlib.sha256(str(source).encode()).hexdigest()[:16]
            spec = importlib.util.spec_from_file_location(module_name, source)
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            raw = getattr(module, "MANIFEST", None)
            fetcher = getattr(module, "fetch", None)
            if not isinstance(raw, dict) or not callable(fetcher):
                continue
            pid = plugin_slug(raw.get("id") or folder.name)
            if not pid or pid in found:
                continue
            api_version = int(raw.get("apiVersion") or 1)
            if api_version != PLUGIN_API_VERSION:
                raise ValueError(f"unsupported plugin API version {api_version}")
            fields = [x for x in (clean_plugin_field(v) for v in (raw.get("settings") or [])) if x]
            kind = str(raw.get("kind") or "data").strip().lower()[:32]
            category_map = {
                "tasks": "Planning", "photos": "Photos", "status": "Information",
                "messages": "Messages", "map": "Maps", "now-playing": "Media",
                "data": "Data",
            }
            field_keys = {str(x.get("key") or "") for x in fields}
            has_oauth = bool({"refreshToken", "clientId", "accessToken"} & field_keys)
            has_secret = any(x.get("type") == "password" for x in fields)
            auth = "oauth" if has_oauth else ("credential" if has_secret else "none")
            layout_parts = [x for x in (clean_plugin_layout_part(v) for v in (raw.get("layoutParts") or [])) if x][:80]
            access = str(raw.get("access") or "unspecified").strip().lower()[:32]
            if access not in {"no-key", "local", "self-hosted", "account", "api-key", "account-key", "unspecified"}:
                access = "unspecified"
            data_flow = str(raw.get("dataFlow") or "unspecified").strip().lower()[:32]
            if data_flow not in {"on-device", "local-network", "self-hosted", "configured-endpoint", "public-internet", "provider-cloud", "unspecified"}:
                data_flow = "unspecified"
            data_leaves_device = raw.get("dataLeavesDevice") if isinstance(raw.get("dataLeavesDevice"), bool) else None
            manifest = {
                "apiVersion": PLUGIN_API_VERSION,
                "id": pid,
                "name": str(raw.get("name") or pid).strip()[:80],
                "description": str(raw.get("description") or "").strip()[:240],
                "version": str(raw.get("version") or "1.0").strip()[:40],
                "icon": str(raw.get("icon") or "◇")[:8],
                "refreshMin": max(1, min(1440, int(raw.get("refreshMin") or 5))),
                "settings": fields,
                "clientScript": (folder / "client.js").is_file() and not (folder / "client.js").is_symlink(),
                "selfStyled": bool(raw.get("selfStyled")),
                "kind": kind,
                "category": str(raw.get("category") or category_map.get(kind, "Other"))[:48],
                "auth": str(raw.get("auth") or auth)[:24],
                "access": access,
                "dataFlow": data_flow,
                "dataLeavesDevice": data_leaves_device,
                "privacyNote": str(raw.get("privacyNote") or "").strip()[:320],
                "freedomAlternative": str(raw.get("freedomAlternative") or "").strip()[:320],
                "freedomNote": str(raw.get("freedomNote") or "").strip()[:240],
                "alternative": plugin_slug(raw.get("alternative")) if raw.get("alternative") else "",
                "layoutParts": layout_parts,
                "actions": [plugin_slug(x) for x in (raw.get("actions") or []) if plugin_slug(x)][:20],
            }
            found[pid] = {"manifest": manifest, "module": module, "folder": folder, "cacheVersion": f"{manifest['version']}:{source_digest}"}
        except Exception as exc:
            print(f"LibreDisplay plugin skipped ({folder.name}): {exc}", file=sys.stderr)
    return found


def plugin_manifests():
    with PLUGIN_LOCK:
        return [dict(row["manifest"]) for row in PLUGINS.values()]


_SERVER_HARDWARE_TIER_CACHE = None

def server_hardware_tier():
    global _SERVER_HARDWARE_TIER_CACHE
    if _SERVER_HARDWARE_TIER_CACHE is not None:
        return _SERVER_HARDWARE_TIER_CACHE
    model = ""
    try:
        model = Path("/proc/device-tree/model").read_bytes().replace(b"\x00", b"").decode("utf-8", "replace").strip().lower()
    except Exception:
        pass
    if "raspberry pi 3" in model or "raspberry pi zero" in model:
        tier = "pi3"
    elif "raspberry pi 4" in model:
        tier = "pi4"
    elif "raspberry pi 5" in model:
        tier = "pi5"
    elif "raspberry pi" in model:
        tier = "pi-constrained"
    else:
        tier = "generic"
    _SERVER_HARDWARE_TIER_CACHE = tier
    return tier


def integration_request_timeout_seconds(requested=25):
    try:
        value = float(requested)
    except (TypeError, ValueError):
        value = 25.0
    cap = 18.0 if server_hardware_tier() == "pi3" else 10.0
    return min(cap, max(3.0, value))


class IntegrationContext:
    def __init__(self, endpoint_id, plugin_id):
        self.endpoint_id = endpoint_id
        self.plugin_id = plugin_id

    def fetch_bytes(self, url, *, headers=None, timeout=25, max_bytes=MAX_BYTES):
        target = str(url or "").strip()
        status, response_headers, data, _ = resilient_safe_fetch(target, headers=headers or {"User-Agent": "LibreDisplay integration"}, timeout=integration_request_timeout_seconds(timeout), max_bytes=max_bytes)
        if status >= 400:
            raise RuntimeError(f"HTTP {status}")
        return data, response_headers.get("Content-Type", "application/octet-stream")

    def fetch_text(self, url, **kwargs):
        data, _ = self.fetch_bytes(url, **kwargs)
        return data.decode("utf-8", "replace")

    def fetch_json(self, url, **kwargs):
        return json.loads(self.fetch_text(url, **kwargs))

    def request(self, url, *, method="GET", headers=None, body=None, timeout=25, max_bytes=MAX_BYTES):
        target = str(url or "").strip()
        status, response_headers, data, final_url = resilient_safe_fetch(target, method=method, headers=headers or {"User-Agent": "LibreDisplay integration"}, body=body, timeout=integration_request_timeout_seconds(timeout), max_bytes=max_bytes, redirects=0)
        if status in {301, 302, 303, 307, 308}:
            raise ValueError("Integration endpoint redirected; configure the canonical API URL")
        return status, response_headers, data, final_url

    def request_private(self, url, *, method="GET", headers=None, body=None, timeout=25, max_bytes=MAX_BYTES, verify_tls=True, require_private=False):
        if self.plugin_id not in TRUSTED_PRIVATE_PLUGINS:
            raise PermissionError("This integration is not allowed to access private/LAN addresses")
        target = str(url or "").strip()
        status, response_headers, data, final_url = resilient_safe_fetch(target, method=method, headers=headers or {"User-Agent": "LibreDisplay trusted integration"}, body=body, timeout=integration_request_timeout_seconds(timeout), max_bytes=max_bytes, redirects=0, allow_private=True, private_only=require_private, verify_tls=verify_tls)
        if status in {301, 302, 303, 307, 308}:
            raise ValueError("Integration endpoint redirected; configure the canonical collection URL")
        return status, response_headers, data, final_url


def load_or_create_access_tokens():
    data = {}
    try:
        if ACCESS_PATH.exists():
            loaded = json.loads(ACCESS_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                data = loaded
    except Exception:
        data = {}
    token = str(data.get("token", "")).strip()
    display_token = str(data.get("displayToken", "")).strip()
    changed = False
    if not re.fullmatch(r"[A-Za-z0-9_-]{24,128}", token):
        token = secrets.token_urlsafe(32)
        changed = True
    if not re.fullmatch(r"[A-Za-z0-9_-]{24,128}", display_token):
        display_token = secrets.token_urlsafe(32)
        changed = True
    if changed or data.get("token") != token or data.get("displayToken") != display_token:
        atomic_write_json_file(ACCESS_PATH, {"token": token, "displayToken": display_token})
    try:
        os.chmod(ACCESS_PATH, 0o600)
    except Exception:
        pass
    return token, display_token


def _path_within(path, root):
    try:
        return path == root or root in path.parents
    except Exception:
        return False


def configured_media_roots():
    custom = str(os.environ.get("DASHBOARD_MEDIA_ROOTS", "")).strip()
    user = os.environ.get("USER") or Path.home().name
    raw = [x for x in custom.split(os.pathsep) if x.strip()] if custom else [
        str(Path.home() / "Pictures"),
        "/mnt/libredisplay",
        f"/media/{user}",
        str(PROJECT_ROOT / "media"),
    ]
    roots = []
    for value in raw:
        try:
            path = Path(value).expanduser().resolve()
            if path not in roots:
                roots.append(path)
        except Exception:
            pass
    return roots


MEDIA_ROOTS = configured_media_roots()
AUTH_FAILURES = {}
AUTH_FAILURE_LOCK = threading.Lock()
MAX_AUTH_FAILURE_CLIENTS = _env_int("DASHBOARD_MAX_AUTH_FAILURE_CLIENTS", 1024, minimum=64, maximum=4096)
HOUSEHOLD_LOCK = threading.RLock()


def prune_auth_failures(now=None):
    now = time.time() if now is None else float(now)
    for key, values in list(AUTH_FAILURES.items()):
        recent = [t for t in values if now - t < 60]
        if recent:
            AUTH_FAILURES[key] = recent[-20:]
        else:
            AUTH_FAILURES.pop(key, None)
    if len(AUTH_FAILURES) > MAX_AUTH_FAILURE_CLIENTS:
        ordered = sorted(AUTH_FAILURES.items(), key=lambda item: max(item[1]) if item[1] else 0)
        for key, _ in ordered[:len(AUTH_FAILURES) - MAX_AUTH_FAILURE_CLIENTS]:
            AUTH_FAILURES.pop(key, None)


def media_path_allowed(value, require_dir=False, require_file=False):
    try:
        path = Path(str(value or "")).expanduser().resolve(strict=True)
    except Exception:
        return None
    if not any(_path_within(path, root) for root in MEDIA_ROOTS):
        return None
    if require_dir and not path.is_dir():
        return None
    if require_file and not path.is_file():
        return None
    return path


def cookie_value(cookie_header, name):
    for part in str(cookie_header or "").split(";"):
        if "=" not in part:
            continue
        key, value = part.strip().split("=", 1)
        if key == name:
            return value.strip()
    return ""


PRIVATE_V4_NETWORKS = tuple(ipaddress.ip_network(x) for x in (
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",
    "169.254.0.0/16", "100.64.0.0/10",
))
PRIVATE_V6_NETWORKS = tuple(ipaddress.ip_network(x) for x in ("fc00::/7", "fe80::/10"))


def private_lan_address(ip):
    if ip.is_loopback:
        return True
    networks = PRIVATE_V4_NETWORKS if ip.version == 4 else PRIVATE_V6_NETWORKS
    return any(ip in network for network in networks)


def client_network_allowed(value):
    try:
        raw = str(value or "").split("%", 1)[0]
        ip = ipaddress.ip_address(raw)
    except ValueError:
        return False
    if ip.is_loopback:
        return True
    if not remote_access_enabled():
        return False
    mode = REMOTE_NETWORKS_RAW.lower()
    if mode in {"private", "lan", "local"}:
        return private_lan_address(ip)
    for value in [x.strip() for x in REMOTE_NETWORKS_RAW.split(",") if x.strip()]:
        try:
            if ip in ipaddress.ip_network(value, strict=False):
                return True
        except ValueError:
            continue
    return False


def _serializable_remote_sessions(now=None):
    now = time.time() if now is None else float(now)
    payload = {}
    for token, row in REMOTE_SESSIONS.items():
        if not isinstance(row, dict):
            continue
        expires = float(row.get("expires") or 0)
        principal = row.get("principal") if isinstance(row.get("principal"), dict) else None
        if expires <= now or not principal:
            continue
        clean = {"expires": expires, "createdAt": float(row.get("createdAt") or now), "lastSeen": float(row.get("lastSeen") or row.get("createdAt") or now), "principal": principal}
        for key in ("deviceId", "deviceName", "source", "userAgent"):
            value = str(row.get(key) or "").strip()
            if value:
                clean[key] = value[:240]
        payload[str(token)] = clean
    return payload


def persist_remote_sessions():
    with REMOTE_SESSION_PERSIST_LOCK:
        with REMOTE_SESSION_LOCK:
            payload = {"version": 1, "sessions": _serializable_remote_sessions()}
        try:
            atomic_write_json_file(REMOTE_SESSIONS_PATH, payload)
        except Exception:
            pass


def load_remote_sessions():
    now = time.time()
    loaded = {}
    had_file = REMOTE_SESSIONS_PATH.exists()
    try:
        if had_file:
            raw = json.loads(REMOTE_SESSIONS_PATH.read_text(encoding="utf-8"))
            rows = raw.get("sessions") if isinstance(raw, dict) else {}
            if isinstance(rows, dict):
                for token, row in rows.items():
                    if not re.fullmatch(r"[A-Za-z0-9_-]{24,128}", str(token or "")) or not isinstance(row, dict):
                        continue
                    expires = float(row.get("expires") or 0)
                    principal = row.get("principal") if isinstance(row.get("principal"), dict) else None
                    if expires <= now or not principal:
                        continue
                    role = str(principal.get("role") or "").lower()
                    if role not in {"owner", "editor", "viewer"}:
                        continue
                    clean = {"expires": expires, "createdAt": float(row.get("createdAt") or now), "lastSeen": float(row.get("lastSeen") or row.get("createdAt") or now), "principal": dict(principal)}
                    for key in ("deviceId", "deviceName", "source", "userAgent"):
                        value = str(row.get(key) or "").strip()
                        if value:
                            clean[key] = value[:240]
                    loaded[str(token)] = clean
    except Exception:
        loaded = {}
    with REMOTE_SESSION_LOCK:
        REMOTE_SESSIONS.clear()
        REMOTE_SESSIONS.update(loaded)
    if had_file:
        persist_remote_sessions()
    return len(loaded)


def create_remote_session(principal=None, *, session_seconds=None, device_id="", device_name="", source="session", user_agent=""):
    token = secrets.token_urlsafe(32)
    ttl = max(300, int(session_seconds if session_seconds is not None else REMOTE_COOKIE_MAX_AGE))
    expires = time.time() + ttl
    principal = dict(principal or {"username": "paired-owner", "role": "owner", "endpoints": []})
    now = time.time()
    with REMOTE_SESSION_LOCK:
        for old, row in list(REMOTE_SESSIONS.items()):
            expiry = row.get("expires", 0) if isinstance(row, dict) else row
            if expiry <= now:
                REMOTE_SESSIONS.pop(old, None)
        username = str(principal.get("username") or "").strip().lower()
        same_user = sorted(
            ((old, row) for old, row in REMOTE_SESSIONS.items()
             if isinstance(row, dict) and str((row.get("principal") or {}).get("username") or "").strip().lower() == username),
            key=lambda item: float(item[1].get("createdAt") or 0),
        )
        while len(same_user) >= MAX_REMOTE_SESSIONS_PER_USER:
            old, _ = same_user.pop(0)
            REMOTE_SESSIONS.pop(old, None)
        if len(REMOTE_SESSIONS) >= MAX_REMOTE_SESSIONS:
            ordered = sorted(REMOTE_SESSIONS.items(), key=lambda item: float(item[1].get("createdAt") or 0) if isinstance(item[1], dict) else 0)
            for old, _ in ordered[:len(REMOTE_SESSIONS) - MAX_REMOTE_SESSIONS + 1]:
                REMOTE_SESSIONS.pop(old, None)
        REMOTE_SESSIONS[token] = {
            "expires": expires, "createdAt": now, "lastSeen": now, "principal": principal,
            "deviceId": re.sub(r"[^A-Za-z0-9_-]+", "-", str(device_id or "").strip())[:96],
            "deviceName": str(device_name or "").strip()[:96], "source": str(source or "session").strip()[:40],
            "userAgent": str(user_agent or "").strip()[:240],
        }
    persist_remote_sessions()
    return token



def normalize_owner_enrollment_code(value):
    raw = re.sub(r"[^A-Za-z0-9]", "", str(value or "")).upper()
    return raw[:8]


def format_owner_enrollment_code(raw):
    raw = normalize_owner_enrollment_code(raw)
    return raw[:4] + ("-" + raw[4:] if len(raw) > 4 else "")


def owner_enrollment_digest(code):
    normalized = normalize_owner_enrollment_code(code)
    return hmac.new(ACCESS_TOKEN.encode("utf-8"), normalized.encode("ascii", "ignore"), hashlib.sha256).hexdigest()


def prune_owner_enrollments(now=None):
    now = time.time() if now is None else float(now)
    with OWNER_ENROLLMENT_LOCK:
        for digest, row in list(OWNER_ENROLLMENTS.items()):
            if not isinstance(row, dict) or float(row.get("expires") or 0) <= now:
                OWNER_ENROLLMENTS.pop(digest, None)


def clear_owner_enrollments():
    with OWNER_ENROLLMENT_LOCK:
        OWNER_ENROLLMENTS.clear()


def create_owner_enrollment(created_by="owner"):
    if not remote_access_enabled():
        raise ValueError("Enable Remote Access before adding an Owner device.")
    now = time.time()
    prune_owner_enrollments(now)
    with OWNER_ENROLLMENT_LOCK:
        while len(OWNER_ENROLLMENTS) >= MAX_ACTIVE_OWNER_ENROLLMENTS:
            oldest = min(OWNER_ENROLLMENTS.items(), key=lambda item: float(item[1].get("createdAt") or 0))[0]
            OWNER_ENROLLMENTS.pop(oldest, None)
        for _ in range(20):
            raw = "".join(secrets.choice(OWNER_ENROLLMENT_ALPHABET) for _ in range(8))
            digest = owner_enrollment_digest(raw)
            if digest not in OWNER_ENROLLMENTS:
                break
        else:
            raise RuntimeError("Could not generate a unique connection code")
        enrollment_id = secrets.token_urlsafe(12)
        row = {"id": enrollment_id, "createdAt": now, "expires": now + OWNER_ENROLLMENT_TTL_SECONDS, "createdBy": str(created_by or "owner")[:96]}
        OWNER_ENROLLMENTS[digest] = row
    return {"code": format_owner_enrollment_code(raw), "enrollmentId": enrollment_id, "createdAt": row["createdAt"], "expiresAt": row["expires"]}



def container_first_owner_account_pending():
    return (CONTAINER_AUTO_OWNER_SETUP and remote_access_enabled()
            and not CONTAINER_OWNER_SETUP_PATH.exists()
            and not REMOTE_SESSIONS_PATH.exists()
            and not USERS_PATH.exists())



def offer_container_owner_first_use():
    if not CONTAINER_AUTO_OWNER_SETUP:
        return
    if not remote_access_enabled():
        print("LibreDisplay NAS first-use Owner enrollment is unavailable because Remote Access is disabled.", flush=True)
        return
    if not container_first_owner_account_pending():
        return
    try:
        created = create_owner_enrollment("nas-first-use")
    except (OSError, ValueError, RuntimeError):
        print("LibreDisplay NAS first-use Owner code could not be created; use the authenticated Owner enrollment flow.", flush=True)
        return
    print("", flush=True)
    print("===== LibreDisplay NAS FIRST-TIME OWNER SETUP =====", flush=True)
    print("Open http://YOUR-NAS-IP:18787/ on a trusted device.", flush=True)
    print("Create your own Owner username and password at the first-time setup page.", flush=True)
    print(f"One-time Owner code: {created['code']}", flush=True)
    print("The code expires in 10 minutes and can be used only once.", flush=True)
    print("If it expires before connecting, restart the unpaired app in TrueNAS and check the newest logs.", flush=True)
    print("Keep app logs private. Never share connection codes or expose this port to the Internet.", flush=True)
    print("==================================================", flush=True)
    print("", flush=True)


def mark_container_owner_setup_complete():
    if not CONTAINER_AUTO_OWNER_SETUP:
        return
    try:
        atomic_write_json_file(CONTAINER_OWNER_SETUP_PATH, {"completed": True})
    except OSError:
        print("LibreDisplay: could not persist NAS Owner setup completion marker.", flush=True)


def cancel_owner_enrollment(enrollment_id):
    target = str(enrollment_id or "").strip()
    removed = False
    with OWNER_ENROLLMENT_LOCK:
        for digest, row in list(OWNER_ENROLLMENTS.items()):
            if str(row.get("id") or "") == target:
                OWNER_ENROLLMENTS.pop(digest, None); removed = True
    return removed


def consume_owner_enrollment(code):
    normalized = normalize_owner_enrollment_code(code)
    if len(normalized) != 8:
        return None
    digest = owner_enrollment_digest(normalized)
    now = time.time()
    with OWNER_ENROLLMENT_LOCK:
        row = OWNER_ENROLLMENTS.pop(digest, None)
    if not isinstance(row, dict) or float(row.get("expires") or 0) <= now:
        return None
    return row


def qr_svg_markup(value):
    qr = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_M, box_size=1, border=4)
    qr.add_data(str(value or "")); qr.make(fit=True)
    matrix = qr.get_matrix(); size = len(matrix)
    cells = []
    for y, row in enumerate(matrix):
        start = None
        for x, active in enumerate(list(row) + [False]):
            if active and start is None:
                start = x
            elif not active and start is not None:
                cells.append(f'<path d="M{start} {y}h{x-start}v1H{start}z"/>'); start = None
    return f'<svg class="owner-connect-qr-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Owner device connection QR code"><rect width="{size}" height="{size}" fill="#fff"/><g fill="#111">{"".join(cells)}</g></svg>'


def owner_connect_urls(code="", preferred_host=""):
    suffix = "/connect" + (("?" + urlencode({"code": format_owner_enrollment_code(code)})) if code else "")
    hosts = []
    preferred = normalized_host_header(preferred_host)
    if preferred and preferred not in {"localhost", "127.0.0.1", "::1"}:
        hosts.append(preferred)
    for host in remote_link_hosts():
        if host not in hosts:
            hosts.append(host)
    return [f"http://{host}:{PORT}{suffix}" for host in hosts]


def touch_remote_session(token, user_agent=""):
    if not token:
        return
    now = time.time(); should_persist = False
    with REMOTE_SESSION_LOCK:
        row = REMOTE_SESSIONS.get(str(token))
        if isinstance(row, dict):
            row["lastSeen"] = now
            if user_agent and not row.get("userAgent"):
                row["userAgent"] = str(user_agent)[:240]
            if now - float(row.get("lastSeenPersisted") or row.get("createdAt") or 0) >= 300:
                row["lastSeenPersisted"] = now; should_persist = True
    if should_persist:
        persist_remote_sessions()


def remote_session_device_id(token, row):
    value = re.sub(r"[^A-Za-z0-9_-]+", "-", str((row or {}).get("deviceId") or "").strip())[:96]
    if value:
        return value
    return "legacy-" + hashlib.sha256(str(token or "").encode("utf-8")).hexdigest()[:16]


def owner_device_rows(current_token=""):
    now = time.time(); prune = False; rows = []
    with REMOTE_SESSION_LOCK:
        for token, row in list(REMOTE_SESSIONS.items()):
            if not isinstance(row, dict) or float(row.get("expires") or 0) <= now:
                REMOTE_SESSIONS.pop(token, None); prune = True; continue
            principal = row.get("principal") if isinstance(row.get("principal"), dict) else {}
            if str(principal.get("role") or "").lower() != "owner":
                continue
            device_id = remote_session_device_id(token, row)
            name = str(row.get("deviceName") or "").strip()
            source = str(row.get("source") or "legacy").strip()
            if not name:
                username = str(principal.get("username") or "Owner").strip()
                name = "Legacy paired Owner browser" if username == "paired-owner" else f"{username} Owner session"
            rows.append({
                "id": device_id, "name": name[:96], "source": source[:40],
                "createdAt": float(row.get("createdAt") or 0), "lastSeen": float(row.get("lastSeen") or row.get("createdAt") or 0),
                "expiresAt": float(row.get("expires") or 0), "current": bool(current_token and str(current_token).isascii() and secrets.compare_digest(str(token), str(current_token))),
                "userAgent": str(row.get("userAgent") or "")[:240],
            })
    if prune: persist_remote_sessions()
    rows.sort(key=lambda r: (not r["current"], -r["lastSeen"], r["name"].lower()))
    return rows


def rename_owner_device(device_id, name):
    target = str(device_id or "").strip(); name = re.sub(r"[\x00-\x1f\x7f]", "", str(name or "")).strip()[:96]
    if not target or not name:
        raise ValueError("A device and name are required")
    changed = False
    with REMOTE_SESSION_LOCK:
        for token, row in REMOTE_SESSIONS.items():
            if isinstance(row, dict) and remote_session_device_id(token, row) == target:
                row["deviceId"] = target; row["deviceName"] = name; changed = True
    if not changed: raise ValueError("Unknown Owner device")
    persist_remote_sessions(); return True


def revoke_owner_device(device_id):
    target = str(device_id or "").strip(); removed = []
    with REMOTE_SESSION_LOCK:
        for token, row in list(REMOTE_SESSIONS.items()):
            if isinstance(row, dict) and remote_session_device_id(token, row) == target:
                REMOTE_SESSIONS.pop(token, None); removed.append(str(token))
    if removed: persist_remote_sessions()
    return removed


def owner_connect_page(prefill="", create_owner_account=False):
    code = html.escape(format_owner_enrollment_code(prefill), quote=True)
    account_fields = ""
    account_intro = "Enter the one-time Owner connection code shown in LibreDisplay Settings. Codes expire quickly and can be used only once."
    if create_owner_account:
        account_intro = "First-time TrueNAS setup: enter the temporary Owner code from the application logs, then create your own username and password. No default login exists."
        account_fields = """<label for='setupUser'>Owner username</label><input id='setupUser' autocomplete='username' maxlength='64' pattern='[A-Za-z0-9_.-]+' required><label for='setupPassword'>Create password (12+ characters)</label><input id='setupPassword' type='password' autocomplete='new-password' minlength='12' maxlength='256' required><label for='setupConfirm'>Confirm password</label><input id='setupConfirm' type='password' autocomplete='new-password' minlength='12' maxlength='256' required><div class='hint'>These credentials are for future sign-ins. Use this setup only on a trusted local network.</div>"""
    label = "Create Owner account and connect" if create_owner_account else "Connect this device"
    return f"""<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Connect Owner Device · LibreDisplay</title><style>body{{margin:0;background:#0c0f0d;color:#eef2ef;font:16px system-ui;display:grid;place-items:center;min-height:100vh}}.card{{width:min(470px,calc(100vw - 40px));background:#161a17;border:1px solid #303832;border-radius:18px;padding:28px;box-shadow:0 20px 70px #0008}}h1{{margin:0 0 6px}}p{{color:#aab5ad;line-height:1.45}}label{{display:block;margin:16px 0 6px;font-weight:700}}input{{box-sizing:border-box;width:100%;padding:13px 14px;border-radius:10px;border:1px solid #3a443d;background:#0f1310;color:#fff;font-size:18px}}#code{{font:800 24px ui-monospace,SFMono-Regular,monospace;letter-spacing:.12em;text-transform:uppercase}}button{{margin-top:18px;width:100%;padding:13px;border:0;border-radius:10px;background:#3fb950;color:#061006;font-weight:850;cursor:pointer}}button:disabled{{opacity:.55;cursor:wait}}.err{{min-height:24px;color:#ff9b9b;margin-top:12px}}.hint{{font-size:13px;color:#819087}}</style></head><body><form class='card' id='f'><h1>{'Set up LibreDisplay' if create_owner_account else 'Connect to LibreDisplay'}</h1><p>{account_intro}</p><label for='code'>Connection code</label><input id='code' inputmode='text' autocomplete='one-time-code' maxlength='9' spellcheck='false' value='{code}' required><label for='name'>Device name</label><input id='name' maxlength='96' autocomplete='off' required><div class='hint'>Use a name you will recognize later, such as “Kitchen iPad” or “Sam’s phone”.</div>{account_fields}<button type='submit'>{label}</button><div class='err' id='msg' role='status' aria-live='polite'></div></form><script src='/js/access.js' defer></script></body></html>""".encode("utf-8")


def endpoint_slug(value):
    value = re.sub(r"[^a-z0-9]+", "-", str(value or "").strip().lower()).strip("-")
    return value[:48] or "display"


ENDPOINT_LOCK = threading.Lock()


def load_endpoint_registry():
    data = {}
    try:
        if ENDPOINTS_PATH.exists():
            loaded = json.loads(ENDPOINTS_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                data = loaded
    except Exception:
        data = {}
    items = data.get("items") if isinstance(data.get("items"), list) else []
    clean = []
    seen = set()
    for raw in items:
        if not isinstance(raw, dict):
            continue
        eid = endpoint_slug(raw.get("id"))
        if eid in seen:
            continue
        token = str(raw.get("displayToken", "")).strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{24,128}", token):
            token = secrets.token_urlsafe(32)
        clean.append({"id": eid, "name": str(raw.get("name") or eid).strip()[:80] or eid, "displayToken": token})
        seen.add(eid)
    if "main" not in seen:
        clean.insert(0, {"id": "main", "name": "Main display", "displayToken": DISPLAY_TOKEN})
    save_endpoint_registry(clean)
    return clean


def save_endpoint_registry(items):
    payload = {"version": 1, "items": items}
    atomic_write_json_file(ENDPOINTS_PATH, payload)


def endpoint_items():
    with ENDPOINT_LOCK:
        return [dict(x) for x in ENDPOINTS]


def endpoint_by_id(endpoint_id):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    with ENDPOINT_LOCK:
        for item in ENDPOINTS:
            if item["id"] == endpoint_id:
                return dict(item)
    return None


def endpoint_config_path(endpoint_id):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    if endpoint_id == "main":
        return CONFIG_PATH
    return ENDPOINT_CONFIG_DIR / f"{endpoint_id}.json"


def endpoint_backup_path(endpoint_id):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    if endpoint_id == "main":
        return CONFIG_BACKUP_PATH
    return ENDPOINT_CONFIG_DIR / f"{endpoint_id}.previous.json"


def requested_endpoint(parsed):
    values = parse_qs(parsed.query).get("endpoint", []) if parsed else []
    endpoint_id = endpoint_slug(values[0] if values else "main")
    return endpoint_id if endpoint_by_id(endpoint_id) else ""


def create_display_session(endpoint_id):
    endpoint = endpoint_by_id(endpoint_id)
    if not endpoint:
        raise ValueError("Unknown display endpoint")
    expires = int(time.time()) + max(3600, DISPLAY_COOKIE_MAX_AGE)
    nonce = secrets.token_urlsafe(18)
    body = f"{endpoint['id']}.{expires}.{nonce}"
    signature = hmac.new(endpoint["displayToken"].encode("utf-8"), body.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{body}.{signature}"


def display_session_endpoint(token):
    try:
        endpoint_id, expires_raw, nonce, signature = str(token or "").split(".", 3)
        endpoint = endpoint_by_id(endpoint_id)
        expires = int(expires_raw)
        if not endpoint or expires < int(time.time()) or not nonce or len(signature) != 64:
            return ""
        body = f"{endpoint_id}.{expires}.{nonce}"
        expected = hmac.new(endpoint["displayToken"].encode("utf-8"), body.encode("utf-8"), hashlib.sha256).hexdigest()
        return endpoint_id if signature.isascii() and hmac.compare_digest(signature, expected) else ""
    except (TypeError, ValueError):
        return ""


def display_session_valid(token, endpoint_id):
    return bool(endpoint_id) and display_session_endpoint(token) == endpoint_id


def remote_session_principal(token):
    if not token:
        return None
    now = time.time()
    changed = False
    with REMOTE_SESSION_LOCK:
        row = REMOTE_SESSIONS.get(str(token))
        if isinstance(row, dict):
            expiry = float(row.get("expires") or 0)
            principal = row.get("principal") if isinstance(row.get("principal"), dict) else None
        else:
            expiry = float(row or 0)
            principal = {"username": "paired-owner", "role": "owner", "endpoints": []} if expiry else None
        if not expiry or expiry <= now:
            changed = REMOTE_SESSIONS.pop(str(token), None) is not None
            principal = None
        else:
            principal = dict(principal or {"username": "paired-owner", "role": "owner", "endpoints": []})
            username = str(principal.get("username") or "").strip()
            if username and (username != "paired-owner" or (isinstance(row, dict) and row.get("source") == "account")):
                account = account_lookup(username)
                if not account:
                    REMOTE_SESSIONS.pop(str(token), None)
                    changed = True
                    principal = None
                else:
                    principal = {"username": account["username"], "role": account["role"], "endpoints": account.get("endpoints") or []}
                    row["principal"] = principal
    if changed:
        persist_remote_sessions()
    return principal


def clear_remote_sessions():
    with REMOTE_SESSION_LOCK:
        REMOTE_SESSIONS.clear()
    persist_remote_sessions()


def clear_remote_sessions_for_user(username):
    key = str(username or "").strip().lower()
    changed = False
    with REMOTE_SESSION_LOCK:
        for token, row in list(REMOTE_SESSIONS.items()):
            principal = row.get("principal") if isinstance(row, dict) and isinstance(row.get("principal"), dict) else {}
            if str(principal.get("username") or "").strip().lower() == key:
                REMOTE_SESSIONS.pop(token, None)
                changed = True
    if changed:
        persist_remote_sessions()


def remote_access_enabled():
    try:
        if REMOTE_ACCESS_PATH.exists():
            data = json.loads(REMOTE_ACCESS_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("enabled"), bool):
                return data["enabled"]
    except Exception:
        pass
    return REMOTE_DEFAULT_ENABLED


def set_remote_access_enabled(enabled):
    enabled = bool(enabled)
    atomic_write_json_file(REMOTE_ACCESS_PATH, {"enabled": enabled})
    if not enabled:
        rotate_access_tokens()
    return enabled


def _bounded_getaddrinfo(host, port, deadline=None):
    if deadline is None:
        return socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)

    remaining = float(deadline) - time.monotonic()
    if remaining <= 0:
        raise OutboundRequestError("timeout", "Connection timed out")
    if not DNS_RESOLVE_SLOTS.acquire(timeout=remaining):
        raise OutboundRequestError("timeout", "Connection timed out")

    result_queue = queue.Queue(maxsize=1)

    def resolve():
        try:
            result = (True, socket.getaddrinfo(host, port, type=socket.SOCK_STREAM))
        except Exception as exc:
            result = (False, exc)
        try:
            result_queue.put_nowait(result)
        except queue.Full:
            pass
        finally:
            DNS_RESOLVE_SLOTS.release()

    resolver = threading.Thread(target=resolve, name="libredisplay-dns", daemon=True)
    try:
        resolver.start()
    except Exception:
        DNS_RESOLVE_SLOTS.release()
        raise
    remaining = float(deadline) - time.monotonic()
    if remaining <= 0:
        raise OutboundRequestError("timeout", "Connection timed out")
    try:
        ok, payload = result_queue.get(timeout=remaining)
    except queue.Empty as exc:
        raise OutboundRequestError("timeout", "Connection timed out") from exc
    if ok:
        return payload
    raise payload


def outbound_address(raw):
    ip = ipaddress.ip_address(str(raw).split("%", 1)[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        return ip.ipv4_mapped
    return ip


def unsafe_outbound_address(ip):
    return (ip.is_unspecified or ip.is_multicast or ip.is_link_local or ip.is_reserved
            or ip.is_loopback or (isinstance(ip, ipaddress.IPv6Address) and
                (ip.is_site_local or ip.sixtofour is not None or ip.teredo is not None
                 or ip in ipaddress.ip_network("64:ff9b::/96")
                 or ip in ipaddress.ip_network("64:ff9b:1::/48"))))


def resolve_public_addresses(host, port, deadline=None):
    infos = _bounded_getaddrinfo(host, port, deadline)
    if not infos:
        raise ValueError("Remote host could not be resolved")
    found = []
    for info in infos:
        raw = info[4][0].split("%", 1)[0]
        ip = outbound_address(raw)
        if not ip.is_global or unsafe_outbound_address(ip):
            raise ValueError("Remote URL resolves to a local/private address")
        value = str(ip)
        if value not in found:
            found.append(value)
    return found


def validate_outbound_url(target, deadline=None):
    u = urlparse(str(target or ""))
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("Only http/https URLs are allowed")
    if u.username is not None or u.password is not None:
        raise ValueError("Credentials in remote URLs are not allowed")
    try:
        port = u.port or (443 if u.scheme == "https" else 80)
    except ValueError as exc:
        raise ValueError("Invalid remote port") from exc
    if not 1 <= port <= 65535:
        raise ValueError("Invalid remote port")
    addresses = resolve_public_addresses(u.hostname, port, deadline)
    return u, port, addresses


def resolve_trusted_addresses(host, port, deadline=None):
    infos = _bounded_getaddrinfo(host, port, deadline)
    if not infos:
        raise ValueError("Remote host could not be resolved")
    found = []
    for info in infos:
        raw = info[4][0].split("%", 1)[0]
        ip = outbound_address(raw)
        if unsafe_outbound_address(ip):
            raise ValueError("Remote URL resolves to an unsafe address")
        value = str(ip)
        if value not in found:
            found.append(value)
    return found


def resolve_private_addresses(host, port, deadline=None):
    infos = _bounded_getaddrinfo(host, port, deadline)
    if not infos:
        raise ValueError("Remote host could not be resolved")
    found = []
    for info in infos:
        raw = info[4][0].split("%", 1)[0]
        ip = outbound_address(raw)
        if unsafe_outbound_address(ip) or not private_lan_address(ip):
            raise ValueError("Remote URL must resolve only to a private LAN/VPN address")
        value = str(ip)
        if value not in found:
            found.append(value)
    return found


def validate_trusted_outbound_url(target, deadline=None):
    u = urlparse(str(target or ""))
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("Only http/https URLs are allowed")
    if u.username is not None or u.password is not None:
        raise ValueError("Credentials in remote URLs are not allowed")
    try:
        port = u.port or (443 if u.scheme == "https" else 80)
    except ValueError as exc:
        raise ValueError("Invalid remote port") from exc
    if not 1 <= port <= 65535:
        raise ValueError("Invalid remote port")
    if port == PORT:
        raise ValueError("Integrations cannot request the LibreDisplay service port")
    return u, port, resolve_trusted_addresses(u.hostname, port, deadline)


def validate_private_outbound_url(target, deadline=None):
    u = urlparse(str(target or ""))
    if u.scheme not in ("http", "https") or not u.hostname:
        raise ValueError("Only http/https URLs are allowed")
    if u.username is not None or u.password is not None:
        raise ValueError("Credentials in remote URLs are not allowed")
    try:
        port = u.port or (443 if u.scheme == "https" else 80)
    except ValueError as exc:
        raise ValueError("Invalid remote port") from exc
    if not 1 <= port <= 65535:
        raise ValueError("Invalid remote port")
    if port == PORT:
        raise ValueError("Integrations cannot request the LibreDisplay service port")
    return u, port, resolve_private_addresses(u.hostname, port, deadline)


class PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host, port, pinned_ip, timeout=25):
        self._pinned_ip = pinned_ip
        super().__init__(host, port=port, timeout=timeout)

    def connect(self):
        self.sock = socket.create_connection((self._pinned_ip, self.port), self.timeout, self.source_address)


class PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host, port, pinned_ip, timeout=25, verify_tls=True):
        self._pinned_ip = pinned_ip
        context = ssl.create_default_context() if verify_tls else ssl._create_unverified_context()
        super().__init__(host, port=port, timeout=timeout, context=context)

    def connect(self):
        sock = socket.create_connection((self._pinned_ip, self.port), self.timeout, self.source_address)
        self.sock = self._context.wrap_socket(sock, server_hostname=self.host)


def _url_origin(value):
    u = urlparse(str(value or ""))
    port = u.port or (443 if u.scheme == "https" else 80)
    return (u.scheme.lower(), (u.hostname or "").lower(), port)


class OutboundRequestError(OSError):
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = str(kind or "network")


def outbound_error_kind(error=None, status=None):
    try:
        code = int(status) if status is not None else 0
    except (TypeError, ValueError):
        code = 0
    if code:
        if code in {401, 403}:
            return "authentication"
        if code == 408:
            return "timeout"
        if code == 429:
            return "rate-limit"
        if 500 <= code <= 599:
            return "provider"
        if code >= 400:
            return "request"
    if isinstance(error, OutboundRequestError):
        return error.kind
    if isinstance(error, socket.gaierror):
        return "dns"
    if isinstance(error, (ssl.SSLCertVerificationError, ssl.SSLError)):
        return "tls"
    if isinstance(error, (socket.timeout, TimeoutError)):
        return "timeout"
    if isinstance(error, ConnectionRefusedError):
        return "refused"
    text = str(error or "").lower()
    if any(token in text for token in ("name or service not known", "temporary failure in name resolution", "nodename nor servname", "dns")):
        return "dns"
    if any(token in text for token in ("certificate", "tls", "ssl")):
        return "tls"
    if "refused" in text:
        return "refused"
    if any(token in text for token in ("network is unreachable", "no route to host", "host is unreachable")):
        return "unreachable"
    if any(token in text for token in ("timed out", "timeout")):
        return "timeout"
    return "network"


def outbound_public_error(kind):
    return {
        "dns": "DNS resolution failed",
        "tls": "TLS/certificate validation failed",
        "timeout": "Connection timed out",
        "refused": "Connection refused",
        "unreachable": "Network unreachable",
        "network": "Network connection failed",
    }.get(str(kind or "network"), "Network connection failed")


def outbound_record_result(*, ok, started, retries=0, kind=""):
    latency = max(0, int((time.monotonic() - started) * 1000))
    now = int(time.time())
    with OUTBOUND_HEALTH_LOCK:
        row = OUTBOUND_HEALTH
        row["requests"] += 1
        row["retries"] += max(0, int(retries or 0))
        row["lastLatencyMs"] = latency
        row["totalLatencyMs"] += latency
        if ok:
            row["successes"] += 1
            row["lastSuccessAt"] = now
        else:
            safe_kind = str(kind or "network")[:32]
            row["failures"] += 1
            row["lastFailureAt"] = now
            row["lastFailureKind"] = safe_kind
            kinds = row.setdefault("failureKinds", {})
            kinds[safe_kind] = max(0, int(kinds.get(safe_kind) or 0)) + 1


def outbound_health_payload():
    with OUTBOUND_HEALTH_LOCK:
        row = dict(OUTBOUND_HEALTH)
        row["failureKinds"] = dict(OUTBOUND_HEALTH.get("failureKinds") or {})
    completed = max(0, int(row.get("successes") or 0)) + max(0, int(row.get("failures") or 0))
    row["averageLatencyMs"] = round((int(row.get("totalLatencyMs") or 0) / completed), 1) if completed else 0
    row.pop("totalLatencyMs", None)
    return row


def retry_after_seconds(headers, maximum=5.0):
    raw = ""
    for key, value in (headers or {}).items():
        if str(key).lower() == "retry-after":
            raw = str(value or "").strip()
            break
    if not raw:
        return 0.0
    try:
        return max(0.0, min(float(maximum), float(raw)))
    except (TypeError, ValueError):
        return 0.0


def outbound_retry_delay(attempt, headers=None):
    hinted = retry_after_seconds(headers)
    if hinted > 0:
        return hinted
    base = OUTBOUND_RETRY_BASE_SECONDS * (2 ** max(0, int(attempt) - 1))
    return min(3.0, base + random.uniform(0.0, base * 0.25))


def outbound_remaining_seconds(deadline, floor=0.05):
    remaining = float(deadline) - time.monotonic()
    if remaining <= 0:
        raise OutboundRequestError("timeout", outbound_public_error("timeout"))
    return max(float(floor), remaining)


def resilient_safe_fetch(target, method="GET", headers=None, body=None, timeout=12, max_bytes=MAX_BYTES, redirects=5, allow_private=False, private_only=False, verify_tls=True, attempts=None):
    method = str(method or "GET").upper()
    total = max(1, min(4, int(attempts or OUTBOUND_RETRY_ATTEMPTS))) if method in OUTBOUND_RETRY_METHODS else 1
    started = time.monotonic()
    budget = max(0.25, min(60.0, float(timeout or 12)))
    deadline = started + budget
    retries = 0
    with OUTBOUND_HEALTH_LOCK:
        OUTBOUND_HEALTH["inFlight"] += 1
    try:
        last_error = None
        for attempt in range(1, total + 1):
            try:
                remaining = outbound_remaining_seconds(deadline)
                result = safe_fetch(target, method=method, headers=headers, body=body, timeout=remaining, max_bytes=max_bytes, redirects=redirects, allow_private=allow_private, private_only=private_only, verify_tls=verify_tls)
                status = int(result[0])
                if status in OUTBOUND_RETRY_STATUSES and attempt < total:
                    retries += 1
                    delay = min(outbound_retry_delay(attempt, result[1]), max(0.0, deadline - time.monotonic()))
                    if delay <= 0:
                        raise OutboundRequestError("timeout", outbound_public_error("timeout"))
                    time.sleep(delay)
                    continue
                if status >= 400:
                    outbound_record_result(ok=False, started=started, retries=retries, kind=outbound_error_kind(status=status))
                else:
                    outbound_record_result(ok=True, started=started, retries=retries)
                return result
            except (OSError, TimeoutError, socket.timeout, ssl.SSLError, http.client.HTTPException) as exc:
                last_error = exc
                if attempt >= total or time.monotonic() >= deadline:
                    kind = "timeout" if time.monotonic() >= deadline else outbound_error_kind(exc)
                    outbound_record_result(ok=False, started=started, retries=retries, kind=kind)
                    if kind == "timeout" and outbound_error_kind(exc) != "timeout":
                        raise OutboundRequestError("timeout", outbound_public_error("timeout")) from exc
                    raise
                retries += 1
                delay = min(outbound_retry_delay(attempt), max(0.0, deadline - time.monotonic()))
                if delay <= 0:
                    outbound_record_result(ok=False, started=started, retries=retries, kind="timeout")
                    raise OutboundRequestError("timeout", outbound_public_error("timeout")) from exc
                time.sleep(delay)
        if last_error:
            raise last_error
        raise RuntimeError("Outbound request failed")
    finally:
        with OUTBOUND_HEALTH_LOCK:
            OUTBOUND_HEALTH["inFlight"] = max(0, int(OUTBOUND_HEALTH.get("inFlight") or 0) - 1)


def abort_outbound_socket(sock):
    try:
        sock.shutdown(socket.SHUT_RDWR)
    except OSError:
        pass


def close_outbound_response(conn, response=None, watchdog=None):
    if watchdog:
        watchdog.cancel()
    try:
        close = getattr(response, "close", None)
        if callable(close):
            close()
    finally:
        if conn:
            conn.close()


def read_outbound_response(response, conn, deadline, max_bytes):
    read_one = getattr(response, "read1", None)
    if not callable(read_one):
        data = response.read(max_bytes + 1)
        outbound_remaining_seconds(deadline)
        return data
    result = io.BytesIO()
    while result.tell() <= max_bytes:
        remaining = outbound_remaining_seconds(deadline)
        sock = getattr(conn, "sock", None)
        if sock is None:
            sock = getattr(getattr(getattr(response, "fp", None), "raw", None), "_sock", None)
        if sock is not None:
            sock.settimeout(remaining)
        chunk = read_one(min(65536, max_bytes + 1 - result.tell()))
        if not chunk:
            break
        result.write(chunk)
    outbound_remaining_seconds(deadline)
    return result.getvalue()


def safe_fetch(target, method="GET", headers=None, body=None, timeout=25, max_bytes=MAX_BYTES, redirects=5, allow_private=False, private_only=False, verify_tls=True):
    current = str(target or "").strip()
    current_method = str(method or "GET").upper()
    current_body = body
    current_headers = dict(headers or {})
    deadline = time.monotonic() + max(0.25, min(60.0, float(timeout or 25)))
    for _ in range(redirects + 1):
        outbound_remaining_seconds(deadline)
        if private_only:
            u, port, addresses = validate_private_outbound_url(current, deadline)
        elif allow_private:
            u, port, addresses = validate_trusted_outbound_url(current, deadline)
        else:
            u, port, addresses = validate_outbound_url(current, deadline)
        outbound_remaining_seconds(deadline)
        path = u.path or "/"
        if u.query:
            path += "?" + u.query
        last_error = None
        response = None
        conn = None
        watchdog = None
        for ip in addresses:
            try:
                remaining = outbound_remaining_seconds(deadline)
                cls = PinnedHTTPSConnection if u.scheme == "https" else PinnedHTTPConnection
                if cls is PinnedHTTPSConnection:
                    conn = cls(u.hostname, port, ip, timeout=remaining, verify_tls=verify_tls)
                else:
                    conn = cls(u.hostname, port, ip, timeout=remaining)
                req_headers = dict(current_headers)
                host_for_header = u.hostname
                if ":" in host_for_header and not host_for_header.startswith("["):
                    host_for_header = f"[{host_for_header}]"
                is_default_port = (u.scheme == "http" and port == 80) or (u.scheme == "https" and port == 443)
                req_headers.setdefault("Host", host_for_header if is_default_port else f"{host_for_header}:{port}")
                conn.request(current_method, path, body=current_body, headers=req_headers)
                sock = getattr(conn, "sock", None)
                if isinstance(sock, socket.socket):
                    watchdog = threading.Timer(outbound_remaining_seconds(deadline), abort_outbound_socket, args=(sock,))
                    watchdog.daemon = True
                    watchdog.start()
                response = conn.getresponse()
                break
            except (OSError, ssl.SSLError, http.client.HTTPException) as exc:
                last_error = exc
                try:
                    close_outbound_response(conn, response, watchdog)
                except Exception:
                    pass
                conn = None
                watchdog = None
                if time.monotonic() >= deadline:
                    last_error = OutboundRequestError("timeout", outbound_public_error("timeout"))
                    break
        if response is None:
            kind = outbound_error_kind(last_error)
            raise OutboundRequestError(kind, outbound_public_error(kind)) from last_error
        status = int(response.status)
        response_headers = {k: v for k, v in response.getheaders()}
        if status in {301, 302, 303, 307, 308}:
            location = response.getheader("Location")
            close_outbound_response(conn, response, watchdog)
            if redirects <= 0:
                return status, response_headers, b"", current
            outbound_remaining_seconds(deadline)
            if not location:
                return status, response_headers, b"", current
            next_url = urljoin(current, location)
            if urlparse(current).scheme == "https" and urlparse(next_url).scheme == "http":
                raise ValueError("HTTPS redirects to HTTP are not allowed")
            if _url_origin(current) != _url_origin(next_url):
                if status in {307, 308} and (current_method not in {"GET", "HEAD"} or current_body is not None):
                    raise ValueError("Cross-origin redirects cannot forward request bodies")
                portable = {"accept", "accept-language", "user-agent", "cache-control", "pragma"}
                current_headers = {k: v for k, v in current_headers.items() if str(k).lower() in portable}
            current = next_url
            if status in {301, 302, 303} and current_method != "HEAD":
                current_method = "GET"
                current_body = None
                current_headers = {k: v for k, v in current_headers.items() if str(k).lower() not in {"content-length", "content-type", "transfer-encoding"}}
            continue
        raw_length = response.getheader("Content-Length")
        if raw_length:
            try:
                if int(raw_length) > max_bytes:
                    close_outbound_response(conn, response, watchdog)
                    raise OverflowError("Remote response is too large")
            except ValueError:
                pass
        try:
            data = read_outbound_response(response, conn, deadline, max_bytes)
        finally:
            close_outbound_response(conn, response, watchdog)
        if len(data) > max_bytes:
            raise OverflowError("Remote response is too large")
        return status, response_headers, data, current
    raise ValueError("Too many remote redirects")


def semantic_version_tuple(value):
    match = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(value or "").strip())
    if not match:
        return None
    return tuple(int(part) for part in match.groups())


def update_deployment_mode():
    if Path("/.dockerenv").exists():
        return "docker"
    command = Path("/usr/local/bin/libredisplay")
    if (DATA_ROOT / ".installed").exists() and command.is_file():
        return "native"
    return "source"


def in_app_update_capability():
    mode = update_deployment_mode()
    if mode != "native":
        if mode == "docker":
            return False, "Docker updates are performed from the Docker host."
        return False, "In-app updates are available on native LibreDisplay installations."
    updater = PROJECT_ROOT / "scripts" / "libredisplay"
    if not updater.is_file() or not PRIVILEGED_HELPER.is_file() or shutil.which("sudo") is None:
        return False, "Run one terminal update to enable browser-based updates on this installation."
    try:
        result = subprocess.run(
            ["sudo", "-n", str(PRIVILEGED_HELPER), "probe"],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            timeout=3, check=False,
        )
        if result.returncode == 0:
            return True, ""
    except Exception:
        pass
    return False, "Run one terminal update to enable browser-based updates on this installation."


def device_reboot_capability(force=False):
    mode = update_deployment_mode()
    if mode != "native":
        if mode == "docker":
            return False, "Restart the Docker host from its host operating system."
        return False, "Full-device restart is available on native LibreDisplay installations."
    if not PRIVILEGED_HELPER.is_file() or shutil.which("sudo") is None:
        return False, "Run the native installer/update once to enable browser-based device restart."
    now = time.monotonic()
    with DEVICE_REBOOT_CAP_LOCK:
        age = now - float(DEVICE_REBOOT_CAP_CACHE.get("checkedAt") or 0)
        if not force and age >= 0 and age < DEVICE_REBOOT_CAP_TTL_SECONDS:
            return bool(DEVICE_REBOOT_CAP_CACHE.get("capable")), str(DEVICE_REBOOT_CAP_CACHE.get("reason") or "")
    capable = False
    reason = "Run the native installer/update once to enable browser-based device restart."
    try:
        result = subprocess.run(
            ["sudo", "-n", str(PRIVILEGED_HELPER), "probe"],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            timeout=3, check=False,
        )
        if result.returncode == 0:
            capable, reason = True, ""
    except Exception:
        pass
    with DEVICE_REBOOT_CAP_LOCK:
        DEVICE_REBOOT_CAP_CACHE.update({"checkedAt": now, "capable": capable, "reason": reason})
    return capable, reason


def device_reboot_state():
    with DEVICE_REBOOT_STATE_LOCK:
        return dict(DEVICE_REBOOT_STATE)


def _reboot_device_after_delay(delay_seconds=3.0):
    time.sleep(max(1.0, float(delay_seconds)))
    with DEVICE_REBOOT_STATE_LOCK:
        DEVICE_REBOOT_STATE.update({"state": "running", "startedAt": int(time.time()), "error": "", "returnCode": None})
    try:
        result = subprocess.run(
            ["sudo", "-n", str(PRIVILEGED_HELPER), "reboot"],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            timeout=10, check=False,
        )
        if result.returncode != 0:
            with DEVICE_REBOOT_STATE_LOCK:
                DEVICE_REBOOT_STATE.update({"state": "failed", "error": f"Privileged reboot helper exited with status {int(result.returncode)}.", "returnCode": int(result.returncode)})
    except Exception as exc:
        with DEVICE_REBOOT_STATE_LOCK:
            DEVICE_REBOOT_STATE.update({"state": "failed", "error": f"Could not execute the privileged reboot helper: {type(exc).__name__}", "returnCode": None})


def start_device_reboot():
    capable, reason = device_reboot_capability(force=True)
    if not capable:
        raise RuntimeError(reason or "Full-device restart is unavailable on this installation.")
    requested_at = int(time.time())
    with DEVICE_REBOOT_STATE_LOCK:
        DEVICE_REBOOT_STATE.update({"state": "scheduled", "requestedAt": requested_at, "startedAt": 0, "error": "", "returnCode": None})
    threading.Thread(target=_reboot_device_after_delay, kwargs={"delay_seconds": 3.0}, daemon=True).start()
    return {"ok": True, "state": "scheduled", "requestedAt": requested_at}


def update_status_deployment_fields():
    mode = update_deployment_mode()
    capable, reason = in_app_update_capability()
    return {
        "deployment": mode,
        "updateCommand": "libredisplay update" if mode == "native" else "",
        "canUpdateInApp": capable,
        "inAppUpdateReason": reason,
    }


def automatic_release_checks():
    delay = 45
    while True:
        time.sleep(delay)
        try:
            status = github_update_status()
            age = int(time.time()) - int(status.get("checkedAt", 0))
            delay = max(15, UPDATE_CHECK_TTL_SECONDS - max(0, age)) if status.get("ok") and not status.get("stale") else 120
        except Exception:
            delay = 120


def github_update_status(force=False):
    with UPDATE_REFRESH_LOCK:
        return refresh_release_status(force)


def refresh_release_status(force):
    now = int(time.time())
    with UPDATE_CHECK_LOCK:
        cached = dict(UPDATE_CHECK_CACHE) if UPDATE_CHECK_CACHE else None
        cache_age = now - int((cached or {}).get("checkedAt") or 0)
        if cached and 0 <= cache_age and ((not force and cache_age < UPDATE_CHECK_TTL_SECONDS) or (force and cache_age < 60)):
            return cached
    try:
        status, _, data, _ = safe_fetch(
            GITHUB_RELEASE_API,
            headers={
                "User-Agent": f"LibreDisplay/{APP_VERSION} update-check",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            },
            timeout=10,
            max_bytes=GITHUB_RELEASE_MAX_BYTES,
        )
        if status != 200:
            raise RuntimeError(f"GitHub returned HTTP {status}")
        raw_payload = json.loads(data.decode("utf-8"))
        rows = raw_payload if isinstance(raw_payload, list) else [raw_payload]
        candidates = []
        for row in rows:
            if not isinstance(row, dict) or row.get("draft") or row.get("prerelease"):
                continue
            tag = str(row.get("tag_name") or "").strip()
            parsed = semantic_version_tuple(tag)
            if parsed is not None:
                candidates.append((parsed, row))
        if not candidates:
            raise ValueError("GitHub returned no valid LibreDisplay release version")
        candidates.sort(key=lambda item: item[0], reverse=True)
        latest_tuple, payload = candidates[0]
        release_tag = str(payload.get("tag_name") or "").strip()
        latest = ".".join(str(part) for part in latest_tuple) if latest_tuple is not None else ""
        current_tuple = semantic_version_tuple(APP_VERSION)
        if current_tuple is None or latest_tuple is None:
            raise ValueError("Invalid release version returned by GitHub")
        release_url = str(payload.get("html_url") or "").strip()
        parsed_release = urlparse(release_url) if release_url else None
        if not parsed_release or parsed_release.scheme != "https" or parsed_release.hostname not in {"github.com", "www.github.com"}:
            release_url = ""
        result = {
            "ok": True,
            "currentVersion": APP_VERSION,
            "latestVersion": latest,
            "releaseTag": release_tag,
            "updateAvailable": latest_tuple > current_tuple,
            "checkedAt": now,
            "source": "github",
            "stale": False,
            "releaseUrl": release_url,
            "releaseName": str(payload.get("name") or "").strip()[:160],
            "publishedAt": str(payload.get("published_at") or "").strip()[:64],
            **update_status_deployment_fields(),
        }
        with UPDATE_CHECK_LOCK:
            UPDATE_CHECK_CACHE.clear()
            UPDATE_CHECK_CACHE.update(result)
        return result
    except Exception:
        if cached and cached.get("ok"):
            cached["stale"] = True
            cached["error"] = "GitHub update check is temporarily unavailable."
            return cached
        return {
            "ok": False,
            "currentVersion": APP_VERSION,
            "latestVersion": "",
            "updateAvailable": False,
            "checkedAt": now,
            "source": "github",
            "stale": False,
            "error": "GitHub update check is temporarily unavailable.",
            **update_status_deployment_fields(),
        }


def update_run_status():
    with UPDATE_RUN_LOCK:
        return dict(UPDATE_RUN_STATE)


def update_log_failure_detail(max_chars=900):
    try:
        raw = UPDATE_LOG_PATH.read_bytes()[-8192:].decode("utf-8", errors="replace")
    except OSError:
        return ""
    lines = []
    for line in raw.splitlines():
        cleaned = public_integration_error(line)
        if cleaned:
            lines.append(cleaned)
    if not lines:
        return ""
    return " · ".join(lines[-4:])[:max_chars]


def _watch_update_process(proc):
    try:
        return_code = proc.wait()
    except Exception as exc:
        return_code = 1
        error = str(exc)[:240]
    else:
        if return_code == 0:
            error = ""
        else:
            detail = update_log_failure_detail()
            error = detail or f"Updater exited with status {return_code}."
    with UPDATE_RUN_LOCK:
        UPDATE_RUN_STATE.update({
            "state": "completed" if return_code == 0 else "failed",
            "finishedAt": int(time.time()),
            "error": error,
        })


def start_in_app_update():
    status = github_update_status(force=True)
    if not status.get("ok"):
        raise RuntimeError(status.get("error") or "Could not check GitHub for updates.")
    if not status.get("updateAvailable"):
        return {"ok": True, "state": "current", "targetVersion": status.get("latestVersion") or APP_VERSION}
    if status.get("deployment") != "native":
        raise RuntimeError(status.get("inAppUpdateReason") or "In-app updates are available only on native installations.")
    if not status.get("canUpdateInApp"):
        raise RuntimeError(status.get("inAppUpdateReason") or "Browser-based updating is not enabled on this installation.")
    with UPDATE_RUN_LOCK:
        if UPDATE_RUN_STATE.get("state") in {"starting", "running"}:
            return {"ok": True, **dict(UPDATE_RUN_STATE)}
        target = str(status.get("latestVersion") or "").strip()
        UPDATE_RUN_STATE.clear()
        UPDATE_RUN_STATE.update({"state": "starting", "startedAt": int(time.time()), "targetVersion": target, "error": ""})
    updater = PROJECT_ROOT / "scripts" / "libredisplay"
    UPDATE_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    log = UPDATE_LOG_PATH.open("w", encoding="utf-8")
    try:
        proc = subprocess.Popen(
            [str(updater), "update", "--no-reboot"],
            cwd=str(PROJECT_ROOT),
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
            close_fds=True,
        )
    except Exception:
        log.close()
        with UPDATE_RUN_LOCK:
            UPDATE_RUN_STATE.update({"state": "failed", "error": "Could not start the updater."})
        raise
    log.close()
    with UPDATE_RUN_LOCK:
        UPDATE_RUN_STATE.update({"state": "running", "pid": int(proc.pid)})
    threading.Thread(target=_watch_update_process, args=(proc,), daemon=True).start()
    return {"ok": True, **update_run_status()}


def release_rollback_id(value):
    value = re.sub(r"[^A-Za-z0-9_.-]+", "-", str(value or "").strip()).strip(".-")[:120]
    return value if value and value not in {".", ".."} else ""


def release_rollback_rows(limit=10):
    rows = []
    try:
        children = list(ROLLBACK_ROOT.iterdir()) if ROLLBACK_ROOT.is_dir() else []
    except OSError:
        children = []
    for child in children:
        if not child.is_dir() or child.name.startswith("."):
            continue
        raw = load_json_path(child / "snapshot.json", {})
        if not isinstance(raw, dict) or raw.get("product") != "LibreDisplay" or raw.get("kind") != "release-rollback" or int(raw.get("format") or 0) != 1:
            continue
        snapshot_id = release_rollback_id(raw.get("id") or child.name)
        if not snapshot_id or snapshot_id != child.name:
            continue
        try:
            total = int(raw.get("backupBytes") or 0) + int(raw.get("codeBytes") or 0)
        except Exception:
            total = 0
        rows.append({
            "id": snapshot_id,
            "fromVersion": str(raw.get("fromVersion") or "unknown")[:40],
            "toVersion": str(raw.get("toVersion") or "")[:40],
            "createdUtc": str(raw.get("createdUtc") or "")[:64],
            "sizeBytes": max(0, total),
        })
    rows.sort(key=lambda row: row.get("createdUtc") or "", reverse=True)
    return rows[:max(1, min(50, int(limit or 10)))]


def maintenance_history_rows(limit=20):
    raw = load_json_path(MAINTENANCE_HISTORY_PATH, {})
    items = raw.get("items") if isinstance(raw, dict) else []
    if not isinstance(items, list):
        return []
    out = []
    for row in items[:max(1, min(100, int(limit or 20)))]:
        if not isinstance(row, dict):
            continue
        out.append({
            "event": str(row.get("event") or "")[:40],
            "createdUtc": str(row.get("createdUtc") or "")[:64],
            "fromVersion": str(row.get("fromVersion") or "")[:40],
            "toVersion": str(row.get("toVersion") or "")[:40],
            "snapshotId": release_rollback_id(row.get("snapshotId") or ""),
            "recoverySnapshotId": release_rollback_id(row.get("recoverySnapshotId") or ""),
        })
    return out


def release_rollback_capability():
    if update_deployment_mode() != "native":
        return False, "Version rollback is available on native LibreDisplay installations."
    script = PROJECT_ROOT / "scripts" / "release-rollback.py"
    if not script.is_file() or not shutil.which("sudo") or not PRIVILEGED_HELPER.is_file():
        return False, "Rollback support is not fully installed on this device."
    try:
        probe = subprocess.run(["sudo", "-n", str(PRIVILEGED_HELPER), "probe"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=3, check=False)
        if probe.returncode == 0:
            return True, ""
    except Exception:
        pass
    return False, "Rollback needs the native privileged helper installed by LibreDisplay v1.5.0."


def rollback_run_status():
    with ROLLBACK_RUN_LOCK:
        return dict(ROLLBACK_RUN_STATE)


def _watch_rollback_process(proc):
    try:
        code = proc.wait()
    except Exception as exc:
        code = 1
        error = str(exc)[:240]
    else:
        error = "" if code == 0 else f"Rollback process exited with status {code}."
    with ROLLBACK_RUN_LOCK:
        ROLLBACK_RUN_STATE.update({"state": "completed" if code == 0 else "failed", "finishedAt": int(time.time()), "error": error})


def start_release_rollback(snapshot_id):
    snapshot_id = release_rollback_id(snapshot_id)
    if not snapshot_id:
        raise ValueError("Rollback snapshot id is required")
    row = next((item for item in release_rollback_rows(50) if item.get("id") == snapshot_id), None)
    if not row:
        raise ValueError("Rollback snapshot was not found")
    capable, reason = release_rollback_capability()
    if not capable:
        raise RuntimeError(reason)
    script = PROJECT_ROOT / "scripts" / "release-rollback.py"
    with ROLLBACK_RUN_LOCK:
        if ROLLBACK_RUN_STATE.get("state") in {"starting", "verifying", "running"}:
            return {"ok": True, **dict(ROLLBACK_RUN_STATE)}
        ROLLBACK_RUN_STATE.clear()
        ROLLBACK_RUN_STATE.update({"state": "verifying", "startedAt": int(time.time()), "targetVersion": row.get("fromVersion") or "", "snapshotId": snapshot_id, "error": ""})
    ROLLBACK_LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    log = ROLLBACK_LOG_PATH.open("w", encoding="utf-8")
    try:
        proc = subprocess.Popen([sys.executable, str(script), "restore", snapshot_id, "--start-delay", "1"], cwd=str(PROJECT_ROOT), stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True, close_fds=True)
    except Exception:
        log.close()
        with ROLLBACK_RUN_LOCK:
            ROLLBACK_RUN_STATE.update({"state": "failed", "error": "Could not start the rollback process."})
        raise
    log.close()
    with ROLLBACK_RUN_LOCK:
        ROLLBACK_RUN_STATE.update({"pid": int(proc.pid)})
    threading.Thread(target=_watch_rollback_process, args=(proc,), daemon=True).start()
    return {"ok": True, **rollback_run_status()}


def release_rollback_payload():
    capable, reason = release_rollback_capability()
    can_reboot_device, reboot_reason = device_reboot_capability()
    return {
        "ok": True,
        "deployment": update_deployment_mode(),
        "canRebootDevice": can_reboot_device,
        "deviceRebootReason": reboot_reason,
        "canRollback": capable,
        "reason": reason,
        "snapshots": release_rollback_rows(),
        "history": maintenance_history_rows(),
        "run": rollback_run_status(),
    }



def normalize_frontend_performance(value):
    if not isinstance(value, dict):
        return {}

    def bounded_int(raw, low=0, high=10**9):
        try:
            return max(low, min(high, int(float(raw or 0))))
        except (TypeError, ValueError, OverflowError):
            return low

    def bounded_float(raw, low=0.0, high=10**12, digits=2):
        try:
            value = float(raw or 0)
            if not math.isfinite(value):
                return low
            return round(max(low, min(high, value)), digits)
        except (TypeError, ValueError, OverflowError):
            return low

    def normalize_illustration_gpu(value):
        if not isinstance(value, dict) or not value:
            return {}
        comparison = value.get("comparison") if isinstance(value.get("comparison"), dict) else {}
        return {
            "renderer": str(value.get("renderer") or "")[:24],
            "selection": str(value.get("selection") or "")[:24],
            **{key: bounded_int(value.get(key), 0, limit) for key, limit in (
                ("canvasPixels", 9*1024*1024), ("texturePixels", 12*1024*1024),
                ("textures", 120), ("draws", 1000))},
            "comparison": {
                "webglFps": bounded_float(comparison.get("webglFps"), 0, 240, 1),
                "vectorFps": bounded_float(comparison.get("vectorFps"), 0, 240, 1),
                "webglStalls": bounded_int(comparison.get("webglStalls"), 0, 10000),
                "vectorStalls": bounded_int(comparison.get("vectorStalls"), 0, 10000),
            } if comparison else {},
        }

    def normalize_artwork(value):
        if not isinstance(value, dict) or not value:
            return {}
        comparison = value.get("comparison") if isinstance(value.get("comparison"), dict) else {}
        hint = value.get("motionHint") if isinstance(value.get("motionHint"), dict) else {}
        hint_comparison = hint.get("comparison") if isinstance(hint.get("comparison"), dict) else {}
        return {
            "motionHint": {"active": bool(hint.get("active")), "actors": bounded_int(hint.get("actors"), 0, 8), "selection": str(hint.get("selection") or "")[:20],
                           "comparison": {**{key: bounded_float(hint_comparison.get(key), 0, 240, 1) for key in ("plainFps", "hintFps")},
                                          **{key: bounded_int(hint_comparison.get(key), 0, 10000) for key in ("plainStalls", "hintStalls")}} if hint_comparison else {}} if hint else {},
            **{key: str(value.get(key) or "")[:120] for key in ("renderer", "selection", "reason")},
            **{key: bounded_int(value.get(key), 0, limit) for key, limit in (("textures", 120), ("texturePixels", 12*1024*1024), ("removedNodes", 100000))},
            "buildMs": bounded_float(value.get("buildMs"), 0, 10**9, 1),
            "comparison": {
                **{key: bounded_float(comparison.get(key), 0, 240, 1) for key in ("vectorFps", "hybridFps")},
                **{key: bounded_int(comparison.get(key), 0, 10000) for key in ("vectorStalls", "hybridStalls", "vectorSamples", "hybridSamples")},
            } if comparison else {},
        }

    def normalize_artwork_work(value):
        if not isinstance(value, dict) or not value:
            return {}
        return {
            **{key: bounded_int(value.get(key), 0, 10**9) for key in ("builds", "buildSkips", "untestedVectorSkips", "retainedHides", "resizeInvalidations", "refreshInvalidations", "buildAborts", "comparisons", "cacheHits", "preparedRuns", "removedNodes", "policyHits", "emptyPlanSkips", "hintComparisons", "hintSelections")},
            **{key: bounded_float(value.get(key), 0, 10**12, 1) for key in ("preparationMs", "lastPreparationMs")},
            "lastReason": str(value.get("lastReason") or "")[:120],
        }

    tier = str(value.get("tier") or "").strip().lower()
    if tier not in {"standard", "constrained", "pi3", "pi4", "pi5", "pi-constrained"}:
        tier = "constrained" if bool(value.get("constrained")) else "standard"
    animation = value.get("animation") if isinstance(value.get("animation"), dict) else {}
    frame_stalls = animation.get("frameStalls") if isinstance(animation.get("frameStalls"), dict) else {}
    workload = value.get("animationWorkload") if isinstance(value.get("animationWorkload"), dict) else {}
    graphics = value.get("graphics") if isinstance(value.get("graphics"), dict) else {}
    atmosphere = value.get("atmosphereRenderer") if isinstance(value.get("atmosphereRenderer"), dict) else {}
    festival = value.get("festivalRenderer") if isinstance(value.get("festivalRenderer"), dict) else {}
    weather_canvas = value.get("weatherCanvas") if isinstance(value.get("weatherCanvas"), dict) else {}
    worker_field = weather_canvas.get("workerField") if isinstance(weather_canvas.get("workerField"), dict) else {}
    sparse_crystals = weather_canvas.get("sparseCrystals") if isinstance(weather_canvas.get("sparseCrystals"), dict) else {}
    long_tasks = value.get("longTasks") if isinstance(value.get("longTasks"), dict) else {}
    long_task_recent = long_tasks.get("recent") if isinstance(long_tasks.get("recent"), list) else []
    calendar_runtime = value.get("calendarRuntime") if isinstance(value.get("calendarRuntime"), dict) else {}
    background_runtime = value.get("backgroundRuntime") if isinstance(value.get("backgroundRuntime"), dict) else {}
    layout_auto_fit = value.get("layoutAutoFit") if isinstance(value.get("layoutAutoFit"), dict) else {}
    forecast_rendering = value.get("forecastRendering") if isinstance(value.get("forecastRendering"), dict) else {}
    clock_runtime = value.get("clockRuntime") if isinstance(value.get("clockRuntime"), dict) else {}
    heap = value.get("heap") if isinstance(value.get("heap"), dict) else {}
    connectivity = value.get("connectivity") if isinstance(value.get("connectivity"), dict) else {}
    maintenance_tasks = value.get("maintenanceTasks") if isinstance(value.get("maintenanceTasks"), list) else []
    continuity = value.get("frameContinuity") if isinstance(value.get("frameContinuity"), dict) else {}
    alert_motion = value.get("alertMotion") if isinstance(value.get("alertMotion"), dict) else {}
    heartbeat_work = value.get("heartbeatWork") if isinstance(value.get("heartbeatWork"), dict) else {}
    def telemetry_name(raw, limit=80):
        return re.sub(r"[^a-zA-Z0-9_$.: -]+", "", str(raw or ""))[:limit]
    rolling = continuity.get("rolling10m") if isinstance(continuity.get("rolling10m"), dict) else {}
    scheduler = continuity.get("renderScheduler") if isinstance(continuity.get("renderScheduler"), dict) else {}
    independent_clock = continuity.get("independentClock") if isinstance(continuity.get("independentClock"), dict) else {}
    def normalize_worker_clock(raw):
        if not isinstance(raw, dict) or not raw:
            return {}
        return {"covered": bool(raw.get("covered")), "samples": bounded_int(raw.get("samples"), 0, 600), "maxGapMs": bounded_float(raw.get("maxGapMs"), 0, 10**9, 1), "delayedSamples": bounded_int(raw.get("delayedSamples"), 0, 600)}
    def normalized_stall_rows(raw):
        return [
            {
                "atMs": bounded_float(row.get("atMs"), 0, 10**12, 1),
                "durationMs": bounded_float(row.get("durationMs"), 0, 10**9, 1),
                "workerClock": normalize_worker_clock(row.get("workerClock")),
                "classification": row.get("classification") if row.get("classification") in (
                    "script-overlap", "activity-overlap", "render-unattributed", "unattributed") else "unattributed",
                "work": [{"name": telemetry_name(event.get("name"),48), "startTimeMs": bounded_float(event.get("startTimeMs"),0,10**12,1), "durationMs": bounded_float(event.get("durationMs"),0,10**9,1)} for event in (row.get("work") if isinstance(row.get("work"),list) else [])[-4:] if isinstance(event,dict)],
                "longFrames": [
                    {**{key: bounded_float(frame.get(key), 0, 10**12, 1) for key in ("startTimeMs", "durationMs", "blockingMs", "renderTailMs")},
                     "scripts": [{"functionName": telemetry_name(script.get("functionName")), "sourceFile": telemetry_name(script.get("sourceFile"), 64),
                                  "durationMs": bounded_float(script.get("durationMs"), 0, 10**9, 1), "forcedStyleMs": bounded_float(script.get("forcedStyleMs"), 0, 10**9, 1)}
                                 for script in (frame.get("scripts") if isinstance(frame.get("scripts"), list) else [])[:3] if isinstance(script, dict)]}
                    for frame in (row.get("longFrames") if isinstance(row.get("longFrames"), list) else [])[-3:] if isinstance(frame, dict)],
                "activity": [
                    {"name": telemetry_name(event.get("name"), 48), "phase": telemetry_name(event.get("phase"), 16),
                     **{key: bounded_float(event.get(key), 0, 10**12, 1) for key in ("atMs", "spanStartMs", "spanEndMs")}}
                    for event in (row.get("activity") if isinstance(row.get("activity"), list) else [])[-4:]
                    if isinstance(event, dict)
                ],
            }
            for row in (raw if isinstance(raw, list) else [])[-16:] if isinstance(row, dict)
        ]
    pixels = value.get("pixelLoad") if isinstance(value.get("pixelLoad"), dict) else {}
    budget = value.get("visualBudget") if isinstance(value.get("visualBudget"), dict) else {}
    payload = {
        "platform": telemetry_name(value.get("platform"), 80),
        "hostModel": telemetry_name(value.get("hostModel"), 160),
        "hostHardwareLoaded": bool(value.get("hostHardwareLoaded")),
        "piClass": bool(value.get("piClass")),
        "pixelLoad": {"physicalWidth": bounded_int(pixels.get("physicalWidth"), 0, 30000), "physicalHeight": bounded_int(pixels.get("physicalHeight"), 0, 30000), "megapixels": bounded_float(pixels.get("megapixels"), 0, 900, 3), "tier": telemetry_name(pixels.get("tier"), 24)} if pixels else {},
        "visualBudget": {**{key: bounded_float(budget.get(key), 0, 1000, 3) for key in ("particleScale", "wildlifeScale", "holidayScale", "hazardScale", "cloudScale", "secondaryScale", "targetFrameMs", "targetFps", "adaptiveQuality", "maxParticles", "maxClouds", "maxFogBanks")}, "wildlifeDetail": telemetry_name(budget.get("wildlifeDetail"), 24), "resolutionTier": telemetry_name(budget.get("resolutionTier"), 24), "motionAllowed": bool(budget.get("motionAllowed"))} if budget else {},
        "cores": bounded_int(value.get("cores"), 0, 256),
        "memoryGB": bounded_float(value.get("memoryGB"), 0, 1024, 2),
        "constrained": bool(value.get("constrained")),
        "tier": tier,
        "pageUptimeMs": bounded_int(value.get("pageUptimeMs"), 0, 31 * 24 * 60 * 60 * 1000),
        "hidden": bool(value.get("hidden")),
        "reducedMotion": bool(value.get("reducedMotion")),
        "activeIntervals": bounded_int(value.get("activeIntervals"), 0, 10000),
        "activeExclusiveRuns": bounded_int(value.get("activeExclusiveRuns"), 0, 10000),
        "longTaskObserverActive": bool(value.get("longTaskObserverActive")),
        "animation": {
            "mode": str(animation.get("mode") or "")[:24],
            "fps": bounded_float(animation.get("fps"), 0, 240, 1),
            "dashboardFps": bounded_float(animation.get("dashboardFps"), 0, 240, 1),
            "settingsFps": bounded_float(animation.get("settingsFps"), 0, 240, 1),
            "settingsOpen": bool(animation.get("settingsOpen")),
            "targetFps": bounded_float(animation.get("targetFps"), 0, 240, 1),
            "droppedPct": bounded_float(animation.get("droppedPct"), 0, 100, 1),
            "quality": bounded_float(animation.get("quality"), 0, 2, 2),
            "renderer": str(animation.get("renderer") or "")[:80],
            "running": bool(animation.get("running")),
            "frameStalls": {
                "count": bounded_int(frame_stalls.get("count"), 0, 10**9),
                "totalMs": bounded_int(frame_stalls.get("totalMs"), 0, 10**12),
                "maxMs": bounded_float(frame_stalls.get("maxMs"), 0, 10**9, 1),
                "lastMs": bounded_float(frame_stalls.get("lastMs"), 0, 10**9, 1),
                "lastAt": bounded_int(frame_stalls.get("lastAt"), 0, 10**15),
                "recent10s": bounded_int(frame_stalls.get("recent10s"), 0, 100000),
                "recent": [
                    {"ms": bounded_float(row.get("ms"), 0, 10**9, 1), "ageMs": bounded_int(row.get("ageMs"), 0, 10**9), "atEpochMs": bounded_int(row.get("atEpochMs"), 0, 10**15), "maintenanceTask": telemetry_name(row.get("maintenanceTask"))}
                    for row in (frame_stalls.get("recent") if isinstance(frame_stalls.get("recent"), list) else [])[-8:]
                    if isinstance(row, dict)
                ],
            } if frame_stalls else {},
        } if animation else {},
        "frameContinuity": {
            **{key: bounded_int(continuity.get(key), 0, 10**12) for key in (
                "sampleMs", "sampleCount", "over80", "over150", "over250", "lifetimeVisibleMs",
                "lifetimeOver80", "lifetimeOver150", "lifetimeOver250", "longFrameCount", "longFrameBlockingMs")},
            **{key: bounded_float(continuity.get(key), 0, 10**9, 1) for key in ("p95Ms", "p99Ms", "maxMs", "longFrameMaxMs")},
            "longFrameSupported": bool(continuity.get("longFrameSupported")),
            "rolling10m": {
                "sampleMs": bounded_int(rolling.get("sampleMs"), 0, 660000),
                **{key: bounded_int(rolling.get(key), 0, 100000) for key in ("over80", "over150", "over250")},
                "stallsPerMinute": bounded_float(rolling.get("stallsPerMinute"), 0, 750, 2),
                "attribution": {key: bounded_int((rolling.get("attribution") if isinstance(rolling.get("attribution"), dict) else {}).get(key), 0, 100000) for key in ("script-overlap", "activity-overlap", "render-unattributed", "unattributed")},
                "pendingAttribution": bounded_int(rolling.get("pendingAttribution"), 0, 100000),
                "activityCounts": [{"name": telemetry_name(row.get("name"), 48), "count": bounded_int(row.get("count"), 0, 100000)} for row in (rolling.get("activityCounts") if isinstance(rolling.get("activityCounts"), list) else [])[:12] if isinstance(row, dict)],
            } if rolling else {},
            "recentStalls": normalized_stall_rows(continuity.get("recentStalls")),
            "benchmarkStalls": normalized_stall_rows(continuity.get("benchmarkStalls")),
            "worstStalls": normalized_stall_rows(continuity.get("worstStalls")),
            "independentClock": {"active": bool(independent_clock.get("active")), **{key: bounded_int(independent_clock.get(key), 0, 10**9) for key in ("queries", "completed", "covered", "delayed", "errors")}} if independent_clock else {},
            "renderScheduler": {
                **{key: bounded_int(scheduler.get(key), 0, 10**9) for key in ("slots", "deferred", "deadlineStarts", "maxWaitMs", "queued", "quietRemainingMs", "cancelled", "cadenceDeferrals")},
            } if scheduler else {},
            "recentLongFrames": [
                {
                    **{key: bounded_float(row.get(key), 0, 10**12, 1) for key in ("startTimeMs", "durationMs", "blockingMs", "renderTailMs")},
                    "scripts": [
                        {"functionName": telemetry_name(script.get("functionName")),
                         "sourceFile": telemetry_name(script.get("sourceFile"), 64),
                         "durationMs": bounded_float(script.get("durationMs"), 0, 10**9, 1),
                         "forcedStyleMs": bounded_float(script.get("forcedStyleMs"), 0, 10**9, 1)}
                        for script in (row.get("scripts") if isinstance(row.get("scripts"), list) else [])[:3]
                        if isinstance(script, dict)]
                } for row in (continuity.get("recentLongFrames") if isinstance(continuity.get("recentLongFrames"), list) else [])[-12:]
                if isinstance(row, dict)
            ],
            "recentWork": [
                {"name": telemetry_name(row.get("name"), 48),
                 "startTimeMs": bounded_float(row.get("startTimeMs"), 0, 10**12, 1),
                 "durationMs": bounded_float(row.get("durationMs"), 0, 10**9, 1)}
                for row in (continuity.get("recentWork") if isinstance(continuity.get("recentWork"), list) else [])[-16:]
                if isinstance(row, dict)
            ],
        } if continuity else {},
        "alertMotion": {
            "running": bool(alert_motion.get("running")),
            "renderer": alert_motion.get("renderer") if alert_motion.get("renderer") in ("web-animation", "fallback", "none") else "none",
            "recoveries": bounded_int(alert_motion.get("recoveries"), 0, 10**9),
            "activeAlerts": bounded_int(alert_motion.get("activeAlerts"), 0, 1000),
            **{key: bounded_float(alert_motion.get(key), 0, 10**9, 1) for key in ("position", "distance", "durationMs")},
        } if alert_motion else {},
        "heartbeatWork": {
            "lastError": telemetry_name(heartbeat_work.get("lastError"), 48), "lastHttpStatus": bounded_int(heartbeat_work.get("lastHttpStatus"), 0, 599),
            **{key: bounded_int(heartbeat_work.get(key), 0, 10**9) for key in ("geometryCaptures", "geometryReuses", "lightweightSends", "fullSends", "explicitGeometryCaptures", "retainedGeometry", "metricsCaptures", "metricsReuses", "performanceCaptures", "performanceReuses")},
            **{key: bounded_float(heartbeat_work.get(key), 0, 10**9, 1) for key in ("lastGeometryMs", "maxGeometryMs", "maxPerformanceMs")},
        } if heartbeat_work else {},
        "animationWorkload": {
            "samplingMode": "structural" if workload.get("samplingMode") == "structural" else "exact",
            "birdActorCount": bounded_int(workload.get("birdActorCount"), 0, 1000),
            "companionActorCount": bounded_int(workload.get("companionActorCount"), 0, 1000),
            "totalAnimations": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("totalAnimations"), 0, 10000),
            "birds": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("birds"), 0, 10000),
            "dog": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("dog"), 0, 10000),
            "weather": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("weather"), 0, 10000),
            "deadhead": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("deadhead"), 0, 10000),
            "other": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("other"), 0, 10000),
            "weatherNodes": bounded_int(workload.get("weatherNodes"), 0, 100000),
            "playingVideos": bounded_int(workload.get("playingVideos"), 0, 1000),
            "singleTimelineActors": bounded_int(workload.get("singleTimelineActors"), 0, 1000),
            "nestedActorAnimations": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("nestedActorAnimations"), 0, 10000),
            "promotedBirdWingParts": None if workload.get("samplingMode") == "structural" else bounded_int(workload.get("promotedBirdWingParts"), 0, 1000),
        } if workload else {},
        "weatherCanvas": {
            "running": bool(weather_canvas.get("running")),
            "renderer": weather_canvas.get("renderer") if weather_canvas.get("renderer") in ("worker-offscreen", "main-canvas", "none") else "",
            "workerField": {
                "active": bool(worker_field.get("active")),
                **{key: bounded_int(worker_field.get(key), 0, 10**12) for key in ("starts", "fallbacks", "frames", "gaps80", "visibleMs")},
                "maxGapMs": bounded_float(worker_field.get("maxGapMs"), 0, 10**9, 1),
                "lastError": telemetry_name(worker_field.get("lastError"), 100),
            } if worker_field else {},
            "frames": bounded_int(weather_canvas.get("frames"), 0, 10**12),
            "particles": bounded_int(weather_canvas.get("particles"), 0, 100000),
            "renderScale": bounded_float(weather_canvas.get("renderScale"), 0, 4, 2),
            "pixelWidth": bounded_int(weather_canvas.get("pixelWidth"), 0, 16384),
            "pixelHeight": bounded_int(weather_canvas.get("pixelHeight"), 0, 16384),
            "paintSamples": bounded_int(weather_canvas.get("paintSamples"), 0, 1000),
            "paintAvgMs": bounded_float(weather_canvas.get("paintAvgMs"), 0, 100000, 2),
            "paintP90Ms": bounded_float(weather_canvas.get("paintP90Ms"), 0, 100000, 2),
            "paintP99Ms": bounded_float(weather_canvas.get("paintP99Ms"), 0, 100000, 2),
            "paintMaxMs": bounded_float(weather_canvas.get("paintMaxMs"), 0, 100000, 2),
            "skippedCadence": bounded_int(weather_canvas.get("skippedCadence"), 0, 10**12),
            "skippedHidden": bounded_int(weather_canvas.get("skippedHidden"), 0, 10**12),
            "sparseCrystals": {
                "running": bool(sparse_crystals.get("running")),
                "actors": bounded_int(sparse_crystals.get("actors"), 0, 12),
                "builds": bounded_int(sparse_crystals.get("builds"), 0, 10**9),
                "reuses": bounded_int(sparse_crystals.get("reuses"), 0, 10**9),
                "fullCanvas": bool(sparse_crystals.get("fullCanvas")),
            } if sparse_crystals else {},
        } if weather_canvas else {},
        "festivalRenderer": {
            "builds": bounded_int(festival.get("builds"), 0, 10**9),
            "fallbacks": bounded_int(festival.get("fallbacks"), 0, 10**9),
            "reuses": bounded_int(festival.get("reuses"), 0, 10**9),
            "lastError": str(festival.get("lastError") or "")[:120],
            "hazard": bool(festival.get("hazard")),
            "artworkWork": normalize_artwork_work(festival.get("artworkWork")),
            "scenes": [{
                "key": str(row.get("key") or "")[:40],
                "state": str(row.get("state") or "")[:24],
                "gpu": normalize_illustration_gpu(row.get("gpu")),
                "artwork": normalize_artwork(row.get("artwork")),
                "actors": bounded_int(row.get("actors"), 0, 1000),
                "images": bounded_int(row.get("images"), 0, 1000),
                "sourceNodes": bounded_int(row.get("sourceNodes"), 0, 100000),
                "rasterImages": bounded_int(row.get("rasterImages"), 0, 1000),
                "rasterPixels": bounded_int(row.get("rasterPixels"), 0, 12*1024*1024),
            } for row in (festival.get("scenes") if isinstance(festival.get("scenes"), list) else [])[:16] if isinstance(row, dict)],
        } if festival else {},
        "atmosphereRenderer": {
            "gpu": normalize_illustration_gpu(atmosphere.get("gpu")),
            "artwork": normalize_artwork(atmosphere.get("artwork")),
            "artworkWork": normalize_artwork_work(atmosphere.get("artworkWork")),
            "state": str(atmosphere.get("state") or "")[:24],
            "builds": bounded_int(atmosphere.get("builds"), 0, 10**9),
            "reuses": bounded_int(atmosphere.get("reuses"), 0, 10**9),
            "fallbacks": bounded_int(atmosphere.get("fallbacks"), 0, 10**9),
            "sourceNodes": bounded_int(atmosphere.get("sourceNodes"), 0, 100000),
            "vectorNodes": bounded_int(atmosphere.get("vectorNodes"), 0, 100000),
            "activeActors": bounded_int(atmosphere.get("activeActors"), 0, 1000),
            "activeImages": bounded_int(atmosphere.get("activeImages"), 0, 1000),
            "activeRasterImages": bounded_int(atmosphere.get("activeRasterImages"), 0, 10000),
            "activeRasterPixels": bounded_int(atmosphere.get("activeRasterPixels"), 0, 12 * 1024 * 1024),
            "activeTrimmedPixels": bounded_int(atmosphere.get("activeTrimmedPixels"), 0, 120 * 4 * 1024 * 1024),
            "rasterSwaps": bounded_int(atmosphere.get("rasterSwaps"), 0, 10**9),
            "rasterFailures": bounded_int(atmosphere.get("rasterFailures"), 0, 10**9),
            "workerTextures": bounded_int(atmosphere.get("workerTextures"), 0, 10**9),
            "workerFailures": bounded_int(atmosphere.get("workerFailures"), 0, 10**9),
            "rasterCacheHits": bounded_int(atmosphere.get("rasterCacheHits"), 0, 10**9),
            "nativeTextureEntries": bounded_int(atmosphere.get("nativeTextureEntries"), 0, 64),
            "nativeTextureBytes": bounded_int(atmosphere.get("nativeTextureBytes"), 0, 12*1024*1024),
            "cacheEntries": bounded_int(atmosphere.get("cacheEntries"), 0, 16),
            "spriteCacheEntries": bounded_int(atmosphere.get("spriteCacheEntries"), 0, 256),
            "spriteCacheBytes": bounded_int(atmosphere.get("spriteCacheBytes"), 0, 8*1024*1024),
            "spriteReuses": bounded_int(atmosphere.get("spriteReuses"), 0, 10**9),
            "lastBuildMs": bounded_float(atmosphere.get("lastBuildMs"), 0, 10**9, 1),
            "lastError": str(atmosphere.get("lastError") or "")[:120],
        } if atmosphere else {},
        "graphics": {
            "sampledAt": bounded_int(graphics.get("sampledAt"), 0, 10**12),
            "webgl": bool(graphics.get("webgl")),
            "webgl2": bool(graphics.get("webgl2")),
            "software": bool(graphics.get("software")),
            "renderer": str(graphics.get("renderer") or "")[:180],
            "vendor": str(graphics.get("vendor") or "")[:120],
            "probeError": str(graphics.get("probeError") or "")[:240],
        } if graphics else {},
        "longTasks": {
            "count": bounded_int(long_tasks.get("count"), 0, 10**9),
            "totalMs": bounded_int(long_tasks.get("totalMs"), 0, 10**12),
            "maxMs": bounded_int(long_tasks.get("maxMs"), 0, 10**9),
            "recent": [
                {"startTimeMs": bounded_float(row.get("startTimeMs"), 0, 10**12, 1), "durationMs": bounded_float(row.get("durationMs"), 0, 10**9, 1), "ageMs": bounded_int(row.get("ageMs"), 0, 10**9)}
                for row in long_task_recent[-16:] if isinstance(row, dict)
            ],
        },
        "clockRuntime": {
            **{key: bounded_int(clock_runtime.get(key), 0, 10**15) for key in ("ticks", "minuteWrites", "hmCompositorWrites", "fallbackSecondWrites", "compositorSyncs", "lastTickAt", "lastCompositorSyncAt", "compositorAnimations")},
            **{key: bounded_float(clock_runtime.get(key), 0, 10**9, 1) for key in ("lastTickMs", "maxTickMs")},
            **{key: str(clock_runtime.get(key) or "")[:24] for key in ("mode", "hmMode", "timeFormat")},
            **{key: bool(clock_runtime.get(key)) for key in ("hmCompositorActive", "secondsVisible", "periodVisible")},
        } if clock_runtime else {},
        "layoutAutoFit": {
            **{key: bounded_int(layout_auto_fit.get(key), 0, 10**9) for key in ("flowRuns", "flowSkips", "flowRects", "flowWrites", "flowScopedRuns", "flowTargets")},
            **{key: bounded_float(layout_auto_fit.get(key), 0, 10**9, 1) for key in ("flowMaxMs", "flowLastMs")},
            "runs": bounded_int(layout_auto_fit.get("runs"), 0, 10**9),
            "totalMs": bounded_float(layout_auto_fit.get("totalMs"), 0, 10**12, 1),
            "maxMs": bounded_float(layout_auto_fit.get("maxMs"), 0, 10**9, 1),
            "lastMs": bounded_float(layout_auto_fit.get("lastMs"), 0, 10**9, 1),
            "lastAt": bounded_int(layout_auto_fit.get("lastAt"), 0, 10**15),
            "suspended": bool(layout_auto_fit.get("suspended")),
        } if layout_auto_fit else {},
        "forecastRendering": {
            key: {
                "calls": bounded_int((forecast_rendering.get(key) or {}).get("calls"), 0, 10**9),
                "renders": bounded_int((forecast_rendering.get(key) or {}).get("renders"), 0, 10**9),
                "skips": bounded_int((forecast_rendering.get(key) or {}).get("skips"), 0, 10**9),
                "totalMs": bounded_float((forecast_rendering.get(key) or {}).get("totalMs"), 0, 10**12, 1),
                "maxMs": bounded_float((forecast_rendering.get(key) or {}).get("maxMs"), 0, 10**9, 1),
                "lastMs": bounded_float((forecast_rendering.get(key) or {}).get("lastMs"), 0, 10**9, 1),
                "lastAt": bounded_int((forecast_rendering.get(key) or {}).get("lastAt"), 0, 10**15),
                "cells": bounded_int((forecast_rendering.get(key) or {}).get("cells"), 0, 100),
            } for key in ("daily", "hourly", "details") if isinstance(forecast_rendering.get(key), dict)
        } if forecast_rendering else {},
        "calendarRuntime": {
            **{key: bounded_int(calendar_runtime.get(key), 0, 10**9) for key in ("renderCalls", "renderSkips", "changedColumns", "reusedColumns", "workerJobs", "workerCompleted", "workerFallbacks", "workerErrors")},
            **{key: bounded_float(calendar_runtime.get(key), 0, 10**9, 1) for key in ("workerLastRoundTripMs", "workerMaxRoundTripMs")},
            "fetches": bounded_int(calendar_runtime.get("fetches"), 0, 10**9),
            "cacheHits": bounded_int(calendar_runtime.get("cacheHits"), 0, 10**9),
            "parseRuns": bounded_int(calendar_runtime.get("parseRuns"), 0, 10**9),
            "expandRuns": bounded_int(calendar_runtime.get("expandRuns"), 0, 10**9),
            "lastParseMs": bounded_float(calendar_runtime.get("lastParseMs"), 0, 10**9, 1),
            "maxParseMs": bounded_float(calendar_runtime.get("maxParseMs"), 0, 10**9, 1),
            "lastExpandMs": bounded_float(calendar_runtime.get("lastExpandMs"), 0, 10**9, 1),
            "maxExpandMs": bounded_float(calendar_runtime.get("maxExpandMs"), 0, 10**9, 1),
            "lastRenderMs": bounded_float(calendar_runtime.get("lastRenderMs"), 0, 10**9, 1),
            "maxRenderMs": bounded_float(calendar_runtime.get("maxRenderMs"), 0, 10**9, 1),
            "lastRefreshMs": bounded_float(calendar_runtime.get("lastRefreshMs"), 0, 10**9, 1),
            "maxRefreshMs": bounded_float(calendar_runtime.get("maxRefreshMs"), 0, 10**9, 1),
            "lastEventCount": bounded_int(calendar_runtime.get("lastEventCount"), 0, 1000000),
            "feedCacheEntries": bounded_int(calendar_runtime.get("feedCacheEntries"), 0, 1000),
            "addonCacheReady": bool(calendar_runtime.get("addonCacheReady")),
            "lastFeedLabel": str(calendar_runtime.get("lastFeedLabel") or "")[:120],
            "lastFeedRevision": str(calendar_runtime.get("lastFeedRevision") or "")[:64],
        } if calendar_runtime else {},
        "backgroundRuntime": {
            "transitions": bounded_int(background_runtime.get("transitions"), 0, 10**9),
            "lastTransitionMs": bounded_float(background_runtime.get("lastTransitionMs"), 0, 10**9, 1),
            "maxTransitionMs": bounded_float(background_runtime.get("maxTransitionMs"), 0, 10**9, 1),
            "preloads": bounded_int(background_runtime.get("preloads"), 0, 10**9),
            "lastPreloadMs": bounded_float(background_runtime.get("lastPreloadMs"), 0, 10**9, 1),
            "maxPreloadMs": bounded_float(background_runtime.get("maxPreloadMs"), 0, 10**9, 1),
            **{key: bounded_int(background_runtime.get(key), 0, 10**9) for key in (
                "transitions", "preloads", "prewarms", "prewarmTimeouts", "crossfades", "transitionAborts", "cleanups", "persists", "persistSkips")},
            **{key: bounded_float(background_runtime.get(key), 0, 10**9, 1) for key in (
                "lastTransitionMs", "maxTransitionMs", "lastPreloadMs", "maxPreloadMs", "lastPrewarmMs", "maxPrewarmMs", "lastCrossfadeMs", "maxCrossfadeMs", "lastCleanupMs")},
            "preparedHidden": bool(background_runtime.get("preparedHidden")),
            "prewarmedVisible": bool(background_runtime.get("prewarmedVisible")),
        } if background_runtime else {},
        "maintenanceTasks": [
            {
                "key": re.sub(r"[^A-Za-z0-9:_-]+", "-", str(row.get("key") or ""))[:80],
                "intervalMs": bounded_int(row.get("intervalMs"), 0, 24 * 60 * 60 * 1000),
                "nextInMs": bounded_int(row.get("nextInMs"), 0, 24 * 60 * 60 * 1000),
                "runs": bounded_int(row.get("runs"), 0, 10**9),
                "totalMs": bounded_float(row.get("totalMs"), 0, 10**12, 1),
                "maxMs": bounded_float(row.get("maxMs"), 0, 10**9, 1),
                "lastMs": bounded_float(row.get("lastMs"), 0, 10**9, 1),
                "coalesced": bounded_int(row.get("coalesced"), 0, 10**9),
                "hiddenSkips": bounded_int(row.get("hiddenSkips"), 0, 10**9),
                "idle": bool(row.get("idle")),
            } for row in maintenance_tasks[:32] if isinstance(row, dict) and str(row.get("key") or "").strip()
        ],
    }
    if heap:
        payload["heap"] = {
            "usedBytes": bounded_int(heap.get("usedBytes"), 0, 10**15),
            "totalBytes": bounded_int(heap.get("totalBytes"), 0, 10**15),
            "limitBytes": bounded_int(heap.get("limitBytes"), 0, 10**15),
        }
    if connectivity:
        payload["connectivity"] = {
            "requests": bounded_int(connectivity.get("requests"), 0, 10**9),
            "successes": bounded_int(connectivity.get("successes"), 0, 10**9),
            "failures": bounded_int(connectivity.get("failures"), 0, 10**9),
            "timeouts": bounded_int(connectivity.get("timeouts"), 0, 10**9),
            "retries": bounded_int(connectivity.get("retries"), 0, 10**9),
            "inFlight": bounded_int(connectivity.get("inFlight"), 0, 10000),
            "lastLatencyMs": bounded_int(connectivity.get("lastLatencyMs"), 0, 10**7),
            "averageLatencyMs": bounded_int(connectivity.get("averageLatencyMs"), 0, 10**7),
            "lastSuccessAt": bounded_int(connectivity.get("lastSuccessAt"), 0, 10**13),
            "lastFailureAt": bounded_int(connectivity.get("lastFailureAt"), 0, 10**13),
            "online": bool(connectivity.get("online", True)),
        }
    return payload

def normalize_display_performance_benchmark(value):
    if not isinstance(value, dict):
        return {}

    def bounded_float(raw, low=0.0, high=100000.0, digits=2):
        try:
            parsed = float(raw or 0)
            if not math.isfinite(parsed):
                return low
            return round(max(low, min(high, parsed)), digits)
        except (TypeError, ValueError, OverflowError):
            return low

    def bounded_int(raw, low=0, high=10**9):
        try:
            return max(low, min(high, int(float(raw or 0))))
        except (TypeError, ValueError, OverflowError):
            return low

    request_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value.get("requestId") or "").strip())[:96]
    state = str(value.get("state") or "").strip().lower()
    if state not in {"requested", "running", "complete", "error"}:
        state = "complete" if isinstance(value.get("result"), dict) else ""
    payload = {
        "requestId": request_id,
        "state": state,
        "requestedAt": str(value.get("requestedAt") or "")[:48],
        "startedAt": str(value.get("startedAt") or "")[:48],
        "finishedAt": str(value.get("finishedAt") or "")[:48],
        "stageKey": str(value.get("stageKey") or "")[:40],
        "stageLabel": str(value.get("stageLabel") or "")[:120],
        "stageIndex": bounded_int(value.get("stageIndex"), 0, 35),
        "stageTotal": bounded_int(value.get("stageTotal"), 0, 35),
        "error": str(value.get("error") or "")[:400],
    }
    result = value.get("result") if isinstance(value.get("result"), dict) else None
    if result:
        stages = []
        for row in (result.get("stages") if isinstance(result.get("stages"), list) else [])[:35]:
            if not isinstance(row, dict):
                continue
            stages.append({
                "key": str(row.get("key") or "")[:40],
                "label": str(row.get("label") or "")[:120],
                "fps": bounded_float(row.get("fps"), 0, 240, 1),
                "frameCount": bounded_int(row.get("frameCount"), 0, 100000),
                "illustrationModes": [{
                    "kind": str(mode.get("kind") or "")[:24],
                    "key": str(mode.get("key") or "")[:120],
                    "mode": str(mode.get("mode") or "")[:24],
                    "prepared": bool(mode.get("prepared")),
                    "hinted": bounded_int(mode.get("hinted"), 0, 8),
                    "signature": str(mode.get("signature") or "")[:80],
                } for mode in (row.get("illustrationModes") if isinstance(row.get("illustrationModes"), list) else [])[:16] if isinstance(mode, dict)],
                **({key: normalize_frontend_performance({"animationWorkload":row.get(key)}).get("animationWorkload",{}) for key in ("workloadBefore", "workloadAfter") if isinstance(row.get(key), dict)}),
                **({"comparisonValid": bool(row.get("comparisonValid"))} if "comparisonValid" in row else {}),
                **({**{key: bounded_int(row.get(key), 0, 100000) for key in ("stalls80", "stalls150", "stalls250")}, "stallsPerMinute": bounded_float(row.get("stallsPerMinute"), 0, 100000, 2)} if "stalls80" in row else {}),
                "elapsedMs": bounded_float(row.get("elapsedMs"), 0, 600000, 1),
                "p50Ms": bounded_float(row.get("p50Ms"), 0, 120000, 1),
                "p90Ms": bounded_float(row.get("p90Ms"), 0, 120000, 1),
                "p95Ms": bounded_float(row.get("p95Ms"), 0, 120000, 1),
                "p99Ms": bounded_float(row.get("p99Ms"), 0, 120000, 1),
                "maxMs": bounded_float(row.get("maxMs"), 0, 120000, 1),
                "slow30Pct": bounded_float(row.get("slow30Pct"), 0, 100, 1),
                "over50msPct": bounded_float(row.get("over50msPct"), 0, 100, 1),
                "droppedPct": bounded_float(row.get("droppedPct"), 0, 100, 1),
                "deltaFps": bounded_float(row.get("deltaFps"), -240, 240, 1),
                "longTasks": {
                    "count": bounded_int((row.get("longTasks") or {}).get("count"), 0, 100000),
                    "totalMs": bounded_int((row.get("longTasks") or {}).get("totalMs"), 0, 10**9),
                    "maxMs": bounded_int((row.get("longTasks") or {}).get("maxMs"), 0, 10**9),
                },
                "layoutAutoFit": {
                    "runs": bounded_int((row.get("layoutAutoFit") or {}).get("runs"), 0, 100000),
                    "totalMs": bounded_float((row.get("layoutAutoFit") or {}).get("totalMs"), 0, 10**9, 1),
                    "maxMs": bounded_float((row.get("layoutAutoFit") or {}).get("maxMs"), 0, 10**9, 1),
                },
            })
        diagnosis = result.get("diagnosis") if isinstance(result.get("diagnosis"), dict) else {}
        graphics = result.get("graphics") if isinstance(result.get("graphics"), dict) else {}
        payload["result"] = {
            "startedAt": str(result.get("startedAt") or "")[:48],
            "finishedAt": str(result.get("finishedAt") or "")[:48],
            "stageDurationMs": bounded_int(result.get("stageDurationMs"), 0, 10000),
            "baselineFps": bounded_float(result.get("baselineFps"), 0, 240, 1),
            "ceilingFps": bounded_float(result.get("ceilingFps"), 0, 240, 1),
            "stages": stages,
            "workload": normalize_frontend_performance({"animationWorkload":result.get("workload")}).get("animationWorkload",{}),
            "atmosphereRenderer": normalize_frontend_performance({"atmosphereRenderer":result.get("atmosphereRenderer")}).get("atmosphereRenderer",{}),
            "festivalRenderer": normalize_frontend_performance({"festivalRenderer":result.get("festivalRenderer")}).get("festivalRenderer",{}),
            "weatherCanvas": normalize_frontend_performance({"weatherCanvas":result.get("weatherCanvas")}).get("weatherCanvas",{}),
            "diagnosis": {
                "kind": str(diagnosis.get("kind") or "")[:40],
                "summary": str(diagnosis.get("summary") or "")[:1200],
                "largestSingleGain": bounded_float(diagnosis.get("largestSingleGain"), -240, 240, 1),
                "largestSingleStage": str(diagnosis.get("largestSingleStage") or "")[:40],
                "longTaskStage": str(diagnosis.get("longTaskStage") or "")[:40],
            },
            "graphics": {
                "webgl": bool(graphics.get("webgl")),
                "webgl2": bool(graphics.get("webgl2")),
                "software": bool(graphics.get("software")),
                "renderer": str(graphics.get("renderer") or "")[:180],
                "vendor": str(graphics.get("vendor") or "")[:120],
                "probeError": str(graphics.get("probeError") or "")[:240],
            },
            "layoutAutoFit": normalize_frontend_performance({"layoutAutoFit":result.get("layoutAutoFit")}).get("layoutAutoFit",{}),
            "clockRuntime": normalize_frontend_performance({"clockRuntime":result.get("clockRuntime")}).get("clockRuntime",{}),
            "forecastRendering": {
                key: {
                    "calls": bounded_int(((result.get("forecastRendering") or {}).get(key) or {}).get("calls"), 0, 10**9),
                    "renders": bounded_int(((result.get("forecastRendering") or {}).get(key) or {}).get("renders"), 0, 10**9),
                    "skips": bounded_int(((result.get("forecastRendering") or {}).get(key) or {}).get("skips"), 0, 10**9),
                    "totalMs": bounded_float(((result.get("forecastRendering") or {}).get(key) or {}).get("totalMs"), 0, 10**12, 1),
                    "maxMs": bounded_float(((result.get("forecastRendering") or {}).get(key) or {}).get("maxMs"), 0, 10**9, 1),
                    "lastMs": bounded_float(((result.get("forecastRendering") or {}).get(key) or {}).get("lastMs"), 0, 10**9, 1),
                    "lastAt": bounded_int(((result.get("forecastRendering") or {}).get(key) or {}).get("lastAt"), 0, 10**15),
                    "cells": bounded_int(((result.get("forecastRendering") or {}).get(key) or {}).get("cells"), 0, 100),
                } for key in ("daily", "hourly", "details") if isinstance((result.get("forecastRendering") or {}).get(key), dict)
            },
        }
    return payload

def runtime_capabilities_payload():
    hardware = {"cpuCount": int(os.cpu_count() or 0)}
    try:
        model = Path("/proc/device-tree/model").read_bytes().replace(b"\x00", b"").decode("utf-8", "replace").strip()
        if model:
            hardware["model"] = model[:160]
    except Exception:
        pass
    try:
        meminfo = {}
        for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
            if ":" not in line:
                continue
            key, raw = line.split(":", 1)
            match = re.search(r"(\d+)", raw)
            if match:
                meminfo[key] = int(match.group(1)) * 1024
        if meminfo.get("MemTotal"):
            hardware["memoryTotalBytes"] = meminfo["MemTotal"]
        if meminfo.get("MemAvailable"):
            hardware["memoryAvailableBytes"] = meminfo["MemAvailable"]
    except Exception:
        pass
    model_lower = str(hardware.get("model") or "").lower()
    if "raspberry pi 3" in model_lower:
        tier = "pi3"
    elif "raspberry pi 4" in model_lower:
        tier = "pi4"
    elif "raspberry pi 5" in model_lower:
        tier = "pi5"
    elif "raspberry pi zero" in model_lower:
        tier = "pi3"
    elif "raspberry pi" in model_lower:
        tier = "pi-constrained"
    else:
        tier = "generic"
    return {"ok": True, "hardware": hardware, "hardwareTier": tier}



def pi_runtime_diagnostics():
    diagnostics = {
        "displaySession": {
            "xdgSessionType": str(os.environ.get("XDG_SESSION_TYPE") or "")[:40],
            "waylandDisplay": str(os.environ.get("WAYLAND_DISPLAY") or "")[:80],
            "display": str(os.environ.get("DISPLAY") or "")[:80],
        },
        "thermal": {},
        "chromium": {"processCount": 0, "gpuProcesses": 0, "rendererProcesses": 0, "totalRssBytes": 0, "flags": [], "requestedFlags": [], "missingExpectedFlags": [], "mainCommandFlags": []},
        "kernelGraphics": {
            "vc4Loaded": Path("/sys/module/vc4").exists(),
            "v3dLoaded": Path("/sys/module/v3d").exists(),
        },
    }
    thermal = diagnostics["thermal"]
    try:
        freq_path = Path("/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq")
        if freq_path.exists():
            thermal["cpuFreqMHz"] = round(int(freq_path.read_text(encoding="utf-8").strip()) / 1000.0, 1)
        max_path = Path("/sys/devices/system/cpu/cpu0/cpufreq/scaling_max_freq")
        if max_path.exists():
            thermal["cpuMaxMHz"] = round(int(max_path.read_text(encoding="utf-8").strip()) / 1000.0, 1)
        gov_path = Path("/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor")
        if gov_path.exists():
            thermal["governor"] = gov_path.read_text(encoding="utf-8").strip()[:40]
    except Exception:
        pass
    vcgencmd = shutil.which("vcgencmd")
    if vcgencmd:
        try:
            result = subprocess.run([vcgencmd, "get_throttled"], capture_output=True, text=True, timeout=1.5, check=False)
            match = re.search(r"0x([0-9a-fA-F]+)", result.stdout or "")
            if match:
                raw = int(match.group(1), 16)
                thermal.update({
                    "throttledRaw": f"0x{raw:x}",
                    "underVoltageNow": bool(raw & (1 << 0)),
                    "frequencyCappedNow": bool(raw & (1 << 1)),
                    "throttledNow": bool(raw & (1 << 2)),
                    "softTempLimitNow": bool(raw & (1 << 3)),
                    "underVoltageOccurred": bool(raw & (1 << 16)),
                    "frequencyCappedOccurred": bool(raw & (1 << 17)),
                    "throttledOccurred": bool(raw & (1 << 18)),
                    "softTempLimitOccurred": bool(raw & (1 << 19)),
                })
        except Exception:
            pass
        for name in ("core", "v3d"):
            try:
                result = subprocess.run([vcgencmd, "measure_clock", name], capture_output=True, text=True, timeout=1.5, check=False)
                match = re.search(r"=(\d+)", result.stdout or "")
                if match:
                    thermal[f"{name}FreqMHz"] = round(int(match.group(1)) / 1_000_000.0, 1)
            except Exception:
                pass
    chromium = diagnostics["chromium"]
    launch_state = load_json_path(BROWSER_LAUNCH_STATE_PATH, {})
    if isinstance(launch_state, dict):
        requested = launch_state.get("requestedFlags") if isinstance(launch_state.get("requestedFlags"), list) else []
        chromium["requestedFlags"] = [str(flag)[:160] for flag in requested if str(flag).startswith("--")][:32]
        chromium["launchProfile"] = str(launch_state.get("profile") or "")[:40]
        chromium["launchMode"] = str(launch_state.get("mode") or "")[:40]
        chromium["browserBinary"] = str(launch_state.get("browser") or "")[:100]
        chromium["launchStartedAt"] = max(0, int(launch_state.get("startedAt") or 0))
        chromium["launchAttempt"] = max(0, int(launch_state.get("attempt") or 0))
        candidates = launch_state.get("profileCandidates") if isinstance(launch_state.get("profileCandidates"), list) else []
        chromium["profileCandidates"] = [str(value)[:40] for value in candidates if str(value)][:8]
        chromium["persistedProfile"] = str(launch_state.get("persistedProfile") or "")[:40]
    browser_flags = set()
    main_command_flags = []
    graphics_prefixes = ("--ozone-platform=", "--use-gl=", "--use-angle=", "--enable-features=")
    graphics_exact = {"--enable-gpu-rasterization", "--enable-zero-copy", "--disable-gpu", "--ignore-gpu-blocklist", "--enable-native-gpu-memory-buffers"}
    for proc_dir in Path("/proc").iterdir():
        if not proc_dir.name.isdigit():
            continue
        try:
            cmd_raw = (proc_dir / "cmdline").read_bytes()
            if not cmd_raw:
                continue
            parts = [part.decode("utf-8", "replace") for part in cmd_raw.split(b"\x00") if part]
            if not parts:
                continue
            command = " ".join(parts).lower()
            if "chromium" not in command and "chrome" not in command:
                continue
            chromium["processCount"] += 1
            if "--type=gpu-process" in command:
                chromium["gpuProcesses"] += 1
            if "--type=renderer" in command:
                chromium["rendererProcesses"] += 1
            try:
                status = (proc_dir / "status").read_text(encoding="utf-8", errors="replace")
                match = re.search(r"^VmRSS:\s+(\d+)\s+kB", status, re.M)
                if match:
                    chromium["totalRssBytes"] += int(match.group(1)) * 1024
            except Exception:
                pass
            process_flags = [part for part in parts[1:] if part.startswith("--")]
            if "--type=" not in command and not main_command_flags:
                main_command_flags = [part[:160] for part in process_flags if part.startswith(graphics_prefixes) or part in graphics_exact][:32]
            for part in process_flags:
                if part.startswith(graphics_prefixes) or part in graphics_exact:
                    browser_flags.add(part[:160])
        except Exception:
            continue
    chromium["flags"] = sorted(browser_flags)[:32]
    chromium["mainCommandFlags"] = main_command_flags
    requested_graphics = [flag for flag in chromium.get("requestedFlags", []) if flag.startswith(graphics_prefixes) or flag in graphics_exact]
    chromium["missingExpectedFlags"] = [flag for flag in requested_graphics if flag not in browser_flags][:32]
    chromium["accelerationFlagsObserved"] = not bool(chromium["missingExpectedFlags"]) if requested_graphics else False
    try:
        if BROWSER_STDERR_PATH.is_file():
            tail = BROWSER_STDERR_PATH.read_text(encoding="utf-8", errors="replace")[-24000:]
            marker = "=== LibreDisplay Chromium launch profile="
            if marker in tail:
                tail = marker + tail.rsplit(marker, 1)[-1]
            interesting = []
            for line in tail.splitlines():
                clean = re.sub(r"ld-kiosk=[A-Za-z0-9_-]+", "ld-kiosk=[redacted]", re.sub(r"\s+", " ", line)).strip()
                if not clean or not re.search(r"(?:gpu|webgl|angle|egl|gl_|gl\b|viz|gbm|drm|v3d|mesa)", clean, re.I):
                    continue
                interesting.append(clean[:300])
            chromium["recentGpuErrors"] = interesting[-8:]
    except Exception:
        chromium["recentGpuErrors"] = []
    return diagnostics

def physical_display_performance(endpoint_id="main"):
    endpoint_id = endpoint_slug(endpoint_id or "main")
    row = load_json_path(KIOSK_PERFORMANCE_PATH, {})
    result = {"source": "managed-physical-display", "endpoint": endpoint_id, "present": False, "status": "unavailable"}
    if not isinstance(row, dict) or row.get("endpoint") != endpoint_id or row.get("version") != APP_VERSION or row.get("source") != result["source"]:
        return result
    now = time.time()
    age = max(0, now - float(row.get("lastSeen") or 0))
    sample_age = max(0, now - float(row.get("sampledAt") or 0))
    launch = load_json_path(BROWSER_LAUNCH_STATE_PATH, {})
    token = str(launch.get("sessionToken") or "") if isinstance(launch, dict) else ""
    if not token or row.get("launchFingerprint") != hashlib.sha256(token.encode()).hexdigest():
        return result
    present = age <= KIOSK_PERFORMANCE_MAX_AGE
    sampled = present and sample_age <= KIOSK_PERFORMANCE_MAX_AGE and bool(row.get("frontendPerformance"))
    result.update({"present": present, "status": "fresh" if sampled else "pending" if present else "stale", "version": row["version"], "ageSeconds": round(age, 1), "sampleAgeSeconds": round(sample_age, 1) if row.get("sampledAt") else None, "sessionId": row.get("sessionId"), "viewport": row.get("viewport"), "screen": row.get("screen"), "dpr": row.get("dpr"), "width": row.get("width"), "height": row.get("height"), "hidden": bool(row.get("hidden")), "dashboardVisible": bool(row.get("dashboardVisible")), "displayPerformanceBenchmark": row.get("displayPerformanceBenchmark") or None})
    if sampled:
        result["frontendPerformance"] = row["frontendPerformance"]
    return result


def record_physical_display_performance(endpoint_id, body):
    if not endpoint_id:
        raise ValueError("Unknown physical display endpoint")
    if body.get("version") != APP_VERSION or body.get("source") != "managed-physical-display":
        raise ValueError("Physical kiosk version or source does not match the server")
    launch = load_json_path(BROWSER_LAUNCH_STATE_PATH, {})
    expected = str(launch.get("sessionToken") or "") if isinstance(launch, dict) else ""
    supplied = str(body.get("launchToken") or "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", expected) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", supplied) or not secrets.compare_digest(supplied, expected):
        raise ValueError("Invalid managed kiosk launch")
    launch_fingerprint = hashlib.sha256(expected.encode()).hexdigest()
    session_id = str(body.get("sessionId") or "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{12,96}", session_id):
        raise ValueError("Invalid physical display session")
    now = time.time()
    dimensions = {key: max(0, min(20000, int(body.get(key) or 0))) for key in ("width", "height", "screenWidth", "screenHeight")}
    performance = body.get("frontendPerformance")
    benchmark = normalize_display_performance_benchmark(body.get("displayPerformanceBenchmark"))
    with KIOSK_PERFORMANCE_LOCK:
        previous = load_json_path(KIOSK_PERFORMANCE_PATH, {})
        same_target = isinstance(previous, dict) and previous.get("version") == APP_VERSION and previous.get("endpoint") == endpoint_id
        same_session = same_target and previous.get("sessionId") == session_id and previous.get("launchFingerprint") == launch_fingerprint
        old_benchmark = previous.get("displayPerformanceBenchmark") or {} if same_target else {}
        command = pending_device_command(endpoint_id)
        if benchmark.get("requestId") and benchmark.get("state") in {"running", "complete", "error"}:
            matched = command and command.get("action") == "performance-benchmark" and command.get("requestId") == benchmark["requestId"]
            repeated = same_session and old_benchmark.get("requestId") == benchmark["requestId"] and old_benchmark.get("state") in {"complete", "error"} and old_benchmark.get("state") == benchmark["state"]
            if not matched and not repeated:
                benchmark = {}
        else:
            benchmark = {}
        if not benchmark and (same_session or old_benchmark.get("state") in {"complete", "error"}):
            benchmark = old_benchmark
        sampled = isinstance(performance, dict) and bool(performance)
        perf = normalize_frontend_performance(performance) if sampled else previous.get("frontendPerformance", {}) if same_session else {}
        record = {"source": "managed-physical-display", "endpoint": endpoint_id, "version": APP_VERSION, "sessionId": session_id, "launchFingerprint": launch_fingerprint, "lastSeen": now, "sampledAt": now if sampled else previous.get("sampledAt", 0) if same_session else 0, **dimensions, "viewport": f'{dimensions["width"]}×{dimensions["height"]}', "screen": f'{dimensions["screenWidth"]}×{dimensions["screenHeight"]}', "dpr": _finite_float(body.get("dpr"), 1, minimum=0.25, maximum=8), "hidden": bool(body.get("hidden")), "dashboardVisible": bool(body.get("dashboardVisible")), "frontendPerformance": perf, "displayPerformanceBenchmark": benchmark}
        final = benchmark.get("state") in {"complete", "error"} and (benchmark.get("requestId"), benchmark.get("state")) != (old_benchmark.get("requestId"), old_benchmark.get("state"))
        atomic_write_json_file(KIOSK_PERFORMANCE_PATH, record, durable=final)
        if final:
            acknowledge_device_command(endpoint_id, benchmark)
    command = pending_device_command(endpoint_id)
    return {"ok": True, "pendingCommand": command if command and command.get("action") == "performance-benchmark" else None}


def system_health_payload(endpoint_id="main"):
    try:
        disk = shutil.disk_usage(DATA_ROOT)
        disk_payload = {
            "totalBytes": int(disk.total),
            "usedBytes": int(disk.used),
            "freeBytes": int(disk.free),
            "freePercent": round((disk.free / disk.total) * 100, 1) if disk.total else 0,
        }
    except Exception:
        disk_payload = {}
    uptime_seconds = None
    try:
        uptime_seconds = int(float(Path("/proc/uptime").read_text(encoding="utf-8").split()[0]))
    except Exception:
        pass
    try:
        load = [round(float(x), 2) for x in os.getloadavg()]
    except Exception:
        load = []
    hardware = {"cpuCount": int(os.cpu_count() or 0)}
    try:
        model = Path("/proc/device-tree/model").read_bytes().replace(b"\x00", b"").decode("utf-8", "replace").strip()
        if model:
            hardware["model"] = model[:160]
    except Exception:
        pass
    try:
        meminfo = {}
        for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
            if ":" not in line:
                continue
            key, raw = line.split(":", 1)
            match = re.search(r"(\d+)", raw)
            if match:
                meminfo[key] = int(match.group(1)) * 1024
        if meminfo.get("MemTotal"):
            hardware["memoryTotalBytes"] = meminfo["MemTotal"]
        if meminfo.get("MemAvailable"):
            hardware["memoryAvailableBytes"] = meminfo["MemAvailable"]
    except Exception:
        pass
    try:
        raw_temp = float(Path("/sys/class/thermal/thermal_zone0/temp").read_text(encoding="utf-8").strip())
        hardware["temperatureC"] = round(raw_temp / 1000.0 if raw_temp > 1000 else raw_temp, 1)
    except Exception:
        pass
    kiosk = load_json_path(KIOSK_HEARTBEAT_PATH, {})
    kiosk_payload = {"present": False}
    if isinstance(kiosk, dict) and kiosk.get("lastSeen"):
        try:
            last_seen = float(kiosk.get("lastSeen") or 0)
            width = max(0, int(kiosk.get("viewportWidth") or 0))
            height = max(0, int(kiosk.get("viewportHeight") or 0))
            screen_width = max(0, int(kiosk.get("screenWidth") or 0))
            screen_height = max(0, int(kiosk.get("screenHeight") or 0))
            try:
                dpr = round(max(0.25, min(8.0, float(kiosk.get("dpr") or 1))), 2)
            except (TypeError, ValueError, OverflowError):
                dpr = 1.0
            kiosk_payload = {
                "present": True,
                "ageSeconds": max(0, round(time.time() - last_seen, 1)),
                "endpoint": endpoint_slug(kiosk.get("endpoint") or "main"),
                "viewport": f"{width}×{height}" if width and height else "",
                "screen": f"{screen_width}×{screen_height}" if screen_width and screen_height else "",
                "dpr": dpr,
                "version": str(kiosk.get("version") or "")[:40],
                "frontendPerformance": normalize_frontend_performance(kiosk.get("frontendPerformance")),
                "providerCache": normalize_provider_cache_status(kiosk.get("providerCache")),
                "displayPerformanceBenchmark": normalize_display_performance_benchmark(kiosk.get("displayPerformanceBenchmark")),
            }
        except Exception:
            kiosk_payload = {"present": False}
    try:
        kiosk_payload["livenessAgeSeconds"] = max(0, round(time.time() - KIOSK_LIVENESS_PATH.stat().st_mtime, 1))
    except OSError:
        pass
    watchdog = load_json_path(WATCHDOG_STATE_PATH, {})
    if not isinstance(watchdog, dict):
        watchdog = {}
    startup_integrity = load_json_path(STARTUP_INTEGRITY_PATH, {})
    if not isinstance(startup_integrity, dict):
        startup_integrity = {}
    config_recovery = load_json_path(CONFIG_RECOVERY_STATE_PATH, {})
    if not isinstance(config_recovery, dict):
        config_recovery = {}
    def safe_nonnegative_int(value):
        try:
            return max(0, int(value or 0))
        except Exception:
            return 0
    recovery_payload = {
        "watchdog": {
            "serverRestarts": safe_nonnegative_int(watchdog.get("serverRestarts")),
            "browserRestarts": safe_nonnegative_int(watchdog.get("browserRestarts")),
            "lastReason": str(watchdog.get("lastReason") or "")[:80],
            "lastRecoveryAt": safe_nonnegative_int(watchdog.get("lastRecoveryAt")),
            "browserAccelProfile": str(watchdog.get("browserAccelProfile") or "")[:40],
            "graphicsProbes": safe_nonnegative_int(watchdog.get("graphicsProbes")),
            "lastRestartReason": str(watchdog.get("lastRestartReason") or "")[:80],
            "lastRestartAt": safe_nonnegative_int(watchdog.get("lastRestartAt")),
        },
        "config": {
            "recoveredAt": safe_nonnegative_int(config_recovery.get("recoveredAt")),
            "endpoint": endpoint_slug(config_recovery.get("endpoint") or "main"),
            "recoveredFrom": str(config_recovery.get("recoveredFrom") or "")[:160],
            "quarantinedFile": str(config_recovery.get("quarantinedFile") or "")[:160],
        },
    }
    can_reboot_device, reboot_reason = device_reboot_capability()
    return {
        "ok": True,
        "version": APP_VERSION,
        "deployment": update_deployment_mode(),
        "python": platform.python_version(),
        "platform": platform.system(),
        "machine": platform.machine(),
        "hardware": hardware,
        "piRuntime": pi_runtime_diagnostics(),
        "uptimeSeconds": uptime_seconds,
        "loadAverage": load,
        "disk": disk_payload,
        "dataWritable": os.access(DATA_ROOT, os.W_OK),
        "serverMode": server_mode_state(),
        "kioskHeartbeat": kiosk_payload,
        "physicalDisplay": physical_display_performance(endpoint_id),
        "outboundConnectivity": outbound_health_payload(),
        "canRebootDevice": can_reboot_device,
        "deviceRebootReason": reboot_reason,
        "deviceRebootState": device_reboot_state(),
        "startupIntegrity": {
            "ok": bool(startup_integrity.get("ok")),
            "checkedAt": safe_nonnegative_int(startup_integrity.get("checkedAt")),
            "version": str(startup_integrity.get("version") or "")[:40],
            "coreFiles": safe_nonnegative_int(startup_integrity.get("coreFiles")),
            "pythonFiles": safe_nonnegative_int(startup_integrity.get("pythonFiles")),
            "shellFiles": safe_nonnegative_int(startup_integrity.get("shellFiles")),
            "frontendVerified": bool(startup_integrity.get("frontendVerified")),
        },
        "recovery": recovery_payload,
        "update": update_run_status(),
    }


ALLOWED_BROKER_TYPES = {
    "application/json", "application/geo+json", "application/xml",
    "application/rss+xml", "application/atom+xml", "application/octet-stream",
    "text/plain", "text/calendar", "text/xml",
    "image/jpeg", "image/png", "image/gif", "image/webp", "image/avif", "image/bmp",
}


def broker_request_headers(target):
    u = urlparse(target)
    host = (u.hostname or "").lower()
    if host == "api.weather.gov":
        return {"User-Agent": f"LibreDisplay/{APP_VERSION} (local personal weather display)", "Accept": "application/geo+json, application/json;q=0.9, */*;q=0.8", "Accept-Language": "en-US,en;q=0.9"}
    if host == "sourcesplash.com" or host.endswith(".sourcesplash.com"):
        return {"User-Agent": f"LibreDisplay/{APP_VERSION} (self-hosted background display)", "Accept": "application/json, image/*;q=0.9, */*;q=0.8", "Accept-Language": "en-US,en;q=0.9"}
    if host == "open-meteo.com" or host.endswith(".open-meteo.com"):
        return {"User-Agent": f"LibreDisplay/{APP_VERSION} (self-hosted weather display)", "Accept": "application/json, */*;q=0.8", "Accept-Language": "en-US,en;q=0.9"}
    return {"User-Agent": f"LibreDisplay/{APP_VERSION}", "Accept": "text/calendar, text/plain;q=0.9, image/*;q=0.8, application/json;q=0.8, application/xml;q=0.7, */*;q=0.5", "Accept-Language": "en-US,en;q=0.9"}


def broker_remote_url(target, ttl_seconds=300, *, background_image=False):
    target = str(target or "").replace("\\&", "&").replace("&amp;", "&").replace("&#38;", "&").replace("&#x26;", "&")
    target = re.sub(r"[\u200B-\u200D\uFEFF]", "", target).strip()
    cache_scope = "background-image\n" if background_image else "remote\n"
    limit = MAX_BACKGROUND_IMAGE_BYTES if background_image else MAX_BYTES
    key = hashlib.sha256((cache_scope + target).encode("utf-8", "replace")).hexdigest()
    def fetcher():
        status, response_headers, data, _ = resilient_safe_fetch(target, headers=broker_request_headers(target), timeout=10, max_bytes=limit)
        if status >= 400:
            raise RuntimeError(f"Remote server returned HTTP {status}")
        content_type = response_headers.get("Content-Type", "application/octet-stream")
        base_type = content_type.split(";", 1)[0].strip().lower()
        if base_type not in ALLOWED_BROKER_TYPES or (background_image and not base_type.startswith("image/")):
            raise ValueError("Remote content type is not allowed by the LibreDisplay data broker")
        return data, content_type
    data, content_type, state, age = broker_fetch(key, ttl_seconds, fetcher, target, max_bytes=limit)
    base_type = str(content_type or "").split(";", 1)[0].strip().lower()
    if base_type not in ALLOWED_BROKER_TYPES or (background_image and not base_type.startswith("image/")):
        raise ValueError("Cached remote content type is not permitted")
    return data, content_type, state, age


def endpoint_calendar_prefix(endpoint_id):
    return "upload-" + hashlib.sha256(str(endpoint_id).encode("utf-8")).hexdigest()[:20] + "-"


def local_calendar_sources(config):
    calendars = config.get("calendars") if isinstance(config, dict) else []
    return {str(item.get("url") or "") for item in calendars if isinstance(item, dict)
            and str(item.get("url") or "").startswith("/calendar-files/")} if isinstance(calendars, list) else set()


def private_integration_settings(config, retained=None):
    result = []
    blocks = config.get("customBlocks") if isinstance(config, dict) else []
    for block in blocks if isinstance(blocks, list) else []:
        if not isinstance(block, dict) or block.get("type") != "integration":
            continue
        settings = block.get("config")
        if not isinstance(settings, dict) or plugin_slug(settings.get("plugin")) not in TRUSTED_PRIVATE_PLUGINS:
            continue
        identity = (str(block.get("id") or ""), plugin_slug(settings.get("plugin")))
        if retained is not None and identity in retained and settings.get("settings") in (None, {}):
            settings["settings"] = retained[identity]
        result.append((*identity, settings.get("settings")))
    return sorted(json.dumps(row, sort_keys=True, ensure_ascii=False) for row in result)


def integration_block_for(endpoint_id, block_id):
    data = load_endpoint_config_resilient(endpoint_id) or {}
    for block in data.get("customBlocks") or []:
        if isinstance(block, dict) and str(block.get("id")) == str(block_id) and block.get("type") == "integration":
            return block
    return None


def integration_payload(endpoint_id, block_id, force_live=False, *, block=None):
    if block is None:
        block = integration_block_for(endpoint_id, block_id)
    if not block:
        raise ValueError("Integration block is not configured for this display")
    config = block.get("config") if isinstance(block.get("config"), dict) else {}
    plugin_id = plugin_slug(config.get("plugin"))
    with PLUGIN_LOCK:
        plugin = PLUGINS.get(plugin_id)
    if not plugin:
        raise ValueError("Integration plugin is not installed")
    manifest = plugin["manifest"]
    clean_settings = integration_clean_settings(block, plugin)
    refresh = max(1, min(1440, int(config.get("refreshMin") or manifest.get("refreshMin") or 5)))
    cache_key = integration_cache_key(plugin_id, clean_settings)
    def fetcher():
        result = plugin["module"].fetch(clean_settings, IntegrationContext(endpoint_id, plugin_id))
        body = json.dumps(result, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
        if len(body) > MAX_STATE_BYTES:
            raise OverflowError("Integration result is too large")
        return body, "application/json; charset=utf-8"
    data, content_type, state, age = broker_fetch(cache_key, refresh * 60, fetcher, f"plugin:{plugin_id}", force=bool(force_live))
    data = integration_apply_presentation(data, content_type, clean_settings, manifest)
    return data, content_type, state, age, manifest


def integration_clean_settings(block, plugin):
    config = block.get("config") if isinstance(block.get("config"), dict) else {}
    manifest = plugin["manifest"]
    settings = config.get("settings") if isinstance(config.get("settings"), dict) else {}
    clean_settings = {}
    for field in manifest.get("settings") or []:
        key = field["key"]
        if key in settings:
            value = settings[key]
        else:
            normalized_key = key.lower()
            value = settings.get(normalized_key, field.get("default"))
        if field.get("type") == "checkbox":
            value = bool(value)
        elif field.get("type") == "number":
            fallback = field.get("default")
            if value in (None, ""):
                value = fallback
            if value not in (None, ""):
                try:
                    value = float(value)
                    if not math.isfinite(value):
                        raise ValueError("non-finite number")
                    if field.get("min") is not None:
                        value = max(float(field.get("min")), value)
                    if field.get("max") is not None:
                        value = min(float(field.get("max")), value)
                except (TypeError, ValueError, OverflowError):
                    value = fallback
                    if value not in (None, ""):
                        value = _finite_float(value, 0.0)
        else:
            value = str(value or "")[:4096]
        if field.get("required") and (value is None or value == ""):
            raise ValueError(f"Missing required setting: {field.get('label') or key}")
        clean_settings[key] = value
    return clean_settings


def integration_cache_settings(settings, manifest):
    field_map = {str(field.get("key") or ""): field for field in (manifest.get("settings") or []) if isinstance(field, dict)}
    return {
        key: value for key, value in settings.items()
        if field_map.get(str(key), {}).get("cacheKey", True)
    }


def _integration_set_response_path(payload, path, value):
    parts = [part for part in str(path or "").split(".") if part]
    if not parts or not isinstance(payload, dict):
        return False
    node = payload
    for part in parts[:-1]:
        child = node.get(part)
        if not isinstance(child, dict):
            child = {}
            node[part] = child
        node = child
    node[parts[-1]] = value
    return True


def integration_apply_presentation(data, content_type, settings, manifest):
    if not str(content_type or "").lower().startswith("application/json"):
        return data
    fields = [field for field in (manifest.get("settings") or []) if isinstance(field, dict) and field.get("cacheKey") is False and field.get("responsePaths")]
    if not fields:
        return data
    try:
        payload = json.loads(bytes(data).decode("utf-8"))
    except Exception:
        return data
    if not isinstance(payload, dict):
        return data
    changed = False
    for field in fields:
        key = str(field.get("key") or "")
        value = settings.get(key, field.get("default"))
        if field.get("presentationOmitEmpty") and (value is None or value == ""):
            continue
        for path in field.get("responsePaths") or []:
            changed = _integration_set_response_path(payload, path, value) or changed
    if not changed:
        return data
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def integration_cache_key(plugin_id, settings, manifest=None):
    with PLUGIN_LOCK:
        plugin = PLUGINS.get(plugin_id) if "PLUGINS" in globals() else None
    if manifest is None:
        manifest = (plugin or {}).get("manifest") or {}
    cache_settings = integration_cache_settings(settings, manifest)
    cache_version = str((plugin or {}).get("cacheVersion") or manifest.get("version") or "1")
    cache_material = json.dumps({"plugin": plugin_id, "cacheVersion": cache_version, "settings": cache_settings}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(("integration\n" + cache_material).encode("utf-8", "replace")).hexdigest()


def invalidate_broker_key(key):
    data_path, meta_path = broker_paths(key)
    data_path.unlink(missing_ok=True)
    meta_path.unlink(missing_ok=True)
    with BROKER_LOCK:
        BROKER_STATUS.pop(key, None)


def integration_error_kind(message):
    if isinstance(message, (OutboundRequestError, socket.gaierror, ssl.SSLError, socket.timeout, TimeoutError, ConnectionRefusedError)):
        return outbound_error_kind(message)
    text = str(message or "").lower()
    if not text:
        return ""
    if "missing required setting" in text or "not configured" in text:
        return "configuration"
    if any(token in text for token in ("401", "403", "unauthorized", "forbidden", "access token", "refresh token", "oauth", "authentication")):
        return "authentication"
    if "429" in text or "rate limit" in text or "too many requests" in text:
        return "rate-limit"
    if any(token in text for token in ("certificate", "tls", "ssl")):
        return "tls"
    if any(token in text for token in ("name or service not known", "temporary failure in name resolution", "nodename nor servname", "dns resolution", "dns")):
        return "dns"
    if "connection refused" in text or "refused" in text:
        return "refused"
    if any(token in text for token in ("network is unreachable", "no route to host", "host is unreachable", "unreachable")):
        return "unreachable"
    if any(token in text for token in ("timed out", "timeout")):
        return "timeout"
    if re.search(r"\b5\d\d\b", text):
        return "provider"
    if "network" in text or "connection" in text:
        return "network"
    return "request"


def public_integration_error(message):
    text = str(message or "").strip().replace("\r", " ").replace("\n", " ")
    text = re.sub(r"(https?)://[^/\s?#]*@([^/\s?#]+)[^\s]*", r"\1://\2/…", text, flags=re.I)
    text = re.sub(r"(https?)://([^/\s?#]+)[^\s]*", r"\1://\2/…", text, flags=re.I)
    text = re.sub(r"(?i)(bearer\s+)[A-Za-z0-9._~+/=-]+", r"\1[redacted]", text)
    text = re.sub(r"(?i)(basic\s+)[A-Za-z0-9+/=]+", r"\1[redacted]", text)
    secret_key = r"(?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|client[_-]?secret|secret|password|passphrase|api[_-]?key|apikey|auth(?:orization)?|authheader|key)"
    text = re.sub(rf"(?i)([?&]{secret_key}=)[^&\s]+", r"\1[redacted]", text)
    text = re.sub(rf"(?i)([\"']?{secret_key}[\"']?\s*[:=]\s*)([\"']?)[^\"',\s}}&]+\2", r"\1[redacted]", text)
    return text[:240]


def safe_response_header_value(value, limit=512):
    text = re.sub(r"[\x00-\x1f\x7f]+", " ", str(value or "")).strip()
    return text[:limit]


def normalize_layout_fit_metrics(value):
    if not isinstance(value, dict):
        return {}
    try:
        width = max(0, min(20000, int(value.get("width") or 0)))
        height = max(0, min(20000, int(value.get("height") or 0)))
        captured_at = max(0, min(99999999999999, int(value.get("capturedAt") or 0)))
    except (TypeError, ValueError, OverflowError):
        return {}
    if not width or not height or not captured_at:
        return {}
    permitted = ("calendar", "current", "clock", "details", "daily", "hourly")
    values = {}
    raw = value.get("values") if isinstance(value.get("values"), dict) else {}
    for key in permitted:
        if key in raw:
            values[key] = _finite_float(raw[key], 1.0, minimum=0.15, maximum=1.0)
    preview_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value.get("previewId") or "").strip())[:96]
    try:
        preview_revision = max(0, min(10000000, int(value.get("previewRevision") or 0)))
    except (TypeError, ValueError, OverflowError):
        preview_revision = 0
    return {"width": width, "height": height, "values": values, "capturedAt": captured_at,
            "previewId": preview_id, "previewRevision": preview_revision,
            "previewSettled": bool(value.get("previewSettled")) if preview_id else False}

def normalize_layout_render_snapshot(value):
    if not isinstance(value, dict):
        return {}
    preview_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str(value.get("previewId") or "").strip())[:96]
    if not preview_id:
        return {}
    def rect(row):
        if not isinstance(row, dict):
            return None
        return {k: _finite_float(row.get(k) or 0, 0.0, minimum=-50000.0, maximum=50000.0) for k in ("x", "y", "w", "h")}
    entities = []
    for row in (value.get("entities") if isinstance(value.get("entities"), list) else [])[:160]:
        if not isinstance(row, dict):
            continue
        key = str(row.get("key") or "")[:160]
        footprint, visual = rect(row.get("footprint")), rect(row.get("visual"))
        if key and footprint:
            entities.append({"key": key, "label": str(row.get("label") or key)[:80], "footprint": footprint, "visual": visual or footprint})
    parts = []
    for row in (value.get("parts") if isinstance(value.get("parts"), list) else [])[:384]:
        if not isinstance(row, dict):
            continue
        block_key = str(row.get("blockKey") or "")[:64]
        part_key = str(row.get("partKey") or "")[:64]
        footprint = rect(row.get("footprint"))
        if block_key and part_key and footprint:
            parts.append({"blockKey": block_key, "partKey": part_key, "index": max(0, min(1000, int(row.get("index") or 0))), "footprint": footprint})
    overlaps = []
    for row in (value.get("overlaps") if isinstance(value.get("overlaps"), list) else [])[:320]:
        if not isinstance(row, dict):
            continue
        a, b = str(row.get("a") or "")[:160], str(row.get("b") or "")[:160]
        if a and b and a != b:
            overlaps.append({"a": a, "b": b, "w": _finite_float(row.get("w") or 0, 0.0, minimum=0.0, maximum=50000.0), "h": _finite_float(row.get("h") or 0, 0.0, minimum=0.0, maximum=50000.0), "area": _finite_float(row.get("area") or 0, 0.0, minimum=0.0, maximum=2500000000.0)})
    offscreen = [str(x)[:160] for x in (value.get("offscreen") if isinstance(value.get("offscreen"), list) else [])[:160] if str(x)]
    return {"previewId": preview_id, "revision": max(0, min(1000000000, int(value.get("revision") or 0))), "width": max(0, min(20000, int(value.get("width") or 0))), "height": max(0, min(20000, int(value.get("height") or 0))), "entities": entities, "parts": parts, "configSavedAt": max(0, int(value.get("configSavedAt") or 0)), "overlaps": overlaps, "offscreen": offscreen, "capturedAt": max(0, int(value.get("capturedAt") or 0))}

def normalize_provider_cache_status(value):
    rows = []
    if not isinstance(value, list):
        return rows
    def bounded_int(raw, maximum):
        try:
            return max(0, min(maximum, int(raw or 0)))
        except Exception:
            return 0
    for item in value[:12]:
        if not isinstance(item, dict):
            continue
        name = re.sub(r"[\x00-\x1f\x7f]+", " ", str(item.get("name") or "remote data")).strip()[:80]
        rows.append({
            "name": name or "remote data",
            "ageMs": bounded_int(item.get("ageMs"), 86400000),
            "lastStaleMs": bounded_int(item.get("lastStaleMs"), 86400000),
            "expiresInMs": bounded_int(item.get("expiresInMs"), 1800000),
        })
    return rows


def integration_status_rows(endpoint_id):
    data = load_endpoint_config_resilient(endpoint_id) or {}
    rows = []
    now = int(time.time())
    for block in data.get("customBlocks") or []:
        if not isinstance(block, dict) or block.get("type") != "integration":
            continue
        config = block.get("config") if isinstance(block.get("config"), dict) else {}
        plugin_id = plugin_slug(config.get("plugin"))
        with PLUGIN_LOCK:
            plugin = PLUGINS.get(plugin_id)
        manifest = plugin.get("manifest") if plugin else None
        refresh_min = max(1, min(1440, int(config.get("refreshMin") or (manifest or {}).get("refreshMin") or 5)))
        refresh_seconds = refresh_min * 60
        row = {
            "blockId": str(block.get("id") or "")[:100],
            "name": str(block.get("name") or (manifest or {}).get("name") or plugin_id or "Integration")[:100],
            "pluginId": plugin_id,
            "pluginName": str((manifest or {}).get("name") or plugin_id)[:100],
            "category": str((manifest or {}).get("category") or "Other")[:48],
            "configured": False,
            "status": "unconfigured",
            "age": 0,
            "savedAt": 0,
            "lastSuccessAt": 0,
            "lastAttemptAt": 0,
            "nextRefreshAt": 0,
            "refreshMin": refresh_min,
            "error": "",
            "errorKind": "",
            "refreshing": False,
            "consecutiveFailures": 0,
            "retryAt": 0,
            "lastDurationMs": 0,
        }
        if not plugin:
            row.update(status="missing", error="Integration plugin is not installed", errorKind="configuration")
            rows.append(row)
            continue
        try:
            clean = integration_clean_settings(block, plugin)
            key = integration_cache_key(plugin_id, clean)
            row["configured"] = True
            with BROKER_LOCK:
                state = dict(BROKER_STATUS.get(key) or {})
            if state:
                saved_at = max(0, int(state.get("savedAt") or 0))
                age = max(0, int(state.get("age") if state.get("age") is not None else (now - saved_at if saved_at else 0)))
                error = public_integration_error(state.get("error") or "")
                row.update(
                    status=str(state.get("status") or "ready")[:24],
                    age=age,
                    savedAt=saved_at,
                    lastSuccessAt=max(0, int(state.get("lastSuccessAt") or saved_at)),
                    lastAttemptAt=max(0, int(state.get("lastAttemptAt") or 0)),
                    error=error,
                    errorKind=str(state.get("errorKind") or integration_error_kind(error))[:32],
                    refreshing=bool(state.get("refreshing")),
                    consecutiveFailures=max(0, int(state.get("consecutiveFailures") or 0)),
                    retryAt=max(0, int(state.get("retryAt") or 0)),
                    lastDurationMs=max(0, int(state.get("lastDurationMs") or 0)),
                )
            else:
                cached = broker_load(key)
                if cached:
                    saved_at = max(0, int(cached[2] or 0))
                    age = max(0, now - saved_at)
                    row.update(status="fresh" if age <= refresh_seconds else "stale", savedAt=saved_at, age=age, lastSuccessAt=saved_at)
                else:
                    row["status"] = "ready"
            if row["lastSuccessAt"]:
                row["nextRefreshAt"] = row["lastSuccessAt"] + refresh_seconds
        except Exception as exc:
            error = public_integration_error(exc)
            row.update(status="unconfigured", error=error, errorKind=integration_error_kind(error))
        rows.append(row)
    return rows[:200]


def integration_action(endpoint_id, block_id, action_name, payload):
    block = integration_block_for(endpoint_id, block_id)
    if not block:
        raise ValueError("Integration block is not configured for this display")
    config = block.get("config") if isinstance(block.get("config"), dict) else {}
    plugin_id = plugin_slug(config.get("plugin"))
    with PLUGIN_LOCK:
        plugin = PLUGINS.get(plugin_id)
    if not plugin:
        raise ValueError("Integration plugin is not installed")
    action_name = plugin_slug(action_name)
    if action_name not in (plugin["manifest"].get("actions") or []):
        raise ValueError("That integration action is not supported")
    handler = getattr(plugin["module"], "action", None)
    if not callable(handler):
        raise ValueError("Integration action handler is unavailable")
    clean_settings = integration_clean_settings(block, plugin)
    result = handler(clean_settings, IntegrationContext(endpoint_id, plugin_id), action_name, payload if isinstance(payload, dict) else {})
    invalidate_broker_key(integration_cache_key(plugin_id, clean_settings))
    return result if isinstance(result, dict) else {"result": result}



PLUGINS = load_plugins()


def rotate_access_tokens():
    global ACCESS_TOKEN, DISPLAY_TOKEN, ENDPOINTS
    token = secrets.token_urlsafe(32)
    display_token = secrets.token_urlsafe(32)
    atomic_write_json_file(ACCESS_PATH, {"token": token, "displayToken": display_token})
    os.chmod(ACCESS_PATH, 0o600)
    with ENDPOINT_LOCK:
        updated = []
        for item in ENDPOINTS:
            row = dict(item)
            row["displayToken"] = display_token if row["id"] == "main" else secrets.token_urlsafe(32)
            updated.append(row)
        ENDPOINTS = updated
        save_endpoint_registry(ENDPOINTS)
    clear_remote_sessions()
    clear_owner_enrollments()
    for row in endpoint_items():
        publish_event(row["id"], "reauth", {"reason": "credentials-rotated"})
    ACCESS_TOKEN = token
    DISPLAY_TOKEN = display_token
    return token, display_token


def normalized_host_header(value):
    raw = str(value or "").strip()
    if not raw:
        return ""
    if any(ch.isspace() or ord(ch) < 32 for ch in raw) or any(ch in raw for ch in "/\\@?#,"):
        return ""
    try:
        parsed = urlparse("//" + raw)
        host = parsed.hostname or ""
        port = parsed.port
        if parsed.username is not None or parsed.password is not None or raw.endswith(":") or port == 0:
            return ""
        if ":" in host and not raw.startswith("["):
            return ""
    except (ValueError, TypeError):
        return ""
    return host.rstrip(".").lower()


def allowed_request_hosts():
    allowed = {"localhost"}
    for name in (socket.gethostname(), socket.getfqdn()):
        name = str(name or "").strip().rstrip(".").lower()
        if name:
            allowed.add(name)
            if "." not in name:
                allowed.add(name + ".local")
    for value in [x.strip() for x in ALLOWED_HOSTS_RAW.split(",") if x.strip()]:
        host = normalized_host_header(value) if ":" in value else value.rstrip(".").lower()
        if host:
            allowed.add(host)
    return allowed


def local_ipv4_addresses():
    found = []
    blocked_prefixes = ("docker", "br-", "veth", "virbr", "podman", "cni", "flannel")

    def interface_ok(name):
        return not str(name or "").lower().startswith(blocked_prefixes)

    def add(value, first=False):
        try:
            addr = ipaddress.ip_address(str(value or "").strip())
        except ValueError:
            return
        if addr.version != 4 or addr.is_loopback or addr.is_unspecified or addr.is_multicast or not private_lan_address(addr):
            return
        text = str(addr)
        if text in found:
            return
        found.insert(0, text) if first else found.append(text)

    try:
        route = subprocess.run(["ip", "-4", "route", "get", "1.1.1.1"], capture_output=True, text=True, timeout=3, check=False)
        parts = route.stdout.split()
        dev = parts[parts.index("dev") + 1] if "dev" in parts and parts.index("dev") + 1 < len(parts) else ""
        src = parts[parts.index("src") + 1] if "src" in parts and parts.index("src") + 1 < len(parts) else ""
        if route.returncode == 0 and interface_ok(dev):
            add(src, first=True)
    except Exception:
        pass

    try:
        result = subprocess.run(["ip", "-o", "-4", "addr", "show", "scope", "global"], capture_output=True, text=True, timeout=3, check=False)
        if result.returncode == 0:
            for line in result.stdout.splitlines():
                parts = line.split()
                iface = parts[1].split("@", 1)[0] if len(parts) > 1 else ""
                if interface_ok(iface) and "inet" in parts:
                    idx = parts.index("inet")
                    if idx + 1 < len(parts):
                        add(parts[idx + 1].split("/", 1)[0])
    except Exception:
        pass

    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80)); add(sock.getsockname()[0], first=not found); sock.close()
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            add(info[4][0])
    except Exception:
        pass
    return found


def remote_link_hosts():
    hosts = local_ipv4_addresses()
    hostname = re.sub(r"[^A-Za-z0-9-]", "", str(socket.gethostname() or "").split(".", 1)[0]) or "libredisplay"
    mdns = hostname + ".local"
    if mdns not in hosts:
        hosts.append(mdns)
    return hosts


def remote_management_urls(token):
    hosts = remote_link_hosts()
    settings_urls = [f"http://{host}:{PORT}/pair?access={token}" if LEGACY_PAIRING_ENABLED else f"http://{host}:{PORT}/connect" for host in hosts]
    display_urls = [{"id": e["id"], "name": e["name"], "url": f"http://{host}:{PORT}/display/{e['id']}?access={e['displayToken']}"} for host in hosts for e in endpoint_items()]
    return settings_urls, display_urls


ACCESS_TOKEN, DISPLAY_TOKEN = load_or_create_access_tokens()
ENDPOINTS = load_endpoint_registry()
load_remote_sessions()
_main_endpoint = next((x for x in ENDPOINTS if x.get("id") == "main"), None)
if _main_endpoint and _main_endpoint.get("displayToken") != DISPLAY_TOKEN:
    DISPLAY_TOKEN = _main_endpoint["displayToken"]
    atomic_write_json_file(ACCESS_PATH, {"token": ACCESS_TOKEN, "displayToken": DISPLAY_TOKEN})
CACHE_DIR.mkdir(parents=True, exist_ok=True)
try:
    os.chmod(CACHE_DIR, 0o700)
except Exception:
    pass


PHYSICAL_SCREEN_LOCK = threading.Lock()
PHYSICAL_SCREEN_LAST = [0.0, b'', '']


def physical_capture_environment():
    env = os.environ.copy()
    runtime = Path(env.get('XDG_RUNTIME_DIR') or f'/run/user/{os.getuid()}')
    if not runtime.is_dir() or runtime.stat().st_uid != os.getuid():
        raise RuntimeError('Physical Wayland session unavailable')
    wayland = env.get('WAYLAND_DISPLAY') or ''
    candidates = [wayland] if wayland else [p.name for p in sorted(runtime.glob('wayland-*')) if p.is_socket()]
    candidate = next((name for name in candidates if re.fullmatch(r'wayland-[0-9]+', name) and (runtime/name).is_socket()), '')
    if not candidate:
        raise RuntimeError('Physical Wayland socket unavailable')
    env['XDG_RUNTIME_DIR'] = str(runtime)
    env['WAYLAND_DISPLAY'] = candidate
    return env


def remote_arrange_warning():
    mode = server_mode_state()
    if not mode["nativeKioskManaged"] or mode["effectiveServerOnly"]:
        return ""
    if not shutil.which("grim"):
        return "Remote Arrange needs screen capture. Run sudo apt-get install -y grim on the Pi, then select Check now."
    try:
        physical_capture_environment()
    except (OSError, RuntimeError):
        return "Remote Arrange cannot reach Wayland. Start the Pi desktop and kiosk, then select Check now."
    return ""


def capture_physical_screen_png(cache_identity='', force_fresh=False):
    if sys.platform != 'linux' or not shutil.which('grim'):
        raise RuntimeError('On the Pi, run sudo apt-get install -y grim to enable screen capture')
    with PHYSICAL_SCREEN_LOCK:
        now = time.monotonic()
        if not force_fresh and PHYSICAL_SCREEN_LAST[1] and PHYSICAL_SCREEN_LAST[2] == cache_identity and now - PHYSICAL_SCREEN_LAST[0] <= 1.25:
            return PHYSICAL_SCREEN_LAST[1]
        env = physical_capture_environment()
        result = subprocess.run(['grim', '-l', '1', '-'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=12, check=False, env=env)
        data = result.stdout
        if result.returncode != 0 or not data.startswith(b'\x89PNG\r\n\x1a\n') or len(data)>16000000:
            raise RuntimeError('The physical compositor did not provide a valid screenshot')
        PHYSICAL_SCREEN_LAST[0] = time.monotonic()
        PHYSICAL_SCREEN_LAST[1] = data
        PHYSICAL_SCREEN_LAST[2] = cache_identity
        return data


class LocalWindmaps:
    def __init__(self):
        self.lock = threading.RLock()
        self.process = None
        self.folder = DATA_ROOT / "windmaps"
        self.flag = self.folder / "enabled"
        self.port = None
        self.last_attempt = -100
        self.startup_error = ""
        self.status_cache = None
        self.status_checked = 0.0

    def stop(self):
        with self.lock:
            self.status_cache = None
            if self.process:
                try:
                    self.process.stdin.close()
                except OSError:
                    pass
                if self.process.stdout:
                    self.process.stdout.close()
                try:
                    self.process.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    self.process.kill()
                    self.process.wait()
                self.process = None
                self.port = None

    def ensure(self):
        with self.lock:
            if not self.flag.is_file():
                return False
            if self.process and self.process.poll() is None:
                return True
            self.stop()
            if time.monotonic() - self.last_attempt < 15:
                return False
            self.last_attempt = time.monotonic()
            self.startup_error = ""
            try:
                bundle = ROOT / "windmaps" / "windmaps.pyz"
                if not bundle.is_file():
                    self.startup_error = "Bundled Windmaps application is missing. Reinstall the LibreDisplay update."
                    return False
                proc = subprocess.Popen([sys.executable, "-I", "-B", str(bundle), str(self.folder)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
                self.process = proc
                import selectors
                with selectors.DefaultSelector() as selector:
                    selector.register(proc.stdout, selectors.EVENT_READ)
                    if not selector.select(8):
                        raise TimeoutError()
                self.port = int(proc.stdout.readline())
                proc.stdout.close()
                return True
            except (OSError, ValueError):
                self.startup_error = "Windmaps could not start its local service. Retry hosting or reinstall the LibreDisplay update."
                self.stop()
                return False

    def manage(self, action):
        with self.lock:
            if action != "status":
                self.status_cache = None
            if action == "enable":
                self.folder.mkdir(exist_ok=True)
                self.flag.touch()
                self.last_attempt = -100
            elif action == "disable":
                self.flag.unlink(missing_ok=True)
                self.stop()
            elif action not in ("status", "refresh"):
                raise ValueError("Unknown Windmaps action")
            running = self.ensure()
            if running and action == "refresh":
                self.process.stdin.write(b"refresh\n")
                self.process.stdin.flush()
            result = {"ok": True, "enabled": self.flag.is_file(), "running": running, "version": (ROOT / "windmaps" / "VERSION").read_text().strip()}
            if running:
                try:
                    now = time.monotonic()
                    if self.status_cache is None or now - self.status_checked >= 10:
                        self.status_cache = json.loads(self.read("/api/v1/display/status")[1])
                        self.status_checked = now
                    result["data"] = self.status_cache
                except (OSError, ValueError, http.client.HTTPException):
                    result.update(running=False, error="Windmaps started but its data service did not respond. Retrying automatically.")
            elif self.flag.is_file():
                result["error"] = self.startup_error or "Waiting for the local service to restart."
            return result

    def read(self, route):
        if not self.ensure():
            raise OSError("Windmaps offline")
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=8)
        try:
            conn.request("GET", route)
            response = conn.getresponse()
            if response.status != 200:
                raise OSError("Map data unavailable")
            return response.getheader("Content-Type"), response.read(16000000)
        finally:
            conn.close()

    def serve(self, handler, parsed):
        match = re.fullmatch(r"/windmaps/([a-zA-Z0-9_-]{1,48})(/.*)", parsed.path)
        if not match:
            return handler.text_response(404, "Unknown map")
        endpoint, route = match.groups()
        if not handler.require_display_authorized(parsed._replace(query=urlencode({"endpoint": endpoint}))):
            return
        if route == "/status":
            return handler.json_response(200, self.manage("status"))
        if route == "/api/wind":
            key = parse_qs(parsed.query).get("key", [""])[0]
            if not re.fullmatch("[0-9]{10}", key):
                return handler.text_response(400, "Invalid model hour")
            route += "?key=" + key
        elif route not in {"/display/map", "/app.js", "/advanced.js", "/styles.css", "/labels.js", "/geography.js", "/barbs.png", "/logo.png", "/api/outlines", "/api/city-labels", "/api/index"}:
            return handler.text_response(404, "Unknown map resource")
        try:
            mime, body = self.read(route)
        except (OSError, http.client.HTTPException):
            if route == "/display/map":
                message = ("Enable LibreWindmaps in Settings → System or in the map editor." if not self.flag.is_file() else self.startup_error or "The local map service is starting. Check hosting status.")
                page = ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LibreWindmaps</title><style>html{background:#25282c;color:#f0f3f6;font:16px system-ui}body{margin:0;min-height:100vh;display:grid;place-items:center;text-align:center;overflow-wrap:anywhere}main{padding:12px;max-width:420px}strong{display:block;margin-bottom:8px}</style><main><strong>LibreWindmaps unavailable</strong>' + html.escape(message) + '</main>')
                return handler.bytes_response(503, page.encode("utf-8"), "text/html; charset=utf-8")
            return handler.text_response(503, "Windmaps service unavailable")
        prefix = ("/windmaps/" + endpoint).encode()
        if route == "/display/map":
            body = body.replace(b'<script defer src="/advanced.js"></script>', b'')
            body = body.replace(b'<body>', b'<body class="presentation clean presentation-waiting">')
            body = body.replace(b'src="/', b'src="' + prefix + b'/').replace(b'href="/', b'href="' + prefix + b'/')
        elif route in ("/app.js", "/advanced.js"):
            body = body.replace(b'"/api/', b'"' + prefix + b'/api/').replace(b'"/display/map"', b'"' + prefix + b'/display/map"')
        return handler.bytes_response(200, body, mime)

local_windmaps = LocalWindmaps()

class BoundedDashboardServer(ThreadingHTTPServer):
    def __init__(self, *args, **kwargs):
        self.remote_slots = threading.BoundedSemaphore(40)
        self.local_slots = threading.BoundedSemaphore(16)
        self.client_slots_lock = threading.Lock()
        self.client_slots = {}
        super().__init__(*args, **kwargs)

    def request_slots(self, client_address):
        try:
            return self.local_slots if outbound_address(client_address[0]).is_loopback else self.remote_slots
        except ValueError:
            return self.remote_slots

    def process_request(self, request, client_address):
        slots = self.request_slots(client_address)
        remote = slots is self.remote_slots
        address = str(client_address[0])
        acquired = slots.acquire(blocking=False)
        if acquired and remote:
            with self.client_slots_lock:
                if self.client_slots.get(address, 0) >= 12:
                    slots.release()
                    acquired = False
                else:
                    self.client_slots[address] = self.client_slots.get(address, 0) + 1
        if not acquired:
            try:
                request.settimeout(0.2)
                request.sendall(b"HTTP/1.0 503 Service Unavailable\r\nConnection: close\r\nRetry-After: 3\r\nContent-Length: 0\r\n\r\n")
            except OSError:
                pass
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.release_request_slot(client_address)
            raise

    def release_request_slot(self, client_address):
        slots = self.request_slots(client_address)
        if slots is self.remote_slots:
            address = str(client_address[0])
            with self.client_slots_lock:
                count = self.client_slots.get(address, 0)
                if count <= 1:
                    self.client_slots.pop(address, None)
                else:
                    self.client_slots[address] = count - 1
        slots.release()

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.release_request_slot(client_address)


class DashboardHandler(BaseHTTPRequestHandler):
    server_version = "LibreDisplay"
    sys_version = ""

    def setup(self):
        super().setup()
        try:
            self.request.settimeout(30)
        except Exception:
            pass

    def log_message(self, fmt, *args):
        try:
            message = fmt % args
        except Exception:
            message = str(fmt)
        message = re.sub(r'(\"(?:GET|POST|HEAD|OPTIONS|PUT|DELETE|PATCH) [^ ?\"]+)\?[^ ]+ ', r'\1?[REDACTED] ', message)
        message = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "?", message)
        sys.stderr.write(f"{self.address_string()} - - [{self.log_date_time_string()}] {message}\n")

    def same_origin_layout_preview(self):
        try:
            parsed = urlparse(self.path)
            if parsed.path == "/layout-preview":
                return True
            return (parsed.path == "/dashboard.html"
                    and parse_qs(parsed.query).get("nativeLive") == ["1"])
        except Exception:
            return False

    def send_response(self, code, message=None):
        self._cache_control_sent = False
        return super().send_response(code, message)

    def send_header(self, keyword, value):
        if str(keyword or "").lower() == "cache-control":
            self._cache_control_sent = True
        return super().send_header(keyword, value)

    def end_headers(self):
        if not getattr(self, "_cache_control_sent", False):
            self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        layout_preview = self.same_origin_layout_preview() or bool(re.fullmatch(r"/windmaps/[a-zA-Z0-9_-]{1,48}/display/map", urlparse(self.path).path))
        self.send_header("X-Frame-Options", "SAMEORIGIN" if layout_preview else "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()")
        frame_ancestors = "'self'" if layout_preview else "'none'"
        self.send_header("Content-Security-Policy", f"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: http: https:; connect-src 'self' https:; font-src 'self' data:; frame-src http: https:; media-src 'self' data: blob: http: https:; object-src 'none'; base-uri 'none'; frame-ancestors {frame_ancestors}; form-action 'self'")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("X-DNS-Prefetch-Control", "off")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Permitted-Cross-Domain-Policies", "none")
        super().end_headers()

    def json_response(self, status, payload, extra_headers=None):
        try:
            data = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
        except (TypeError, ValueError):
            status = 500
            data = b'{"ok":false,"error":"Response contained invalid JSON data."}'
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra_headers or {}).items():
            self.send_header(k, safe_response_header_value(v))
        self.end_headers()
        self.wfile.write(data)

    def text_response(self, status, message, extra_headers=None):
        data = str(message).encode("utf-8", "replace")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra_headers or {}).items():
            self.send_header(k, safe_response_header_value(v))
        self.end_headers()
        self.wfile.write(data)

    def bytes_response(self, status, data, content_type, extra_headers=None):
        self.send_response(status)
        self.send_header("Content-Type", safe_response_header_value(content_type or "application/octet-stream", 200))
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra_headers or {}).items():
            self.send_header(k, safe_response_header_value(v))
        self.end_headers()
        self.wfile.write(data)

    def request_host_allowed(self):
        if len(self.headers.get_all("Host", [])) != 1:
            return False
        host = normalized_host_header(self.headers.get("Host", ""))
        if not host:
            return False
        try:
            ip = ipaddress.ip_address(host.split("%", 1)[0])
            return private_lan_address(ip)
        except ValueError:
            return host in allowed_request_hosts()

    def proxy_headers_present(self):
        return any(self.headers.get(name) for name in ("Forwarded", "X-Forwarded-For", "X-Real-IP"))

    def client_is_loopback(self):
        if self.proxy_headers_present():
            return False
        ip = str(self.client_address[0] or "")
        socket_loopback = ip in ("127.0.0.1", "::1") or ip.startswith("127.")
        if not socket_loopback:
            return False
        host = normalized_host_header(self.headers.get("Host", ""))
        if host == "localhost":
            return True
        try:
            return ipaddress.ip_address(host.split("%", 1)[0]).is_loopback
        except ValueError:
            return False

    def client_network_allowed(self):
        if self.proxy_headers_present():
            return False
        ip = str(self.client_address[0] or "")
        socket_loopback = ip in ("127.0.0.1", "::1") or ip.startswith("127.")
        if socket_loopback and not self.client_is_loopback():
            return remote_access_enabled()
        return client_network_allowed(ip)

    def pairing_token(self, parsed):
        return str(parse_qs(parsed.query).get("access", [""])[0] or "")

    def session_principal(self):
        if self.client_is_loopback():
            return {"username": "local-display", "role": "owner", "endpoints": []}
        if not self.client_network_allowed():
            return None
        token = cookie_value(self.headers.get("Cookie", ""), REMOTE_COOKIE_NAME)
        principal = remote_session_principal(token)
        if principal:
            touch_remote_session(token, self.headers.get("User-Agent", ""))
        return principal

    def authorized(self, parsed=None):
        endpoint_id = requested_endpoint(parsed or urlparse(self.path))
        return bool(endpoint_id and principal_allows_endpoint(self.session_principal(), endpoint_id, write=True))

    def owner_authorized(self):
        principal = self.session_principal()
        return bool(principal and str(principal.get("role") or "").lower() == "owner")

    def display_authorized(self, parsed=None):
        endpoint_id = requested_endpoint(parsed or urlparse(self.path))
        principal = self.session_principal()
        if endpoint_id and principal_allows_endpoint(principal, endpoint_id, write=False):
            return True
        if not self.client_network_allowed() or not endpoint_id:
            return False
        token = cookie_value(self.headers.get("Cookie", ""), DISPLAY_COOKIE_NAME)
        return display_session_valid(token, endpoint_id)

    def require_display_authorized(self, parsed):
        if not self.client_network_allowed():
            self.json_response(403, {"ok": False, "error": "Display access is limited to private/LAN/VPN clients by default."})
            return False
        if self.display_authorized(parsed):
            return True
        self.json_response(403, {"ok": False, "error": "A paired admin session or read-only display link is required."})
        return False

    def auth_rate_limited(self):
        if self.client_is_loopback():
            return False
        ip = str(self.client_address[0] or "")
        now = time.time()
        with AUTH_FAILURE_LOCK:
            prune_auth_failures(now)
            recent = [t for t in AUTH_FAILURES.get(ip, []) if now - t < 60]
            if recent:
                AUTH_FAILURES[ip] = recent
            else:
                AUTH_FAILURES.pop(ip, None)
            return len(recent) >= 12

    def note_auth_failure(self):
        if self.client_is_loopback():
            return
        ip = str(self.client_address[0] or "")
        now = time.time()
        with AUTH_FAILURE_LOCK:
            prune_auth_failures(now)
            recent = [t for t in AUTH_FAILURES.get(ip, []) if now - t < 60]
            recent.append(now)
            AUTH_FAILURES[ip] = recent[-20:]
            prune_auth_failures(now)

    def require_owner(self):
        if not self.client_network_allowed():
            self.json_response(403, {"ok": False, "error": "Remote management is limited to private/LAN/VPN clients by default."})
            return False
        if self.owner_authorized():
            return True
        self.json_response(403, {"ok": False, "error": "Owner access is required."})
        return False

    def require_authorized(self, parsed):
        if not self.client_network_allowed():
            self.json_response(403, {"ok": False, "error": "Remote management is limited to private/LAN/VPN clients by default."})
            return False
        if self.auth_rate_limited():
            self.json_response(429, {"ok": False, "error": "Too many failed remote access attempts. Try again shortly."})
            return False
        if self.authorized(parsed):
            return True
        self.note_auth_failure()
        self.json_response(403, {"ok": False, "error": "An authorized Owner session is required. Add an Owner Device from Remote Access on a trusted Owner browser."})
        return False

    def post_origin_ok(self):
        if str(self.headers.get("Sec-Fetch-Site", "")).lower() == "cross-site":
            return False
        origins = self.headers.get_all("Origin", [])
        if not origins:
            return self.client_is_loopback()
        if len(origins) != 1:
            return False
        try:
            origin = urlparse(origins[0].strip())
            return (origin.scheme == "http" and not origin.path and not origin.params and not origin.query
                    and not origin.fragment and origin.username is None and origin.password is None
                    and bool(normalized_host_header(origin.netloc))
                    and origin.netloc.lower() == str(self.headers.get("Host", "")).lower())
        except (ValueError, TypeError):
            return False

    def read_json_body(self):
        lengths = self.headers.get_all("Content-Length", [])
        if self.headers.get_all("Transfer-Encoding", []) or len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,10}", lengths[0].strip()):
            raise ValueError("Invalid request body framing")
        length = int(lengths[0])
        if length <= 0 or length > MAX_STATE_BYTES:
            raise ValueError("Request body is missing or too large")
        raw = self.rfile.read(length)
        if len(raw) != length:
            raise ValueError("Incomplete request body")
        try:
            value = strict_json_loads(raw.decode("utf-8"))
            if not isinstance(value, dict):
                raise ValueError("Expected a JSON object")
            return value
        except (ValueError, UnicodeError, RecursionError) as exc:
            raise ValueError("Invalid JSON object") from exc

    @staticmethod
    def load_json_file(path, fallback=None):
        if not path.exists():
            return fallback
        try:
            with path.open("r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception:
            return fallback

    @staticmethod
    def atomic_write_json(path, payload, backup_path=None):
        atomic_write_json_file(path, payload, backup_path)

    @staticmethod
    def cache_key(namespace, value):
        return hashlib.sha256((namespace + "\n" + value).encode("utf-8", "replace")).hexdigest()

    @staticmethod
    def cache_paths(key):
        return CACHE_DIR / f"{key}.bin", CACHE_DIR / f"{key}.json"

    def save_cache(self, key, data, content_type, source=""):
        try:
            body_path, meta_path = self.cache_paths(key)
            tmp_body = body_path.with_suffix(".bin.tmp")
            tmp_meta = meta_path.with_suffix(".json.tmp")
            tmp_body.write_bytes(data)
            tmp_meta.write_text(json.dumps({
                "contentType": content_type or "application/octet-stream",
                "savedAt": int(time.time()),
                "size": len(data),
            }, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp_body, body_path)
            os.replace(tmp_meta, meta_path)
            self.prune_cache()
        except Exception:
            pass

    def prune_cache(self):
        try:
            bodies = [p for p in CACHE_DIR.glob("*.bin") if p.is_file()]
            total = sum(p.stat().st_size for p in bodies)
            if total <= CACHE_MAX_BYTES and len(bodies) <= MAX_CACHE_ITEMS:
                return
            bodies.sort(key=lambda p: p.stat().st_mtime)
            remaining = len(bodies)
            for body in bodies:
                if total <= CACHE_MAX_BYTES and remaining <= MAX_CACHE_ITEMS:
                    break
                size = body.stat().st_size
                meta = body.with_suffix(".json")
                body.unlink(missing_ok=True)
                meta.unlink(missing_ok=True)
                total -= size
                remaining -= 1
        except Exception:
            pass

    def load_cache(self, key):
        try:
            body_path, meta_path = self.cache_paths(key)
            if not body_path.exists() or not meta_path.exists():
                return None
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            data = body_path.read_bytes()
            if len(data) > MAX_BYTES:
                return None
            return data, str(meta.get("contentType") or "application/octet-stream"), int(meta.get("savedAt") or 0)
        except Exception:
            return None

    def serve_cached(self, key, reason="upstream unavailable"):
        cached = self.load_cache(key)
        if not cached:
            return False
        data, content_type, saved_at = cached
        age = max(0, int(time.time()) - saved_at)
        self.bytes_response(200, data, "text/plain; charset=utf-8", {
            "X-LibreDisplay-Cache": "stale",
            "X-LibreDisplay-Cache-Age": str(age),
            "X-LibreDisplay-Cache-Reason": reason[:160],
        })
        return True

    def media_roots_payload(self):
        out = []
        for root in MEDIA_ROOTS:
            try:
                if root.exists() and root.is_dir():
                    out.append(str(root))
            except Exception:
                pass
        return out

    def handle_media_browse(self, parsed):
        requested = parse_qs(parsed.query).get("path", [""])[0].strip()
        roots = self.media_roots_payload()
        if not requested:
            requested = roots[0] if roots else ""
        path = media_path_allowed(requested, require_dir=True) if requested else None
        if not path:
            return self.json_response(400, {"ok": False, "error": "Folder is outside the allowed media roots or is not available.", "roots": roots})
        dirs = []
        try:
            for child in path.iterdir():
                try:
                    if child.name.startswith(".") or not child.is_dir():
                        continue
                    resolved = child.resolve()
                    if any(_path_within(resolved, root) for root in MEDIA_ROOTS):
                        dirs.append({"name": child.name, "path": str(resolved)})
                except Exception:
                    continue
        except PermissionError:
            return self.json_response(403, {"ok": False, "error": "This folder is not readable by the dashboard service."})
        dirs.sort(key=lambda x: x["name"].lower())
        parent = path.parent.resolve()
        parent_value = str(parent) if parent != path and any(_path_within(parent, root) for root in MEDIA_ROOTS) else ""
        return self.json_response(200, {"ok": True, "path": str(path), "parent": parent_value, "directories": dirs[:500], "roots": roots})

    def endpoint_config(self, parsed):
        endpoint_id = requested_endpoint(parsed)
        if not endpoint_id:
            return {}, ""
        config = load_endpoint_config_resilient(endpoint_id)
        return (config if isinstance(config, dict) else {}), endpoint_id

    def display_media_path(self, value, parsed, require_dir=False, require_file=False):
        path = media_path_allowed(value, require_dir=require_dir, require_file=require_file)
        if not path:
            return None
        if self.owner_authorized():
            return path
        config, endpoint_id = self.endpoint_config(parsed)
        if not endpoint_id:
            return None
        allowed = []
        for raw in config.get("mediaFolders", []) if isinstance(config.get("mediaFolders"), list) else []:
            root = media_path_allowed(raw, require_dir=True)
            if root:
                allowed.append(root)
        return path if any(_path_within(path, root) for root in allowed) else None

    def calendar_file_allowed_for_display(self, filename, parsed):
        if self.owner_authorized():
            return True
        config, endpoint_id = self.endpoint_config(parsed)
        if not endpoint_id:
            return False
        if self.authorized(parsed) and filename.startswith(endpoint_calendar_prefix(endpoint_id)):
            return True
        target = f"/calendar-files/{filename}"
        for item in config.get("calendars", []) if isinstance(config.get("calendars"), list) else []:
            if isinstance(item, dict) and str(item.get("url") or "") == target:
                return True
        return False

    def handle_media_scan(self, parsed):
        try:
            body = self.read_json_body()
            paths = body.get("paths", []) if isinstance(body, dict) else []
            recursive = bool(body.get("recursive", True)) if isinstance(body, dict) else True
            if not isinstance(paths, list) or not paths:
                raise ValueError("Add at least one local or mounted network folder")
            paths = [str(x).strip() for x in paths if str(x).strip()][:32]
            if not paths:
                raise ValueError("Add at least one local or mounted network folder")
            images = []
            counts = []
            seen = set()
            for value in paths:
                folder = self.display_media_path(value, parsed, require_dir=True)
                if not folder:
                    counts.append({"path": value, "count": 0, "error": "Folder unavailable or outside allowed media roots"})
                    continue
                count = 0
                try:
                    iterator = folder.rglob("*") if recursive else folder.iterdir()
                    for item in iterator:
                        if len(images) >= MAX_MEDIA_ITEMS:
                            break
                        try:
                            if not item.is_file() or item.suffix.lower() not in BACKGROUND_MEDIA_EXTENSIONS:
                                continue
                            if item.stat().st_size <= 0:
                                continue
                            resolved = item.resolve()
                            if not _path_within(resolved, folder) or resolved in seen:
                                continue
                            seen.add(resolved)
                            images.append({
                                "path": str(resolved),
                                "name": item.name,
                                "source": str(folder),
                                "url": (("/media-mjpeg" if item.suffix.lower() in MJPEG_EXTENSIONS else "/media") + "?path=" + quote(str(resolved), safe="") + "&endpoint=" + quote(requested_endpoint(parsed) or "main")),
                                "kind": ("mjpeg" if item.suffix.lower() in MJPEG_EXTENSIONS else "video" if item.suffix.lower() in VIDEO_EXTENSIONS else "image"),
                            })
                            count += 1
                        except Exception:
                            continue
                except Exception as exc:
                    counts.append({"path": str(folder), "count": count, "error": str(exc)[:160]})
                    continue
                counts.append({"path": str(folder), "count": count})
                if len(images) >= MAX_MEDIA_ITEMS:
                    break
            return self.json_response(200, {
                "ok": True,
                "images": images,
                "sources": counts,
                "total": len(images),
                "limitReached": len(images) >= MAX_MEDIA_ITEMS,
                "recursive": recursive,
            })
        except ValueError as exc:
            return self.json_response(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            return self.json_response(500, {"ok": False, "error": f"Could not scan media folders: {exc}"})

    def handle_media_file(self, parsed):
        value = parse_qs(parsed.query).get("path", [""])[0]
        path = self.display_media_path(value, parsed, require_file=True)
        if not path or path.suffix.lower() not in (IMAGE_EXTENSIONS | VIDEO_EXTENSIONS):
            return self.text_response(404, "Media file not found or not allowed")
        try:
            size = path.stat().st_size
            if size <= 0:
                return self.text_response(422, "Media file is empty")
            if size > MAX_MEDIA_FILE_BYTES:
                return self.text_response(413, "Media file is too large")
            content_type = mimetypes.guess_type(str(path))[0] or ("video/mp4" if path.suffix.lower() in VIDEO_EXTENSIONS else "application/octet-stream")
            start, end, status = 0, max(0, size - 1), 200
            range_header = str(self.headers.get("Range") or "").strip()
            if range_header:
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header)
                if not match:
                    return self.text_response(416, "Invalid byte range")
                left, right = match.groups()
                if left:
                    start = int(left); end = min(end, int(right)) if right else end
                elif right:
                    length = min(size, int(right)); start = max(0, size - length)
                if start < 0 or start >= size or end < start:
                    self.send_response(416); self.send_header("Content-Range", f"bytes */{size}"); self.end_headers(); return
                status = 206
            length = max(0, end - start + 1)
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(length))
            self.send_header("Accept-Ranges", "bytes")
            if status == 206:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Disposition", "inline")
            self.send_header("Cache-Control", "private, max-age=300")
            self.end_headers()
            with path.open("rb") as fh:
                fh.seek(start); remaining = length
                while remaining > 0:
                    chunk = fh.read(min(256 * 1024, remaining))
                    if not chunk: break
                    self.wfile.write(chunk); remaining -= len(chunk)
        except BrokenPipeError:
            pass
        except Exception as exc:
            self.text_response(500, f"Could not read media: {exc}")

    def handle_media_mjpeg(self, parsed):
        params = parse_qs(parsed.query); value = params.get("path", [""])[0]
        path = self.display_media_path(value, parsed, require_file=True)
        if not path or path.suffix.lower() not in MJPEG_EXTENSIONS:
            return self.text_response(404, "Motion JPEG file not found or not allowed")
        try:
            size = path.stat().st_size
            if size <= 0 or size > MAX_MEDIA_FILE_BYTES:
                return self.text_response(413, "Motion JPEG file is too large")
            fps = _finite_float(params.get("fps", ["12"])[0] or 12, 12.0, minimum=1.0, maximum=30.0)
            self.send_response(200); self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=libredisplayframe"); self.send_header("Cache-Control", "no-store"); self.send_header("Connection", "close"); self.end_headers()
            delay = 1.0 / fps
            while True:
                emitted = 0; buf = b""
                with path.open("rb") as fh:
                    while True:
                        chunk = fh.read(256 * 1024)
                        if not chunk: break
                        buf += chunk
                        while True:
                            soi = buf.find(b"\xff\xd8")
                            if soi < 0:
                                buf = buf[-2:]; break
                            eoi = buf.find(b"\xff\xd9", soi + 2)
                            if eoi < 0:
                                if soi: buf = buf[soi:]
                                if len(buf) > 12 * 1024 * 1024: buf = b""
                                break
                            frame = buf[soi:eoi + 2]; buf = buf[eoi + 2:]
                            if not frame: continue
                            self.wfile.write(b"--libredisplayframe\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(frame)).encode("ascii") + b"\r\n\r\n" + frame + b"\r\n"); self.wfile.flush(); emitted += 1; time.sleep(delay)
                if not emitted: break
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            pass

    def serve_dashboard(self):
        try:
            data = (ROOT / "dashboard.html").read_bytes()
        except Exception:
            return self.text_response(500, "Dashboard UI is unavailable")
        return self.bytes_response(200, data, "text/html; charset=utf-8", {"Cache-Control":"no-store"})

    def serve_frontend_asset(self, parsed):
        asset_kind = "js" if parsed.path.startswith("/js/") else "css" if parsed.path.startswith("/css/") else ""
        if not asset_kind:
            return self.text_response(404, "Frontend asset not found")
        rel = unquote(parsed.path[len(asset_kind) + 2:]).replace("\\", "/")
        if not rel or rel.startswith("/") or "\x00" in rel:
            return self.text_response(404, "Frontend asset not found")
        asset_root = (ROOT / asset_kind).resolve()
        try:
            target = (asset_root / rel).resolve()
        except Exception:
            return self.text_response(404, "Frontend asset not found")
        expected_suffix = ".js" if asset_kind == "js" else ".css"
        if not _path_within(target, asset_root) or target.suffix != expected_suffix or not target.is_file():
            return self.text_response(404, "Frontend asset not found")
        try:
            data = target.read_bytes()
        except Exception:
            return self.text_response(500, "Frontend asset is unavailable")
        content_type = "text/javascript; charset=utf-8" if asset_kind == "js" else "text/css; charset=utf-8"
        return self.bytes_response(200, data, content_type, {"Cache-Control":"no-cache"})

    def serve_public_asset(self, parsed):
        rel = unquote(parsed.path.removeprefix("/assets/")).replace("\\", "/")
        if not rel or rel.startswith("/") or "\x00" in rel:
            return self.text_response(404, "Public asset not found")
        asset_root = (PROJECT_ROOT / "assets").resolve()
        try:
            target = (asset_root / rel).resolve()
        except Exception:
            return self.text_response(404, "Public asset not found")
        if not _path_within(target, asset_root) or not target.is_file():
            return self.text_response(404, "Public asset not found")
        if target.suffix.lower() not in IMAGE_EXTENSIONS:
            return self.text_response(404, "Public asset not found")
        try:
            data = target.read_bytes()
        except Exception:
            return self.text_response(500, "Public asset is unavailable")
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        return self.bytes_response(200, data, content_type, {"Cache-Control": "public, max-age=86400"})

    def handle_qr(self, parsed):
        value = parse_qs(parsed.query).get("text", [""])[0]
        value = str(value or "")
        if not value or len(value) > 2048:
            return self.text_response(400, "QR text must be between 1 and 2048 characters")
        binary = shutil.which("qrencode")
        if not binary:
            try:
                svg = qr_svg_markup(value).encode("utf-8")
                return self.bytes_response(200, svg, "image/svg+xml; charset=utf-8", {"Cache-Control": "no-store"})
            except Exception:
                return self.text_response(500, "Could not generate QR code")
        try:
            proc = subprocess.run(
                [binary, "-o", "-", "-t", "PNG", "-s", "6", "-m", "2"],
                input=value.encode("utf-8"),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=5,
                check=False,
            )
            if proc.returncode != 0 or not proc.stdout:
                return self.text_response(400, "Could not generate QR code")
            return self.bytes_response(200, proc.stdout, "image/png", {"Cache-Control": "no-store"})
        except subprocess.TimeoutExpired:
            return self.text_response(504, "QR generation timed out")
        except Exception:
            return self.text_response(500, "Could not generate QR code")


    def handle_events(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        endpoint_id = requested_endpoint(parsed)
        if not endpoint_id:
            return self.json_response(404, {"ok": False, "error": "Unknown display endpoint"})
        try:
            q = subscribe_events(endpoint_id, local=self.client_is_loopback())
        except OverflowError:
            return self.json_response(503, {"ok": False, "error": "Too many live display connections; retry shortly"})
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            self.wfile.write(b"retry: 1000\n: LibreDisplay live connection\n\n")
            self.wfile.flush()
            started = time.time()
            while time.time() - started < 55:
                if not self.display_authorized(parsed):
                    break
                try:
                    message = q.get(timeout=12)
                    if not self.display_authorized(parsed):
                        break
                    if message.get("event") in {"preview-layout", "clear-layout-preview"} and not self.client_is_loopback():
                        continue
                    payload = json.dumps(message.get("data") or {}, ensure_ascii=False, separators=(",", ":"))
                    chunk = f"event: {message.get('event') or 'message'}\ndata: {payload}\n\n".encode("utf-8")
                except queue.Empty:
                    chunk = b": keepalive\n\n"
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
            pass
        finally:
            unsubscribe_events(endpoint_id, q)

    def handle_broker(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        qs = parse_qs(parsed.query)
        target = str(qs.get("url", [""])[0] or "").strip()
        if not target:
            return self.text_response(400, "Missing url")
        slots = None
        if parsed.path == "/proxy":
            slots = BACKGROUND_PROXY_LOCAL if self.client_is_loopback() else BACKGROUND_PROXY_REMOTE
            if not slots.acquire(blocking=False):
                return self.text_response(503, "Background image service is busy; retry shortly", {"Retry-After": "2"})
        try:
            ttl = max(5, min(86400, int(qs.get("ttl", ["300"])[0] or 300)))
            data, content_type, state, age = broker_remote_url(target, ttl, background_image=(parsed.path == "/proxy"))
            headers = {
                "X-LibreDisplay-Broker": state,
                "X-LibreDisplay-Broker-Age": str(age),
                "X-LibreDisplay-Cache": "stale" if state == "stale" else ("refreshing" if state == "refreshing" else "fresh"),
            }
            if str(content_type or "").lower().startswith("image/"):
                headers["Cache-Control"] = "private, max-age=900"
            return self.bytes_response(200, data, content_type, headers)
        except OverflowError:
            return self.text_response(413, "Remote response is too large")
        except ValueError as exc:
            return self.text_response(403, public_integration_error(exc))
        except Exception as exc:
            return self.text_response(502, "Data broker could not fetch the source: " + public_integration_error(exc))
        finally:
            if slots is not None:
                slots.release()

    def handle_calendar_source(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        endpoint_id = requested_endpoint(parsed)
        calendar_id = str(parse_qs(parsed.query).get("id", [""])[0] or "")[:100]
        try:
            config = load_endpoint_config_resilient(endpoint_id) or {}
            calendar = next((x for x in config.get("calendars") or [] if isinstance(x, dict) and str(x.get("id")) == calendar_id), None)
            if not calendar:
                raise ValueError("Calendar is not configured for this display")
            target = str(calendar.get("url") or "").strip()
            if target.lower().startswith("webcal://"):
                target = "https://" + target.split("://", 1)[1]
            if target.startswith("/calendar-files/"):
                filename = Path(target.split("/calendar-files/", 1)[1]).name
                path = (CALENDAR_FILES_DIR / filename).resolve()
                if path.parent != CALENDAR_FILES_DIR.resolve() or not path.is_file():
                    raise ValueError("Imported calendar file is unavailable")
                data = path.read_bytes()
                if len(data) > 1500000:
                    raise OverflowError("Calendar file is too large")
                return self.bytes_response(200, data, "text/calendar; charset=utf-8", {"X-LibreDisplay-Broker": "local", "X-LibreDisplay-Calendar-Revision": hashlib.sha256(data).hexdigest()[:24]})
            ttl = max(60, min(86400, int(config.get("calendarRefreshMin") or 15) * 60))
            data, content_type, state, age = broker_remote_url(target, ttl)
            revision = hashlib.sha256(data).hexdigest()[:24]
            return self.bytes_response(200, data, content_type, {"X-LibreDisplay-Broker": state, "X-LibreDisplay-Broker-Age": str(age), "X-LibreDisplay-Cache": "stale" if state == "stale" else ("refreshing" if state == "refreshing" else "fresh"), "X-LibreDisplay-Calendar-Revision": revision})
        except OverflowError:
            return self.text_response(413, "Calendar source is too large")
        except ValueError as exc:
            return self.text_response(404, str(exc))
        except Exception as exc:
            return self.text_response(502, "Calendar source failed: " + public_integration_error(exc))

    def handle_block_source(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        endpoint_id = requested_endpoint(parsed)
        block_id = str(parse_qs(parsed.query).get("block", [""])[0] or "")[:120]
        try:
            config = load_endpoint_config_resilient(endpoint_id) or {}
            block = next((x for x in config.get("customBlocks") or [] if isinstance(x, dict) and str(x.get("id")) == block_id), None)
            if not block or block.get("type") not in {"rss", "json"}:
                raise ValueError("Data block is not configured for this display")
            bc = block.get("config") if isinstance(block.get("config"), dict) else {}
            target = str(bc.get("url") or "").strip()
            if not target:
                raise ValueError("Data block URL is not configured")
            ttl = max(60, min(86400, int(bc.get("refreshMin") or (15 if block.get("type") == "rss" else 5)) * 60))
            data, content_type, state, age = broker_remote_url(target, ttl)
            return self.bytes_response(200, data, content_type, {"X-LibreDisplay-Broker": state, "X-LibreDisplay-Broker-Age": str(age), "X-LibreDisplay-Cache": "stale" if state == "stale" else ("refreshing" if state == "refreshing" else "fresh")})
        except ValueError as exc:
            return self.text_response(404, str(exc))
        except Exception as exc:
            return self.text_response(502, "Data block source failed: " + public_integration_error(exc))

    def handle_integration_data(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        endpoint_id = requested_endpoint(parsed)
        block_id = str(parse_qs(parsed.query).get("block", [""])[0] or "")[:120]
        if not endpoint_id or not block_id:
            return self.json_response(400, {"ok": False, "error": "endpoint and block are required"})
        try:
            params = parse_qs(parsed.query)
            check_value = str(params.get("check", [""])[0]).strip().lower()
            force_live = check_value not in {"", "0", "false", "no", "off"}
            if force_live and not self.authorized(parsed):
                return self.json_response(403, {"ok": False, "error": "Editor or Owner access is required to force an integration check."})
            data, content_type, state, age, manifest = integration_payload(endpoint_id, block_id, force_live=force_live)
            return self.bytes_response(200, data, content_type, {
                "X-LibreDisplay-Broker": state,
                "X-LibreDisplay-Broker-Age": str(age),
                "X-LibreDisplay-Cache": "stale" if state == "stale" else ("refreshing" if state == "refreshing" else "fresh"),
                "X-LibreDisplay-Integration": manifest["id"],
            })
        except ValueError as exc:
            return self.json_response(404, {"ok": False, "error": str(exc)})
        except Exception as exc:
            return self.json_response(502, {"ok": False, "error": "Integration failed: " + public_integration_error(exc), "kind": integration_error_kind(exc)})

    def handle_integration_media(self, parsed):
        if not self.require_display_authorized(parsed):
            return
        endpoint_id = requested_endpoint(parsed)
        params = parse_qs(parsed.query)
        block_id = str(params.get("block", [""])[0] or "")[:120]
        item_id = str(params.get("item", [""])[0] or "")[:512]
        if not endpoint_id or not block_id or not item_id:
            return self.text_response(400, "endpoint, block and item are required")
        try:
            block = integration_block_for(endpoint_id, block_id)
            if not block:
                raise ValueError("Integration block is not configured for this display")
            config = block.get("config") if isinstance(block.get("config"), dict) else {}
            plugin_id = plugin_slug(config.get("plugin"))
            with PLUGIN_LOCK:
                plugin = PLUGINS.get(plugin_id)
            if not plugin or plugin["manifest"].get("kind") != "photos":
                raise ValueError("Photo integration is unavailable")
            handler = getattr(plugin["module"], "media", None)
            if not callable(handler):
                raise ValueError("This photo source does not use the protected-media proxy")
            settings = integration_clean_settings(block, plugin)
            listing, _, _, _, _ = integration_payload(endpoint_id, block_id, block=block)
            payload = json.loads(listing)
            photos = payload.get("photos") if isinstance(payload, dict) and payload.get("protected") is True else None
            if not isinstance(photos, list) or not any(isinstance(photo, dict) and photo.get("id") == item_id for photo in photos):
                raise ValueError("Photo is not in the configured collection")
            provider_key = integration_cache_key(plugin_id, settings, plugin["manifest"])
            key_material = json.dumps({"providerKey": provider_key, "item": item_id}, sort_keys=True, ensure_ascii=False)
            cache_key = hashlib.sha256(("integration-media\n" + key_material).encode("utf-8", "replace")).hexdigest()
            def fetcher():
                payload, content_type = handler(settings, IntegrationContext(endpoint_id, plugin_id), item_id)
                if not isinstance(payload, (bytes, bytearray)):
                    raise ValueError("Photo provider returned invalid media")
                base = str(content_type or "").split(";", 1)[0].lower()
                if base not in ALLOWED_BROKER_TYPES or not base.startswith("image/"):
                    raise ValueError("Photo provider did not return a supported raster image")
                if len(payload) > MAX_MEDIA_FILE_BYTES:
                    raise OverflowError("Photo is too large")
                return bytes(payload), content_type
            data, content_type, state, age = broker_fetch(cache_key, 3600, fetcher, f"plugin-media:{plugin_id}")
            base = str(content_type or "").split(";", 1)[0].strip().lower()
            if base not in ALLOWED_BROKER_TYPES or not base.startswith("image/"):
                raise ValueError("Photo provider did not return a supported raster image")
            return self.bytes_response(200, data, content_type, {"Cache-Control":"private, max-age=300", "X-LibreDisplay-Broker":state, "X-LibreDisplay-Broker-Age":str(age)})
        except ValueError as exc:
            return self.text_response(404, public_integration_error(exc))
        except OverflowError as exc:
            return self.text_response(413, public_integration_error(exc))
        except Exception as exc:
            return self.text_response(502, "Photo integration failed: " + public_integration_error(exc))

    def handle_plugin_asset(self, parsed):
        parts = [x for x in parsed.path.split("/") if x]
        if len(parts) != 3 or parts[0] != "plugins" or parts[2] != "client.js":
            return self.text_response(404, "Not found")
        pid = plugin_slug(parts[1])
        with PLUGIN_LOCK:
            plugin = PLUGINS.get(pid)
        if not plugin or not plugin["manifest"].get("clientScript"):
            return self.text_response(404, "Plugin asset not found")
        path = (plugin["folder"] / "client.js").resolve()
        if not path.is_file() or path.parent != plugin["folder"].resolve():
            return self.text_response(404, "Plugin asset not found")
        try:
            data = path.read_bytes()
            if len(data) > 512 * 1024:
                return self.text_response(413, "Plugin client script is too large")
            return self.bytes_response(200, data, "application/javascript; charset=utf-8", {"Cache-Control":"no-store"})
        except Exception:
            return self.text_response(500, "Could not read plugin client script")

    def device_persisted_kiosk(self):
        try:
            path = Path(KIOSK_HEARTBEAT_PATH)
            st = path.stat()
            identity = (str(path), st.st_dev, st.st_ino, st.st_mtime_ns, st.st_size)
        except OSError:
            return {}
        with KIOSK_RECORD_CACHE_LOCK:
            if KIOSK_RECORD_CACHE["identity"] != identity:
                value = load_json_path(path, {})
                KIOSK_RECORD_CACHE.update(identity=identity, value=value if isinstance(value, dict) else {})
            return dict(KIOSK_RECORD_CACHE["value"])

    def device_payload(self, include_scene=False, view=""):
        now = time.time()
        with DEVICE_LOCK:
            rows = []
            for key, row in list(DEVICE_STATE.items()):
                age = max(0, now - float(row.get("lastSeen") or 0))
                if age > 7 * 86400:
                    DEVICE_STATE.pop(key, None)
                    continue
                item = dict(row)
                if not include_scene or age >= 75:
                    item.pop("liveScene", None)
                item["online"] = age < 75
                item["ageSeconds"] = int(age)
                rows.append(item)
        kiosk = self.device_persisted_kiosk()
        if isinstance(kiosk, dict) and float(kiosk.get("lastSeen") or 0) > 0:
            endpoint_id = endpoint_slug(kiosk.get("endpoint") or "main")
            device_id = str(kiosk.get("deviceId") or "physical-kiosk")[:80]
            already_live = any(str(r.get("endpoint") or "main") == endpoint_id and str(r.get("mode") or "") == "local" for r in rows)
            if not already_live:
                age = max(0, now - float(kiosk.get("lastSeen") or 0))
                item = dict(kiosk)
                item.update({
                    "endpoint": endpoint_id,
                    "deviceId": device_id,
                    "mode": "local",
                    "persistedKiosk": True,
                    "online": age < 75,
                    "ageSeconds": int(age),
                })
                item["width"] = int(item.get("layoutWidth") or item.get("viewportWidth") or item.get("width") or 0)
                item["height"] = int(item.get("layoutHeight") or item.get("viewportHeight") or item.get("height") or 0)
                rows.append(item)
        rows.sort(key=lambda r: (str(r.get("endpoint")), 0 if str(r.get("mode")) == "local" else 1, str(r.get("name") or r.get("deviceId"))))
        if view == "live":
            for row in rows:
                for key in ("frontendPerformance", "providerCache", "displayPerformanceBenchmark", "layoutRenderSnapshot", "userAgent"):
                    row.pop(key, None)
        elif view == "benchmark":
            keys = {"endpoint", "deviceId", "mode", "online", "ageSeconds", "displayPerformanceBenchmark"}
            rows = [{key: value for key, value in row.items() if key in keys} for row in rows]
        return rows

    def do_OPTIONS(self):
        self.send_response(405)
        self.send_header("Allow", "GET, POST")
        self.end_headers()

    def do_POST(self):
        parsed = urlparse(self.path)
        if not self.request_host_allowed():
            return self.json_response(421, {"ok": False, "error": "Unrecognized Host header"})
        if self.proxy_headers_present():
            return self.json_response(403, {"ok": False, "error": "Proxy-forwarded requests are not enabled by the built-in server"})
        if not self.post_origin_ok():
            return self.json_response(403, {"ok": False, "error": "Cross-site write blocked"})
        lengths = self.headers.get_all("Content-Length", [])
        if self.headers.get_all("Transfer-Encoding", []) or len(lengths) > 1 or (lengths and
                (not re.fullmatch(r"[0-9]{1,10}", lengths[0].strip()) or int(lengths[0]) > MAX_STATE_BYTES)):
            return self.json_response(400, {"ok": False, "error": "Invalid request body framing"})
        if parsed.path == "/api/login":
            if not self.client_network_allowed():
                return self.json_response(403, {"ok": False, "error": "Login is limited to trusted LAN/private VPN clients."})
            if self.auth_rate_limited():
                return self.json_response(429, {"ok": False, "error": "Too many failed sign-in attempts. Try again shortly."})
            try:
                body = self.read_json_body() or {}
                username = str(body.get("username") or "").strip()[:64]
                if not AUTH_WORK_SLOTS.acquire(blocking=False):
                    return self.json_response(429, {"ok": False, "error": "Sign-in is busy. Try again shortly."})
                try:
                    account = authenticate_account(username, body.get("password"))
                finally:
                    AUTH_WORK_SLOTS.release()
                if not account:
                    self.note_auth_failure()
                    return self.json_response(403, {"ok": False, "error": "Invalid username or password."})
                principal = {"username": account["username"], "role": account["role"], "endpoints": account.get("endpoints") or []}
                token = create_remote_session(principal, device_id=secrets.token_urlsafe(12), device_name=str(body.get("deviceName") or f"{principal['username']} signed-in browser")[:96], source="account", user_agent=self.headers.get("User-Agent", ""))
                allowed = endpoint_items() if principal["role"] == "owner" else [e for e in endpoint_items() if principal_allows_endpoint(principal, e["id"], write=False)]
                first = (allowed[0]["id"] if allowed else "main")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Set-Cookie", f"{REMOTE_COOKIE_NAME}={token}; Path=/; Max-Age={REMOTE_COOKIE_MAX_AGE}; HttpOnly; SameSite=Strict")
                payload = json.dumps({"ok": True, "username": principal["username"], "role": principal["role"], "endpoint": first}).encode("utf-8")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers(); self.wfile.write(payload); return
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
        if parsed.path == "/api/logout":
            token = cookie_value(self.headers.get("Cookie", ""), REMOTE_COOKIE_NAME)
            with REMOTE_SESSION_LOCK:
                REMOTE_SESSIONS.pop(str(token), None)
            persist_remote_sessions()
            self.send_response(200); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Set-Cookie", f"{REMOTE_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict"); payload=b'{"ok":true}'; self.send_header("Content-Length",str(len(payload))); self.end_headers(); self.wfile.write(payload); return
        if parsed.path == "/api/system-reboot":
            if not self.require_owner():
                return
            try:
                return self.json_response(202, start_device_reboot())
            except RuntimeError as exc:
                return self.json_response(409, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not restart the LibreDisplay device."})
        if parsed.path == "/api/windmaps":
            if not self.require_owner():
                return
            try:
                action = (self.read_json_body() or {}).get("action")
                return self.json_response(200, local_windmaps.manage(action))
            except (ValueError, AttributeError):
                return self.json_response(400, {"ok": False, "error": "Invalid Windmaps request"})
            except (OSError, http.client.HTTPException):
                return self.json_response(503, {"ok": False, "error": "Windmaps service unavailable"})
        if parsed.path == "/api/update-now":
            if not self.require_owner():
                return
            try:
                return self.json_response(202, start_in_app_update())
            except RuntimeError as exc:
                return self.json_response(409, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not start the LibreDisplay update."})
        if parsed.path == "/api/release-rollback":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}
                return self.json_response(202, start_release_rollback(body.get("id")))
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except RuntimeError as exc:
                return self.json_response(409, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not start the LibreDisplay rollback."})
        if parsed.path == "/api/restore-points":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}
                action = str(body.get("action") or "").strip().lower()
                endpoint_id = endpoint_slug(body.get("endpoint") or "main")
                if action == "create":
                    point = create_restore_point(endpoint_id, body.get("label") or "Manual restore point")
                    prune_restore_points(20)
                    return self.json_response(200, {"ok": True, "point": restore_point_summary(restore_point_path(point["id"])), "points": list_restore_points()})
                if action == "apply":
                    result = apply_restore_point(body.get("id"), endpoint_id)
                    prune_restore_points(20)
                    return self.json_response(200, {"ok": True, "restored": result, "points": list_restore_points()})
                if action == "delete":
                    point_id = restore_point_slug(body.get("id"))
                    if not point_id:
                        raise ValueError("Restore point id is required")
                    restore_point_path(point_id).unlink(missing_ok=True)
                    return self.json_response(200, {"ok": True, "points": list_restore_points()})
                raise ValueError("Unknown restore-point action")
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not manage restore points."})
        if parsed.path == "/api/users":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}; action = str(body.get("action") or "").lower(); store = load_user_store(); users = store.get("users") or []
                username = re.sub(r"[^A-Za-z0-9_.-]+", "-", str(body.get("username") or "").strip()).strip("-")[:64]
                if not username:
                    raise ValueError("username is required")
                if action == "create" and username.lower() in {"paired-owner", "local-display"}:
                    raise ValueError("That username is reserved for internal display access")
                existing = next((x for x in users if str(x.get("username") or "").lower() == username.lower()), None)
                if action in {"create", "update"}:
                    role = str(body.get("role") or (existing or {}).get("role") or "viewer").lower()
                    if role not in {"owner", "editor", "viewer"}: raise ValueError("role must be owner, editor, or viewer")
                    endpoints = [endpoint_slug(x) for x in (body.get("endpoints") or []) if endpoint_by_id(endpoint_slug(x))]
                    if existing is not None and action == "create":
                        raise ValueError("That username already exists")
                    if existing is None:
                        if action == "update": raise ValueError("Unknown user")
                        existing = {"username": username, "passwordHash": account_password_hash(body.get("password")), "role": role, "endpoints": endpoints, "enabled": True}; users.append(existing)
                    else:
                        existing["role"] = role; existing["endpoints"] = endpoints; existing["enabled"] = body.get("enabled") is not False
                        if str(body.get("password") or ""):
                            existing["passwordHash"] = account_password_hash(body.get("password"))
                    save_user_store({"version":1,"users":users})
                    if action == "update":
                        clear_remote_sessions_for_user(existing["username"])
                    return self.json_response(200,{"ok":True,"users":public_users()})
                if action == "delete":
                    if not existing: raise ValueError("Unknown user")
                    users = [x for x in users if x is not existing]; save_user_store({"version":1,"users":users}); clear_remote_sessions_for_user(username); return self.json_response(200,{"ok":True,"users":public_users()})
                raise ValueError("Unknown user action")
            except ValueError as exc:
                return self.json_response(400,{"ok":False,"error":str(exc)})
        if parsed.path == "/api/owner-enrollment/redeem":
            if not self.client_network_allowed() or not remote_access_enabled():
                return self.json_response(403, {"ok": False, "error": "Owner device connection is limited to the trusted LAN/private VPN while Remote Access is enabled."})
            if self.auth_rate_limited():
                return self.json_response(429, {"ok": False, "error": "Too many failed connection attempts. Try again shortly."})
            try:
                body = self.read_json_body() or {}
                first_owner = container_first_owner_account_pending()
                username = ""
                password_hash = ""
                if first_owner:
                    username = str(body.get("username") or "").strip()
                    password = str(body.get("password") or "")
                    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", username):
                        raise ValueError("Choose an Owner username using letters, numbers, dots, underscores, or dashes.")
                    if len(password) < 12 or len(password) > 256:
                        raise ValueError("Owner password must contain 12 to 256 characters.")
                    if password != str(body.get("confirmPassword") or ""):
                        raise ValueError("Owner passwords do not match.")
                    if not AUTH_WORK_SLOTS.acquire(blocking=False):
                        return self.json_response(429, {"ok": False, "error": "Owner enrollment is busy. Try again shortly."})
                    try:
                        password_hash = account_password_hash(password)
                    finally:
                        AUTH_WORK_SLOTS.release()
                row = consume_owner_enrollment(body.get("code"))
                if not row:
                    self.note_auth_failure(); return self.json_response(403, {"ok": False, "error": "That connection code is invalid, expired, or has already been used."})
                if first_owner:
                    if row.get("createdBy") != "nas-first-use" or not container_first_owner_account_pending():
                        return self.json_response(409, {"ok": False, "error": "First-time setup is no longer available. Sign in or connect an Owner device instead."})
                    save_user_store({"version": 1, "users": [{"username": username, "passwordHash": password_hash, "role": "owner", "endpoints": [], "enabled": True}]})
                device_name = re.sub(r"[\x00-\x1f\x7f]", "", str(body.get("deviceName") or "Owner device")).strip()[:96] or "Owner device"
                device_id = secrets.token_urlsafe(12)
                token = create_remote_session(session_seconds=OWNER_DEVICE_SESSION_SECONDS, device_id=device_id, device_name=device_name, source="enrollment", user_agent=self.headers.get("User-Agent", ""))
                mark_container_owner_setup_complete()
                self.send_response(200); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Cache-Control", "no-store")
                self.send_header("Set-Cookie", f"{REMOTE_COOKIE_NAME}={token}; Path=/; Max-Age={OWNER_DEVICE_SESSION_SECONDS}; HttpOnly; SameSite=Strict")
                payload = json.dumps({"ok": True, "device": {"id": device_id, "name": device_name}, "redirect": "/settings"}).encode("utf-8")
                self.send_header("Content-Length", str(len(payload))); self.end_headers(); self.wfile.write(payload); return
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
        if parsed.path == "/api/owner-enrollment":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}; action = str(body.get("action") or "create").strip().lower()
                if action == "cancel":
                    return self.json_response(200, {"ok": True, "cancelled": cancel_owner_enrollment(body.get("enrollmentId"))})
                if action != "create":
                    raise ValueError("Unknown Owner enrollment action")
                principal = self.session_principal() or {}; created = create_owner_enrollment(principal.get("username") or "owner")
                preferred = "" if self.client_is_loopback() else normalized_host_header(self.headers.get("Host", ""))
                base_urls = owner_connect_urls("", preferred)
                direct_urls = owner_connect_urls(created["code"], preferred)
                options = []
                for index, base_url in enumerate(base_urls):
                    direct_url = direct_urls[index] if index < len(direct_urls) else base_url
                    options.append({"url": base_url, "directUrl": direct_url, "qrSvg": qr_svg_markup(direct_url)})
                primary = base_urls[0] if base_urls else ""
                return self.json_response(200, {"ok": True, **created, "ttlSeconds": OWNER_ENROLLMENT_TTL_SECONDS, "connectUrls": base_urls, "connectOptions": options, "primaryUrl": primary, "directUrl": direct_urls[0] if direct_urls else "", "qrSvg": options[0]["qrSvg"] if options else ""})
            except ValueError as exc:
                return self.json_response(409, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not create an Owner device connection code."})
        if parsed.path == "/api/owner-devices":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}; action = str(body.get("action") or "").strip().lower(); device_id = str(body.get("id") or "").strip()
                current_token = cookie_value(self.headers.get("Cookie", ""), REMOTE_COOKIE_NAME)
                if action == "rename":
                    rename_owner_device(device_id, body.get("name")); return self.json_response(200, {"ok": True, "devices": owner_device_rows(current_token), "serverTime": time.time()})
                if action == "revoke":
                    removed = revoke_owner_device(device_id); current_removed = current_token in removed
                    if current_removed:
                        self.send_response(200); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Set-Cookie", f"{REMOTE_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict")
                        payload=json.dumps({"ok": True, "revoked": len(removed), "currentRevoked": True}).encode("utf-8"); self.send_header("Content-Length", str(len(payload))); self.end_headers(); self.wfile.write(payload); return
                    return self.json_response(200, {"ok": True, "revoked": len(removed), "currentRevoked": False, "devices": owner_device_rows(current_token), "serverTime": time.time()})
                raise ValueError("Unknown Owner device action")
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
        if parsed.path == "/api/remote-access":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "Remote access can only be enabled or disabled from the local display."})
            try:
                body = self.read_json_body()
                enabled = body.get("enabled") if isinstance(body, dict) else None
                if not isinstance(enabled, bool):
                    raise ValueError("enabled must be true or false")
                set_remote_access_enabled(enabled)
                ips = local_ipv4_addresses() if enabled else []
                urls, display_urls = remote_management_urls(ACCESS_TOKEN) if enabled else ([], [])
                return self.json_response(200, {"ok": True, "enabled": enabled, "settingsUrls": urls, "displayUrls": display_urls})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not change remote access: {exc}"})
        if parsed.path == "/api/media/scan":
            if not self.require_display_authorized(parsed):
                return
            return self.handle_media_scan(parsed)
        if parsed.path == "/api/household":
            if not self.require_display_authorized(parsed):
                return
            try:
                body = self.read_json_body() or {}
                action = str(body.get("action") or "").strip().lower()
                if action in {"replace", "set-pin", "clear-pin"}:
                    if not self.owner_authorized():
                        return self.json_response(403, {"ok": False, "error": "Owner access is required for household setup."})
                    with HOUSEHOLD_LOCK:
                        current = normalize_household_store(load_json_path(HOUSEHOLD_PATH, {}), preserve_secret=True)
                        if action == "replace":
                            incoming = body.get("household") if isinstance(body.get("household"), dict) else {}
                            replacement = normalize_household_store(incoming, preserve_secret=False)
                            replacement["childLock"] = dict(current.get("childLock") or {"enabled": False})
                            saved = save_household(replacement)
                        elif action == "set-pin":
                            current.setdefault("childLock", {})["enabled"] = bool(body.get("enabled", True))
                            current["childLock"]["pinHash"] = pin_hash(body.get("pin"))
                            saved = save_household(current)
                        else:
                            current["childLock"] = {"enabled": False}
                            saved = save_household(current)
                    return self.json_response(200, {"ok": True, "household": household_public_payload(saved, include_admin=True)})
                if action in {"complete", "redeem"} and self.auth_rate_limited():
                    return self.json_response(429, {"ok": False, "error": "Too many failed PIN attempts. Try again shortly."})
                if action == "complete":
                    saved = household_complete(str(body.get("choreId") or ""), body.get("completed") is not False, str(body.get("pin") or ""))
                    return self.json_response(200, {"ok": True, "household": household_public_payload(saved)})
                if action == "redeem":
                    saved = household_redeem(str(body.get("rewardId") or ""), str(body.get("memberId") or ""), str(body.get("pin") or ""))
                    return self.json_response(200, {"ok": True, "household": household_public_payload(saved)})
                raise ValueError("Unknown household action")
            except PermissionError as exc:
                self.note_auth_failure()
                return self.json_response(403, {"ok": False, "error": str(exc), "pinRequired": True})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not update household: {exc}"})
        if parsed.path == "/api/integration-action":
            if not self.require_authorized(parsed):
                return
            try:
                body = self.read_json_body() or {}
                endpoint_id = requested_endpoint(parsed)
                block_id = str(body.get("block") or "")[:120]
                block = integration_block_for(endpoint_id, block_id)
                settings = (block or {}).get("config") or {}
                if plugin_slug(settings.get("plugin")) in TRUSTED_PRIVATE_PLUGINS and not self.owner_authorized():
                    return self.json_response(403, {"ok": False, "error": "Owner access is required for private-network integration actions."})
                result = integration_action(endpoint_id, block_id, str(body.get("action") or ""), body.get("payload") or {})
                return self.json_response(200, {"ok": True, "result": result})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": public_integration_error(exc)})
            except Exception as exc:
                return self.json_response(502, {"ok": False, "error": "Integration action failed: " + public_integration_error(exc)})
        if parsed.path == "/api/server-mode":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body() or {}
                enabled = body.get("serverOnly")
                if not isinstance(enabled, bool):
                    raise ValueError("serverOnly must be true or false")
                state = set_server_only_mode(enabled)
                return self.json_response(200, {"ok": True, **state})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not change the LibreDisplay server-only mode."})
        if parsed.path == "/api/display-mode":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "Display mode can only be changed from the local LibreDisplay screen."})
            try:
                body = self.read_json_body() or {}
                mode = str(body.get("mode") or "").strip().lower()
                if mode not in {"kiosk", "windowed"}:
                    raise ValueError("Display mode must be kiosk or windowed")
                atomic_write_json_file(DISPLAY_MODE_PATH, {"mode": mode, "requestedAt": int(time.time())})
                return self.json_response(200, {"ok": True, "mode": mode})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception:
                return self.json_response(500, {"ok": False, "error": "Could not change the local display mode."})
        if parsed.path == "/api/kiosk-performance":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "Only the managed local kiosk may submit physical performance."})
            if not self.require_display_authorized(parsed):
                return
            if len(lengths) != 1 or int(lengths[0]) > 256 * 1024:
                return self.json_response(400, {"ok": False, "error": "Invalid performance request size."})
            try:
                body = self.read_json_body()
                return self.json_response(200, record_physical_display_performance(requested_endpoint(parsed), body))
            except (ValueError, TypeError, OverflowError):
                return self.json_response(400, {"ok": False, "error": "Invalid physical performance sample."})
            except OSError:
                return self.json_response(503, {"ok": False, "error": "Physical performance record unavailable."})
        if parsed.path == "/api/kiosk-liveness":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "Only the local kiosk may report liveness."})
            if len(lengths) != 1 or int(lengths[0]) > 32:
                return self.json_response(400, {"ok": False, "error": "Invalid liveness request."})
            try:
                self.read_json_body()
                path = KIOSK_LIVENESS_PATH
                try:
                    age = time.time() - path.stat().st_mtime
                except OSError:
                    age = 60
                if age >= 5 or age < 0:
                    path.touch(mode=0o600, exist_ok=True)
                return self.json_response(200, {"ok": True})
            except (ValueError, OSError):
                return self.json_response(503, {"ok": False, "error": "Kiosk liveness unavailable."})
        if parsed.path == "/api/device-heartbeat":
            if not self.require_display_authorized(parsed):
                return
            endpoint_id = requested_endpoint(parsed)
            try:
                body = self.read_json_body()
                device_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str((body or {}).get("deviceId") or "").strip())[:80]
                if not device_id:
                    raise ValueError("deviceId is required")
                mode = str(body.get("mode") or "browser").strip()[:40]
                is_local = self.client_is_loopback()
                if mode == "local" and not is_local:
                    return self.json_response(403, {"ok": False, "error": "Only the local kiosk may report physical display state."})
                width = max(0, min(20000, int((body or {}).get("width") or 0)))
                height = max(0, min(20000, int((body or {}).get("height") or 0)))
                viewport_width = max(0, min(20000, int((body or {}).get("viewportWidth") or width)))
                viewport_height = max(0, min(20000, int((body or {}).get("viewportHeight") or height)))
                layout_width = max(0, min(20000, int((body or {}).get("layoutWidth") or viewport_width or width)))
                layout_height = max(0, min(20000, int((body or {}).get("layoutHeight") or viewport_height or height)))
                visual_viewport_width = max(0, min(20000, int((body or {}).get("visualViewportWidth") or viewport_width)))
                visual_viewport_height = max(0, min(20000, int((body or {}).get("visualViewportHeight") or viewport_height)))
                screen_width = max(0, min(20000, int((body or {}).get("screenWidth") or width)))
                screen_height = max(0, min(20000, int((body or {}).get("screenHeight") or height)))
                font_probe_width = _finite_float((body or {}).get("fontProbeWidth") or 0, 0.0, minimum=0.0, maximum=50000.0)
                font_probe_height = _finite_float((body or {}).get("fontProbeHeight") or 0, 0.0, minimum=0.0, maximum=5000.0)
                row = {
                    "endpoint": endpoint_id,
                    "deviceId": device_id,
                    "name": str((body or {}).get("name") or "").strip()[:80],
                    "width": layout_width,
                    "height": layout_height,
                    "layoutWidth": layout_width,
                    "layoutHeight": layout_height,
                    "viewportWidth": viewport_width,
                    "viewportHeight": viewport_height,
                    "visualViewportWidth": visual_viewport_width,
                    "visualViewportHeight": visual_viewport_height,
                    "visualViewportScale": _finite_float((body or {}).get("visualViewportScale") or 1, 1.0, minimum=0.25, maximum=8.0),
                    "screenWidth": screen_width,
                    "screenHeight": screen_height,
                    "dpr": _finite_float((body or {}).get("dpr") or 1, 1.0, minimum=0.25, maximum=8.0),
                    "fontProbeWidth": font_probe_width,
                    "fontProbeHeight": font_probe_height,
                    "fontName": str((body or {}).get("fontName") or "").strip()[:80],
                    "mode": mode,
                    "version": str((body or {}).get("version") or "").strip()[:40],
                    "configSavedAt": max(0, int((body or {}).get("configSavedAt") or 0)),
                    "userAgent": str((body or {}).get("userAgent") or "").strip()[:220],
                    "frontendPerformance": normalize_frontend_performance((body or {}).get("frontendPerformance")),
                    "providerCache": normalize_provider_cache_status((body or {}).get("providerCache")),
                    "displayPerformanceBenchmark": normalize_display_performance_benchmark((body or {}).get("displayPerformanceBenchmark")),
                    "layoutPreviewId": re.sub(r"[^A-Za-z0-9_-]+", "-", str((body or {}).get("layoutPreviewId") or "").strip())[:96],
                    "layoutRenderSnapshot": normalize_layout_render_snapshot((body or {}).get("layoutRenderSnapshot")),
                    "layoutFitMetrics": normalize_layout_fit_metrics((body or {}).get("layoutFitMetrics")) if str((body or {}).get("mode") or "") == "local" and self.client_is_loopback() else {},
                    "lastSeen": time.time(),
                }
                scene = (body or {}).get("liveScene")
                if row["mode"] == "local" and self.client_is_loopback() and isinstance(scene, dict):
                    asset = scene.get("background")
                    if not isinstance(asset, str) or len(asset) > 8192 or not asset.startswith(("https://", "/media?", "/media-mjpeg?")):
                        asset = ""
                    cards = scene.get("cards")
                    row["liveScene"] = {
                        "background": asset,
                        "cards": [{key: str(card.get(key) or "")[:128] for key in ("id", "quote", "show")}
                                  for card in cards[:32] if isinstance(card, dict)] if isinstance(cards, list) else [],
                    }
                identity = self.headers.get("Cookie", "") if not is_local else ""
                owner_key = hashlib.sha256(identity.encode("utf-8", "replace")).hexdigest()[:24]
                state_key = endpoint_id + ":" + device_id if is_local else endpoint_id + ":remote:" + owner_key + ":" + device_id
                with DEVICE_LOCK:
                    now = time.time()
                    for key, old in list(DEVICE_STATE.items()):
                        if now - float(old.get("lastSeen") or 0) > 7 * 86400:
                            DEVICE_STATE.pop(key, None)
                    if state_key not in DEVICE_STATE and len(DEVICE_STATE) >= MAX_DEVICE_ROWS:
                        removable = [(key, old) for key, old in DEVICE_STATE.items() if old.get("mode") != "local"]
                        if not removable:
                            return self.json_response(503, {"ok": False, "error": "Display device capacity reached"})
                        oldest = min(removable, key=lambda item: float(item[1].get("lastSeen") or 0))[0]
                        DEVICE_STATE.pop(oldest, None)
                    DEVICE_STATE[state_key] = row
                if is_local and bool(body.get("connectivityRecovered")):
                    broker_release_transient_backoff()
                pending_command = None
                observed_saved_at = int(row.get("configSavedAt") or 0)
                if row["mode"] == "local" and self.client_is_loopback():
                    previous_kiosk = self.device_persisted_kiosk()
                    previous_benchmark = normalize_display_performance_benchmark(previous_kiosk.get("displayPerformanceBenchmark")) if isinstance(previous_kiosk, dict) else {}
                    benchmark = row["displayPerformanceBenchmark"] or previous_benchmark
                    durable_result = bool(benchmark and benchmark.get("state") in {"complete", "error"} and (benchmark.get("requestId"), benchmark.get("state")) != (previous_benchmark.get("requestId"), previous_benchmark.get("state")))
                    if row["displayPerformanceBenchmark"] and row["version"] != APP_VERSION:
                        acknowledge_device_command(endpoint_id, row["displayPerformanceBenchmark"])
                    pending_command = take_device_command(endpoint_id, observed_saved_at) or take_layout_preview(endpoint_id, observed_saved_at)
                    atomic_write_json_file(KIOSK_HEARTBEAT_PATH, {
                        "lastSeen": row["lastSeen"],
                        "endpoint": endpoint_id,
                        "deviceId": row["deviceId"],
                        "name": row["name"],
                        "mode": "local",
                        "width": row["width"],
                        "height": row["height"],
                        "layoutWidth": row["layoutWidth"],
                        "layoutHeight": row["layoutHeight"],
                        "viewportWidth": row["viewportWidth"],
                        "viewportHeight": row["viewportHeight"],
                        "visualViewportWidth": row["visualViewportWidth"],
                        "visualViewportHeight": row["visualViewportHeight"],
                        "visualViewportScale": row["visualViewportScale"],
                        "screenWidth": row["screenWidth"],
                        "screenHeight": row["screenHeight"],
                        "dpr": row["dpr"],
                        "fontProbeWidth": row["fontProbeWidth"],
                        "fontProbeHeight": row["fontProbeHeight"],
                        "fontName": row["fontName"],
                        "version": row["version"],
                        "configSavedAt": row["configSavedAt"],
                        "userAgent": row["userAgent"],
                        "frontendPerformance": row["frontendPerformance"],
                        "providerCache": row["providerCache"],
                        "displayPerformanceBenchmark": benchmark,
                        "layoutPreviewId": row["layoutPreviewId"],
                        "layoutRenderSnapshot": row["layoutRenderSnapshot"],
                        "layoutFitMetrics": row["layoutFitMetrics"],
                    }, durable=durable_result)
                response_payload = {"ok": True}
                if pending_command:
                    response_payload["pendingCommand"] = pending_command
                return self.json_response(200, response_payload)
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not record display heartbeat: {exc}"})
        if parsed.path == "/api/devices":
            if not self.require_authorized(parsed):
                return
            try:
                body = self.read_json_body()
                action = str((body or {}).get("action") or "").strip().lower()
                endpoint_id = endpoint_slug((body or {}).get("endpoint") or "")
                if not endpoint_by_id(endpoint_id):
                    raise ValueError("Unknown display endpoint")
                if not principal_allows_endpoint(self.session_principal(), endpoint_id, write=True):
                    return self.json_response(403, {"ok": False, "error": "Editor access to this endpoint is required."})
                if action not in {"refresh", "reload", "heartbeat", "apply-config", "preview-layout", "clear-layout-preview", "performance-benchmark"}:
                    raise ValueError("Unknown device action")
                event_payload = {"requestedAt": int(time.time())}
                if action == "heartbeat":
                    event_payload["geometry"] = (body or {}).get("geometry") is not False
                target_saved_at = max(0, int((body or {}).get("targetSavedAt") or 0))
                if target_saved_at:
                    event_payload["targetSavedAt"] = target_saved_at
                if action in {"preview-layout", "clear-layout-preview"}:
                    if not self.client_is_loopback():
                        return self.json_response(403, {"ok": False, "error": "Physical draft commands are local-only; save the remote layout to publish changes."})
                    preview_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str((body or {}).get("previewId") or "").strip())[:96]
                    if not preview_id:
                        raise ValueError("previewId is required")
                    event_payload["previewId"] = preview_id
                    event_payload["previewRevision"] = max(0, min(1000000000, int((body or {}).get("previewRevision") or 0)))
                    if action == "preview-layout":
                        raw_preview = (body or {}).get("layoutPreview")
                        if not isinstance(raw_preview, dict):
                            raise ValueError("layoutPreview is required")
                        allowed_preview_keys = {"layoutMode", "layoutBlocks", "layoutContentScale", "layoutElementStyle", "layoutPartStyle", "currentWeatherLayout", "currentWeatherPartLayout", "customBlocks", "layoutGridPx", "layoutSnap"}
                        layout_preview = {key: raw_preview[key] for key in allowed_preview_keys if key in raw_preview}
                        if len(json.dumps(layout_preview, ensure_ascii=False, separators=(",", ":")).encode("utf-8")) > 768 * 1024:
                            raise ValueError("Arrange preview is too large")
                        event_payload["layoutPreview"] = layout_preview
                        base_saved_at = max(0, int((body or {}).get("baseSavedAt") or 0))
                        if base_saved_at:
                            current = load_endpoint_config_resilient(endpoint_id) or {}
                            if int(current.get("_savedAt") or 0) > base_saved_at:
                                return self.json_response(409, {"ok": False, "error": "The display configuration was saved after this preview began."})
                            event_payload["baseSavedAt"] = base_saved_at
                    queue_layout_preview(endpoint_id, action, event_payload)
                if action == "performance-benchmark":
                    if not self.owner_authorized():
                        return self.json_response(403, {"ok": False, "error": "Owner access is required to run a display performance benchmark."})
                    physical = physical_display_performance(endpoint_id)
                    if not physical.get("present"):
                        return self.json_response(409, {"ok": False, "error": "The managed physical display is not reporting. No benchmark was started."})
                    existing = pending_device_command(endpoint_id)
                    if existing and existing.get("action") == "performance-benchmark" and existing.get("requestId") != (body or {}).get("requestId"):
                        return self.json_response(409, {"ok": False, "error": "A physical display test is already queued or running."})
                    request_id = re.sub(r"[^A-Za-z0-9_-]+", "-", str((body or {}).get("requestId") or "").strip())[:96]
                    if not request_id:
                        request_id = "bench-" + secrets.token_hex(8)
                    event_payload["requestId"] = request_id
                if action == "apply-config":
                    with DEVICE_COMMAND_LOCK:
                        DEVICE_LAYOUT_PREVIEWS.pop(endpoint_id, None)
                if action in {"reload", "refresh", "apply-config", "performance-benchmark"}:
                    queue_device_command(endpoint_id, action, event_payload)
                publish_event(endpoint_id, action, event_payload)
                return self.json_response(200, {"ok": True, "endpoint": endpoint_id, "action": action, **({"requestId": event_payload["requestId"]} if action == "performance-benchmark" else {})})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
        if parsed.path == "/api/scenes":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body()
                scenes = normalize_scene_store(body.get("scenes") if isinstance(body, dict) and "scenes" in body else body)
                atomic_write_json_file(SCENES_PATH, scenes)
                apply_scene_schedules(force=True)
                return self.json_response(200, {"ok": True, "saved": True, "scenes": scenes})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not save scenes: {exc}"})
        if parsed.path == "/api/config" and not self.require_authorized(parsed):
            return
        if parsed.path in ("/api/profiles", "/api/cache-clear", "/api/access-rotate") and not self.require_owner():
            return
        if parsed.path == "/api/access-rotate":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "The remote access key can only be rotated from the local dashboard display."})
            token, display_token = rotate_access_tokens()
            urls, display_urls = remote_management_urls(token)
            return self.json_response(200, {"ok": True, "settingsUrls": urls, "displayUrls": display_urls})
        if parsed.path == "/api/config":
            try:
                body = self.read_json_body()
                config = body.get("config") if isinstance(body, dict) and "config" in body else body
                if not isinstance(config, dict):
                    raise ValueError("Config must be a JSON object")
                endpoint_id = requested_endpoint(parsed)
                if not endpoint_id:
                    raise ValueError("Unknown display endpoint")
                if not self.owner_authorized():
                    previous = load_endpoint_config_resilient(endpoint_id) or {}
                    if (config.get("mediaFolders") or []) != (previous.get("mediaFolders") or []):
                        return self.json_response(403, {"ok": False, "error": "Only an Owner may change local media folders."})
                    previous_files = local_calendar_sources(previous)
                    for target in local_calendar_sources(config) - previous_files:
                        filename = target.removeprefix("/calendar-files/")
                        if filename != Path(filename).name or not filename.startswith(endpoint_calendar_prefix(endpoint_id)):
                            return self.json_response(403, {"ok": False, "error": "A locally imported calendar must belong to this display."})
                    previous_private = private_integration_settings(previous)
                    retained = {(row[0], row[1]): row[2] for row in map(json.loads, previous_private)}
                    if private_integration_settings(config, retained) != previous_private:
                        return self.json_response(403, {"ok": False, "error": "Only an Owner may add, remove or change private-network integration settings."})
                self.atomic_write_json(endpoint_config_path(endpoint_id), config, endpoint_backup_path(endpoint_id))
                with DEVICE_COMMAND_LOCK:
                    DEVICE_LAYOUT_PREVIEWS.pop(endpoint_id, None)
                publish_event(endpoint_id, "config", {"savedAt": config.get("_savedAt", 0)})
                return self.json_response(200, {"ok": True, "saved": True, "endpoint": endpoint_id, "savedAt": config.get("_savedAt", 0)})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not save config: {exc}"})
        if parsed.path == "/api/profiles":
            try:
                body = self.read_json_body()
                profiles = body.get("profiles") if isinstance(body, dict) and "profiles" in body else body
                if not isinstance(profiles, dict):
                    raise ValueError("Profiles must be a JSON object")
                self.atomic_write_json(PROFILES_PATH, profiles)
                return self.json_response(200, {"ok": True, "saved": True})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not save profiles: {exc}"})
        if parsed.path == "/api/endpoints":
            if not self.require_owner():
                return
            try:
                body = self.read_json_body()
                action = str((body or {}).get("action") or "").strip().lower()
                endpoint_id = endpoint_slug((body or {}).get("id") or "")
                global ENDPOINTS, DISPLAY_TOKEN
                with ENDPOINT_LOCK:
                    items = [dict(x) for x in ENDPOINTS]
                    if action == "create":
                        name = str((body or {}).get("name") or "New display").strip()[:80] or "New display"
                        base = endpoint_slug((body or {}).get("id") or name)
                        candidate = base
                        n = 2
                        used = {x["id"] for x in items}
                        while candidate in used:
                            candidate = f"{base}-{n}"[:48]
                            n += 1
                        source_id = endpoint_slug((body or {}).get("copyFrom") or "")
                        source_exists = any(x["id"] == source_id for x in items)
                        items.append({"id": candidate, "name": name, "displayToken": secrets.token_urlsafe(32)})
                        ENDPOINTS = items
                        save_endpoint_registry(items)
                        if source_id and source_exists:
                            source_path = endpoint_config_path(source_id)
                            if source_path.exists():
                                shutil.copy2(source_path, endpoint_config_path(candidate))
                        return self.json_response(200, {"ok": True, "endpoint": candidate})
                    if action == "rename":
                        name = str((body or {}).get("name") or "").strip()[:80]
                        if not endpoint_id or not name:
                            raise ValueError("Display id and name are required")
                        found = False
                        for row in items:
                            if row["id"] == endpoint_id:
                                row["name"] = name
                                found = True
                        if not found:
                            raise ValueError("Unknown display endpoint")
                        ENDPOINTS = items
                        save_endpoint_registry(items)
                        return self.json_response(200, {"ok": True})
                    if action == "rotate":
                        found = False
                        new_token = secrets.token_urlsafe(32)
                        for row in items:
                            if row["id"] == endpoint_id:
                                row["displayToken"] = new_token
                                found = True
                        if not found:
                            raise ValueError("Unknown display endpoint")
                        ENDPOINTS = items
                        save_endpoint_registry(items)
                        if endpoint_id == "main":
                            DISPLAY_TOKEN = new_token
                            atomic_write_json_file(ACCESS_PATH, {"token": ACCESS_TOKEN, "displayToken": DISPLAY_TOKEN})
                        publish_event(endpoint_id, "reauth", {"reason": "display-link-rotated"})
                        return self.json_response(200, {"ok": True})
                    if action == "delete":
                        if endpoint_id == "main":
                            raise ValueError("The main display cannot be deleted")
                        if not any(x["id"] == endpoint_id for x in items):
                            raise ValueError("Unknown display endpoint")
                        items = [x for x in items if x["id"] != endpoint_id]
                        ENDPOINTS = items
                        save_endpoint_registry(items)
                        endpoint_config_path(endpoint_id).unlink(missing_ok=True)
                        endpoint_backup_path(endpoint_id).unlink(missing_ok=True)
                        return self.json_response(200, {"ok": True})
                raise ValueError("Unknown endpoint action")
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not update displays: {exc}"})
        if parsed.path == "/api/calendar-file":
            if not self.require_authorized(parsed):
                return
            try:
                body = self.read_json_body()
                name = str((body or {}).get("name") or "calendar.ics").strip()[:120]
                content = str((body or {}).get("content") or "")
                if len(content.encode("utf-8")) > 1500000:
                    raise ValueError("Calendar file is too large (1.5 MB maximum)")
                if "BEGIN:VCALENDAR" not in content[:4096].upper():
                    raise ValueError("That file does not look like an iCalendar (.ics) file")
                stem = re.sub(r"[^A-Za-z0-9._-]+", "-", Path(name).stem).strip(".-")[:60] or "calendar"
                filename = f"{endpoint_calendar_prefix(requested_endpoint(parsed))}{stem}-{secrets.token_hex(8)}.ics"
                target = CALENDAR_FILES_DIR / filename
                encoded = content.encode("utf-8")
                with CALENDAR_UPLOAD_LOCK:
                    files = [item for item in CALENDAR_FILES_DIR.glob("*.ics") if item.is_file()]
                    total = sum(item.stat().st_size for item in files)
                    if len(files) >= MAX_CALENDAR_STORAGE_FILES or total + len(encoded) > MAX_CALENDAR_STORAGE_BYTES:
                        return self.json_response(413, {"ok": False, "error": "Imported calendar storage is full. Ask an Owner to review older imported files."})
                    with target.open("xb") as fh:
                        fh.write(encoded)
                    os.chmod(target, 0o600)
                return self.json_response(200, {"ok": True, "url": f"/calendar-files/{filename}", "name": name})
            except ValueError as exc:
                return self.json_response(400, {"ok": False, "error": str(exc)})
            except Exception as exc:
                return self.json_response(500, {"ok": False, "error": f"Could not import calendar file: {exc}"})
        if parsed.path == "/api/cache-clear":
            removed = 0
            try:
                for root in (CACHE_DIR, BROKER_DIR):
                    for p in root.glob("*"):
                        if p.is_file():
                            p.unlink(missing_ok=True)
                            removed += 1
                with BROKER_LOCK:
                    BROKER_STATUS.clear()
            except Exception:
                pass
            return self.json_response(200, {"ok": True, "removed": removed})
        self.json_response(404, {"ok": False, "error": "Not found"})

    def do_GET(self):
        parsed = urlparse(self.path)
        if not self.request_host_allowed():
            return self.json_response(421, {"ok": False, "error": "Unrecognized Host header"})
        if self.proxy_headers_present():
            return self.json_response(403, {"ok": False, "error": "Proxy-forwarded requests are not enabled by the built-in server"})
        if parsed.path in ("/connect", "/connect/"):
            if not self.client_network_allowed() or not remote_access_enabled():
                return self.text_response(403, "Owner device connection is available only while Remote Access is enabled on the trusted LAN/private VPN.")
            principal = self.session_principal()
            if principal and str(principal.get("role") or "").lower() == "owner":
                self.send_response(302); self.send_header("Location", "/settings"); self.end_headers(); return
            code = str(parse_qs(parsed.query).get("code", [""])[0] or "")
            return self.bytes_response(200, owner_connect_page(code, create_owner_account=container_first_owner_account_pending()), "text/html; charset=utf-8", {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
        if parsed.path in ("/login", "/login/"):
            if not self.client_network_allowed():
                return self.text_response(403, "Login is limited to trusted LAN/private VPN clients.")
            if container_first_owner_account_pending():
                self.send_response(302); self.send_header("Location", "/connect"); self.end_headers(); return
            principal = self.session_principal()
            if principal:
                allowed = endpoint_items() if str(principal.get("role") or "").lower() == "owner" else [e for e in endpoint_items() if principal_allows_endpoint(principal, e["id"], write=False)]
                first = (allowed[0]["id"] if allowed else "main")
                self.send_response(302)
                self.send_header("Location", f"/dashboard.html?display=1&endpoint={quote(first)}" if str(principal.get("role") or "").lower() == "viewer" else f"/settings?endpoint={quote(first)}")
                self.end_headers()
                return
            page = b"""<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>LibreDisplay Sign In</title><style>body{margin:0;background:#0c0f0d;color:#eef2ef;font:16px system-ui;display:grid;place-items:center;min-height:100vh}.card{width:min(420px,calc(100vw - 40px));background:#161a17;border:1px solid #303832;border-radius:18px;padding:28px;box-shadow:0 20px 70px #0008}h1{margin:0 0 4px}p{color:#aab5ad}label{display:block;margin:16px 0 6px}input{box-sizing:border-box;width:100%;padding:12px 14px;border-radius:10px;border:1px solid #3a443d;background:#0f1310;color:#fff}button{margin-top:18px;width:100%;padding:12px;border:0;border-radius:10px;background:#3fb950;color:#061006;font-weight:800;cursor:pointer}.err{min-height:22px;color:#ff8b8b;margin-top:12px}</style></head><body><form class='card' id='f'><h1>LibreDisplay</h1><p>Sign in to an Owner, Editor, or Viewer account. No default credentials are provided. For a new installation, use the one-time code in your application logs at <a href='/connect' style='color:#8bdfaf'>Connect Owner Device</a> first.</p><label for='u'>Username</label><input id='u' autocomplete='username' required><label for='p'>Password</label><input id='p' type='password' autocomplete='current-password' required><button type='submit'>Sign in</button><div class='err' id='e' role='status' aria-live='polite'></div></form><script src='/js/access.js' defer></script></body></html>"""
            return self.bytes_response(200, page, "text/html; charset=utf-8", {"Cache-Control": "no-store"})
        if parsed.path == "/healthz":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False})
            return self.json_response(200, {"ok": True, "version": APP_VERSION})
        if parsed.path == "/pair":
            if not LEGACY_PAIRING_ENABLED:
                return self.text_response(403, "Reusable Owner pairing links are disabled. Open /connect and use a new one-time Owner device code.")
            if not self.client_network_allowed():
                return self.text_response(403, "Remote management is limited to private/LAN/VPN clients by default.")
            token = self.pairing_token(parsed)
            if self.auth_rate_limited():
                return self.text_response(429, "Too many failed remote access attempts. Try again shortly.")
            if not token or not token.isascii() or not secrets.compare_digest(token, ACCESS_TOKEN):
                self.note_auth_failure()
                return self.text_response(403, "Invalid or expired legacy pairing link")
            session_token = create_remote_session(session_seconds=OWNER_DEVICE_SESSION_SECONDS, device_id=secrets.token_urlsafe(12), device_name="Legacy paired Owner browser", source="legacy-pair", user_agent=self.headers.get("User-Agent", ""))
            self.send_response(302)
            secure = "; Secure" if str(self.headers.get("X-Forwarded-Proto", "")).lower() == "https" else ""
            self.send_header("Set-Cookie", f"{REMOTE_COOKIE_NAME}={session_token}; Path=/; Max-Age={OWNER_DEVICE_SESSION_SECONDS}; HttpOnly; SameSite=Strict{secure}")
            self.send_header("Location", "/settings")
            self.end_headers()
            return
        if parsed.path == "/display" or parsed.path.startswith("/display/"):
            if not self.client_network_allowed():
                return self.text_response(403, "Display access is limited to private/LAN/VPN clients by default.")
            endpoint_id = "main" if parsed.path == "/display" else endpoint_slug(parsed.path.split("/", 2)[2])
            endpoint = endpoint_by_id(endpoint_id)
            if not endpoint:
                return self.text_response(404, "Unknown display endpoint")
            token = self.pairing_token(parsed)
            if self.auth_rate_limited():
                return self.text_response(429, "Too many failed access attempts. Try again shortly.")
            if not token or not token.isascii() or not secrets.compare_digest(token, endpoint["displayToken"]):
                self.note_auth_failure()
                return self.text_response(403, "Invalid or expired display link")
            display_session = create_display_session(endpoint_id)
            self.send_response(302)
            self.send_header("Set-Cookie", f"{DISPLAY_COOKIE_NAME}={display_session}; Path=/; Max-Age={max(3600, DISPLAY_COOKIE_MAX_AGE)}; HttpOnly; SameSite=Strict")
            self.send_header("Location", f"/dashboard.html?display=1&endpoint={quote(endpoint_id)}")
            self.end_headers()
            return
        if parsed.path in ("/", "/dashboard.html") and not self.display_authorized(parsed):
            if container_first_owner_account_pending() and self.client_network_allowed():
                self.send_response(302); self.send_header("Location", "/connect"); self.end_headers(); return
            return self.json_response(403, {"ok": False, "error": "A paired admin session or read-only display link is required."})
        if parsed.path == "/":
            self.send_response(302)
            self.send_header("Location", "/dashboard.html?endpoint=main")
            self.end_headers()
            return
        if parsed.path in ("/settings", "/settings/"):
            if container_first_owner_account_pending() and self.client_network_allowed():
                self.send_response(302); self.send_header("Location", "/connect"); self.end_headers(); return
            if not self.require_authorized(parsed):
                return
            settings_flag = "openSettings" if self.client_is_loopback() else "settings"
            self.send_response(302)
            self.send_header("Location", f"/dashboard.html?{settings_flag}=1&endpoint={quote(requested_endpoint(parsed) or 'main')}")
            self.end_headers()
            return
        if parsed.path == "/api/server-mode":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, **server_mode_state()})
        if parsed.path == "/api/owner-devices":
            if not self.require_owner():
                return
            current = cookie_value(self.headers.get("Cookie", ""), REMOTE_COOKIE_NAME)
            return self.json_response(200, {"ok": True, "devices": owner_device_rows(current), "localDisplay": {"id": "local-display", "name": "Local LibreDisplay", "current": self.client_is_loopback()}, "connectUrls": owner_connect_urls() if remote_access_enabled() else [], "remoteEnabled": remote_access_enabled(), "serverTime": time.time()})
        if parsed.path == "/api/remote-info":
            if not self.client_is_loopback():
                return self.json_response(403, {"ok": False, "error": "Remote-info is available only from the local display."})
            enabled = remote_access_enabled()
            ips = local_ipv4_addresses() if enabled else []
            urls, display_urls = remote_management_urls(ACCESS_TOKEN) if enabled else ([], [])
            reconnect_urls = [f"http://{host}:{PORT}/login" for host in remote_link_hosts()] if enabled else []
            return self.json_response(200, {
                "ok": True,
                "hostname": socket.gethostname(),
                "port": PORT,
                "addresses": ips,
                "settingsUrls": urls,
                "connectUrls": owner_connect_urls() if enabled else [],
                "reconnectUrls": reconnect_urls,
                "displayUrls": display_urls,
                "accessConfigured": True,
                "remoteEnabled": enabled,
            })
        if parsed.path == "/api/session-info":
            if not self.require_display_authorized(parsed):
                return
            principal = self.session_principal()
            return self.json_response(200, {
                "ok": True,
                "local": self.client_is_loopback(),
                "admin": self.authorized(parsed),
                "display": self.display_authorized(parsed) and not self.authorized(parsed),
                "endpoint": requested_endpoint(parsed) or "main",
                "username": (principal or {}).get("username", ""),
                "role": (principal or {}).get("role", "display" if self.display_authorized(parsed) else ""),
                "endpoints": (principal or {}).get("endpoints", []),
            })
        if parsed.path == "/api/events":
            return self.handle_events(parsed)
        if parsed.path == "/api/integrations":
            if not self.require_display_authorized(parsed):
                return
            return self.json_response(200, {"ok": True, "integrations": plugin_manifests()})
        if parsed.path.startswith("/windmaps/"):
            return local_windmaps.serve(self, parsed)
        if parsed.path == "/api/update-status":
            if not self.require_authorized(parsed):
                return
            query = parse_qs(parsed.query)
            force = str((query.get("force") or [""])[0]).lower() in {"1", "true", "yes"}
            if force and not self.owner_authorized():
                force = False
            status = dict(github_update_status(force=force))
            if self.owner_authorized():
                status["remoteArrangeWarning"] = remote_arrange_warning()
            return self.json_response(200, status)
        if parsed.path == "/api/update-run-status":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, **update_run_status()})
        if parsed.path == "/api/release-rollbacks":
            if not self.require_owner():
                return
            return self.json_response(200, release_rollback_payload())
        if parsed.path == "/api/release-rollback-run-status":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, **rollback_run_status()})
        if parsed.path == "/api/restore-points":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, "points": list_restore_points()})
        if parsed.path == "/api/runtime-capabilities":
            if not self.require_display_authorized(parsed):
                return
            return self.json_response(200, runtime_capabilities_payload())
        if parsed.path == "/api/kiosk-performance":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, **physical_display_performance(requested_endpoint(parsed))})
        if parsed.path == "/api/system-health":
            if not self.require_owner():
                return
            return self.json_response(200, system_health_payload(requested_endpoint(parsed)))
        if parsed.path == "/api/integration-status":
            if not self.require_display_authorized(parsed):
                return
            endpoint_id = requested_endpoint(parsed) or "main"
            return self.json_response(200, {"ok": True, "integrations": integration_status_rows(endpoint_id)})
        if parsed.path == "/api/household":
            if not self.require_display_authorized(parsed):
                return
            return self.json_response(200, {"ok": True, "household": household_public_payload(include_admin=self.owner_authorized())})
        if parsed.path == "/api/calendar-source":
            return self.handle_calendar_source(parsed)
        if parsed.path == "/api/block-source":
            return self.handle_block_source(parsed)
        if parsed.path == "/api/integration-data":
            return self.handle_integration_data(parsed)
        if parsed.path == "/api/integration-media":
            return self.handle_integration_media(parsed)
        if parsed.path.startswith("/plugins/"):
            if not self.require_display_authorized(parsed):
                return
            return self.handle_plugin_asset(parsed)
        if parsed.path == "/api/users":
            if not self.require_owner():
                return
            return self.json_response(200, {"ok": True, "users": public_users()})
        if parsed.path == "/api/physical-screen":
            if not self.require_owner():
                return
            endpoint = requested_endpoint(parsed) or 'main'
            requested_device = str(self.headers.get('X-LibreDisplay-Capture-Device') or '')
            if not requested_device or len(requested_device)>160:
                return self.json_response(400, {'ok': False, 'error': 'A physical kiosk device identity is required'})
            def matching_kiosk():
                row = load_json_path(KIOSK_HEARTBEAT_PATH, {})
                if not isinstance(row, dict):
                    return False
                if (str(row.get('mode') or '') != 'local' or
                        endpoint_slug(row.get('endpoint') or 'main') != endpoint or
                        str(row.get('deviceId') or '') != requested_device or
                        not 0 <= time.time() - float(row.get('lastSeen') or 0) < 75):
                    return False
                with DEVICE_LOCK:
                    others = [r for r in DEVICE_STATE.values()
                              if str(r.get('mode') or '') == 'local'
                              and str(r.get('endpoint') or '') == endpoint
                              and str(r.get('deviceId') or '') != requested_device
                              and time.time() - float(r.get('lastSeen') or 0) < 75]
                return not others
            if not matching_kiosk():
                return self.json_response(503, {'ok': False, 'error': 'Physical Pi capture identity is unavailable or ambiguous'})
            def capture_state(kiosk):
                snap = kiosk.get('layoutRenderSnapshot') or {}
                return (kiosk.get('deviceId'), kiosk.get('endpoint'), kiosk.get('configSavedAt'),
                        snap.get('previewId'), snap.get('revision'), snap.get('width'), snap.get('height'),
                        kiosk.get('dpr'), (kiosk.get('layoutFitMetrics') or {}).get('previewSettled'))
            state = capture_state(load_json_path(KIOSK_HEARTBEAT_PATH, {}))
            try:
                screenshot = capture_physical_screen_png(repr(state),
                    force_fresh=self.headers.get('X-LibreDisplay-Capture-Fresh') == '1')
            except (OSError, RuntimeError, subprocess.TimeoutExpired) as error:
                return self.json_response(503, {'ok': False, 'error': str(error)[:180]})
            if not matching_kiosk():
                return self.json_response(503, {'ok': False, 'error': 'Target physical kiosk changed during capture'})
            geometry_row = load_json_path(KIOSK_HEARTBEAT_PATH, {})
            if capture_state(geometry_row) != state or state[0] != requested_device or state[1] != endpoint:
                return self.json_response(409, {'ok': False, 'error': 'Pi layout changed during capture. Retrying.'})
            geometry = geometry_row.get('layoutRenderSnapshot') if isinstance(geometry_row, dict) else {}
            geometry = geometry if isinstance(geometry, dict) else {}
            return self.bytes_response(200, screenshot, 'image/png',
                {'Cache-Control': 'no-store, private',
                 'X-LibreDisplay-Device-Id': requested_device,
                 'X-LibreDisplay-Endpoint': endpoint,
                 'X-LibreDisplay-Preview-Id': str(geometry.get('previewId') or ''),
                 'X-LibreDisplay-Preview-Settled': '1' if state[-1] else '0',
                 'X-LibreDisplay-Geometry-At': str(int(geometry.get('capturedAt') or 0)),
                 'X-LibreDisplay-Geometry-Revision': str(int(geometry.get('revision') or 0)),
                 'X-LibreDisplay-Config-Saved-At': str(int(geometry_row.get('configSavedAt') or 0))})
        if parsed.path == "/api/devices":
            if not self.require_authorized(parsed):
                return
            principal = self.session_principal()
            rows = [x for x in self.device_payload(include_scene=self.owner_authorized(), view=parse_qs(parsed.query).get("view", [""])[0]) if principal_allows_endpoint(principal, x.get("endpoint") or "main", write=False)]
            return self.json_response(200, {"ok": True, "devices": rows})
        if parsed.path == "/api/broker/status":
            if not self.require_owner():
                return
            with BROKER_LOCK:
                rows = [dict({"key": key}, **value) for key, value in BROKER_STATUS.items()]
            return self.json_response(200, {"ok": True, "sources": rows[-200:]})
        if parsed.path == "/api/broker":
            return self.handle_broker(parsed)
        if parsed.path == "/api/scenes":
            if not self.require_owner():
                return
            scenes = normalize_scene_store(load_json_path(SCENES_PATH, {}))
            chosen, _ = choose_scene_profiles()
            return self.json_response(200, {"ok": True, "scenes": scenes, "active": chosen})
        if parsed.path in ("/api/profiles", "/api/storage-status", "/api/cache-status", "/api/media/roots", "/api/media/browse") and not self.require_owner():
            return
        if parsed.path in ("/api/config", "/api/qr", "/media", "/media-mjpeg", "/proxy", "/gphotos-page") and not self.require_display_authorized(parsed):
            return
        if parsed.path == "/api/endpoints":
            if not self.require_authorized(parsed):
                return
            principal = self.session_principal()
            owner = bool(principal and principal.get("role") == "owner")
            host = self.headers.get("Host", f"127.0.0.1:{PORT}")
            if self.client_is_loopback() and remote_access_enabled():
                addresses = local_ipv4_addresses()
                if addresses:
                    host = f"{addresses[0]}:{PORT}"
            rows = []
            for e in endpoint_items():
                if not principal_allows_endpoint(principal, e["id"], write=False):
                    continue
                rows.append({"id": e["id"], "name": e["name"], "displayPath": (f"/display/{e['id']}?access={e['displayToken']}" if owner else ""), "displayUrl": (f"http://{host}/display/{e['id']}?access={e['displayToken']}" if owner else ""), "configured": endpoint_config_path(e["id"]).exists()})
            return self.json_response(200, {"ok": True, "endpoints": rows, "current": requested_endpoint(parsed) or (rows[0]["id"] if rows else "main"), "remoteEnabled": remote_access_enabled(), "role": (principal or {}).get("role", "")})
        if parsed.path.startswith("/calendar-files/"):
            if not self.require_display_authorized(parsed):
                return
            filename = Path(parsed.path.split("/calendar-files/", 1)[1]).name
            target = (CALENDAR_FILES_DIR / filename).resolve()
            if not filename.lower().endswith(".ics") or target.parent != CALENDAR_FILES_DIR.resolve() or not target.is_file():
                return self.text_response(404, "Calendar file not found")
            if not self.calendar_file_allowed_for_display(filename, parsed):
                return self.text_response(403, "Calendar file is not assigned to this display")
            data = target.read_bytes()
            if len(data) > 1500000:
                return self.text_response(413, "Calendar file is too large")
            return self.bytes_response(200, data, "text/calendar; charset=utf-8", {"Cache-Control": "no-store"})
        if parsed.path == "/api/media/roots":
            return self.json_response(200, {"ok": True, "roots": self.media_roots_payload()})
        if parsed.path == "/api/media/browse":
            return self.handle_media_browse(parsed)
        if parsed.path == "/api/qr":
            return self.handle_qr(parsed)
        if parsed.path == "/media":
            return self.handle_media_file(parsed)
        if parsed.path == "/media-mjpeg":
            return self.handle_media_mjpeg(parsed)
        if parsed.path == "/api/config":
            endpoint_id = requested_endpoint(parsed)
            if not endpoint_id:
                return self.json_response(404, {"ok": False, "error": "Unknown display endpoint"})
            config = load_endpoint_config_resilient(endpoint_id)
            outgoing = config if isinstance(config, dict) else None
            if outgoing is not None and not self.owner_authorized():
                editable = self.authorized(parsed)
                outgoing = json.loads(json.dumps(outgoing))
                for calendar in outgoing.get("calendars") or [] if not editable else []:
                    if isinstance(calendar, dict):
                        calendar["configured"] = bool(calendar.get("url"))
                        calendar["url"] = ""
                for block in outgoing.get("customBlocks") or []:
                    if not isinstance(block, dict) or not isinstance(block.get("config"), dict):
                        continue
                    if block.get("type") == "integration" and (not editable or plugin_slug(block["config"].get("plugin")) in TRUSTED_PRIVATE_PLUGINS):
                        block["config"]["settings"] = {}
                    if not editable and block.get("type") in {"rss", "json"}:
                        block["config"]["url"] = ""
            return self.json_response(200, {"ok": True, "endpoint": endpoint_id, "exists": isinstance(config, dict), "config": outgoing, "savedAt": (config or {}).get("_savedAt", 0) if isinstance(config, dict) else 0})
        if parsed.path == "/api/profiles":
            profiles = self.load_json_file(PROFILES_PATH)
            return self.json_response(200, {"ok": True, "exists": isinstance(profiles, dict), "profiles": profiles if isinstance(profiles, dict) else None})
        if parsed.path == "/api/storage-status":
            return self.json_response(200, {
                "ok": True,
                "configExists": endpoint_config_path(requested_endpoint(parsed) or "main").exists(),
                "profilesExists": PROFILES_PATH.exists(),
                "configFile": endpoint_config_path(requested_endpoint(parsed) or "main").name,
                "profilesFile": PROFILES_PATH.name,
                "cacheDir": CACHE_DIR.name,
                "dataDir": str(DATA_ROOT),
                "mediaRoots": self.media_roots_payload(),
            })
        if parsed.path == "/api/cache-status":
            files = list(CACHE_DIR.glob("*.bin"))
            broker_files = list(BROKER_DIR.glob("*.bin"))
            return self.json_response(200, {
                "ok": True,
                "items": len(files) + len(broker_files),
                "bytes": sum(p.stat().st_size for p in files + broker_files if p.exists()),
                "maxBytes": CACHE_MAX_BYTES,
                "brokerSources": len(broker_files),
            })
        if parsed.path == "/proxy":
            return self.handle_broker(parsed)
        if parsed.path == "/gphotos-page":
            self.handle_gphotos_page(parsed)
            return
        if parsed.path == "/layout-preview":
            if not self.require_authorized(parsed):
                return
            return self.serve_dashboard()
        if parsed.path.startswith("/js/") or parsed.path.startswith("/css/"):
            return self.serve_frontend_asset(parsed)
        if parsed.path.startswith("/assets/"):
            return self.serve_public_asset(parsed)
        if parsed.path == "/dashboard.html":
            return self.serve_dashboard()
        if parsed.path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        self.text_response(404, "Not found")

    def handle_gphotos_page(self, parsed):
        qs = parse_qs(parsed.query)
        album_key = qs.get("albumKey", [""])[0].strip()
        auth_key = qs.get("authKey", [""])[0].strip()
        page_token = qs.get("pageToken", [""])[0].strip()
        token_re = re.compile(r"^[A-Za-z0-9_-]{1,4096}$")
        if not (token_re.fullmatch(album_key) and token_re.fullmatch(auth_key) and token_re.fullmatch(page_token)):
            return self.text_response(400, "Invalid Google Photos pagination parameters")

        cache_key = self.cache_key("gphotos", album_key + "\n" + auth_key + "\n" + page_token)
        inner = json.dumps([album_key, page_token, None, auth_key], separators=(",", ":"))
        envelope = json.dumps([[[GOOGLE_RPC_ID, inner, None, "generic"]]], separators=(",", ":"))
        body = urlencode({"f.req": envelope}).encode("utf-8")
        endpoint = GOOGLE_BATCH_URL + "?" + urlencode({"rpcids": GOOGLE_RPC_ID, "source-path": f"/share/{album_key}"})
        headers = {
            "User-Agent": "Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 Chrome/126 Safari/537.36",
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "Origin": "https://photos.google.com",
            "Referer": f"https://photos.google.com/share/{album_key}?key={auth_key}",
            "Accept": "*/*",
            "Accept-Language": "en-US,en;q=0.9",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache",
        }
        try:
            status, response_headers, data, _ = safe_fetch(
                endpoint, method="POST", headers=headers, body=body, timeout=30, max_bytes=MAX_BYTES
            )
            if status >= 400:
                if status >= 500 or status == 429:
                    if self.serve_cached(cache_key, f"Google Photos HTTP {status}"):
                        return
                return self.text_response(status, f"Google Photos pagination returned HTTP {status}")
            content_type = "text/plain; charset=utf-8"
            self.save_cache(cache_key, data, content_type)
            self.bytes_response(200, data, content_type, {"X-LibreDisplay-Cache": "fresh"})
        except OverflowError:
            self.text_response(413, "Google Photos pagination response is too large")
        except (OSError, TimeoutError, ssl.SSLError, http.client.HTTPException) as exc:
            if self.serve_cached(cache_key, "Google Photos unavailable"):
                return
            self.text_response(502, f"Could not reach Google Photos: {exc}")
        except ValueError as exc:
            self.text_response(403, f"Google Photos request blocked: {exc}")
        except Exception:
            if self.serve_cached(cache_key, "Google Photos error"):
                return
            self.text_response(502, "Google Photos pagination failed")



if __name__ == "__main__":
    print(f"LibreDisplay (local display): http://127.0.0.1:{PORT}/")
    print(f"Remote management: {'enabled' if remote_access_enabled() else 'disabled'} (change from the local LibreDisplay Settings page).")
    print(f"Remote network policy: {REMOTE_NETWORKS_RAW or 'private'}")
    print("Press Ctrl+C to stop.")
    threading.Thread(target=scene_scheduler_loop, name="libredisplay-scenes", daemon=True).start()
    if DATA_ROOT == Path("/data"):
        try:
            with tempfile.NamedTemporaryFile(dir=DATA_ROOT, prefix=".libredisplay-") as probe:
                probe.write(b"1")
                probe.flush()
        except OSError as exc:
            raise SystemExit(f"LibreDisplay cannot write /data as UID {os.getuid()}, GID {os.getgid()}. Mount a writable data directory and grant that user access on the host. Keep /media read-only. {exc}") from exc
    server = BoundedDashboardServer((HOST, PORT), DashboardHandler)
    server.daemon_threads = True
    offer_container_owner_first_use()
    threading.Thread(target=automatic_release_checks, name="libredisplay-releases", daemon=True).start()
    threading.Thread(target=local_windmaps.ensure, daemon=True).start()
    server.serve_forever()
