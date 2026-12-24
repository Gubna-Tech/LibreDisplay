import json
import math
import re
from urllib.parse import urlsplit, urlunsplit


MANIFEST = {
    "apiVersion": 1,
    "id": "sitewatcher",
    "name": "SiteWatcher",
    "description": "One-day historical website availability and sample count from a public SiteWatcher page.",
    "version": "1.1",
    "icon": "◷",
    "kind": "status",
    "refreshMin": 15,
    "access": "no-key",
    "dataFlow": "configured-endpoint",
    "dataLeavesDevice": True,
    "privacyNote": "The display server reads the public one-day JSON feed. Use only a deliberately public source without tokens or workspace credentials.",
    "freedomAlternative": "Use your own public SiteWatcher deployment.",
    "settings": [
        {"key": "url", "label": "Public status page", "type": "url", "required": True,
         "help": "Example: https://monitoring.kurkov.dev/demo or its /data?days=1 feed. Only public HTTPS pages without credentials are supported."}
    ]
}


def public_page(value):
    raw = str(value or "").strip()
    if re.search(r"[\s\\#\x00-\x1f\x7f]", raw):
        raise ValueError("Use a public HTTPS status page without credentials or fragments.")
    url = urlsplit(raw)
    if url.scheme != "https" or not url.hostname or url.username is not None or url.port not in (None, 443):
        raise ValueError("Enter the public HTTPS status page without login details.")
    path = url.path.rstrip("/")
    if url.query and (url.query != "days=1" or not path.endswith("/data")):
        raise ValueError("Use the public status page or its one-day /data?days=1 feed.")
    if path.endswith("/data"):
        path = path[:-5]
    return urlunsplit(("https", url.netloc, path, "", ""))


def fetch(settings, context):
    page = public_page(settings.get("url"))
    status, _, body, _ = context.request(page + "/data?days=1", timeout=15, max_bytes=4194304)
    if status != 200:
        raise ValueError("SiteWatcher data unavailable (HTTP %s)." % status)
    result = {"kind": "status", "title": "Historical availability · 1 day",
              "value": "Data unavailable", "statusPage": page, "details": []}
    try:
        payload = json.loads(body)
    except (ValueError, UnicodeError):
        return result
    if not isinstance(payload, dict) or type(payload.get("days")) is not int or payload["days"] != 1:
        return result
    totals = payload.get("totals")
    if not isinstance(totals, dict):
        return result
    count = totals.get("sample_count")
    if type(count) is not int or count < 0:
        return result
    result["provider"] = f"{count:,} sample" + ("" if count == 1 else "s")
    if not count:
        result["value"] = "No samples"
        return result
    percent = totals.get("success_percent")
    if type(percent) not in (int, float) or not 0 <= percent <= 100 or not math.isfinite(percent):
        return result
    shown = f"{percent:.2f}"
    if shown == "100.00" and percent < 100:
        shown = ">99.99"
    if shown == "0.00" and percent > 0:
        shown = "<0.01"
    result.update(value=shown, suffix="%")
    return result
