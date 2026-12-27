#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import shutil
import stat
import sys
import urllib.error
import urllib.request
import urllib.parse
import zipfile
from pathlib import Path, PurePosixPath

REPOSITORY = "Gubna-Tech/LibreDisplay"
API_URL = f"https://api.github.com/repos/{REPOSITORY}/releases?per_page=30"
MAX_ARCHIVE_BYTES = 300 * 1024 * 1024
MAX_MEMBER_BYTES = 150 * 1024 * 1024
MAX_TOTAL_UNPACKED_BYTES = 700 * 1024 * 1024
MAX_ARCHIVE_MEMBERS = 20000
MANAGED_DIRS = ("app", "scripts", "tests", "assets", "docker")
MANAGED_FILES = (
    ".dockerignore",
    "README.md",
    "HELP.md",
    "LICENSE",
    "VERSION",
    "install.sh",
    "update.sh",
    "uninstall.sh",
)
REQUIRED_RELEASE_FILES = (
    "VERSION",
    "README.md",
    "HELP.md",
    "LICENSE",
    "docker/Dockerfile",
    "docker/docker-compose.deploy.yml",
    "docker/docker-compose.yml",
    "docker/truenas-compose.yml",
    "app/dashboard.html",
    "app/dashboard_server.py",
    "app/qrcode_vendor.zip",
    "app/js/app.js",
    "app/css/dashboard.css",
    "scripts/docker-setup.sh",
    "scripts/docker-release.py",
)



def version_tuple(value: str):
    match = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(value or "").strip())
    if not match:
        raise ValueError("Invalid release version")
    return tuple(int(part) for part in match.groups())



def select_latest_release_payload(payload):
    rows = payload if isinstance(payload, list) else [payload]
    candidates = []
    for row in rows:
        if not isinstance(row, dict) or row.get("draft") or row.get("prerelease"):
            continue
        tag = str(row.get("tag_name") or "").strip()
        try:
            parts = version_tuple(tag)
        except ValueError:
            continue
        candidates.append((parts, row))
    if not candidates:
        raise ValueError("GitHub returned no valid LibreDisplay release versions")
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]

def ensure_real_workspace(value: str) -> Path:
    raw = Path(value).absolute()
    if raw.is_symlink():
        raise ValueError("Docker workspace must not be a symbolic link")
    workspace = raw.resolve()
    if not workspace.is_dir():
        raise ValueError("Docker workspace must be a real directory")
    if not (workspace / "VERSION").is_file() or not ((workspace / "docker" / "docker-compose.yml").is_file() or (workspace / "docker-compose.yml").is_file()):
        raise ValueError("Docker workspace does not look like a LibreDisplay release")
    return workspace


def stage_path(workspace: Path, value: str) -> Path:
    stage = Path(value)
    if not stage.is_absolute():
        stage = workspace / stage
    stage = stage.resolve(strict=False)
    try:
        stage.relative_to(workspace)
    except ValueError as exc:
        raise ValueError("Update staging directory must stay inside the LibreDisplay workspace") from exc
    if stage == workspace:
        raise ValueError("Update staging directory cannot be the workspace itself")
    return stage


def safe_remove_tree(path: Path, workspace: Path):
    if not path.exists() and not path.is_symlink():
        return
    if path.is_symlink():
        raise ValueError(f"Refusing to remove symlinked update path: {path}")
    try:
        path.resolve(strict=False).relative_to(workspace.resolve())
    except ValueError as exc:
        raise ValueError("Refusing to remove an update path outside the workspace") from exc
    shutil.rmtree(path)


def github_json(url: str, user_agent: str):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": user_agent,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with github_release_open(request, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))



class GithubReleaseRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_release_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def validate_release_url(url):
    parsed = urllib.parse.urlsplit(url)
    hosts = {"github.com", "api.github.com", "codeload.github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"}
    if (parsed.scheme != "https" or parsed.hostname not in hosts or parsed.port not in (None, 443)
            or parsed.username is not None or parsed.password is not None):
        raise ValueError("Release download must use an official GitHub HTTPS host")


def github_release_open(request, timeout):
    validate_release_url(request.full_url)
    return urllib.request.build_opener(GithubReleaseRedirect()).open(request, timeout=timeout)


def release_download(payload: dict, latest: str):
    release_tag = str(payload.get("tag_name") or "").strip()
    version_tuple(release_tag)
    alternate_tag = release_tag[1:] if release_tag.lower().startswith("v") else "v" + release_tag
    tag_url = f"https://github.com/{REPOSITORY}/archive/refs/tags/{urllib.parse.quote(release_tag, safe='')}.zip"
    alternate_url = f"https://github.com/{REPOSITORY}/archive/refs/tags/{urllib.parse.quote(alternate_tag, safe='')}.zip"
    for preferred_name in (f"LibreDisplay-v{latest}.zip", f"LibreDisplay-{latest}.zip"):
        asset = next((row for row in (payload.get("assets") or []) if str(row.get("name") or "") == preferred_name and row.get("browser_download_url")), None)
        if asset is None:
            continue
        digest = str(asset.get("digest") or "").strip().lower()
        if digest and not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
            raise ValueError("Invalid GitHub release asset digest")
        expected_url = f"https://github.com/{REPOSITORY}/releases/download/{urllib.parse.quote(release_tag, safe='')}/{urllib.parse.quote(str(asset.get('name')), safe='')}"
        if str(asset["browser_download_url"]) != expected_url:
            raise ValueError("Release asset URL does not match the official repository")
        try:
            size = max(0, int(asset.get("size") or 0))
        except (TypeError, ValueError):
            size = 0
        return expected_url, digest, size, [tag_url, alternate_url]
    return tag_url, "", 0, [alternate_url]


def download(url: str, destination: Path, user_agent: str, expected_digest="", expected_size=0):
    request = urllib.request.Request(url, headers={"User-Agent": user_agent})
    total = 0
    hasher = hashlib.sha256()
    with github_release_open(request, timeout=45) as response, destination.open("wb") as output:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_ARCHIVE_BYTES:
                raise ValueError("Downloaded release archive exceeded the safety size limit")
            hasher.update(chunk)
            output.write(chunk)
    if expected_size and total != expected_size:
        raise ValueError("Downloaded release size does not match GitHub asset metadata")
    if expected_digest:
        actual = "sha256:" + hasher.hexdigest()
        if not re.fullmatch(r"sha256:[0-9a-f]{64}", expected_digest) or not hmac.compare_digest(actual, expected_digest):
            raise ValueError("Downloaded release failed its SHA-256 verification")


def safe_extract(archive: Path, destination: Path):
    seen = set()
    total = 0
    with zipfile.ZipFile(archive) as bundle:
        if not bundle.infolist() or len(bundle.infolist()) > MAX_ARCHIVE_MEMBERS:
            raise ValueError("Invalid release archive member count")
        for info in bundle.infolist():
            raw = info.filename.replace("\\", "/")
            path = PurePosixPath(raw)
            if not raw or raw.startswith("/") or "\\" in info.filename or ".." in path.parts or not path.parts or ":" in path.parts[0]:
                raise ValueError("Release archive contains an unsafe path")
            normalized = path.as_posix()
            if normalized in seen:
                raise ValueError("Release archive contains duplicate entries")
            seen.add(normalized)
            mode = (info.external_attr >> 16) & 0xFFFF
            if stat.S_IFMT(mode) not in {0, stat.S_IFREG, stat.S_IFDIR}:
                raise ValueError("Release archive contains a link or special file")
            if info.file_size > MAX_MEMBER_BYTES:
                raise ValueError("Release archive contains an unexpectedly large file")
            total += info.file_size
            if total > MAX_TOTAL_UNPACKED_BYTES:
                raise ValueError("Release archive exceeds the unpacked-size safety limit")
        bundle.extractall(destination)


def locate_release_root(extracted: Path) -> Path:
    if (extracted / "VERSION").is_file():
        return extracted
    children = [item for item in extracted.iterdir() if item.is_dir() and not item.is_symlink()]
    if len(children) == 1 and (children[0] / "VERSION").is_file():
        return children[0]
    raise ValueError("Downloaded release has an unexpected directory layout")


def verify_release(release: Path, expected_version: str):
    actual = (release / "VERSION").read_text(encoding="utf-8").strip()
    if actual != expected_version:
        raise ValueError("Downloaded release VERSION does not match the GitHub release tag")
    required = REQUIRED_RELEASE_FILES
    if version_tuple(expected_version) >= (1, 16, 75):
        required += ("app/windmaps/windmaps.pyz", "app/windmaps/VERSION", "app/windmaps/LICENSE")
    for rel in required:
        path = release / rel
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"Downloaded release is missing required file: {rel}")


def prepare(args) -> int:
    workspace = ensure_real_workspace(args.workspace)
    stage = stage_path(workspace, args.stage)
    current = (workspace / "VERSION").read_text(encoding="utf-8").strip()
    version_tuple(current)
    try:
        payload = select_latest_release_payload(github_json(API_URL, f"LibreDisplay-Docker/{current} updater"))
        latest = str(payload.get("tag_name") or "").strip().lstrip("v")
        version_tuple(latest)
    except (OSError, urllib.error.URLError, urllib.error.HTTPError, TimeoutError, json.JSONDecodeError, ValueError) as exc:
        raise RuntimeError(f"Could not check GitHub for LibreDisplay updates: {exc}") from exc

    if version_tuple(latest) <= version_tuple(current):
        if latest == current:
            print(f"LibreDisplay Docker v{current} is already up to date.")
        else:
            print(f"Installed LibreDisplay Docker v{current} is newer than latest release v{latest}; nothing was changed.")
        return 10

    safe_remove_tree(stage, workspace)
    stage.mkdir(mode=0o700)
    archive = stage / "release.zip"
    extracted = stage / "extracted"
    extracted.mkdir()
    url, digest, expected_size, fallback_urls = release_download(payload, latest)
    print(f"Downloading LibreDisplay Docker v{latest}...")
    try:
        candidates = [(url, digest, expected_size)] + [(fallback, "", 0) for fallback in fallback_urls if fallback and fallback != url]
        last_exc = None
        for attempt_url, attempt_digest, attempt_size in candidates:
            try:
                download(attempt_url, archive, f"LibreDisplay-Docker/{current} updater", attempt_digest, attempt_size)
                last_exc = None
                break
            except (OSError, urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
                last_exc = exc
                archive.unlink(missing_ok=True)
        if last_exc is not None:
            raise last_exc
        safe_extract(archive, extracted)
        release_root = locate_release_root(extracted)
        verify_release(release_root, latest)
        release = stage / "release"
        shutil.copytree(release_root, release, symlinks=False)
        (stage / "target-version").write_text(latest + "\n", encoding="utf-8")
        (stage / "current-version").write_text(current + "\n", encoding="utf-8")
        archive.unlink(missing_ok=True)
        safe_remove_tree(extracted, workspace)
    except Exception:
        safe_remove_tree(stage, workspace)
        raise
    print(f"Prepared LibreDisplay Docker v{latest} for installation.")
    return 0


def copy_path(src: Path, dst: Path):
    if src.is_symlink():
        raise ValueError(f"Refusing to copy symbolic link: {src}")
    if src.is_dir():
        shutil.copytree(src, dst, symlinks=False)
    elif src.is_file():
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    else:
        raise ValueError(f"Release path is not a regular file or directory: {src}")


def remove_path(path: Path):
    if path.is_symlink():
        path.unlink()
    elif path.is_dir():
        shutil.rmtree(path)
    elif path.exists():
        path.unlink()


def build_apply_plan(workspace: Path, release: Path):
    plan = []
    for name in MANAGED_DIRS:
        src = release / name
        if src.exists():
            plan.append((name, src, workspace / name))
    for name in MANAGED_FILES:
        src = release / name
        if src.exists():
            plan.append((name, src, workspace / name))
    if (release / "docker" / "docker-compose.yml").is_file():
        for name in ("Dockerfile", "docker-compose.deploy.yml", "docker-compose.yml", "truenas-compose.yml"):
            if (workspace / name).exists():
                plan.append((name, None, workspace / name))
    plugins = release / "plugins"
    if plugins.is_dir() and not plugins.is_symlink():
        for src in sorted(plugins.iterdir(), key=lambda p: p.name):
            if src.name in {"__pycache__", ".pytest_cache"} or src.name.endswith((".pyc", ".pyo")):
                continue
            plan.append((f"plugins/{src.name}", src, workspace / "plugins" / src.name))
    return plan


def apply_release(args) -> int:
    workspace = ensure_real_workspace(args.workspace)
    stage = stage_path(workspace, args.stage)
    release = stage / "release"
    if not release.is_dir() or release.is_symlink():
        raise ValueError("Prepared Docker release is missing")
    target_version = (stage / "target-version").read_text(encoding="utf-8").strip()
    current_version = (stage / "current-version").read_text(encoding="utf-8").strip()
    verify_release(release, target_version)
    rollback = stage / "rollback"
    if rollback.exists() or rollback.is_symlink():
        safe_remove_tree(rollback, workspace)
    rollback.mkdir(mode=0o700)

    plan = build_apply_plan(workspace, release)
    manifest = {"from": current_version, "to": target_version, "items": []}
    manifest_path = rollback / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    try:
        for rel, src, dst in plan:
            if dst.is_symlink():
                raise ValueError(f"Refusing to replace symlinked managed path: {rel}")
            existed = dst.exists()
            old = rollback / rel
            if existed:
                old.parent.mkdir(parents=True, exist_ok=True)
                copy_path(dst, old)
            manifest["items"].append({"path": rel, "existed": existed})
            manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
            remove_path(dst)
            dst.parent.mkdir(parents=True, exist_ok=True)
            if src is not None:
                copy_path(src, dst)
        for name in ("install.sh", "update.sh", "uninstall.sh"):
            path = workspace / name
            if path.is_file():
                os.chmod(path, 0o755)
        scripts = workspace / "scripts"
        if scripts.is_dir():
            for path in scripts.iterdir():
                if path.is_file() and (path.suffix in {".sh", ".py"} or path.name == "libredisplay"):
                    os.chmod(path, 0o755)
    except Exception:
        rollback_from_stage(workspace, stage, quiet=True)
        raise
    print(f"Applied LibreDisplay Docker source v{current_version} -> v{target_version}.")
    return 0


def rollback_from_stage(workspace: Path, stage: Path, *, quiet=False) -> int:
    rollback = stage / "rollback"
    manifest_path = rollback / "manifest.json"
    if not manifest_path.is_file():
        raise ValueError("Docker update rollback data is missing")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    rows = manifest.get("items")
    if not isinstance(rows, list):
        raise ValueError("Docker update rollback manifest is invalid")
    plan = []
    for row in reversed(rows):
        rel = str(row.get("path") or "")
        pure = PurePosixPath(rel)
        if not pure.parts or pure.is_absolute() or ".." in pure.parts:
            raise ValueError("Docker update rollback manifest contains an unsafe path")
        dst = workspace.joinpath(*pure.parts)
        old = rollback.joinpath(*pure.parts)
        existed = bool(row.get("existed"))
        if existed and (not old.exists() or old.is_symlink()):
            raise ValueError(f"Rollback copy is missing for {rel}")
        plan.append((dst, old if existed else None))
    for dst, old in plan:
        remove_path(dst)
        if old is not None:
            dst.parent.mkdir(parents=True, exist_ok=True)
            os.replace(old, dst)
    if not quiet:
        print(f"Restored LibreDisplay Docker source v{manifest.get('from', 'previous')} after a failed update.")
    return 0


def rollback(args) -> int:
    workspace = ensure_real_workspace(args.workspace)
    stage = stage_path(workspace, args.stage)
    return rollback_from_stage(workspace, stage)


def cleanup(args) -> int:
    workspace = ensure_real_workspace(args.workspace)
    stage = stage_path(workspace, args.stage)
    safe_remove_tree(stage, workspace)
    return 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Prepare or apply a LibreDisplay Docker release.", epilog="Docker state in data/, media/, .env, backups/, and custom plugin folders is preserved.")
    parser.add_argument("command", choices=("prepare", "apply", "rollback", "cleanup"))
    parser.add_argument("--workspace", default="/workspace")
    parser.add_argument("--stage", default="/workspace/.libredisplay-update")
    args = parser.parse_args(argv)
    try:
        if args.command == "prepare":
            return prepare(args)
        if args.command == "apply":
            return apply_release(args)
        if args.command == "rollback":
            return rollback(args)
        return cleanup(args)
    except (OSError, ValueError, RuntimeError, urllib.error.URLError, urllib.error.HTTPError, zipfile.BadZipFile) as exc:
        print(f"LibreDisplay Docker update error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
