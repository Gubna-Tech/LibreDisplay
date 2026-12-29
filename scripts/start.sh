#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ENV_FILE="$ROOT_DIR/data/libredisplay.env"
SERVER="$ROOT_DIR/app/dashboard_server.py"
DATA_DIR="$ROOT_DIR/data"

umask 077
mkdir -p "$DATA_DIR"

if [ "${LIBREDISPLAY_BOOT_GUARD:-0}" != "1" ] && { [ -f "$DATA_DIR/update-transaction.json" ] || [ -f "$HOME/libredisplay-recovery/update-transaction.json" ]; }; then
  if [ -f "$HOME/libredisplay-recovery/launch.sh" ]; then
    exec /bin/sh "$HOME/libredisplay-recovery/launch.sh"
  fi
  printf 'LibreDisplay found an interrupted update; checking recovery state...\n' >&2
  RECOVERY_GUARD="$HOME/libredisplay-recovery/release-rollback.py"
  if [ -f "$RECOVERY_GUARD" ]; then
    RECOVERY_TOOL="$RECOVERY_GUARD"
  else
    RECOVERY_TOOL="$ROOT_DIR/scripts/release-rollback.py"
  fi
  if ! python3 "$RECOVERY_TOOL" --install-dir "$ROOT_DIR" recover-pending --force-rollback; then
    printf 'LibreDisplay could not safely recover the interrupted update. Startup stopped.\n' >&2
    exit 1
  fi
  exec /bin/sh "$ROOT_DIR/scripts/start.sh"
fi

if [ -f "$ENV_FILE" ]; then
  set -a
  . "$ENV_FILE"
  set +a
fi

: "${DASHBOARD_HOST:=0.0.0.0}"
: "${DASHBOARD_PORT:=8787}"
: "${DASHBOARD_REMOTE_ENABLED:=0}"
: "${DASHBOARD_REMOTE_NETWORKS:=private}"
: "${DASHBOARD_DATA_DIR:=$DATA_DIR}"
: "${DASHBOARD_ENDPOINT:=main}"
: "${DASHBOARD_KIOSK_WATCHDOG:=1}"
: "${DASHBOARD_NO_BROWSER:=0}"
: "${DASHBOARD_NATIVE_KIOSK:=1}"
: "${DASHBOARD_KIOSK_HEARTBEAT_TIMEOUT:=150}"
: "${PYTHONDONTWRITEBYTECODE:=1}"
case "$DASHBOARD_PORT" in *[!0-9]*|'') DASHBOARD_PORT=8787 ;; esac
if [ "$DASHBOARD_PORT" -lt 1 ] || [ "$DASHBOARD_PORT" -gt 65535 ]; then DASHBOARD_PORT=8787; fi
export DASHBOARD_HOST DASHBOARD_PORT DASHBOARD_REMOTE_ENABLED DASHBOARD_REMOTE_NETWORKS DASHBOARD_DATA_DIR DASHBOARD_ENDPOINT DASHBOARD_NO_BROWSER DASHBOARD_NATIVE_KIOSK PYTHONDONTWRITEBYTECODE
mkdir -p "$DASHBOARD_DATA_DIR"
KIOSK_HEARTBEAT_FILE="$DASHBOARD_DATA_DIR/kiosk-heartbeat.json"
KIOSK_LIVENESS_FILE="$DASHBOARD_DATA_DIR/kiosk-liveness"
KIOSK_PERFORMANCE_FILE="$DASHBOARD_DATA_DIR/kiosk-performance.json"
DISPLAY_MODE_FILE="$DASHBOARD_DATA_DIR/display-mode.json"
SERVER_MODE_FILE="$DASHBOARD_DATA_DIR/server-mode.json"
WATCHDOG_STATE_FILE="$DASHBOARD_DATA_DIR/watchdog-state.json"
STARTUP_INTEGRITY_FILE="$DASHBOARD_DATA_DIR/startup-integrity.json"
BROWSER_LAUNCH_STATE_FILE="$DASHBOARD_DATA_DIR/browser-launch-state.json"
BROWSER_ACCEL_PROFILE_FILE="$DASHBOARD_DATA_DIR/browser-acceleration-profile.json"
BROWSER_LOG_FILE="$DASHBOARD_DATA_DIR/chromium-stderr.log"

reset_display_mode() {
  tmp="$DISPLAY_MODE_FILE.tmp.$$"
  printf '{"mode":"kiosk"}\n' >"$tmp"
  chmod 600 "$tmp" 2>/dev/null || true
  mv -f "$tmp" "$DISPLAY_MODE_FILE"
}
read_display_mode() {
  mode=kiosk
  if [ -f "$DISPLAY_MODE_FILE" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      case "$line" in
        *'"mode"'*:*'"windowed"'*) mode=windowed; break ;;
        *'"mode"'*:*) break ;;
      esac
    done <"$DISPLAY_MODE_FILE" 2>/dev/null || true
  fi
  printf '%s' "$mode"
}
read_server_only() {
  if [ "${DASHBOARD_NO_BROWSER:-0}" = "1" ]; then
    printf '1'
    return
  fi
  mode=0
  if [ -f "$SERVER_MODE_FILE" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      case "$line" in
        *'"serverOnly"'*:*)
          value=${line#*'"serverOnly"'}
          value=${value#*:}
          value=${value#"${value%%[![:space:]]*}"}
          case "$value" in true|true[[:space:]]*|true,*|true\}*) mode=1 ;; esac
          break ;;
      esac
    done <"$SERVER_MODE_FILE" 2>/dev/null || true
  fi
  printf '%s' "$mode"
}
reset_display_mode

verify_startup_integrity() {
  version=$(cat "$ROOT_DIR/VERSION" 2>/dev/null || printf 'unknown')
  tmp="$STARTUP_INTEGRITY_FILE.tmp.$$"
  if ! python3 "$ROOT_DIR/scripts/release-rollback.py" --install-dir "$ROOT_DIR" verify-install --expected-version "$version" --json >"$tmp"; then
    rm -f "$tmp"
    printf 'LibreDisplay startup integrity verification failed. Startup stopped.\n' >&2
    exit 1
  fi
  chmod 600 "$tmp" 2>/dev/null || true
  mv -f "$tmp" "$STARTUP_INTEGRITY_FILE"
}
verify_startup_integrity

SERVER_PID=""
BROWSER_PID=""
SERVER_RECOVERY_COUNT=0
BROWSER_RECOVERY_COUNT=0
SERVER_RESTART_DELAY=3
BROWSER_RESTART_DELAY=2
SERVER_STARTED_AT=0
BROWSER_ACCEL_PROFILE=normal
BROWSER_ACCEL_ATTEMPT=0
BROWSER_ACCEL_VERIFIED=0
BROWSER_GRAPHICS_PROBES=0
BROWSER_GRAPHICS_FAILURES=0
BROWSER_GRAPHICS_LAST_SAMPLE=0
BROWSER_GRAPHICS_LAST_PROBE=0
BROWSER_STALE_CHECKS=0
LAST_RESTART_REASON=""
LAST_RESTART_AT=0
BROWSER_ACCEL_FROM_PERSISTED=0
PI_MODEL=""
if [ -r /proc/device-tree/model ]; then
  PI_MODEL=$(tr -d '\000' </proc/device-tree/model 2>/dev/null || true)
fi
case "$PI_MODEL" in
  *"Raspberry Pi 4"*|*"Raspberry Pi 5"*) BROWSER_ACCEL_PROFILE=pi-angle-gles ;;
esac

is_pi_accel_profile() {
  case "${1:-}" in
    pi-angle-gles|pi-angle-gl|pi-angle-vulkan|pi-default) return 0 ;;
    *) return 1 ;;
  esac
}

read_persisted_accel_profile() {
  [ -f "$BROWSER_ACCEL_PROFILE_FILE" ] || return 1
  profile=$(python3 - "$BROWSER_ACCEL_PROFILE_FILE" <<'PYPROFILE' 2>/dev/null || true
import json, sys, time
try:
    with open(sys.argv[1], 'r', encoding='utf-8') as fh:
        row=json.load(fh)
    print(str(row.get('profile') or ''), end='')
except Exception:
    pass
PYPROFILE
)
  if is_pi_accel_profile "$profile"; then
    BROWSER_ACCEL_PROFILE=$profile
    BROWSER_ACCEL_FROM_PERSISTED=1
    return 0
  fi
  return 1
}

persist_accel_profile() {
  is_pi_accel_profile "$BROWSER_ACCEL_PROFILE" || return 0
  now=$(date +%s)
  python3 - "$BROWSER_ACCEL_PROFILE_FILE" "$BROWSER_ACCEL_PROFILE" "$now" <<'PYPROFILE' 2>/dev/null || true
import json, os, sys
path, profile, verified = sys.argv[1:]
payload={"profile":profile,"verifiedAt":int(verified)}
tmp=path+".tmp."+str(os.getpid())
with open(tmp,'w',encoding='utf-8') as fh:
    json.dump(payload,fh,separators=(',',':'))
    fh.write('\n')
os.chmod(tmp,0o600)
os.replace(tmp,path)
PYPROFILE
}

next_accel_profile() {
  case "$BROWSER_ACCEL_PROFILE" in
    pi-angle-gles) BROWSER_ACCEL_PROFILE=pi-angle-gl ;;
    pi-angle-gl) BROWSER_ACCEL_PROFILE=pi-angle-vulkan ;;
    pi-angle-vulkan) BROWSER_ACCEL_PROFILE=pi-default ;;
    *) return 1 ;;
  esac
  BROWSER_ACCEL_ATTEMPT=$((BROWSER_ACCEL_ATTEMPT + 1))
  BROWSER_ACCEL_VERIFIED=0
  return 0
}

advance_accel_profile_after_failure() {
  if [ "$BROWSER_ACCEL_FROM_PERSISTED" = "1" ]; then
    BROWSER_ACCEL_FROM_PERSISTED=0
    if [ "$BROWSER_ACCEL_PROFILE" != "pi-angle-gles" ]; then
      BROWSER_ACCEL_PROFILE=pi-angle-gles
      BROWSER_ACCEL_ATTEMPT=$((BROWSER_ACCEL_ATTEMPT + 1))
      BROWSER_ACCEL_VERIFIED=0
      return 0
    fi
  fi
  next_accel_profile
}

case "$PI_MODEL" in
  *"Raspberry Pi 4"*|*"Raspberry Pi 5"*) read_persisted_accel_profile || true ;;
esac

write_watchdog_state() {
  reason=${1:-}
  now=$(date +%s)
  case "$reason" in
    server-start-failed|server-health-failed|server-exited|browser-exited|browser-heartbeat-stale|browser-graphics-profile-*-failed)
      LAST_RESTART_REASON=$reason; LAST_RESTART_AT=$now ;;
  esac
  tmp="$WATCHDOG_STATE_FILE.tmp.$$"
  printf '{"serverRestarts":%s,"browserRestarts":%s,"lastReason":"%s","lastRecoveryAt":%s,"browserAccelProfile":"%s","graphicsProbes":%s,"lastRestartReason":"%s","lastRestartAt":%s}\n' \
    "$SERVER_RECOVERY_COUNT" "$BROWSER_RECOVERY_COUNT" "$reason" "$now" "$BROWSER_ACCEL_PROFILE" "$BROWSER_GRAPHICS_PROBES" "$LAST_RESTART_REASON" "$LAST_RESTART_AT" >"$tmp"
  chmod 600 "$tmp" 2>/dev/null || true
  mv -f "$tmp" "$WATCHDOG_STATE_FILE"
}
if [ -f "$WATCHDOG_STATE_FILE" ]; then
  PREVIOUS_RESTART=$(python3 - "$WATCHDOG_STATE_FILE" <<'PYRESTART' 2>/dev/null || true
import json,re,sys
try:
    row=json.load(open(sys.argv[1], encoding='utf-8'))
    reason=str(row.get('lastRestartReason') or '')
    stamp=max(0,int(row.get('lastRestartAt') or 0))
    if re.fullmatch(r'[a-z0-9-]{1,80}',reason) and stamp:
        print(f'{reason}:{stamp}',end='')
except Exception:
    pass
PYRESTART
)
  if [ -n "$PREVIOUS_RESTART" ]; then
    LAST_RESTART_REASON=${PREVIOUS_RESTART%%:*}
    LAST_RESTART_AT=${PREVIOUS_RESTART##*:}
  fi
fi
write_watchdog_state ""
cleanup() {
  [ -z "$BROWSER_PID" ] || kill "$BROWSER_PID" 2>/dev/null || true
  [ -z "$SERVER_PID" ] || kill "$SERVER_PID" 2>/dev/null || true
  [ -z "$BROWSER_PID" ] || wait "$BROWSER_PID" 2>/dev/null || true
  [ -z "$SERVER_PID" ] || wait "$SERVER_PID" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 0' INT TERM HUP

URL="http://127.0.0.1:${DASHBOARD_PORT}/dashboard.html?endpoint=${DASHBOARD_ENDPOINT}&kiosk=1"

wait_for_server() {
  count=0
  while [ "$count" -lt 60 ]; do
    if curl -fsS --max-time 1 "$URL" >/dev/null 2>&1; then return 0; fi
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then return 1; fi
    count=$((count + 1))
    sleep 1
  done
  return 1
}

start_server() {
  python3 -I -B "$SERVER" &
  SERVER_PID=$!
  if ! wait_for_server; then
    wait "$SERVER_PID" 2>/dev/null || true
    SERVER_PID=""
    return 1
  fi
}

BROWSER=""
for candidate in chromium chromium-browser; do
  if command -v "$candidate" >/dev/null 2>&1; then BROWSER=$(command -v "$candidate"); break; fi
done

clear_chromium_gpu_caches() {
  for name in GPUCache GrShaderCache ShaderCache DawnCache; do
    rm -rf "$DATA_DIR/chromium/$name" 2>/dev/null || true
  done
}

write_browser_launch_state() {
  now=$(date +%s)
  python3 - "$BROWSER_LAUNCH_STATE_FILE" "$BROWSER_ACCEL_PROFILE" "$CURRENT_BROWSER_MODE" "$BROWSER" "$BROWSER_FEATURES" "$BROWSER_BASE_ACCEL_FLAGS" "$BROWSER_ACCEL_FLAGS" "$now" "$BROWSER_ACCEL_ATTEMPT" "$BROWSER_ACCEL_PROFILE_FILE" "$KIOSK_SESSION_TOKEN" <<'PYLAUNCH' 2>/dev/null || true
import json, os, shlex, sys
path, profile, mode, browser, features, base_accel, accel, started, attempt, persisted_path, session_token = sys.argv[1:]
flags = ["--ozone-platform=wayland"]
flags.extend(shlex.split(base_accel or ""))
flags.extend(shlex.split(accel or ""))
flags.append("--enable-features=" + features)
persisted = ""
try:
    with open(persisted_path, 'r', encoding='utf-8') as fh:
        persisted = str((json.load(fh) or {}).get('profile') or '')
except Exception:
    pass
payload = {
    "profile": profile,
    "mode": mode,
    "browser": os.path.basename(browser),
    "startedAt": int(started),
    "sessionToken": session_token,
    "attempt": int(attempt),
    "requestedFlags": flags,
    "profileCandidates": ["pi-angle-gles", "pi-angle-gl", "pi-angle-vulkan", "pi-default"],
    "persistedProfile": persisted,
}
tmp = path + ".tmp." + str(os.getpid())
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(payload, fh, separators=(",", ":"))
    fh.write("\n")
os.chmod(tmp, 0o600)
os.replace(tmp, path)
PYLAUNCH
}

heartbeat_graphics_state() {
  [ -f "$KIOSK_PERFORMANCE_FILE" ] || { printf unknown; return; }
  python3 - "$KIOSK_PERFORMANCE_FILE" "$BROWSER_STARTED_AT" <<'PY' 2>/dev/null || printf unknown
import json, sys, time
try:
    with open(sys.argv[1], 'r', encoding='utf-8') as fh:
        row=json.load(fh)
    if row.get('source') != 'managed-physical-display' or float(row.get('sampledAt') or 0) < int(sys.argv[2]) or time.time()-float(row.get('sampledAt') or 0)>100:
        raise ValueError('stale physical performance')
    graphics=((row.get('frontendPerformance') or {}).get('graphics') or {})
    sample=max(0,int(graphics.get('sampledAt') or 0))
    if graphics.get('software') is True:
        state='software'
    elif graphics.get('webgl') is True or graphics.get('webgl2') is True:
        state='hardware'
    elif graphics.get('probeError'):
        state='unavailable'
    else:
        state='unknown'
    print(f'{state}:{sample}', end='')
except Exception:
    print('unknown', end='')
PY
}

sample_kiosk_liveness() {
  STALE=0
  LATEST_HEARTBEAT=$BROWSER_STARTED_AT
  for SIGNAL_FILE in "$KIOSK_HEARTBEAT_FILE" "$KIOSK_LIVENESS_FILE"; do
    if [ -f "$SIGNAL_FILE" ]; then
      HEARTBEAT_MTIME=$(stat -c %Y "$SIGNAL_FILE" 2>/dev/null || printf '0')
      [ "$HEARTBEAT_MTIME" -le "$LATEST_HEARTBEAT" ] || LATEST_HEARTBEAT=$HEARTBEAT_MTIME
    fi
  done
  [ $((NOW - LATEST_HEARTBEAT)) -le "$TIMEOUT" ] || STALE=1
  if [ "$STALE" = "1" ]; then
    BROWSER_STALE_CHECKS=$((BROWSER_STALE_CHECKS + 1))
  else
    BROWSER_STALE_CHECKS=0
  fi
}

trim_browser_log() {
  [ -f "$BROWSER_LOG_FILE" ] || return 0
  size=$(wc -c <"$BROWSER_LOG_FILE" 2>/dev/null || printf '0')
  case "$size" in *[!0-9]*|'') size=0 ;; esac
  if [ "$size" -gt 524288 ]; then
    tail -n 500 "$BROWSER_LOG_FILE" >"$BROWSER_LOG_FILE.tmp.$$" 2>/dev/null || :
    mv -f "$BROWSER_LOG_FILE.tmp.$$" "$BROWSER_LOG_FILE" 2>/dev/null || true
  fi
}

launch_browser() {
  [ -n "$BROWSER" ] || return 1
  rm -f "$KIOSK_HEARTBEAT_FILE" "$KIOSK_LIVENESS_FILE" "$KIOSK_PERFORMANCE_FILE" 2>/dev/null || true
  if [ "$BROWSER_ACCEL_PROFILE" = "pi-angle-gles" ] && [ "$BROWSER_ACCEL_ATTEMPT" = "0" ] && [ ! -f "$BROWSER_ACCEL_PROFILE_FILE" ]; then
    clear_chromium_gpu_caches
  fi
  trim_browser_log
  BROWSER_ACCEL_VERIFIED=0
  BROWSER_GRAPHICS_FAILURES=0
  BROWSER_GRAPHICS_LAST_SAMPLE=0
  BROWSER_GRAPHICS_LAST_PROBE=0
  BROWSER_STALE_CHECKS=0
  BROWSER_STARTED_AT=$(date +%s)
  BROWSER_BASE_ACCEL_FLAGS="--enable-gpu-rasterization --enable-zero-copy"
  BROWSER_ACCEL_FLAGS=""
  BROWSER_FEATURES="OverlayScrollbar"
  case "$BROWSER_ACCEL_PROFILE" in
    pi-angle-gles)
      BROWSER_ACCEL_FLAGS="--ignore-gpu-blocklist --use-angle=gles"
      BROWSER_FEATURES="OverlayScrollbar,CanvasOopRasterization"
      ;;
    pi-angle-gl)
      BROWSER_ACCEL_FLAGS="--ignore-gpu-blocklist --use-angle=gl"
      BROWSER_FEATURES="OverlayScrollbar,CanvasOopRasterization"
      ;;
    pi-angle-vulkan)
      BROWSER_ACCEL_FLAGS="--ignore-gpu-blocklist --use-angle=vulkan"
      BROWSER_FEATURES="OverlayScrollbar,CanvasOopRasterization"
      ;;
    pi-default)
      BROWSER_BASE_ACCEL_FLAGS=""
      BROWSER_ACCEL_FLAGS="--ignore-gpu-blocklist"
      BROWSER_FEATURES="OverlayScrollbar"
      ;;
  esac
  CURRENT_BROWSER_MODE=$(read_display_mode)
  printf '\n=== LibreDisplay Chromium launch profile=%s attempt=%s started=%s ===\n' "$BROWSER_ACCEL_PROFILE" "$BROWSER_ACCEL_ATTEMPT" "$BROWSER_STARTED_AT" >>"$BROWSER_LOG_FILE" 2>/dev/null || true
  KIOSK_SESSION_TOKEN=$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))') || return 1
  write_browser_launch_state
  if [ "$CURRENT_BROWSER_MODE" = "windowed" ]; then
    SCREEN_RES=$(xrandr --current 2>/dev/null | awk '/\*/{print $1; exit}' || true)
    case "$SCREEN_RES" in
      *x*) SCREEN_W=${SCREEN_RES%x*}; SCREEN_H=${SCREEN_RES#*x} ;;
      *) SCREEN_W=1280; SCREEN_H=800 ;;
    esac
    case "$SCREEN_W:$SCREEN_H" in *[!0-9:]*|:) SCREEN_W=1280; SCREEN_H=800 ;; esac
    WINDOW_W=$((SCREEN_W * 82 / 100)); WINDOW_H=$((SCREEN_H * 82 / 100))
    WINDOW_X=$(( (SCREEN_W - WINDOW_W) / 2 )); WINDOW_Y=$(( (SCREEN_H - WINDOW_H) / 2 ))
    "$BROWSER" \
      --new-window \
      --window-size="$WINDOW_W,$WINDOW_H" \
      --window-position="$WINDOW_X,$WINDOW_Y" \
      --ozone-platform=wayland \
      $BROWSER_BASE_ACCEL_FLAGS \
      $BROWSER_ACCEL_FLAGS \
      --noerrdialogs \
      --disable-session-crashed-bubble \
      --disable-background-timer-throttling \
      --disable-backgrounding-occluded-windows \
      --disable-renderer-backgrounding \
      --no-first-run \
      --password-store=basic \
      --disable-pinch \
      --overscroll-history-navigation=0 \
      --enable-features="$BROWSER_FEATURES" \
      --user-data-dir="$DATA_DIR/chromium" \
      "$URL#ld-kiosk=$KIOSK_SESSION_TOKEN" 2>>"$BROWSER_LOG_FILE" &
  else
    "$BROWSER" \
      --kiosk \
      --start-maximized \
      --ozone-platform=wayland \
      $BROWSER_BASE_ACCEL_FLAGS \
      $BROWSER_ACCEL_FLAGS \
      --noerrdialogs \
      --disable-infobars \
      --disable-session-crashed-bubble \
      --disable-background-timer-throttling \
      --disable-backgrounding-occluded-windows \
      --disable-renderer-backgrounding \
      --no-first-run \
      --password-store=basic \
      --disable-pinch \
      --overscroll-history-navigation=0 \
      --enable-features="$BROWSER_FEATURES" \
      --user-data-dir="$DATA_DIR/chromium" \
      "$URL#ld-kiosk=$KIOSK_SESSION_TOKEN" 2>>"$BROWSER_LOG_FILE" &
  fi
  BROWSER_PID=$!
}

while :; do
  if ! start_server; then
    SERVER_RECOVERY_COUNT=$((SERVER_RECOVERY_COUNT + 1))
    write_watchdog_state "server-start-failed"
    printf 'LibreDisplay server failed to start; retrying in %s seconds.\n' "$SERVER_RESTART_DELAY" >&2
    sleep "$SERVER_RESTART_DELAY"
    [ "$SERVER_RESTART_DELAY" -ge 30 ] || SERVER_RESTART_DELAY=$((SERVER_RESTART_DELAY * 2))
    [ "$SERVER_RESTART_DELAY" -le 30 ] || SERVER_RESTART_DELAY=30
    continue
  fi

  SERVER_STARTED_AT=$(date +%s)
  CURRENT_SERVER_ONLY=$(read_server_only)
  if [ "$CURRENT_SERVER_ONLY" = "1" ]; then
    rm -f "$KIOSK_HEARTBEAT_FILE" "$KIOSK_LIVENESS_FILE" "$KIOSK_PERFORMANCE_FILE" 2>/dev/null || true
    write_watchdog_state "server-only"
    printf 'LibreDisplay server-only mode active: no local Chromium kiosk will be launched.\n' >&2
  elif ! launch_browser; then
    write_watchdog_state "browser-unavailable"
    printf 'LibreDisplay Chromium was not found; server remains available without a local kiosk.\n' >&2
  fi
  SERVER_HEALTH_FAILURES=0
  SERVER_FORCED_RECOVERY=0
  while kill -0 "$SERVER_PID" 2>/dev/null; do
    if ! curl -fsS --max-time 4 "http://127.0.0.1:${DASHBOARD_PORT}/healthz" >/dev/null 2>&1; then
      SERVER_HEALTH_FAILURES=$((SERVER_HEALTH_FAILURES + 1))
      if [ "$SERVER_HEALTH_FAILURES" -ge 6 ]; then
        SERVER_RECOVERY_COUNT=$((SERVER_RECOVERY_COUNT + 1))
        SERVER_FORCED_RECOVERY=1
        write_watchdog_state "server-health-failed"
        printf 'LibreDisplay server health check failed repeatedly; restarting server and kiosk.\n' >&2
        kill "$SERVER_PID" 2>/dev/null || true
        break
      fi
    else
      SERVER_HEALTH_FAILURES=0
    fi

    DESIRED_SERVER_ONLY=$(read_server_only)
    if [ "$DESIRED_SERVER_ONLY" != "$CURRENT_SERVER_ONLY" ]; then
      CURRENT_SERVER_ONLY=$DESIRED_SERVER_ONLY
      if [ "$CURRENT_SERVER_ONLY" = "1" ]; then
        write_watchdog_state "server-only"
        if [ -n "$BROWSER_PID" ]; then
          kill "$BROWSER_PID" 2>/dev/null || true
          wait "$BROWSER_PID" 2>/dev/null || true
          BROWSER_PID=""
        fi
        rm -f "$KIOSK_HEARTBEAT_FILE" "$KIOSK_LIVENESS_FILE" "$KIOSK_PERFORMANCE_FILE" 2>/dev/null || true
        printf 'LibreDisplay switched to server-only mode; local Chromium kiosk stopped.\n' >&2
      else
        write_watchdog_state "server-only-disabled"
        if ! launch_browser; then
          write_watchdog_state "browser-unavailable"
          printf 'LibreDisplay server-only mode was disabled, but Chromium is unavailable.\n' >&2
        fi
      fi
      sleep 1
      continue
    fi

    if [ "$CURRENT_SERVER_ONLY" = "1" ]; then
      sleep 5
      continue
    fi

    DESIRED_BROWSER_MODE=$(read_display_mode)
    if [ -n "$BROWSER_PID" ] && [ "$DESIRED_BROWSER_MODE" != "$CURRENT_BROWSER_MODE" ]; then
      write_watchdog_state "display-mode-$DESIRED_BROWSER_MODE"
      kill "$BROWSER_PID" 2>/dev/null || true
      wait "$BROWSER_PID" 2>/dev/null || true
      BROWSER_PID=""
      launch_browser || true
      sleep 1
      continue
    fi

    if [ -z "$BROWSER_PID" ] || ! kill -0 "$BROWSER_PID" 2>/dev/null; then
      [ -z "$BROWSER_PID" ] || wait "$BROWSER_PID" 2>/dev/null || true
      BROWSER_PID=""
      BROWSER_RECOVERY_COUNT=$((BROWSER_RECOVERY_COUNT + 1))
      write_watchdog_state "browser-exited"
      sleep "$BROWSER_RESTART_DELAY"
      [ "$BROWSER_RESTART_DELAY" -ge 30 ] || BROWSER_RESTART_DELAY=$((BROWSER_RESTART_DELAY * 2))
      [ "$BROWSER_RESTART_DELAY" -le 30 ] || BROWSER_RESTART_DELAY=30
      launch_browser || true
    elif [ "$DASHBOARD_KIOSK_WATCHDOG" = "1" ]; then
      NOW=$(date +%s)
      if [ "$BROWSER_ACCEL_VERIFIED" = "0" ] && is_pi_accel_profile "$BROWSER_ACCEL_PROFILE" && [ $((NOW - BROWSER_STARTED_AT)) -ge 20 ]; then
        GRAPHICS_SAMPLE=$(stat -c %Y "$KIOSK_PERFORMANCE_FILE" 2>/dev/null || printf '0')
        GRAPHICS_STATE=unknown
        if [ "$GRAPHICS_SAMPLE" -gt "$BROWSER_GRAPHICS_LAST_SAMPLE" ]; then
          BROWSER_GRAPHICS_LAST_SAMPLE=$GRAPHICS_SAMPLE
          BROWSER_GRAPHICS_PROBES=$((BROWSER_GRAPHICS_PROBES + 1))
          GRAPHICS_RESULT=$(heartbeat_graphics_state)
          GRAPHICS_STATE=${GRAPHICS_RESULT%%:*}
          GRAPHICS_PROBE=${GRAPHICS_RESULT##*:}
          case "$GRAPHICS_PROBE" in *[!0-9]*|'') GRAPHICS_PROBE=0 ;; esac
          if [ "$GRAPHICS_STATE" = "hardware" ]; then
            BROWSER_GRAPHICS_FAILURES=0
          elif [ "$GRAPHICS_PROBE" -gt "$BROWSER_GRAPHICS_LAST_PROBE" ]; then
            BROWSER_GRAPHICS_LAST_PROBE=$GRAPHICS_PROBE
            case "$GRAPHICS_STATE" in
              software|unavailable) BROWSER_GRAPHICS_FAILURES=$((BROWSER_GRAPHICS_FAILURES + 1)) ;;
              *) BROWSER_GRAPHICS_FAILURES=0 ;;
            esac
          else
            GRAPHICS_STATE=unknown
          fi
        fi
        if [ "$GRAPHICS_STATE" = "hardware" ] && [ "$BROWSER_ACCEL_VERIFIED" = "0" ]; then
          BROWSER_ACCEL_VERIFIED=1
          persist_accel_profile
          write_watchdog_state "browser-hardware-graphics"
          printf 'LibreDisplay verified Chromium hardware graphics with profile %s; profile persisted.\n' "$BROWSER_ACCEL_PROFILE" >&2
        elif { [ "$GRAPHICS_STATE" = "software" ] || [ "$GRAPHICS_STATE" = "unavailable" ]; } && [ "$BROWSER_ACCEL_VERIFIED" = "0" ] && [ "$BROWSER_GRAPHICS_FAILURES" -ge 3 ] && [ $((NOW - BROWSER_STARTED_AT)) -ge 90 ] && { [ "$GRAPHICS_STATE" = "software" ] || [ "$BROWSER_ACCEL_FROM_PERSISTED" = "0" ]; }; then
          FAILED_PROFILE=$BROWSER_ACCEL_PROFILE
          rm -f "$BROWSER_ACCEL_PROFILE_FILE" 2>/dev/null || true
          if advance_accel_profile_after_failure; then
            BROWSER_RECOVERY_COUNT=$((BROWSER_RECOVERY_COUNT + 1))
            write_watchdog_state "browser-graphics-profile-$FAILED_PROFILE-failed"
            printf 'LibreDisplay could not create hardware WebGL with Chromium profile %s; retrying with %s.\n' "$FAILED_PROFILE" "$BROWSER_ACCEL_PROFILE" >&2
            kill "$BROWSER_PID" 2>/dev/null || true
            wait "$BROWSER_PID" 2>/dev/null || true
            BROWSER_PID=""
            clear_chromium_gpu_caches
            launch_browser
            sleep 2
            continue
          else
            BROWSER_ACCEL_VERIFIED=2
            write_watchdog_state "browser-graphics-profiles-exhausted"
            printf 'LibreDisplay exhausted bounded Chromium hardware profiles; keeping the current kiosk available and reporting the failure remotely.\n' >&2
          fi
        fi
      fi
      NOW=$(date +%s)
      TIMEOUT=$DASHBOARD_KIOSK_HEARTBEAT_TIMEOUT
      case "$TIMEOUT" in *[!0-9]*|'') TIMEOUT=150 ;; esac
      [ "$TIMEOUT" -lt 90 ] && TIMEOUT=90
      sample_kiosk_liveness
      if [ "$BROWSER_STALE_CHECKS" -ge 3 ]; then
        BROWSER_RECOVERY_COUNT=$((BROWSER_RECOVERY_COUNT + 1))
        write_watchdog_state "browser-heartbeat-stale"
        printf 'LibreDisplay kiosk heartbeat became stale; restarting Chromium.\n' >&2
        kill "$BROWSER_PID" 2>/dev/null || true
        wait "$BROWSER_PID" 2>/dev/null || true
        BROWSER_PID=""
        sleep "$BROWSER_RESTART_DELAY"
        [ "$BROWSER_RESTART_DELAY" -ge 30 ] || BROWSER_RESTART_DELAY=$((BROWSER_RESTART_DELAY * 2))
        [ "$BROWSER_RESTART_DELAY" -le 30 ] || BROWSER_RESTART_DELAY=30
        launch_browser
      elif [ "$STALE" = "0" ]; then
        BROWSER_RESTART_DELAY=2
      fi
    fi
    sleep 5
  done

  if [ -n "$BROWSER_PID" ]; then
    kill "$BROWSER_PID" 2>/dev/null || true
    wait "$BROWSER_PID" 2>/dev/null || true
    BROWSER_PID=""
  fi
  wait "$SERVER_PID" 2>/dev/null || true
  SERVER_PID=""
  if [ "$SERVER_FORCED_RECOVERY" = "0" ]; then
    SERVER_RECOVERY_COUNT=$((SERVER_RECOVERY_COUNT + 1))
    write_watchdog_state "server-exited"
  fi
  NOW=$(date +%s)
  if [ "$SERVER_STARTED_AT" -gt 0 ] && [ $((NOW - SERVER_STARTED_AT)) -ge 300 ]; then
    SERVER_RESTART_DELAY=3
  else
    [ "$SERVER_RESTART_DELAY" -ge 30 ] || SERVER_RESTART_DELAY=$((SERVER_RESTART_DELAY * 2))
    [ "$SERVER_RESTART_DELAY" -le 30 ] || SERVER_RESTART_DELAY=30
  fi
  printf 'LibreDisplay server stopped; restarting in %s seconds.\n' "$SERVER_RESTART_DELAY" >&2
  sleep "$SERVER_RESTART_DELAY"
done
