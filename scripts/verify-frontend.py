#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import sys
import zipfile
from pathlib import Path, PurePosixPath


def fail(message: str) -> None:
    raise SystemExit(f"Frontend verification failed: {message}")


def main() -> None:
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
    app = root / "app"
    version_path = root / "VERSION"
    if version_path.is_file():
        version = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", version_path.read_text(encoding="utf-8").strip())
        if version and tuple(map(int, version.groups())) >= (1, 16, 75):
            folder = app / "windmaps"
            required = {"__main__.py", "librewindmaps/server.py", "librewindmaps/paths.py", "web/index.html", "web/js/app.js", "web/js/geography.js", "web/js/labels.js", "web/css/styles.css", "resources/geography/outlines.json.gz", "resources/geography/citylabels.json.gz"}
            try:
                if not all((folder / name).is_file() for name in ("VERSION", "LICENSE")):
                    fail("Windmaps version or license missing")
                with zipfile.ZipFile(folder / "windmaps.pyz") as archive:
                    if not required.issubset(archive.namelist()) or archive.testzip() is not None:
                        fail("Windmaps bundle is incomplete or corrupt")
            except (OSError, zipfile.BadZipFile) as exc:
                fail(f"invalid Windmaps bundle: {exc}")
    js_root = app / "js"
    manifest_path = js_root / "module-manifest.json"
    app_js_path = js_root / "app.js"
    dashboard_path = app / "dashboard.html"
    for path in (manifest_path, app_js_path, dashboard_path, js_root / "runtime.js", js_root / "texture-worker.js", js_root / "display-worker.js"):
        if not path.is_file():
            fail(f"missing {path.relative_to(root)}")
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:
        fail(f"invalid app/js/module-manifest.json: {exc}")
    if not isinstance(manifest, list) or not manifest:
        fail("module manifest is empty")
    if [row.get("order") for row in manifest] != list(range(1, len(manifest) + 1)):
        fail("module manifest order must be contiguous starting at 1")

    paths: list[str] = []
    for row in manifest:
        raw = str(row.get("path") or "")
        if not raw.startswith("/js/") or not raw.endswith(".js"):
            fail(f"unsafe module path {raw!r}")
        rel = PurePosixPath(raw.removeprefix("/js/"))
        if not rel.parts or any(part in {"", ".", ".."} for part in rel.parts):
            fail(f"unsafe module path {raw!r}")
        path = js_root.joinpath(*rel.parts)
        if not path.is_file():
            fail(f"manifest module is missing: {raw}")
        lines = len(path.read_text(encoding="utf-8").splitlines())
        if lines != int(row.get("lines") or -1):
            fail(f"manifest line count is stale for {raw}: {row.get('lines')} != {lines}")
        if lines > 1800:
            fail(f"consolidated frontend module exceeds 1800-line architecture limit: {raw} ({lines})")
        paths.append(raw)
    if len(paths) != len(set(paths)):
        fail("module manifest contains duplicate paths")
    logical = [str(row.get("module") or "") for row in manifest]
    if len(logical) != len(set(logical)):
        fail("consolidated manifest must contain exactly one source per logical module")

    app_js = app_js_path.read_text(encoding="utf-8")
    match = re.search(r"const modulePaths\s*=\s*\[(.*?)\];", app_js, re.S)
    if not match:
        fail("app/js/app.js does not declare modulePaths")
    loader_paths = re.findall(r'["\']([^"\']+\.js)["\']', match.group(1))
    expected = ["/js/runtime.js", *paths]
    if loader_paths != expected:
        fail("app.js modulePaths does not exactly match runtime + module manifest order")

    dashboard = dashboard_path.read_text(encoding="utf-8")
    preload_paths = [url.split("?",1)[0] for url in re.findall(r'<link\s+rel="modulepreload"\s+href="([^"]+)">', dashboard)]
    if preload_paths != expected:
        fail("dashboard modulepreload list does not exactly match runtime + module manifest order")

    print(f"frontend verification: PASS ({len(paths)} manifest sources, {len(dict.fromkeys(row['module'] for row in manifest))} logical modules)")


if __name__ == "__main__":
    main()
