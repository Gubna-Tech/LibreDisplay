# LibreDisplay


**Your home. Your dashboard. Your data.**  
Free, open-source, self-hosted home dashboards for Raspberry Pi, Docker, NAS, mini PCs, and modern browsers.

<p align="center">
  <img src="assets/libredisplay-promo.png" alt="LibreDisplay dashboard" width="720">
</p>

## Quick start — Raspberry Pi

Use a current Raspberry Pi OS **with Desktop**, then paste this into Terminal:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Gubna-Tech/LibreDisplay/v1.16.99/scripts/install-one-line.sh)"
```

The bootstrap validates the pinned **v1.16.99** release before starting the installer. It preserves completed installations and user data. If a first installation was interrupted, running the same command again safely resumes it; use `libredisplay update` only after a completed install. Reboot when prompted.

> Raspberry Pi OS Lite is not supported by the native kiosk installer. A native Pi can, however, be switched to **Server-only mode** after installation so it runs LibreDisplay without launching a local webpage. Docker/NAS/Linux server deployments are already server-style hosts.

## First setup

A new installation opens the setup wizard automatically. It walks through the display name, exact weather location, calendars, background, performance, alerts, appearance, Remote Access, **Pi host mode**, and recovery.

Choose **Display + server** for a normal wall dashboard, or **Server only** when the Pi should host LibreDisplay for other Pis/tablets/TVs/browsers without opening Chromium locally. You can change this later under **Settings > System > Raspberry Pi host mode** or over SSH with `libredisplay server-only on|off`.

For the full task-oriented installation, setup, Settings, terminal, troubleshooting, recovery, deployment, and reference handbook, see **[HELP.md](HELP.md)**.

## Using LibreDisplay

<details>
<summary><strong>Features &amp; highlights</strong></summary>

- Weather, forecasts, alerts, NatureScape scenes, and up to two independently configurable dog or cat companions
- Compact glass hourly micro-cards plus optional larger Showcase forecast scenes with selectable landscape themes
- ICS/iCalendar feeds, `.ics` imports, plus optional holiday/astronomy add-ons
- Stock, Google Photos, local media, and NAS backgrounds
- Family, chores, rewards, tasks, alerts, integrations, and custom data
- Live regional [LibreWindmaps](https://github.com/Gubna-Tech/LibreWindmaps) maps with optional on-device hosting, selectable wind mode, area and zoom
- Per-display layouts, themes, accessibility, and deep Arrange controls
- Multiple displays, Owner/Editor/Viewer roles, and read-only Display Links
- One-time Owner-device enrollment with short codes and QR setup
- Raspberry Pi **Display + server** and **Server-only** host modes
- OLED care: dimming, quiet hours, deep protection, and pixel shifting
- Self-hosted operation with no LibreDisplay cloud account or telemetry

</details>

### Compatible devices

| Device / role | Run server | Native wall kiosk | Server-only host | Read-only viewer | Remote settings |
|---|:---:|:---:|:---:|:---:|:---:|
| Raspberry Pi 3 / 4 / 5 + Pi OS Desktop | ✅ | ✅ | ✅ | ✅ | ✅ |
| Linux mini PC / Docker host | ✅ | ❌ | ✅ | ✅ | ✅ |
| NAS with Docker / Compose | ✅ | ❌ | ✅ | ❌ | ✅* |
| Tablet, TV, phone, or desktop browser | ❌ | ❌ | ❌ | ✅ | ✅ |

\*Use a browser connected to the LibreDisplay server.

For local media or NAS shares, run the helper you need: `~/libredisplay/scripts/setup-media.sh` or `~/libredisplay/scripts/setup-nas.sh`.

## FAQ and troubleshooting

> [!TIP]
> **Start here when something is unclear.** The FAQ is split into small, collapsible topics so you can scan it like a human instead of opening one giant wall of text. For step-by-step procedures and deeper explanations, use the **[LibreDisplay Help & Setup Guide](HELP.md)**.

<details>
<summary><strong>Installation, first setup, and privacy</strong></summary>

**Does LibreDisplay require a cloud account?**  
No. LibreDisplay is self-hosted. External weather, calendar, photo, or integration providers are contacted only when you choose to use them.

**Does LibreDisplay send analytics or telemetry?**  
LibreDisplay does not require analytics or telemetry. Your dashboard configuration lives on your server.

**What should I do immediately after installation?**  
Complete the setup wizard, verify the exact weather location, choose the Pi host mode, create a recovery baseline, then add only the features you need.

**Can I rerun the setup wizard?**  
Yes. Use **Settings > Home > Run setup wizard**. The full Settings interface remains available at all times.

**Should I expose LibreDisplay directly to the public Internet?**  
No. Keep it on a trusted LAN or private VPN. Do not port-forward the built-in web server.

**Where is the detailed documentation?**  
Open **[HELP.md](HELP.md)** for installation, configuration, every major Settings area, terminal commands, troubleshooting, recovery, and tips.

</details>

<details>
<summary><strong>Raspberry Pi, displays, and Server-only mode</strong></summary>

**What is Server-only mode?**  
The Pi keeps the LibreDisplay server running but does not launch the local Chromium dashboard. Other devices can still display and manage dashboards from that Pi.

**How do I enable or disable Server-only mode?**  
Use the first-run wizard, **Settings > System > Raspberry Pi host mode**, or SSH: `libredisplay server-only on` / `libredisplay server-only off`.

**If I turn Server-only mode on, how do I get the local dashboard back?**  
SSH into the Pi and run `libredisplay server-only off`. The local Chromium kiosk should launch shortly afterward without stopping the server.

**Can one LibreDisplay server run several screens?**  
Yes. Named display endpoints can use independent settings/layouts and separate read-only Display Links while sharing one server.

**Can a phone, tablet, TV, or desktop be a viewer?**  
Yes. Any compatible browser that can reach the server can use a read-only Display Link.

**Which Raspberry Pi models are supported?**  
Pi 3, Pi 4, and Pi 5 with Raspberry Pi OS Desktop are supported by the native installer. Device-aware performance behavior reduces load on weaker hardware.

**Can I use Raspberry Pi OS Lite?**  
Not with the native kiosk installer. Install on Pi OS Desktop and switch to Server-only mode, or use a Docker/server deployment.

</details>

<details>
<summary><strong>Remote Access, Owner devices, and connection addresses</strong></summary>

**How do I add an Owner device?**  
Enable Remote Access, choose **Add Owner Device**, then scan the QR or open the displayed `/connect` address and enter the short-lived one-time code.

**Do I still need to copy a long Owner pairing URL?**  
No. New Owner devices use the stable `/connect` address plus a short-lived one-time code, or the QR for one-scan setup. Existing enrolled Owner devices stay connected. Reusable legacy `/pair?access=…` links are disabled by default; reconnect using a fresh one-time code.

**Can I create a connection code over SSH?**  
Yes. Run `libredisplay connect`. Use `libredisplay addresses` to print the stable connection/login addresses first.

**What is an Owner device?**  
A trusted browser with Owner privileges. Owner devices can be named, reviewed, and revoked individually.

**Can an existing Owner authorize another Owner device?**  
Yes, as long as Remote Access remains enabled.

**What if `.local` addresses do not work?**  
Run `libredisplay addresses` and use a numeric private-LAN address shown there.

**What is `/login` for?**  
It is the stable sign-in/reconnect page for named Owner, Editor, or Viewer accounts.

**What is a Display Link?**  
A separate read-only credential scoped to one display. It cannot change Settings.

**How do I revoke a lost phone or old computer?**  
Open **Owner devices** in Remote Access and use **Revoke** for that device. Revoking the current browser signs that browser out immediately.

**What does “Reset all remote credentials” do?**  
It invalidates Owner sessions, active one-time codes, legacy pairing credentials, and read-only Display Links without erasing dashboard configuration.

</details>

<details>
<summary><strong>Calendars, weather, backgrounds, and media</strong></summary>

**What calendars are supported?**  
Standard ICS/iCalendar subscription feeds and local `.ics` imports. Sources can be named, colored, ordered, enabled/disabled, and checked independently.

**What are Optional Calendar Add-ons?**  
Opt-in U.S. civic holidays and observances, Christian, Jewish, Islamic, astronomy/clock-change, and cultural events. The U.S. set includes dates such as Presidents’ Day, Columbus/Indigenous Peoples’ Day, Leif Erikson Day, federal Election Day, Flag Day, Patriot Day, Veterans Day, and Thanksgiving. Add-ons are off by default. Each category can be renamed and given its own color, and every built-in date can be individually hidden, renamed, or color-overridden without disabling the rest of its category.

**Why is a calendar missing events?**  
Check that the source is enabled/reachable, verify timezone expectations, then use the feed check/refresh controls. See the calendar troubleshooting section in [HELP.md](HELP.md).

**Can I use local or NAS media?**  
Yes. Native installations include `setup-media.sh` and `setup-nas.sh`; LibreDisplay can also use stock and supported photo sources.

**What happens when LibreDisplay is offline or the Internet goes down?**  
The local server and local content keep working. External providers cannot fetch fresh data; cached last-known-good data may remain available where supported.

</details>

<details>
<summary><strong>Performance, motion, and OLED/display care</strong></summary>

**What if animations feel heavy?**  
Start with Automatic mode. Pi 4 uses cached illustrated weather and holiday artwork, reusable fog textures, and compositor-driven sparse winter crystals instead of a fullscreen canvas for a few small particles. The 30 FPS drawing cadence does not automatically suppress companion actions. Check the physical display benchmark and the host cooling/power indicators before changing visual settings.

**Why can Pi 3 look less animated than Pi 4/5?**  
Automatic mode deliberately keeps high-cost scenery static on weaker hardware to keep unattended displays responsive. On Pi 3, companions keep a stable location between synchronized scene refreshes, with pose changes instead of continuous walking.

**How do I diagnose slow rendering?**  
Use **Settings > System > Display performance bottleneck test**, or run `libredisplay doctor` and the field-readiness tooling described in [HELP.md](HELP.md).

**Can LibreDisplay protect OLED displays?**  
Yes. Pixel shifting, idle dimming, Quiet Hours, deep-black protection, temporary wake behavior, and related timing/intensity controls are independently configurable.

**Can Quiet Hours be off while pixel shifting stays on?**  
Yes. Display-protection features are intentionally granular rather than bundled.

</details>

<details>
<summary><strong>Updates, backups, recovery, and Terminal</strong></summary>

**How do I check status over SSH?**  
Run `libredisplay status`. For a broader quick check use `libredisplay doctor`.

**How do I see connection addresses?**  
Run `libredisplay addresses`. Add `--include-display-links` only when you intentionally need the credential-bearing read-only links.

**How do I update LibreDisplay?**  
Use **Settings > System > Software update** or run `libredisplay check` followed by `libredisplay update`.

**Are settings preserved during updates?**  
Supported updates preserve configuration, endpoints, local data/media, profiles, and custom plugins while using rollback/recovery safeguards.

**How do I create a backup?**  
Run `libredisplay backup` or the underlying `~/libredisplay/scripts/backup.sh`.

**Can I recover from a bad update?**  
Yes. LibreDisplay keeps update rollback/recovery tooling and backups. See **Recovery** in [HELP.md](HELP.md) before manually editing data files.

**Where can I see logs?**  
Use `libredisplay logs`, `libredisplay logs --type update`, or `libredisplay logs --type rollback`.

</details>

<details>
<summary><strong>Customization, integrations, and common UI problems</strong></summary>

**Can each display have a different layout?**  
Yes. Named displays have independent configuration, and Profiles/Scenes can deliberately reuse or schedule layouts.

**Can I add integrations or custom data?**  
Yes. LibreDisplay includes integrations/plugins and custom data blocks. Only provide credentials to providers you trust.

**Settings looks wrong after an update. What first?**  
Perform a full browser refresh, confirm you are editing the intended named display, then run `libredisplay doctor` if the problem persists.

**The dashboard will not load. What should I check?**  
Run `libredisplay status`, `libredisplay doctor`, and `curl http://127.0.0.1:8787/healthz` from the server. The troubleshooting decision tree in [HELP.md](HELP.md) covers the next steps.

</details>

## Terminal commands

The native Pi installation provides one main CLI:

```bash
libredisplay --help
```

Common commands:

| Task | Command |
|---|---|
| Overall status | `libredisplay status` |
| LAN/VPN addresses | `libredisplay addresses` |
| New Owner connection code | `libredisplay connect` |
| Remote Access status | `libredisplay remote status` |
| Pi host mode status | `libredisplay server-only status` |
| Enable Server-only mode | `libredisplay server-only on` |
| Disable Server-only mode | `libredisplay server-only off` |
| Quick diagnostics | `libredisplay doctor` |
| Recent browser log | `libredisplay logs` |
| Update check | `libredisplay check` |
| Update | `libredisplay update` |
| Sensitive backup | `libredisplay backup` |

See **[HELP.md](HELP.md)** and open **9. Terminal and SSH reference** for complete usage, aliases, and recovery examples.

## Updating LibreDisplay

Native installs show updates in **Settings > System > Software update**. From Terminal:

```bash
libredisplay check && libredisplay update
```

Supported updates keep settings, media, display endpoints, and custom plugins.

## Docker / NAS / TrueNAS SCALE

Docker Engine/Desktop and Docker Compose v2 users can install the pinned release with one command:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Gubna-Tech/LibreDisplay/v1.16.99/scripts/docker-install-one-line.sh)"
```

The installer creates `~/libredisplay-docker`, downloads `docker/docker-compose.deploy.yml` from the pinned release, creates persistent `data/` and `media/` directories, and starts the server on port `8787` for the trusted LAN. It tries the public multi-architecture container image first; if it cannot pull that image, it downloads the matching tagged source and builds locally using Docker. A published GitHub tag and a working Docker daemon are required for either path. The installer checks container health before reporting success. **First-time Docker access:** the installer also prints a short-lived, one-time Owner connection link. Open that link on the browser you want to manage LibreDisplay from; opening the ordinary dashboard URL before pairing will show an Owner authorization error because Docker networking is not a local Owner session. Keep the code private and use it within approximately 10 minutes.

**Choose the right folders**

| Container path | Access | What belongs there |
| --- | --- | --- |
| `/data` | Read and write | Settings, accounts, pairing and cache. Keep this volume when updating. |
| `/media` | Read only | Photos and videos. In Settings → Backgrounds, enter `/media` or a subfolder such as `/media/Family`. |

For example, to use an existing dataset with TrueNAS, replace just the media line under the service’s `volumes` with `- /mnt/pool/photos:/media:ro`. Replace the sample path with your dataset. Leave the data volume in place. The image runs as UID and GID 10001 by default. Grant that account read access to photos and traversal access to their directories. A host folder mounted at `/data` also needs write access. The one-line installer uses the identity in its `.env` file.

If a port is occupied, change only the host port. For example, `18788:8787` means you open port 18788 in your browser. For the one-line installer set `DASHBOARD_PORT` in ``/libredisplay-docker/.env` and run `docker compose up -d` from that directory. Use `docker compose ps` there to check health. If startup fails, check the container logs for a folder permission or port error. Keep logs private.

**TrueNAS SCALE 24.10+ — no terminal required for a new install:**

1. Open **Apps > Discover > ⋮ > Install via YAML**, name the app `libredisplay`, then paste the entire [`docker/truenas-compose.yml`](docker/truenas-compose.yml) file from this release. This is a standalone, ready-to-paste configuration; it does not need the source ZIP, Compose commands, a Docker Hub account, or manual variables.
2. Click **Save**, wait for the app to become running/healthy, and open its **Logs** in TrueNAS.
3. Find **`LibreDisplay NAS FIRST-TIME OWNER SETUP`** and the `One-time Owner code`. On a trusted device open `http://YOUR-NAS-IP:18787/` (replace `YOUR-NAS-IP` with the NAS address). The first-time setup page asks for the code, a device name, and a **new Owner username and password of your choice**. **There are no default login credentials.** Complete this step before using the regular login screen. Codes expire after 10 minutes and are single-use. **If the code expires before enrollment, restart the unpaired TrueNAS app and read the newest logs.** Protect your logs because they temporarily contain this code.
4. Open `http://YOUR-NAS-IP:18787/` from that paired browser. Keep the NAS port private to your LAN/VPN; never forward it to the public Internet.

The ready-made YAML creates a persistent Docker data volume; settings survive restarts and image upgrades. Media starts with an empty read-only volume; to use your photos, replace that mount with a readable TrueNAS dataset path (details in `HELP.md`). For an *existing* installation, LibreDisplay does not automatically grant a new Owner code on restart: use an already paired Owner browser to add devices, or use the manual recovery command below if access is lost. App logs retain older expired codes; use only the newest code while setting up.

**Manual Owner recovery (existing deployments only):** in the TrueNAS app's container shell, run the command below to create a fresh one-time code, then enter it at `http://YOUR-NAS-IP:18787/connect`. This is not necessary for a new installation.

```sh
python3 - <<'PY_OWNER'
import json, urllib.request
request = urllib.request.Request('http://127.0.0.1:8787/api/owner-enrollment',
    data=b'{"action":"create"}',
    headers={'Content-Type':'application/json','Origin':'http://127.0.0.1:8787'}, method='POST')
print(json.load(urllib.request.urlopen(request, timeout=5))['code'])
PY_OWNER
```

For manual source builds, run `./scripts/docker-setup.sh` from the extracted release. It uses `docker/docker-compose.yml` (with the project root as the build context), so app code, plugins, data and media remain in their existing project locations. To use Compose directly, run `docker compose -f docker/docker-compose.yml up -d --build` from the release root. For source deployment updates, use `./scripts/docker-setup.sh update`; for the one-line deployment, re-run the pinned one-line installer for a newer published release. Docker/NAS hosts are server-oriented and do not use the native Pi Chromium kiosk manager.

## Remote access and privacy

LibreDisplay is for a trusted home network or encrypted private VPN. Do **not** port-forward it directly to the public Internet. The built-in server uses HTTP; do not enter credentials or access private display data over an untrusted network.

Use **Add Owner Device** to authorize a trusted browser with a short-lived, single-use code or QR. `/login` remains available for named-account sign-in/reconnect, and each **Display Link** is read-only for one screen.

LibreDisplay needs no cloud account and sends no analytics or telemetry. External integrations only contact services you choose. Keep Display Links, enrollment codes, configuration backups, and provider credentials private. Report suspected vulnerabilities privately through the repository’s Security tab when private vulnerability reporting is available.

The remote Owner dashboard renders animations in your browser using the Pi’s layout dimensions. It follows the kiosk’s background selection and matching Deadhead quotes and shows. Network updates can take a few seconds. Birds, dogs and video playback run locally, so their exact positions and timing can differ.

Arrange Layout edits the live remote dashboard at the physical screen's reported CSS dimensions. It does not require screenshot capture, a Wayland compositor, or live draft updates on the kiosk. The physical display remains on its saved layout until Save & Lock succeeds. Editing directly on the kiosk continues to preview changes locally.

Fit to window centers the entire dashboard and preserves its proportions. Quick Access and Arrange both offer a 100% view with scrolling for native CSS pixels. This preference stays in the remote browser and does not change the saved layout. Drag, resize or reorder blocks in the remote editor; Save & Lock saves the layout and requests its application on the physical display. Cancel discards unsaved edits without changing the wall display.

## Documentation

- **[HELP.md](HELP.md)** — comprehensive task-oriented setup, Settings, Terminal, deployment, troubleshooting, recovery, and reference guide
- **[LICENSE](LICENSE)** — MIT License

## Open source

LibreDisplay is released under the **[MIT License](LICENSE)**.  
Copyright (c) 2026 Gubna.
