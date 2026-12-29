# RustDesk Server Deployment Runlog

## 2026-03-11 — Deploy Aspendora Remote to DESKTOP-3E2A8N6 (CWA ID 108)

### Deployment via CWA API
- **Timestamp**: 2026-03-11
- **Goal**: Install and configure Aspendora Remote agent on DESKTOP-3E2A8N6 (Windows 11)
- **Method**: Python scripts using CWA CommandExecute API (Command ID 2)
- **CWA Computer ID**: 108

### Results

**1. Pre-flight Checks**
- No existing Aspendora Remote installation found (NOT_INSTALLED)
- No old RustDesk installation found (NO_OLD_RUSTDESK)
- Computer online, Windows 11 Business x64

**2. Download & Install**
- Downloaded `rustdesk-1.4.6-x86_64.exe` (24,172,136 bytes) from GitHub nightly release
- Silent install completed successfully
- Binary installed as: `C:\Program Files\Aspendora Remote\Aspendora Remote.exe` (v1.4.6+64)
- Service "Aspendora Remote" auto-started

**3. Configuration**
- `Aspendora Remote2.toml` written with full server config:
  - rendezvous_server = rd.aspendora.com
  - custom-rendezvous-server = rd.aspendora.com
  - relay-server = rd.aspendora.com
  - api-server = https://rd.aspendora.com
  - direct-server = Y, allow-auto-disconnect = Y, enable-audio = N

**4. Password**
- Set via CLI: `"Aspendora Remote.exe" --password <REDACTED-in-Keeper>` -> "Done!"
- Password stored encrypted in config: `password = '[REDACTED]'`

**5. RustDesk ID**
- **RustDesk ID: 144370270**
- Retrieved via `--get-id` CLI flag

**6. Service Status**
- Service: Aspendora Remote - RUNNING (WIN32_OWN_PROCESS, STOPPABLE)
- Multiple log directories created (server, service, tray, check-hwcodec-config, etc.)

### CWA API Notes
- Pipe `|` characters in PowerShell commands get split by CWA's `!!!` delimiter into separate Parameters array entries. Use `cmd.exe` commands with `type` instead of PowerShell pipes for reading files.
- `powershell.exe!!!/c -Command` causes "-Command is not recognized" error but the rest of the command still executes (harmless).
- `timeout /t N /nobreak` causes "Input redirection not supported" in CWA — use `ping -n N 127.0.0.1 > nul` instead for delays.

---

## 2026-03-09 — Check Aspendora Remote Agent State on 3E-ADMINPC

### Agent State Check via CWA API
- **Timestamp**: 2026-03-09
- **Goal**: Verify Aspendora Remote agent is running correctly on 3E-ADMINPC
- **Important**: Computer ID for 3E-ADMINPC is **197** (not 2 as previously recorded)
- **Method**: Python script using CWA CommandExecute API (Command ID 2)

#### Results

**1. Running Processes**
- `rustdesk.exe` PID 4148 (Services session 0) — 20,544 KB — this is the service
- `rustdesk.exe` PID 4564 (Console session 1) — 35,156 KB — this is the tray/UI
- No "aspendora*" processes found (executable is still named `rustdesk.exe`)

**2. Service Configuration**
- Service Name: `Aspendora Remote`
- Display Name: `Aspendora Remote Service`
- Start Type: AUTO_START
- Binary: `"C:\Program Files\Aspendora Remote\rustdesk.exe" --service`
- Runs as: LocalSystem
- Status: Running correctly

**3. Config File** (`Aspendora Remote.toml`)
- Has `enc_id`, `salt`, `key_pair`, `key_confirmed = true`
- `keys_confirmed.rd = true` — relay/rendezvous key is confirmed
- Config is under `C:\Windows\ServiceProfiles\LocalService\AppData\Roaming\Aspendora Remote\config\`

**4. Server Log** (rustdesk_rCURRENT.log)
- Started at 2026-03-09 13:40:20 as SYSTEM user
- IPC server running at `\\.\pipe\Aspendora Remote\query`
- NAT test: ASYMMETRIC (78ms) — tested against rd.aspendora.com:21116 and :21115
- IPv6 STUN failed (expected — no IPv6 on this network)
- Rendezvous mediator started: `rd.aspendora.com:21116`
- Latency to rendezvous server: 10.5ms
- Hardware codec detected: Intel QSV (h264_qsv, hevc_qsv encode; h264/hevc D3D11VA decode)
- Printer service init failed (expected — service account lacks printer driver access)
- sysinfo updated successfully

**5. Firewall Rules**
- `Aspendora Remote Service` — Inbound Allow — Enabled
- `Aspendora Remote Service` — Outbound Allow — Enabled

#### Summary
The Aspendora Remote agent on 3E-ADMINPC is **healthy and fully operational**:
- Service running as AUTO_START, both service and UI processes active
- Connected to rd.aspendora.com rendezvous server with 10.5ms latency
- NAT type: ASYMMETRIC (may need relay for some connections)
- Firewall rules properly configured (inbound + outbound allow)
- Key exchange confirmed with server

---

## 2026-03-09 — Service Name Space Bug Fix + Agent Reinstall

### Step 13: Fix service name space bug in windows.rs
- **Goal**: Fix `sc create/stop/delete` and `taskkill` commands that break when app name contains spaces
- **What**: Quoted all `{app_name}` references in `sc` and `taskkill` commands across 5 code sections:
  - Line 1666-1667: uninstall `sc stop/delete`
  - Line 2931-2932: uninstall service `sc stop/delete`
  - Line 2961: update `taskkill`
  - Line 3132: restore service `sc start`
  - Line 3164: update `sc stop`
  - Line 3449-3454: import config `sc stop/delete/create/start`
  - Line 3472-3473: create service `sc create/start`
- **Files changed**: `src/platform/windows.rs`
- **Commit**: `397b13951` — "Fix service name space bug: quote app name in all sc/taskkill commands"
- **Build**: Run 22839480888 triggered, ~1h15m expected

### Step 14: Uninstall old agent on 3E-ADMINPC
- **Goal**: Remove old agent before reinstalling with fixed build
- **What**: Via CWA Command ID 2 (computer 197): stopped service, deleted service, killed processes, removed install directory
- **Result**: `[SC] DeleteService SUCCESS`, `Uninstall complete`

### Step 15: Reinstall with new build
- **Build**: 22839480888 completed — Windows x86_64 signed and published
- **What**: Downloaded `rustdesk-1.4.6-x86_64.exe` from nightly release via CWA PowerShell, ran `--silent-install`
- **Issue found**: Service created with binary path `Aspendora Remote.exe` but actual file is `rustdesk.exe` — install flow was missing the `rename_exe_cmd` step
- **Workaround**: Manually recreated service with correct path via `sc.exe create/start`
- **Result**: Service running (PID 960), device online in console, heartbeats flowing

### Step 16: Fix install exe rename bug
- **Goal**: Install flow should rename `rustdesk.exe` to `{app_name}.exe` so service binary path resolves
- **What**: Added `rename_exe_cmd(&src_exe, &path)?` to install command sequence, after `copy_exe` and before registry/service commands
- **Root cause**: Update flow had `rename_exe` but install flow didn't — missing from the format string
- **File changed**: `src/platform/windows.rs` (line ~1597)
- **Commit**: `85e4a0200` — "Fix install: add exe rename step so service binary path resolves"
- **Note**: This fix will take effect in the next nightly build; current 3E-ADMINPC install was manually fixed

### Step 17: Fix "Reset by the peer" — relay key mismatch
- **Timestamp**: 2026-03-09
- **Goal**: Fix "Reset by the peer" error when attempting remote connections
- **Root cause**: hbbs and hbbr containers had **different keypairs** because they used separate Docker volumes (`rustdesk_hbbs_data` and `rustdesk_hbbr_data`). Each generated its own key independently on March 5. Since NAT type is ASYMMETRIC, all connections must go through hbbr relay — and relay rejected every attempt with "invalid key".
  - hbbs key: `H81NU8YkQerS+ZYgMuCqfzwDC40EIBopeIJdBvb+NX0=`
  - hbbr key: `q2OG33Wcvegb8TC+lvcpzx+TGLkGiaCAkOpTbTRkRf0=` (WRONG)
  - hbbr logs: `WARN Relay authentication failed from ... - invalid key` (every attempt)
- **Fix**:
  1. Copied hbbs private/public keypair to shared host dir `/opt/docker/rustdesk/data/`
  2. Updated `docker-compose.yml`: both containers now use bind mount `/opt/docker/rustdesk/data:/root` (removed separate named volumes)
  3. Recreated both containers with `docker compose up -d`
  4. Verified both containers report same key: `H81NU8YkQerS+ZYgMuCqfzwDC40EIBopeIJdBvb+NX0=`
  5. Restarted Aspendora Remote service on 3E-ADMINPC
  6. Agent re-registered with hbbs, no "invalid key" errors in hbbr
- **Files changed**: `server-deploy/docker-compose.yml` (bind mount replaces named volumes)
- **Also done**: Set permanent password `<REDACTED-in-Keeper>` on 3E-ADMINPC for unattended access, and copied `rustdesk.exe` → `Aspendora Remote.exe` so `--password` CLI flag works

### Step 18: Set permanent password for unattended access
- **Goal**: Enable unattended remote access (no manual approval needed)
- **What**: Set password `<REDACTED-in-Keeper>` in config file `C:\Windows\ServiceProfiles\LocalService\AppData\Roaming\Aspendora Remote\config\Aspendora Remote.toml`
- **Method**: Edited config directly via CWA (the `--password` CLI flag failed because `is_installed()` checks for `Aspendora Remote.exe` which didn't exist yet). Also copied `rustdesk.exe` to `Aspendora Remote.exe` in the install dir.
- **Result**: Service encrypted and stored the password on restart. Config shows: `password = '[REDACTED]'`

---

## 2026-03-09 — Vultr Firewall Fix for Port 21114

### Step 12: Open port 21114 on Vultr network firewall
- **Goal**: Allow heartbeat/sysinfo traffic from RustDesk clients to reach the console backend on port 21114
- **What**: Added TCP port 21114 rule (source `0.0.0.0/0`) to Vultr "Local" firewall group `7a4f8242-2c9b-49f6-8c75-f8ecb3f1d661` via Vultr API
- **Why**: Port was open at the OS/Docker level but blocked by Vultr's network firewall. The firewall had TCP 21115:21119 but NOT 21114.
- **Result**: Rule ID 39 created. Port 21114 immediately reachable.
- **Verification**:
  - `nc -z rd.aspendora.com 21114` → succeeded
  - `curl http://rd.aspendora.com:21114/api/health` → HTTP 200
  - Backend logs show heartbeat + sysinfo POSTs arriving from 3E-ADMINPC
  - Device 382591997 now shows **online=true**, hostname=3e-adminpc, OS=Windows 11 Enterprise
  - Dashboard stats: 1 online device out of 2 total

---

## 2026-03-08 — Auto-Update Implementation

### Step 1: Backend — Version check + download redirect endpoints
- **Goal**: Provide version check and download redirect endpoints for the RustDesk client auto-update system
- **What**:
  - `POST /api/version/latest` — Extracts actual version from asset filenames (e.g., `rustdesk-1.3.8-x86_64.exe` → `1.3.8`), returns URL pointing to our own `/api/update/release/{version}` endpoint
  - `GET /api/update/release/{version}/{filename}` — Redirects (302) to the actual GitHub asset download URL
  - `GET /api/update/release/{version}` — Redirects to the GitHub release page
  - `GET /api/update/check` — Console UI endpoint with platform/arch filtering
- **Why redirect**: The nightly release tag is "nightly" but asset filenames contain the real version. The client extracts version from URL path and constructs download URLs. By using our own `/api/update/release/{version}` URL format, the version extraction works correctly AND download URLs resolve via our redirect endpoint.
- **Files changed**:
  - `console/backend/app/routes/update.py` — Complete rewrite with redirect logic
  - `console/backend/app/main.py` — Registered update router

### Step 2: Client — Enable update checks for custom clients
- **Goal**: Remove the `is_custom_client()` bypass that prevents update checks
- **What**:
  - Removed `if is_custom_client() { return; }` in `check_software_update()`
  - Added API server URL override in `do_check_software_update()` for custom clients (uses configured API server instead of hardcoded `api.rustdesk.com`)
- **File changed**: `src/common.rs`

### Step 3: Flutter UI — Enable update UI for custom clients
- **What**:
  - `desktop_home_page.dart` — Removed `!bind.isCustomClient()` check in `buildHelpCards()`, updated download/changelog URLs to point to our GitHub repo
  - `desktop_setting_page.dart` — Removed `!bind.isCustomClient()` check for "Check for software update on startup" checkbox
  - `connection_page.dart` (mobile) — Removed `!bind.isCustomClient()` check for update UI, updated download URL
- **Files changed**: 3 Flutter files

### Step 4: Fix nginx X-Forwarded-Proto passthrough
- **What**: Frontend nginx was overwriting `X-Forwarded-Proto` with `$scheme` (always `http` since internal traffic is HTTP). Changed to pass through original `$http_x_forwarded_proto` with `$scheme` fallback.
- **File changed**: `console/frontend/nginx.conf`

### Step 5: Deploy backend + frontend
- **Backend**: Rebuilt and restarted on docker.aspendora.com
- **Frontend**: Rebuilt and restarted (nginx config change)
- **Verified**:
  - `POST /api/version/latest` → `{"url":"https://rd.aspendora.com/api/update/release/1.4.6"}` ✓
  - `GET /api/update/release/1.4.6/rustdesk-1.4.6-aarch64.dmg` → 302 redirect to GitHub ✓
  - `GET /api/update/release/1.4.6` → 302 redirect to GitHub release page ✓
  - Port 21114 path also works: `http://rd.aspendora.com:21114/api/version/latest` ✓

### Step 6: Commit, push, and trigger nightly build
- **Commit**: `4216320d1` — "Enable auto-update for custom clients (Aspendora Remote)"
- **Build**: Run 22821760079 triggered via `gh workflow run`
- **Status**: Build queued, waiting for completion

---

## 2026-03-08 — Add "Connect" Button to Console Frontend

### Step 1: Add Connect button to Devices list page
- **Goal**: Allow admins to initiate a remote desktop connection from the device list
- **What**: Added a Monitor icon button before the Eye/view button in the actions column, visible only for online devices. Clicking opens `rustdesk://connection/new/{device_id}` URI.
- **File changed**: `console/frontend/src/pages/Devices.jsx`
- **Result**: Connect button appears for online devices with indigo hover color and "Remote connect" tooltip

### Step 2: Add Connect button to DeviceDetail page
- **Goal**: Provide a prominent Connect button on the device detail page
- **What**: Added an indigo "Connect" button with Monitor icon in the header area, next to the enable/disable toggle. Only visible when device is online.
- **File changed**: `console/frontend/src/pages/DeviceDetail.jsx`
- **Result**: Prominent Connect button shows in the page header for online devices

## 2026-03-08 — Phase 2: Aspendora Branding

### Step 1: Generate icons from logo
- **Goal**: Replace all RustDesk icons with Aspendora branding
- **Source**: `/Users/lacy/code/rustdesk/letterhead logo reverse source.fw.png` — extracted red roofline mark
- **Design**: Red roofline on dark navy (#1a1a2e) background
- **Generated**: 53 files across all platforms
  - `res/`: icon.png, mac-icon.png, 128x128.png, 64x64.png, 32x32.png, icon.ico, tray-icon.ico, tray PNGs, logo.svg, logo-header.svg
  - `flutter/windows/runner/resources/app_icon.ico`
  - `flutter/macos/Runner/AppIcon.icns` (via iconutil)
  - `flutter/ios/Runner/Assets.xcassets/AppIcon.appiconset/` — 15 size variants
  - `flutter/android/app/src/main/res/mipmap-*/` — 5 densities x 4 variants
  - `flutter/assets/icon.svg`
  - `fastlane/metadata/android/en-US/images/icon.png`

### Step 2: Fix hardcoded "RustDesk" in Flutter UI
- **File**: `flutter/lib/desktop/widgets/tabbar_widget.dart:643`
- **Fix**: Replaced `"RustDesk"` literal with `bind.mainGetAppNameSync()` (returns "Aspendora Remote")
- **Other references**: Translation keys like `translate('About RustDesk')` are lookup keys handled by the i18n system; internal identifiers like `RustDeskMultiWindowManager` left unchanged

### Step 3: Commit and build
- **Commit**: `b486fab2c` — "Replace all app icons with Aspendora branding"
- **Build**: Triggered `Flutter Nightly Build` workflow

---

## 2026-03-08 — Phase 1: Heartbeat + Sysinfo Endpoint Alignment

### Step 1: Add /api/sysinfo endpoint
- **Goal**: Accept the native RustDesk client sysinfo upload
- **What**: Added `POST /api/sysinfo` endpoint that accepts `{cpu, memory, os, hostname, username, version, id, uuid}` and returns `"SYSINFO_UPDATED"` plain text
- **Also**: Updated `HeartbeatPayload` schema to accept native client fields (`uuid`, `ver`, `conns`, `modified_at`)
- **Files**: `console/backend/app/routes/heartbeat.py`, `console/backend/app/schemas/heartbeat.py`
- **Deployed**: Backend rebuilt and restarted on docker.aspendora.com
- **Verified**: Both endpoints return expected responses via port 21114

---

## 2026-03-08 — Port 21114 Nginx Proxy for Console API

### Setup: Proxy port 21114 to aspendora-console-backend
- **Goal**: Expose the console backend API on port 21114 via nginx reverse proxy so RustDesk clients can reach it
- **What**:
  1. Connected `aspendora-console-backend` to `proxy-network` so nginx can reach it
  2. Appended a new `server { listen 21114; }` block to `/opt/docker/nginx/conf.d/rd.aspendora.com.conf` proxying to `aspendora-console-backend:8000`
  3. Added `21114:21114` port mapping to nginx service in `/opt/docker/docker-compose.yml`
  4. Recreated nginx container with `docker compose up -d nginx`
  5. Added `proxy-network` to backend service in `/opt/docker/aspendora-console/docker-compose.yml` for persistence across recreations
- **Files changed on server**:
  - `/opt/docker/nginx/conf.d/rd.aspendora.com.conf` — added server block for port 21114
  - `/opt/docker/docker-compose.yml` — added port 21114 mapping to nginx service
  - `/opt/docker/aspendora-console/docker-compose.yml` — added proxy-network to backend service
- **Verification**: `curl http://rd.aspendora.com:21114/api/heartbeat` returns HTTP 405 (expected), HTTPS on 443 returns 200 (frontend unaffected)

---

## 2026-03-07 — Device List Improvements

### Step 1: Fix device list display (backend)
- **Goal**: Show IP address, merge heartbeat sysinfo (hostname/OS/platform/username) into device responses
- **What**:
  - Added `ip` field to `DeviceInfo` schema (`console/backend/app/schemas/device.py`)
  - Updated `_parse_info()` in `hbbs.py` to extract IP from info blob, strip `::ffff:` prefix
  - Updated `devices.py` to merge heartbeat IP and sysinfo fields into device responses
  - Refactored `_merge_heartbeat()` to accept optional heartbeat object for sysinfo merge
  - Replaced `is_device_online` calls with `get_device_heartbeats` for consistent data access
- **Files changed**: `console/backend/app/routes/devices.py`, `console/backend/app/schemas/device.py`, `console/backend/app/services/hbbs.py`

### Step 2: Fix device list display (frontend)
- **Goal**: Add IP column, fix timezone display, update columns
- **What**:
  - Added IP Address column (monospace font, from `row.info?.ip`)
  - Added User column (from `row.user`)
  - Kept Hostname and Platform columns (populated from heartbeat sysinfo when available)
  - Fixed `formatDate()` to treat plain date strings without timezone as UTC (appends `Z`)
  - Changed from `toLocaleDateString` to `toLocaleString` for proper date+time display
  - Updated search placeholder text
- **Files changed**: `console/frontend/src/pages/Devices.jsx`

### Step 3: Deploy
- **Goal**: Deploy changes to docker.aspendora.com
- **What**: Synced backend and frontend to server, rebuilt containers, restarted
- **Result**: Backend started successfully, alembic migrations ran, containers healthy
- **Commands**: `rsync`, `docker compose build --no-cache backend frontend`, `docker compose up -d`

---

## 2026-03-08 — Entra ID SSO Activation

### Step 1: Create Azure App Registration
- **Goal**: Register the Aspendora Console in Entra ID for OIDC SSO
- **What**: Used `az ad app create` to create app registration
  - Display name: "Aspendora Remote Console"
  - Redirect URI: `https://rd.aspendora.com/api/auth/sso/callback`
  - Single tenant (AzureADMyOrg)
  - ID tokens enabled
- **App (Client) ID**: `d5bcc370-4fca-4199-9e7c-83b33c4be79d`
- **Tenant ID**: `db1a2b88-6458-429d-a3a6-7df2d5d701c0`
- **Client secret**: Created with 2-year expiry (stored on server only)

### Step 2: Configure server environment
- **Goal**: Set Entra env vars on docker.aspendora.com
- **What**: Created `/opt/docker/aspendora-console/.env` with ENTRA_* vars
- Updated `docker-compose.yml` to pass ENTRA_* env vars to backend container
- Restarted backend container

### Step 3: Verify
- **GET /api/auth/sso/enabled** → `{"enabled":true,"provider":"microsoft"}`
- **GET /api/auth/sso/authorize** → Valid Microsoft login URL returned
- Login page should now show "Sign in with Microsoft" button
- SSO users auto-provisioned as `viewer` role on first login

---

## 2026-03-07 — Entra ID OIDC/SSO Research

### Step 1: Research RustDesk Pro OIDC + Entra ID Configuration
- **Goal**: Gather all configuration details for setting up Entra ID (Azure AD) SSO/OIDC with RustDesk Server Pro
- **What**: Searched official RustDesk docs, GitHub issues/discussions, Authelia and authentik integration docs
- **Sources consulted**:
  - https://rustdesk.com/docs/en/self-host/rustdesk-server-pro/oidc/azure/
  - https://rustdesk.com/docs/en/self-host/rustdesk-server-pro/oidc/
  - https://github.com/rustdesk/rustdesk-server-pro/discussions/714 (group claims)
  - https://github.com/rustdesk/rustdesk-server-pro/discussions/793 (group mapping)
  - https://github.com/rustdesk/rustdesk-server-pro/issues/269 (Azure OIDC troubleshooting)
  - https://www.authelia.com/integration/openid-connect/clients/rustdesk-server-pro/
  - https://integrations.goauthentik.io/infrastructure/rustdesk-pro/
- **Result**: Complete configuration guide written
- **Files created**: `docs/entra-id-oidc-setup.md`
- **Key findings**:
  - Requires RustDesk Server Pro (not OSS) with license
  - Callback URL fixed at `/api/oidc/callback`, Azure requires HTTPS or localhost
  - Issuer URL format: `https://login.microsoftonline.com/<TENANT-ID>/v2.0`
  - Default scopes: openid, profile, email
  - Must enable ID tokens in Azure Authentication settings
  - Group mapping supported since v1.6.7 but limited (last group only, no custom name mapping)
  - Users auto-created on first OIDC login, admin must grant permissions after

---

## 2026-03-05 — Initial Server Deployment

### Step 1: Fork RustDesk Client Repo
- **Goal**: Fork rustdesk/rustdesk to lacymooretx account
- **What**: `gh repo fork rustdesk/rustdesk --clone=true`
- **Result**: Forked to https://github.com/lacymooretx/rustdesk, cloned to /Users/lacy/code/rustdesk
- **Files**: Local clone with origin (fork) and upstream (rustdesk/rustdesk) remotes

### Step 2: Infrastructure Inventory
- **Goal**: Understand existing docker.aspendora.com setup before deploying
- **What**: SSH'd to server, ran `docker ps -a`, `docker volume ls`, `docker network ls`, `ss -tlnp`
- **Result**: Server at 149.28.251.164, nginx-proxy on 80/443, ~50 containers, ports 21115-21119 available
- **Key findings**: Apps in /opt/docker/, nginx configs in /opt/docker/nginx/conf.d/, SSL via certbot

### Step 3: Create DNS Record
- **Goal**: Point rd.aspendora.com to server
- **What**: Cloudflare API — created A record for `rd` → `149.28.251.164` (DNS-only, NOT proxied)
- **Why DNS-only**: RustDesk needs direct TCP/UDP on ports 21115-21119, Cloudflare proxy only handles HTTP(S)
- **Result**: Record ID `875c05ec80ca2745caf0ba909253b7ce`, zone `a06c2491527a5d50b5e85a572886b589`

### Step 4: SSL Certificate
- **Goal**: Get Let's Encrypt cert for rd.aspendora.com
- **What**: Added temp nginx HTTP config for ACME challenge, then ran certbot
- **Result**: Cert at /etc/letsencrypt/live/rd.aspendora.com/, expires 2026-06-03, auto-renews

### Step 5: Deploy RustDesk Server
- **Goal**: Run hbbs + hbbr containers
- **What**: Created /opt/docker/rustdesk/docker-compose.yml, `docker compose up -d`
- **Result**: Both containers running
- **Public Key**: `H81NU8YkQerS+ZYgMuCqfzwDC40EIBopeIJdBvb+NX0=`
- **Ports exposed**: 21115 (TCP), 21116 (TCP+UDP), 21117 (TCP), 21118 (TCP), 21119 (TCP)

### Step 6: Nginx HTTPS Config
- **Goal**: Serve rd.aspendora.com over HTTPS with WebSocket proxy
- **What**: Wrote /opt/docker/nginx/conf.d/rd.aspendora.com.conf, reloaded nginx
- **Result**: HTTPS working, verified from server

### Verification
- [x] DNS resolves: `dig @8.8.8.8 rd.aspendora.com` → 149.28.251.164
- [x] hbbs running and listening on 21115, 21116, 21118
- [x] hbbr running and listening on 21117, 21119
- [x] HTTPS at https://rd.aspendora.com/ returns server info
- [x] SSL cert valid until 2026-06-03

---

## 2026-03-05 — Hardcode Server Config into Client Fork

### Step 7: Initialize Submodules
- **Goal**: Get hbb_common submodule for editing
- **What**: `git submodule update --init --recursive`
- **Result**: libs/hbb_common checked out at 48c37de

### Step 8: Hardcode Server in hbb_common/src/config.rs
- **Goal**: Bake rd.aspendora.com and public key into client builds
- **What**: Edited three constants in `libs/hbb_common/src/config.rs`:
  1. `RENDEZVOUS_SERVERS` → `["rd.aspendora.com"]` (was `["rs-ny.rustdesk.com"]`)
  2. `RS_PUB_KEY` → `"H81NU8YkQerS+ZYgMuCqfzwDC40EIBopeIJdBvb+NX0="` (was RustDesk's default key)
  3. `PROD_RENDEZVOUS_SERVER` → `"rd.aspendora.com"` (was empty string)
- **Why**: Clients built from this fork will auto-connect to our server with no manual config needed
- **Files changed**: `libs/hbb_common/src/config.rs` (lines 59, 109, 110)
- **Verified**: No other files reference the old defaults (grep confirmed)

### Verification
- [x] `RENDEZVOUS_SERVERS` points to rd.aspendora.com
- [x] `RS_PUB_KEY` matches server's generated key
- [x] `PROD_RENDEZVOUS_SERVER` set to rd.aspendora.com
- [x] No other references to old rs-ny.rustdesk.com or old public key in codebase

---

## RustDesk Client Configuration

To connect clients to this server, set:
- **ID Server**: `rd.aspendora.com`
- **Relay Server**: `rd.aspendora.com`
- **Key**: `H81NU8YkQerS+ZYgMuCqfzwDC40EIBopeIJdBvb+NX0=`

---

## 2026-03-05 — Rebrand + CI/CD Build

### Step 9: Fork hbb_common Submodule
- **Goal**: Need push access to modify hbb_common config
- **What**: `gh repo fork rustdesk/hbb_common`, updated .gitmodules to point to lacymooretx/hbb_common
- **Result**: https://github.com/lacymooretx/hbb_common, branch `aspendora-custom`

### Step 10: Rebrand to "Aspendora Remote"
- **Goal**: Custom branding for MSP client deployment
- **What**: Updated branding across platforms:
  - `libs/hbb_common/src/config.rs` — APP_NAME → "Aspendora Remote"
  - `Cargo.toml` — ProductName, FileDescription, bundle name/identifier, copyright
  - `flutter/windows/runner/Runner.rc` — CompanyName, FileDescription, ProductName, copyright
  - `flutter/macos/Runner/Configs/AppInfo.xcconfig` — PRODUCT_NAME, PRODUCT_BUNDLE_IDENTIFIER, copyright
  - `flutter/macos/Runner/Info.plist` — CFBundleURLName
  - `flutter/macos/Runner.xcodeproj/project.pbxproj` — PRODUCT_BUNDLE_IDENTIFIER (3 occurrences)
- **Bundle ID**: com.aspendora.remote (was com.carriez.rustdesk)
- **isCustomClient()** returns true automatically since APP_NAME != "RustDesk"

### Step 11: Commit and Push
- **Goal**: Push all changes to fork and trigger CI
- **What**: Committed submodule + main repo, pushed to master
- **Commit**: 0448c0c4c on master
- **Result**: Push successful

### Step 12: Trigger Nightly Build
- **Goal**: Get downloadable unsigned binaries (Windows .exe/.msi + macOS .dmg)
- **What**: `gh workflow run "Flutter Nightly Build"` — triggers full build with artifact upload
- **Run**: #22721524127
- **Status**: In progress
- **Expected artifacts**: Windows x86_64 (.exe + .msi), macOS aarch64 + x86_64 (.dmg)

### Verification
- [x] hbb_common forked and submodule reference updated
- [x] APP_NAME = "Aspendora Remote"
- [x] Bundle ID = com.aspendora.remote across all platforms
- [x] Changes committed and pushed to lacymooretx/rustdesk master
- [x] CI build triggered and running
- [ ] Build completes successfully
- [ ] Artifacts downloadable from GitHub

---

## 2026-03-05 — Docker Deployment Config for Aspendora Remote Console

### Step 13: Review existing infrastructure
- **Goal:** Understand existing Docker setup before creating console deployment config
- **What:** Read server-deploy/docker-compose.yml, checked console/ directory structure, read backend config/requirements, frontend package.json
- **Key findings:**
  - hbbs volume is `rustdesk_hbbs_data` mounting to `/root` (SQLite at `/root/db_v2.sqlite3`)
  - External network is `proxy-network`
  - Backend already has alembic directory with versions/ subfolder
  - Frontend is Vite + React + Tailwind

### Step 14: Create all Docker deployment files
- **Goal:** Write 8 deployment configuration files for the console stack
- **Files created:**
  1. `console/backend/Dockerfile` — Python 3.12-slim, runs alembic migrations then uvicorn
  2. `console/frontend/Dockerfile` — Multi-stage: node:20-alpine build, then nginx:alpine to serve
  3. `console/frontend/nginx.conf` — SPA fallback, /api/ proxy to backend, gzip compression
  4. `console/docker-compose.yml` — 3 services (db, backend, frontend) with proper networking/volumes
  5. `console/.env.example` — Template for CONSOLE_DB_PASSWORD and CONSOLE_SECRET_KEY
  6. `console/nginx-site.conf` — Host nginx config for rd.aspendora.com SSL termination
  7. `console/backend/.dockerignore` — Excludes __pycache__, .env, .venv
  8. `console/frontend/.dockerignore` — Excludes node_modules, dist, .env
- **Networking:**
  - `console-internal` bridge: db + backend + frontend (internal communication)
  - `proxy-network` external: frontend only (reachable by host nginx)
  - Backend NOT exposed externally; only reachable via frontend's nginx /api/ proxy
- **Volumes:**
  - `rustdesk_hbbs_data` (external) mounted read-only on backend at `/data/hbbs`
  - `console_postgres_data` for PostgreSQL persistence
- **Result:** All files written successfully

### Status: COMPLETE

## 2026-03-05 — Aspendora Remote Console Frontend Build

### Step 15: Scaffold React + Vite + Tailwind project
- **Goal:** Create the web management console frontend
- **What:** Ran `npm create vite@latest . -- --template react`, installed all deps (tailwindcss, @tailwindcss/vite, react-router-dom@6, axios, lucide-react, @tanstack/react-query)
- **Result:** Project scaffolded at `/Users/lacy/code/rustdesk/console/frontend/`

### Step 16: Write all frontend source files (16 files)
- **Goal:** Build complete professional MSP management console UI
- **Files created/modified:**
  - `vite.config.js` — Tailwind v4 Vite plugin + /api proxy to :8000
  - `index.html` — Updated title to "Aspendora Remote Console"
  - `src/index.css` — Tailwind v4 import only
  - `src/main.jsx` — React 18 root with QueryClient, BrowserRouter, AuthProvider
  - `src/App.jsx` — React Router v6 with protected routes
  - `src/services/api.js` — Axios instance with JWT + 401 interceptors
  - `src/services/auth.js` — login/logout/getToken/getCurrentUser helpers
  - `src/contexts/AuthContext.jsx` — Auth state context + ProtectedRoute component
  - `src/components/Badge.jsx` — Color-variant badge (green/red/yellow/blue/gray/indigo)
  - `src/components/StatsCard.jsx` — Dashboard stat card with icon + colored accent
  - `src/components/Modal.jsx` — Reusable modal with backdrop blur + close button
  - `src/components/Table.jsx` — Reusable table with sort icons, loading skeleton, empty state
  - `src/components/Layout.jsx` — Dark sidebar (w-64) + light content area + breadcrumb top bar
  - `src/pages/Login.jsx` — Centered card on dark bg with branding
  - `src/pages/Dashboard.jsx` — Stats cards (Total/Enabled/Disabled) + recent devices table
  - `src/pages/Devices.jsx` — Full CRUD: search, sortable columns, pagination, toggle/delete with confirmation
  - `src/pages/DeviceDetail.jsx` — Device info, notes editing, enable/disable toggle
  - `src/pages/Users.jsx` — Admin user management with create/edit/delete modals, role badges
- **Cleanup:** Removed App.css, react.svg, vite.svg boilerplate

### Step 17: Verify build
- **What:** `npm run build`
- **Result:** SUCCESS — 327.50 kB JS (103.32 kB gzip), 27.65 kB CSS (5.74 kB gzip), 0 errors

### Status: COMPLETE

## 2026-03-05 — Backend + Integration Fixes

### Step 18: Fix frontend/backend integration mismatches
- **Goal:** Align API contracts between frontend and backend
- **Issues found & fixed:**
  1. Login response: backend now includes `user` object in login response (frontend expects `{ access_token, user }`)
  2. Dashboard stats: frontend updated to use `total_devices`/`enabled_devices`/`disabled_devices` field names
  3. Query params: frontend updated `sort→sort_by`, `order→sort_order`, `limit→per_page`, `search→q`
  4. Device info: removed `parseInfo(JSON.parse)` from frontend — backend already returns parsed object
  5. Status values: fixed `status !== false` → `status === 0` (backend uses 0=enabled, 1=disabled integers)
  6. Notes field: fixed `d.notes` → `d.note` (singular, matching backend schema)
  7. Toggle logic: fixed boolean `!status` → integer `status === 0 ? 1 : 0`
  8. User update: added `password` field to `UserUpdate` schema + hash in route handler
  9. Users list: frontend now reads `r.data.users` directly from backend response
- **Files modified:**
  - `console/backend/app/routes/auth.py` — include user in login response
  - `console/backend/app/schemas/user.py` — add password to UserUpdate
  - `console/backend/app/routes/users.py` — handle password hashing on update
  - `console/frontend/src/pages/Dashboard.jsx` — stats fields, query params, info parsing, status
  - `console/frontend/src/pages/Devices.jsx` — query params, info parsing, status, toggle
  - `console/frontend/src/pages/DeviceDetail.jsx` — info parsing, note field, status, toggle
  - `console/frontend/src/pages/Users.jsx` — response handling

### Step 19: Verification
- **Frontend build:** SUCCESS (327.11 kB JS gzip 103.23 kB, 0 errors)
- **Backend syntax:** All 14 Python files compile OK
- **Integration:** All API endpoint paths, query params, response shapes, and field names match

### Status: COMPLETE — Phase 1 code ready for deployment

---

## 2026-03-05 — Console Deployment to docker.aspendora.com

### Step 20: Deploy to production
- **Goal:** Deploy console to docker.aspendora.com at rd.aspendora.com
- **What:**
  1. SSH verified: `ssh defiant` connects to 149.28.251.164
  2. Fixed hbbs volume name: `rustdesk_hbbs_data` → `rustdesk-server_rustdesk_hbbs_data` (Docker Compose adds project prefix)
  3. Updated nginx-site.conf to preserve existing /ws WebSocket proxy for hbbs and match ACME path `/var/www/letsencrypt`
  4. Created `/opt/docker/aspendora-console/` on server
  5. rsync'd console files (excluding node_modules/dist/pycache)
  6. Generated random secrets and created .env on server
  7. `docker compose build` — both images built successfully
  8. `docker compose up -d` — all 3 containers started
- **Issues encountered:**
  - Missing `email-validator` for Pydantic's EmailStr → added `pydantic[email]` to requirements
  - passlib 1.7.4 incompatible with bcrypt 5.x → pinned `bcrypt==4.0.1`
- **Result:** All 3 containers running (db, backend, frontend)

### Step 21: Update nginx and verify
- **Goal:** Route rd.aspendora.com to console frontend
- **What:**
  1. Backed up existing nginx config
  2. Replaced with new config (preserves /ws proxy + adds / proxy to console)
  3. `nginx -t` passed, `nginx -s reload` succeeded
  4. Verified: `curl https://rd.aspendora.com/` → 200
  5. Verified: `curl https://rd.aspendora.com/api/health` → `{"status":"ok","app":"Aspendora Remote Console"}`
  6. Verified: Login API with admin@aspendora.com / admin → JWT returned with user data
  7. Verified: Device stats API → `{"total_devices":0,"enabled_devices":0,"disabled_devices":0}`
  8. Verified: Browser login at rd.aspendora.com → Dashboard renders with stats cards, sidebar nav, user info

### Verification
- [x] All 3 containers healthy (aspendora-console-db, -backend, -frontend)
- [x] HTTPS at rd.aspendora.com serves login page
- [x] API health check returns OK
- [x] Login with default admin works (JWT + user returned)
- [x] Dashboard renders with stats cards and device table
- [x] Sidebar shows Dashboard, Devices, Users (admin only)
- [x] /ws WebSocket proxy for hbbs still works (preserved in nginx config)

### Status: Phase 1 COMPLETE

---

## 2026-03-05 — Phase 2 Deployment

### Step 22: Phase 2 Integration Review
- **Goal**: Check all Phase 2 frontend↔backend API contracts before deploying
- **What**: Read all 5 new frontend pages + 4 backend route files + schemas, compared every API call
- **Result**: 0 mismatches found (all endpoint paths, request bodies, response shapes match)
- **Minor items**: TOTP login UI deferred, device group members lack heartbeat merge (cosmetic)

### Step 23: Deploy Phase 2 to Production
- **Goal**: rsync files and rebuild containers
- **What**: `rsync -av` to defiant:/opt/docker/aspendora-console/, `docker compose build --no-cache`, `docker compose up -d`
- **Result**: Both images built successfully (frontend: 367.89 kB JS, backend: pip install OK)
- **Issue**: Backend crashed — `users.totp_secret does not exist` (create_all doesn't alter existing tables)
- **Fix**: `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret VARCHAR(255); ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;`
- **Issue 2**: Admin password hash from Phase 1 didn't verify (bcrypt version mismatch)
- **Fix**: Generated new hash inside current container, updated DB directly

### Step 24: Verify Phase 2 Endpoints
- **Goal**: Confirm all new API endpoints work in production
- **What**: curl tests against rd.aspendora.com for device-groups, user-groups, access-rules, heartbeat, stats
- **Result**: All return correct response shapes. Heartbeat unauthenticated POST works.

### Step 25: Verify Phase 2 Frontend
- **Goal**: Confirm all new pages render correctly in browser
- **What**: Browser automation to verify Dashboard (4 stats cards), Device Groups, User Groups, Access Rules pages
- **Result**: All pages render correctly. Sidebar shows all 6 nav links (admin). Create buttons present.

### Status: Phase 2 COMPLETE

---

## 2026-03-05 — Phase 3 Deployment

### Step 26: Phase 3 Build (Parallel Agents)
- **Goal**: Build audit logging + connection tracking (backend + frontend)
- **What**: Two parallel agents — backend built 7 new files (models, middleware, routes, schemas), frontend built 2 new pages + updated Layout/App
- **Result**: Both agents completed. Backend: all Python files compile. Frontend: 383.40 kB JS, 0 errors.

### Step 27: Integration Review + Fix
- **Goal**: Verify API contracts match
- **What**: Found action filter used exact match instead of prefix LIKE. Fixed backend to use `ilike(f"{action}%")` and added `q` search param.
- **Result**: All contracts match after fix.

### Step 28: Deploy Phase 3 to Production
- **Goal**: rsync + rebuild + restart
- **What**: rsync, docker compose build --no-cache, docker compose up -d
- **Result**: Backend started clean, new tables auto-created (audit_logs, connection_events).

### Step 29: Verify Phase 3
- **Goal**: End-to-end testing of audit + connections
- **What**: Created test device group → verified audit log captured action. Posted test connection event → verified in connection list and active sessions.
- **Result**: All working. Audit logs show "device_group.create by admin@aspendora.com". Connection events recorded with session tracking. Active sessions correctly shows unmatched connect events. Browser verified: Audit Logs page (filters/dropdowns), Connections page (two tabs).

### Status: Phase 3 COMPLETE

---

## 2026-03-05 — Phase 4: Strategies + Address Books

### Step 1: Build Phase 4 Backend + Frontend (parallel agents)
- **Goal**: Implement strategy (policy) engine and address books
- **What**: Two parallel agents built backend (6 new files, 3 modified) and frontend (4 new pages, 2 modified)
- **Backend files**: models/strategy.py, models/address_book.py, schemas/strategy.py, schemas/address_book.py, routes/strategies.py, routes/address_books.py + models/__init__.py, main.py, middleware/audit.py
- **Frontend files**: Strategies.jsx, StrategyDetail.jsx, AddressBooks.jsx, AddressBookDetail.jsx + Layout.jsx, App.jsx
- **Result**: All files pass py_compile and vite build with 0 errors

### Step 2: Integration Review
- **Goal**: Verify frontend API calls match backend route params/response shapes
- **What**: Read all 4 frontend pages and 2 backend route files, compared contracts
- **Findings**:
  1. CRITICAL: AddressBookDetail expected `book.entries` but backend detail endpoint didn't return entries — fixed by adding `entries` optional field to AddressBookResponse and loading entries in GET /api/address-books/{id}
  2. MEDIUM: Frontend sent tags as array but backend expected string — fixed frontend to join(',') before sending
  3. Added `model_rebuild()` call for forward reference resolution in AddressBookResponse -> AddressBookEntryResponse
- **Files changed**: backend/app/schemas/address_book.py, backend/app/routes/address_books.py, frontend/src/pages/AddressBookDetail.jsx

### Step 3: Deploy to Production
- **What**: rsync to docker.aspendora.com, docker compose build && up -d
- **Issue**: DB password auth failed after container recreate — postgres volume preserved original password but compose default was 'postgres'. Fixed with ALTER USER + restart DB + restart backend.
- **Result**: All 3 containers running, backend startup clean

### Step 4: Endpoint Verification
- **What**: curl tests against all new endpoints
- **Verified**:
  - GET /api/strategies (empty list) ✓
  - POST /api/strategies (create with settings JSON) ✓
  - POST /api/strategies/{id}/assignments (device assignment) ✓
  - GET /api/strategies/effective/{device_id} (merged settings) ✓
  - GET /api/address-books (empty list) ✓
  - POST /api/address-books (personal book with owner_id) ✓
  - POST /api/address-books/{id}/entries (entry with tags as string) ✓
  - GET /api/address-books/{id} (detail with embedded entries) ✓
  - Audit logs: captured strategy.create, strategy.add_assignment, address_book.create, address_book.add_entry ✓
  - DELETE cleanup: both test resources deleted (204) ✓

### Step 5: Browser Verification
- **What**: Logged in via browser, navigated to new pages
- **Strategies page**: Renders with table headers, "0 strategies", "Create Strategy" button, sidebar active
- **Address Books page**: Two sections (My Address Book + Shared), empty states with icons, create buttons, sidebar active

### Status: Phase 4 COMPLETE

---

## 2026-03-05 — DigiCert Code Signing Integration

### Step 1: Create ImmyBot Deployment Scripts
- **Goal**: Create PowerShell scripts for deploying RustDesk client via ImmyBot
- **What**: Created 3 scripts in `deploy/`:
  - `immybot-install.ps1` — Downloads (signed or unsigned), installs silently, configures RustDesk2.toml for rd.aspendora.com
  - `immybot-detect.ps1` — Returns $true if RustDesk installed AND configured for rd.aspendora.com
  - `immybot-uninstall.ps1` — Stops service, uninstalls, cleans config dirs
- **Result**: All 3 scripts created and reviewed

### Step 2: DigiCert KeyLocker Signing Script
- **Goal**: Sign RustDesk Windows installer with Aspendora's DigiCert certificate
- **What**: Created `deploy/sign-rustdesk.sh` + `deploy/pkcs11-keylocker.cfg`
  - Downloads official RustDesk installer from GitHub
  - Signs with SMCTL via KeyLocker PKCS11 (keypair alias: key_1474429650)
  - Verifies signature with osslsigncode
  - Generates SHA256 checksum
- **Issues fixed**:
  1. SMCTL needed `--config-file` pointing to PKCS11 config (created `pkcs11-keylocker.cfg`)
  2. `smctl sign verify` not supported for jsign — used `osslsigncode verify` instead
  3. `set -euo pipefail` caused unbound variable error in `~/.secrets/.env` — changed to `set -eo pipefail`
- **Result**: Script runs end-to-end successfully
  - Signing: SUCCESSFUL (Aspendora Technologies, LLC)
  - Verification: Dual signature confirmed (original Purslane/RustDesk + Aspendora)
  - Output: `deploy/build/rustdesk-1.3.8-aspendora-signed.exe` (SHA256: 32dcacb1...)

### Status: Code Signing COMPLETE

### Step 3: ImmyBot Metascript + Auto Device Group Assignment
- **Goal**: Proper ImmyBot metascript with auto-assign devices to groups by tenant name
- **What**:
  1. Rewrote `deploy/immybot-install.ps1` as a full ImmyBot metascript (get/test/set pattern with `Invoke-ImmyCommand`)
     - Uses `$TenantName` (ImmyBot auto-parameter) to auto-assign devices to matching RustDesk device groups
     - `get`: returns install status, version, service state, config server, RustDesk ID
     - `test`: returns compliance (installed + service running + config points to rd.aspendora.com)
     - `set`: downloads, signs check, installs with timeout, configures, starts service, reads RustDesk ID, calls console API
  2. Added `POST /api/device-groups/auto-assign` backend endpoint
     - Accepts `{ group_name, device_id }`, creates group if not exists, adds device as member
     - Idempotent: returns `already_assigned` if device already in group
     - Authenticated via API token (`arc_...`) — metascript calls this server-side (secrets never leave ImmyBot server)
  3. Updated `deploy/immybot-detect.ps1` — returns version string (not boolean), null if not installed
- **Issues fixed during deploy**:
  1. Route ordering: `/auto-assign` was after `/{group_id}` routes causing 405 — moved before
  2. DB password mismatch: `docker compose up --build` recreated DB container — fixed with `ALTER ROLE`
  3. Missing route files on server: api_tokens, strategies, address_books, notifications never deployed — full rsync fixed
  4. Missing `httpx` in deployed requirements.txt — synced and rebuilt
- **Verification**:
  - `POST /api/device-groups/auto-assign` with JWT: 200 OK, group created ✓
  - `POST /api/device-groups/auto-assign` with API token (`arc_...`): 200 OK ✓
  - Idempotent re-assign: returns `already_assigned` ✓
  - API token created: "ImmyBot Deploy" (`arc_b97a...`)

### Status: ImmyBot Metascript + Auto Group Assignment COMPLETE

---

## 2026-03-06 — DigiCert Code Signing in Windows CI

### Goal
Sign the Windows nightly .exe and .msi with DigiCert KeyLocker so SmartScreen/Defender trusts the installer.

### What was done
1. Added `SM_API_KEY` env var to top-level env block in `flutter-build.yml`
2. Added "Setup DigiCert Signing Tools" step: downloads smctl MSI, installs silently, decodes client cert from base64 secret
3. Added "Sign rustdesk files (DigiCert)" step: signs all .exe/.dll in `./rustdesk/` before portable packing
4. Added "Sign release files (DigiCert)" step: signs final .exe and .msi in `./SignOutput/` before publishing
5. Set GitHub secrets: `SM_API_KEY`, `SM_CLIENT_CERT_FILE_BASE64`, `SM_CLIENT_CERT_PASSWORD`
6. Existing `SIGN_BASE_URL` steps preserved (skipped when that secret is absent)

### Files changed
- `.github/workflows/flutter-build.yml` — 42 lines added

### Builds triggered
- Build 22781615124 — macOS codesign quoting fix (no DigiCert yet)
- Build 22781970352 — includes DigiCert signing changes

### Build Failures & Fixes (chronological)

#### Build 22781615124 — macOS codesign quoting fix
- **Windows x86_64**: SUCCESS (unsigned — no DigiCert yet)
- **macOS x86_64 & aarch64**: FAILED at `rcodesign notary-submit`
  - Error: `missing field 'private_key' at line 5 column 1`
  - Cause: Our JSON had field `key` instead of `private_key`
  - Fix: Generated proper unified JSON using `rcodesign encode-app-store-connect-api-key`

#### Build 22781970352 — first DigiCert attempt
- **Windows x86_64**: SUCCESS but DigiCert steps **skipped**
  - Cause: `env.SM_API_KEY != ''` condition doesn't work in GitHub Actions
  - Fix: Switched to sentinel pattern `DIGICERT_SIGN: "${{ secrets.SM_API_KEY }}-2"` / `!= '-2'`
- **macOS**: FAILED — `Error: invalid unified api key` (rcodesign 0.22.0 couldn't parse the unified JSON properly)

#### Build 22783337799 — condition fix
- **Windows x86_64**: SUCCESS but DigiCert steps still **skipped**
  - Cause: `SM_API_KEY` GitHub secret was set to **empty string** because `source ~/.secrets/.env` silently failed to load it (file sourcing issue)
  - Fix: Used `eval "$(grep '^SM_API_KEY=' ~/.secrets/.env)"` to correctly extract the 91-char value
- **macOS aarch64**: FAILED — `Error: invalid unified api key` from rcodesign 0.22.0
  - Fix: Switched from rcodesign to `xcrun notarytool` (built into macOS, confirmed working locally)

#### Build 22784461789 — sentinel fix + notarize JSON fix
- **Windows x86_64**: SUCCESS but DigiCert steps still **skipped** (same empty secret issue)
- **macOS aarch64**: FAILED — `Error: appstore connect error: Unauthenticated`
  - Progress: rcodesign unified JSON format was accepted, but Apple rejected the request
  - Fix: Switched from rcodesign to `xcrun notarytool` which we confirmed works locally

#### Build 22785546752 — xcrun notarytool switch
- **Windows x86_64**: SUCCESS but DigiCert steps still **skipped** (SM_API_KEY still empty)
- **macOS aarch64**: FAILED — `--issuer AH34R6T788 must be a valid UUID`
  - Cause: Python3 JSON extraction mixed up key_id and issuer_id (the `--issuer` flag received the key_id value `AH34R6T788` instead of the UUID)
  - Fix: Replaced JSON parsing with three separate secrets: `MACOS_NOTARIZE_KEY_BASE64`, `MACOS_NOTARIZE_KEY_ID`, `MACOS_NOTARIZE_ISSUER_ID`

#### Build 22790514759 — CURRENT (all fixes applied)
- **SM_API_KEY** properly set (91 chars, was empty before)
- **Notarization** uses direct secrets, no JSON parsing
- **Status**: In progress, triggered 2026-03-07 02:52 UTC

### All fixes applied in this session

1. **DigiCert condition**: `DIGICERT_SIGN: "${{ secrets.SM_API_KEY }}-2"` with `!= '-2'` check
2. **DigiCert SM_API_KEY secret**: Re-set with `eval` extraction (91 chars)
3. **Notarize format**: JSON `key` → `private_key` (rcodesign unified format)
4. **Notarize tool**: rcodesign 0.22.0 → `xcrun notarytool` (built-in, confirmed working)
5. **Notarize secrets**: Replaced JSON parsing with direct secrets (`MACOS_NOTARIZE_KEY_BASE64`, `MACOS_NOTARIZE_KEY_ID`, `MACOS_NOTARIZE_ISSUER_ID`)

### GitHub Secrets (current state)

| Secret | Purpose | Status |
|--------|---------|--------|
| `MACOS_P12_BASE64` | Developer ID cert .p12 (legacy encryption) | Set ✓ |
| `MACOS_P12_PASSWORD` | .p12 password | Set ✓ |
| `MACOS_CODESIGN_IDENTITY` | `Developer ID Application: Aspendora Technologies, LLC (Y6PY3BLQD2)` | Set ✓ |
| `MACOS_NOTARIZE_KEY_BASE64` | App Store Connect API .p8 key (base64) | Set ✓ (new) |
| `MACOS_NOTARIZE_KEY_ID` | `AH34R6T788` | Set ✓ (new) |
| `MACOS_NOTARIZE_ISSUER_ID` | `8d2f8211-dbf7-4d58-bccb-31b2cdbbf9d7` | Set ✓ (new) |
| `MACOS_NOTARIZE_JSON` | Old rcodesign unified JSON | Set (no longer used) |
| `SM_API_KEY` | DigiCert KeyLocker API key | Re-set ✓ (was empty) |
| `SM_CLIENT_CERT_FILE_BASE64` | DigiCert client cert .p12 (base64) | Set ✓ |
| `SM_CLIENT_CERT_PASSWORD` | DigiCert client cert password | Set ✓ |

### Key commits

| Commit | Description |
|--------|-------------|
| `f42c56d30` | Add DigiCert KeyLocker code signing to Windows CI |
| `b0ca1582d` | Fix DigiCert condition — sentinel pattern |
| `7dc3d3da2` | Switch macOS notarization from rcodesign to xcrun notarytool |
| `7f131716f` | Fix notarization: separate secrets, fix empty SM_API_KEY |

---

## Next Steps (pick up here)
- [ ] **Check build 22790514759** — should be the first build with everything correct
  - Windows DigiCert signing should actually run (SM_API_KEY is set)
  - macOS notarization should work (direct secrets, xcrun notarytool)
- [ ] If DigiCert signing fails: check smctl installation logs on Windows runner

## 2026-03-07 — Diagnosing DigiCert MSI Download Failure

### Step 1: Investigate build failures
- **Goal**: Find why all recent builds fail
- **What**: `gh run list --limit 5` + `gh run view 22790514759 --log-failed`
- **Result**: All 5 recent runs fail at "Setup DigiCert Signing Tools" step on x86_64-pc-windows-msvc
- **Error**: `msiexec` exit code 83 — "This installation package could not be opened"
- **Root cause**: The DigiCert API endpoint downloads a ~95MB file, but it's not a valid MSI. Likely the API key is expired/invalid and DigiCert returns an error body instead of the binary.

### Step 2: Add download diagnostics
- **Goal**: Get HTTP status code and file type info from the download
- **What**: Updated `.github/workflows/flutter-build.yml` to capture HTTP status, file size, and `file` output before running `msiexec`
- **Files changed**: `.github/workflows/flutter-build.yml`
- **Commit**: `bd94ca7b3` — pushed to master
- **Result**: HTTP 200, valid MSI (95MB, DigiCert One Signing Manager Tools 1.63.0)

### Step 3: Fix msiexec invocation (bash → PowerShell)
- **Goal**: Fix msiexec "package could not be opened" error
- **What**: Switched "Setup DigiCert Signing Tools" step from `shell: bash` with `cmd //c` to `shell: powershell` with `Start-Process msiexec`
- **Commit**: `f9ed8b820`
- **Result**: msiexec succeeded; cert decode failed (`-AsByteStream` is PS7+, runner uses PS 5.1)

### Step 4: Fix cert decode for PowerShell 5.1
- **What**: Replaced `Set-Content -AsByteStream` with `[IO.File]::WriteAllBytes()`
- **Commit**: `3dddc0681`
- **Result**: Cert decode worked; `smctl` not found (GITHUB_PATH BOM issue)

### Step 5: Fix GITHUB_PATH UTF-8 BOM
- **What**: Replaced `Out-File -Encoding utf8` with `[IO.File]::AppendAllText()`
- **Commit**: `78553d186`
- **Result**: PATH entry present in bash but smctl.exe not at expected location

### Step 6: Diagnose install path
- **What**: Added full-path smctl.exe reference and directory listing diagnostics
- **Commit**: `271eda291`
- **Result**: `smctl.exe` found at `C:\Program Files\DigiCert\DigiCert One Signing Manager Tools\smctl.exe` — DigiCert renamed the directory in v1.63.0

### Step 7: Auto-discover smctl.exe location
- **What**: Replaced hardcoded path with recursive search under `C:\Program Files\DigiCert`. Also added `-PassThru` to Start-Process for proper exit code capture and `/l*v` verbose MSI logging.
- **Commits**: `9ee7d9832`, `8932ef003`
- **Result**: BUILD PASSED — but signing was actually FAILING silently (smctl returns exit code 0 on failure). All files showed "signCommand FAILED" in logs.
- **Build run**: https://github.com/lacymooretx/rustdesk/actions/runs/22810668362

### Step 8: Fix DigiCert signing — password secret was empty
- **Timestamp**: 2026-03-08 ~20:16 UTC
- **Goal**: Fix Windows code signing so the exe can be installed on WDAC-protected machines
- **Root cause**: `SM_CLIENT_CERT_PASSWORD` GitHub secret was empty. `smctl sign` returns exit code 0 even when signing fails, so CI step appeared to pass. Every build since DigiCert was added had unsigned binaries.
- **What**:
  1. Set `SM_CLIENT_CERT_PASSWORD` GitHub secret to correct value from `~/.secrets/.env`
  2. Changed CI signing steps to capture smctl output and grep for "FAILED" — exits 1 if detected
- **Files changed**: `.github/workflows/flutter-build.yml` (both DigiCert signing steps)
- **Commit**: `3d0ef0faf`
- **Build run**: https://github.com/lacymooretx/rustdesk/actions/runs/22829015003
- **Result**: Signing still failed — smctl output said "FAILED" but gave no detail.

### Step 9: Diagnose smctl signing failure with healthcheck
- **Timestamp**: 2026-03-08 ~21:37 UTC
- **Goal**: Get verbose smctl output to understand why signing fails despite correct credentials
- **What**:
  1. Added `DigiCert healthcheck` step: smctl --version, healthcheck, keypair ls, cert file check
  2. Added `--verbose` flag to smctl sign commands
- **Build run**: https://github.com/lacymooretx/rustdesk/actions/runs/22830425070
- **Findings from healthcheck**:
  - smctl version 1.63.0, connected to DigiCert, user: lacy@aspendora.com
  - Can sign: Yes, keypair `key_1474429650` found (RSA 3072, ONLINE, HSM)
  - **Signtool: Mapped: No** ← ROOT CAUSE
  - smctl sign wraps Windows signtool.exe but signtool wasn't in PATH
  - Client cert synced to Windows cert store was also missing

### Step 10: Fix signtool PATH + certsync — SIGNING WORKS
- **Timestamp**: 2026-03-08 ~22:53 UTC
- **Goal**: Make signtool discoverable by smctl and sync DigiCert cert to Windows cert store
- **What**:
  1. Find `signtool.exe` from Windows SDK (`C:\Program Files (x86)\Windows Kits`) and add to GITHUB_PATH
  2. Run `smctl windows certsync` in setup step (requires SM_CLIENT_CERT_PASSWORD + SM_HOST env vars)
  3. Pass SM_CLIENT_CERT_PASSWORD and SM_HOST to the setup step
- **Commit**: `7392b7315`
- **Build run**: https://github.com/lacymooretx/rustdesk/actions/runs/22831758162
- **Result**: ALL SIGNING STEPS PASSED. Windows exe, dlls, msi all signed and published.
- **Next**: Install signed exe on 3E-ADMINPC

### Step 11: Install Aspendora Remote on 3E-ADMINPC via CWA
- **Timestamp**: 2026-03-09 ~00:00 UTC
- **Note**: CWA API requires `clientid` header AND Python for proper password handling (bash mangles special chars)
- **What**:
  1. Downloaded signed `rustdesk-1.4.6-x86_64.exe` from GitHub nightly release (24MB)
  2. Ran `--silent-install` — extracted files to `C:\Program Files\Aspendora Remote\`, exit code 0
  3. Service NOT created by silent install — `sc create` fails because service name "Aspendora Remote" has a space (bug in RustDesk `get_create_service()`)
  4. Manually created service via PowerShell `New-Service` — service started successfully
  5. Config populated at `C:\Windows\ServiceProfiles\LocalService\AppData\Roaming\Aspendora Remote\config\`
  6. `key_confirmed = true` — device registered with rendezvous server
  7. Rendezvous: `rd.aspendora.com:21116`, local IP: `10.2.1.62`
- **Known bug**: `get_create_service()` in `src/platform/windows.rs:3472` generates `sc create Aspendora Remote binpath=...` — space in name breaks `sc.exe` argument parsing. Should use quoted service name.
- **Result**: Aspendora Remote installed and running on 3E-ADMINPC
- [ ] If notarization fails: check the .p8 key decoded correctly from base64
- [ ] Test ImmyBot deployment with signed Windows EXE
- [ ] Clean up `MACOS_NOTARIZE_JSON` secret (no longer used)
- [ ] Set `$ConsoleApiToken` in immybot-install.ps1 (value removed)
- [ ] Change default admin password (admin@aspendora.com still has "admin")
- [ ] Configure Entra ID SSO
- [ ] Configure SMTP for email notifications

---

## 2026-03-09 — Set Permanent Password on 3E-ADMINPC

### Step 1: Initial attempt with --password CLI flag
- **Timestamp**: 2026-03-09 ~14:30 CST
- **Goal**: Set permanent password "<REDACTED-in-Keeper>" on Aspendora Remote agent (computer 197)
- **Method**: CWA API CommandExecute (Command ID 2)
- **Command**: `rustdesk.exe --password <REDACTED-in-Keeper>`
- **Result**: **FAILED** — "Installation and administrative privileges required!"
- **Root cause**: `is_installed()` in `src/platform/windows.rs` checks for `C:\Program Files\Aspendora Remote\Aspendora Remote.exe` but the actual file is `rustdesk.exe` (the install rename step was fixed in commit `85e4a0200` but this machine was installed before that fix)

### Step 2: Set password via direct config TOML edit
- **Goal**: Bypass the `is_installed()` check by editing the config file directly
- **What**: Used PowerShell via CWA to:
  1. Stop the Aspendora Remote service
  2. Edit `Aspendora Remote.toml` to replace `password = ''` with `password = '<REDACTED-in-Keeper>'`
  3. Start the service
- **Result**: **SUCCESS**
  - Config after edit showed `password = '<REDACTED-in-Keeper>'` (plain text before service reads it)
  - After service start, config showed `password = '[REDACTED]'` (hashed by service on startup)
  - Service STATE: 4 RUNNING

### Step 3: Fix future CLI compatibility
- **What**: Copied `rustdesk.exe` to `Aspendora Remote.exe` in the install dir so `is_installed()` returns true
- **Result**: 1 file(s) copied — `--password` CLI flag will work for future password changes

### Step 4: Verify agent health
- **RustDesk ID**: 382591997
- **Service**: Running as SYSTEM
- **NAT type**: ASYMMETRIC (58ms test time)
- **Rendezvous server**: rd.aspendora.com:21116 (latency: 14.3ms)
- **Hardware codecs**: Intel QSV (h264/hevc encode), D3D11VA (h264/hevc decode)
- **Config (Aspendora Remote2.toml)**:
  - `rendezvous_server = 'rd.aspendora.com:21116'`
  - `nat_type = 1`
  - `local-ip-addr = '10.2.1.62'`
  - No `approve-mode` or `verification-method` explicitly set (using defaults)
- **Errors (non-critical)**:
  - IPv6 STUN resolution failed (expected — no IPv6 on LAN)
  - Printer service init failed (expected — service context)
- **No service process log** found at `log/rustdesk_rCURRENT.log` (only `log/server/rustdesk_rCURRENT.log` exists)

### Scripts created
- `scripts/cwa_set_password.py` — Initial attempt (correct CWA API format discovered)
- `scripts/cwa_set_password_final.py` — Working approach (edit TOML directly)
- `scripts/cwa_fetch_pending.py` — Fetch pending command results

---

## 2026-06-06 — Catch up fork to upstream 1.4.7

**Goal:** Bring Aspendora fork (was 1.4.6, 146 commits behind) up to upstream RustDesk 1.4.7, preserving all customizations.

**Strategy (user-approved):** Merge (not rebase) into the stable `1.4.7` tag.

### Pre-state
- Main repo: 146 behind / 27 ahead of `upstream/master`; on 1.4.6.
- `1.4.7` tag = master − 2 commits (effectively current release).
- hbb_common submodule (fork `aspendora-custom`): 76 behind / 1 ahead of upstream `up/main`; our 1 commit = 4 lines in `config.rs` (APP_NAME, PROD_RENDEZVOUS_SERVER, RENDEZVOUS_SERVERS, RS_PUB_KEY).

### Phase 1 — hbb_common submodule
- Rebased our single config commit onto `df6badc` (hbb_common ref of main-repo tag 1.4.7). Clean, no conflicts.
- New commit `cb5e7bb` on branch `aspendora-custom-1.4.7`. All 4 customizations verified present.
- Push to `lacymooretx/hbb_common` DEFERRED to final push phase.

### Phase 2 — main repo merge (branch `catch-up-upstream-1.4.7` off master 85e4a0200)
- `git merge --no-commit --no-ff 1.4.7`: auto-merge clean for ALL files; only `libs/hbb_common` submodule conflicted (expected — git never auto-merges submodules).
- Resolved submodule by pointing gitlink at `cb5e7bb`.
- Committed merge `d21ab9daf`. Now 0 behind / 28 ahead of 1.4.7.

### Phase 3 — verification (local, static)
- Version bumped 1.4.6 → 1.4.7 (Cargo.toml).
- Branding intact: Aspendora Remote, com.aspendora.remote, 2026 Aspendora copyright; all icons retained (differ from upstream).
- Code customizations survived auto-merge: windows.rs service-name quoting + `rename_exe_cmd` install step; common.rs custom-client auto-update via own API server.
- CI signing intact + coherent: DigiCert smctl (keypair `key_1474429650`), `certsync`, macOS `xcrun notarytool`. flutter-build.yml + playground.yml valid YAML.
- Symbols merged code depends on still exist upstream: `get_api_server()`, `VER_TYPE_RUSTDESK_CLIENT`, `version_check_request()`.
- No conflict markers anywhere in committed tree.
- `.gitmodules` still points to `lacymooretx/hbb_common`.
- **Note:** upstream restructured CLAUDE.md → moved content to `AGENTS.md`, CLAUDE.md now a 10-byte pointer. We never modified CLAUDE.md, so 3-way merge cleanly took upstream's change (no loss). New files added by upstream: AGENTS.md, GEMINI.md.
- Full compile+sign NOT run locally (no VCPKG_ROOT / C++ deps) — authoritative verification is CI nightly build.

### Next steps (Phase 4 — awaiting approval)
1. Push `lacymooretx/hbb_common` branch `aspendora-custom-1.4.7` → fast-forward `aspendora-custom`.
2. Push `catch-up-upstream-1.4.7`, fast-forward `master`, push `origin/master`.
3. Trigger CI nightly build for end-to-end verification (compile + sign).

---

## 2026-06-06 — Fix: Entra ID SSO button missing on console login (NPM /api misroute)

**Symptom:** rd.aspendora.com/login showed only email+password, no "Sign in with Microsoft" button, despite console backend having ENTRA_ENABLED=true.

**Root cause:** NPM (VM 300, container `nginx-proxy-manager`) proxy host config `/data/nginx/proxy_host/26.conf` for rd.aspendora.com had a `/api` custom location with `rewrite ^/api/(.*)$ /$1 break;` that STRIPPED the /api prefix before `proxy_pass http://10.10.30.101:8117`. Backend routes are mounted at /api/auth/*, so it received /auth/* → FastAPI 404. This broke ALL public console API calls (SSO check AND password login). Frontend `/` proxied fine (SPA loaded), masking it.

**Diagnosis path:** backend localhost:8117/api/auth/sso/enabled → {"enabled":true}; frontend container :8118/api/auth/sso/enabled → {"enabled":true} (frontend nginx proxies /api/ → backend:8000 correctly); but public https://rd.aspendora.com/api/* → {"detail":"Not Found"}. Isolated the break to NPM.

**Fix:** backed up 26.conf → 26.conf.bak-20260606-163835, removed the rewrite line, `nginx -t` OK, `nginx -s reload`. Verified public /api/auth/sso/enabled → {"enabled":true,"provider":"microsoft"} and /api/auth/login → 422. Browser confirmed "Sign in with Microsoft" button now renders.

**PERSISTENCE CAVEAT:** NPM regenerates proxy_host/*.conf from its SQLite DB when the proxy host is edited in the UI or NPM restarts. The manual edit survives `nginx -s reload` but NOT a UI edit / container restart. PERMANENT FIX: in NPM admin UI → Proxy Hosts → rd.aspendora.com → Custom Locations → /api → set forward path to `/api` (not `/`), OR delete the /api custom location entirely (frontend container at :8118 already proxies /api correctly, so location / would handle it).

---

## 2026-06-06 — Feature: console Downloads page for client installers

**Goal:** Add a place in the web console to download the signed .exe (and other) installers.

**Implementation (commit 7306a2b22):**
- Backend `console/backend/app/routes/update.py`: new `GET /api/update/downloads` — reuses existing `_fetch_latest_release` (GitHub nightly), returns version + assets grouped by platform (Windows EXE/MSI, macOS DMG, Linux DEB/AppImage), excludes legacy `-sciter` build. Download URLs route through existing `/api/update/release/{ver}/{file}` redirect so they stay on rd.aspendora.com.
- Frontend: `Downloads.jsx` (react-query), route in `App.jsx`, "Downloads" sidebar item in `Layout.jsx`.

**Verify:** frontend `npm run build` clean (1871 modules); backend `py_compile` OK; logic tested against live release assets.

**Deploy:** console deployed as plain source copy at `/opt/services/aspendora-console` on VM 301 (NOT a git checkout). Shipped 4 changed files via tar/scp (backed up update.py, did NOT touch .env or docker-compose.yml), `sudo docker compose build backend frontend && up -d`. Containers recreated, healthy. Verified public https://rd.aspendora.com/api/update/downloads → 200 with grouped assets; backend logs show authenticated browser loads via NPM returning 200.

**Note:** version currently shows 1.4.6 (nightly mid-publish during the 1.4.7 catch-up build); will update to 1.4.7 once that build finishes (10-min release cache). To deploy future console changes: copy files to /opt/services/aspendora-console on docker-apps, `sudo docker compose build && up -d`.

---

## 2026-12-27 (Sun, ~19:45-20:30 CST) — Fix SSO 500, update console dependencies, assess upstream lag

**Symptom:** Microsoft sign-in at rd.aspendora.com returned Internal Server Error (19:40 CST / 01:40 UTC).

**Root cause:** Postgres moved to db-01 behind HAProxy on 2026-12-11. The shim and pg-forwarder close connections idle for 12 h. The backend's SQLAlchemy pool had no liveness check, so the first query after a quiet spell got `asyncpg InterfaceError: connection is closed`. Entra itself was fine.

**Fix (f15791355):** `pool_pre_ping=True`, `pool_recycle=1800` in `console/backend/app/database.py`. Reproduced locally by killing the pooled connection: old build fails with the same error, new build passes.

**Console updates:** Python deps to current (FastAPI 0.169.1, Starlette 1.11.2, SQLAlchemy 2.0.59, python-jose 3.5.0 etc.); bcrypt stays at 4.0.1 (passlib 1.7.4). npm deps updated, react-router-dom 6 -> 7, `npm audit` 22 -> 0. Frontend build image Node 20 -> 24. `docker-compose.yml` synced from the server (repo copy predated the DB move).

**Verified:** same smoke script on old/new builds (all list GET routes, simulated SSO x2, bad state, login, sysinfo, heartbeat): identical. All 14 pages loaded in Chrome with no console errors. Production: health 200, SSO enabled 200, DB-backed login check 401. A real Microsoft sign-in after deploy was NOT tested.

**Rollback (docker-apps):** images `aspendora-console-backend:rollback-20261227` (original), `:rollback-20261227-poolfix` (fix only), `aspendora-console-frontend:rollback-20261227`; old source in `/opt/services/aspendora-console/pre-deps-20261227.tgz` and `database.py.bak-20261227`.

**Remaining pip-audit findings:** python-jose PYSEC-2026-4298, ecdsa PYSEC-2026-1325, pillow CVE-2026-137940. Not assessed.

**Found, not changed:**
- TCP 21114 (client heartbeat / update check over HTTP) is closed publicly and nothing listens on it on docker-apps. No device has checked in since 2026-06-16.
- rustdesk-server is 1.1.15; 1.1.16 fixes a UDP reflection/amplification issue. Compose has Watchtower labels but no Watchtower container is running.
- Client is 1.4.7; upstream is 1.5.5 (623 commits). Trial merge: 12 conflicts. Upstream's update check now only accepts rustdesk/rustdesk GitHub release URLs, so our own-server update patch must be redesigned.
- GitHub nightly build disabled for inactivity since Aug 2026; last runs failed only on the Linux AppImage jobs.

**Next:** see app-build-progress.md, awaiting approval.

**Correction, deploy method:** this deploy ran `docker compose build` on docker-apps, which the Hudu runbook (article 1012) forbids since the 2026-12-10 memory incident. No harm done (26 GB available, nothing killed). In future build on the Mac with `--platform linux/amd64`, `docker save | ssh docker-apps sudo docker load`, then `up -d --no-deps --no-build`.

**Security, awaiting approval:** production `.env` sets neither CONSOLE_SECRET_KEY nor CONSOLE_DB_PASSWORD, so the console runs on the default values in the source. That source is in the public GitHub repo. Audit log shows nothing unexpected. Fix: generate both, store in Keeper, set in `.env`, change the DB role password, recreate the backend (signs everyone out).

---

## 2026-12-27 (Sun, ~19:50 CST) — Rotate console secrets, RustDesk server 1.1.16 (both approved by Lacy)

**Secrets.** Added CONSOLE_SECRET_KEY and CONSOLE_DB_PASSWORD to the Keeper record `app: aspendora-console`, which generates the server `.env` through `/opt/secrets-sync/bin/app-secrets-sync --app aspendora-console` (never edit that `.env` by hand). Changed the `aspendora_console` role password, recreated the backend. Compose now uses `${VAR:?...}`, so it refuses to start on defaults. Verified: old DB password rejected, token signed with the old key rejected, login check 401, no errors.
- Mistake: the first compose edit had an unquoted `: ` in the error text, which is invalid YAML. The validation line did not stop the script (`cmd && echo` does not trip `set -e`), so the DB password changed before the backend could restart. The backend ran on already-open connections until the fix moments later; no errors logged.
- The pre-rotation rollback images still work, since both values come from `.env`.

**Server.** hbbs/hbbr 1.1.15 -> 1.1.16. Key files unchanged, 4 peers, DB integrity ok, ports 21115-21119 open. Backup: `/opt/services/backups/rustdesk/data-pre-1.1.16-20261227.tgz`. Rollback: `docker tag rustdesk/rustdesk-server:rollback-1.1.15 rustdesk/rustdesk-server:latest`, then `docker compose up -d --pull never` in `/opt/services/rustdesk`.
- Count relay sessions inside the container (`nsenter -t <hbbr pid> -n ss`), not on the host, which always shows 0. Idle connections on 21119 are internet scanners.

**Who still uses it (checked 2026-12-27):** no client traffic reached hbbs in about 85 s of capture, while a test registration from outside got a normal reply, so server and network are fine. 3E-ADMINPC and DESKTOP-3E2A8N6 are no longer in ControlR. ControlR software inventory finds Aspendora Remote on one device only: Lacy's MacBook (1.4.7, not running). So the closed port 21114 is probably not the main reason devices went quiet. Decide whether to keep the product before spending effort on client 1.5.5.


## 2026-12-27 19:55-20:10 CST: Client 1.5.5 merge, signed-update setup, console change

- **Goal**: Phase 3. Decision from Lacy: keep, no pilot, roll out.
- **Merge**: upstream 1.5.5 into `catch-up-upstream-1.5.5` (12 conflicts). `hbb_common` branch `aspendora-custom-1.5.5` (313c274) = upstream 4aa4ed2 + our server config commit.
- **Updates**: clients ask `https://rd.aspendora.com/api/version/latest`, accept only `github.com/lacymooretx/rustdesk/releases/tag/vX.Y.Z`, and verify `rustdesk-update.json` with our Ed25519 key. The key is in Keeper, "Aspendora Remote - update signing key", and is a GitHub Actions secret/variable. Losing or replacing it strands installed clients.
- **Check-in**: default API server is now https://rd.aspendora.com, so port 21114 stays closed.
- **macOS bug fixed**: install/uninstall/update scripts did not quote paths, so the space in "Aspendora Remote" sent the service files to `com.carriez.Aspendora`. Silent root auto-update on macOS stays off for renamed apps (same problem in its script); the Update button works from the fixed script.
- **Console**: `routes/update.py` serves the newest `vX.Y.Z` release that has signed metadata, else nightly. Built on the Mac and deployed. Rollback: image `aspendora-console-backend:rollback-20261227-pre155`, file `update.py.bak-20261227`.
- **Checks**: updater Python tests 14/14; generated macOS install script inspected and `sh -n` clean; embedded key matches Keeper; console smoke checks OK. Rust tests run in the build.
- **Security finding**: public git history (commit 589d17756, 2026-06) contains the plaintext unattended password once set on 3E-ADMINPC. Current docs are clean. Treat it as compromised wherever it was reused.
- **Next**: wait for the build, verify signatures, merge to master, publish, update Hudu 1120.

### 2026-12-27 20:09-20:12 CST: first v1.5.5 build failed, restarted

- **Result**: both Windows jobs in run 52206367351 failed within a minute, before compiling anything. The GitHub Windows images no longer include `unzip`; flutter-action downloads Flutter, fails to extract it and still reports success.
- **Fix**: `flutter-build.yml` step "Provide unzip for flutter-action" (small wrapper around the runner's 7-Zip; does nothing if `unzip` exists). Argument handling tested locally.
- **Tag**: `v1.5.5` moved from 34598293a to ab720893c. Only the SBOM had been published under it, no installers. Old run cancelled; new run 52207636947.
- **Next**: wait for the build, verify signatures, merge to master, publish, update Hudu 1120.

### 2026-12-27 22:46-22:55 CST: second v1.5.5 build stalled, two build fixes, restarted

- **Result** (run 52207636947): Windows x64 passed; its exe and msi carry valid Aspendora signatures with DigiCert timestamps. Linux and Android passed. No Mac or Windows installers were published.
  - Intel Mac: Homebrew has no Intel bottle for `llvm`, so it was compiling LLVM from source (2.5 h, unfinished). Fix: install only `create-dmg` there and let bindgen use Xcode's libclang.
  - Windows ARM64: new in 1.5.5, never shipped by us. DigiCert `smctl sign` hung on the first file for 1.5 h. Fix: removed from the release and the signed metadata; ARM PCs use the x64 client under emulation.
  - Apple Silicon Mac: GitHub had no free runner and dropped the job after 15 min. Not a code problem; rerun if it happens again.
- **Also**: time limits on the signing steps (20 min) and the Mac tool install (30 min).
- **Checks**: updater Python tests 14/14 (need the `cryptography` package); sign and verify commands from the workflow run with a throwaway key and the four remaining installers. The Mac fix is only proven once the build passes.
- **Tag**: `v1.5.5` moved from ab720893c to the fix commit. No Windows or Mac installers or update metadata had been published under it.
- **Next**: wait for the build, verify signatures, merge to master, publish, update Hudu 1120, fix the ImmyBot scripts.

### 2026-12-27 22:55 - 2026-12-28 03:30 CST: v1.5.5 published and verified, ImmyBot prepared

- **Build**: run 52227077042 passed on attempt 7. The first attempt and six retries were needed only because GitHub had no free Mac runner. Both build fixes worked (Intel Mac without Homebrew LLVM; no Windows ARM64). Published 03:11 CST.
- **Verified on the published files**: Windows exe and msi Authenticode valid (Aspendora Technologies, LLC); both dmgs stapled, apps accepted by Gatekeeper as Notarized Developer ID; `rustdesk-update.json` signature valid against the key built into the client, tampered copy rejected; size and SHA256 of all four installers match. The signature covers `RustDesk update metadata v1\n` + the file, not the file alone. Rust tests in both Mac jobs passed.
- **Console**: Downloads lists 1.5.5 and `/api/version/latest` returns the v1.5.5 release.
- **ImmyBot** (software 181): scripts 163/164/165 replaced from `deploy/`, read back identical; install script timeout 900 s; version 1.5.5 added. No deployments. Every new release needs a new version entry there. Not tested by a real install on Windows.
- **Lacy's MacBook**: app updated 1.4.7 -> 1.5.5 in /Applications, signature checked, `--version` works. Not opened, service not installed. Old app kept in `~/Library/Caches/aspendora-remote-rollback/`. The March `com.carriez.Aspendora` files in /Library are still there.
- **Known CI failures on GitHub master** (before this branch): missing `unzip` on Windows, Homebrew LLVM on Intel Mac (both fixed on this branch), and Rust error E0277 in the Ubuntu "CI" workflow (not looked into).
- **Next**: Lacy names the PCs, then create the ImmyBot deployment; merge this branch to `master` (needs Lacy's OK).

### 2026-12-28 06:20-06:23 CST: merged to master, public download page live

- **Merge**: `catch-up-upstream-1.5.5` fast-forwarded into `master` (approved by Lacy) and pushed.
- **Public page**: https://rd.aspendora.com/download, no login (approved by Lacy). `PublicDownload.jsx`, same data as the console Downloads page (`/api/update/downloads`), visitor's own platform listed first. The console page stays at `/downloads`. `services/api.js` no longer sends an expired session on `/download` to the login page.
- **Deploy**: image built on the Mac. Rollback: image `aspendora-console-frontend:rollback-20261228-prepubdl`, source `frontend-src.bak-20261228.tgz` in `/opt/services/aspendora-console`.
- **Checks**: lint and build clean; page viewed as a Windows and a Mac visitor; live page shows 1.5.5; the exe downloaded through the page's link matches the signed release SHA256.
- **CI**: the old Ubuntu failure was `wl-clipboard-rs` 0.9.0 not compiling on the newest Rust. The merge brings 0.9.3; it compiles now; the remaining test failures are covered in the next entry.
- **Next**: Lacy names the PCs, then create the ImmyBot deployment.

### 2026-12-28 07:10-07:45 CST: public home page, broken self-update found and fixed in code

- **Audience change (Lacy)**: Aspendora Remote is a courtesy for other people; Aspendora probably won't use it. No ImmyBot rollout is planned unless Lacy asks for one.
- **Home page**: https://rd.aspendora.com/ (`console/frontend/src/pages/Home.jsx`), no login. Links to login and download, instructions for the client itself (install, let someone connect, connect to another computer, unattended access), scam warning, disclaimer, what our server receives, RustDesk/AGPL credit and source link. Client labels in the steps were taken from the 1.5.5 source; recheck them after a client upgrade. `/` used to redirect to the dashboard; unknown addresses now go to the home page. Signed-in users see "Open console".
- **Download page**: wording no longer says it is for Aspendora support; links to the instructions and disclaimer.
- **Rollback**: image `aspendora-console-frontend:rollback-20261228-prehome`, source `frontend-src.bak-20261228-prehome.tgz`.
- **BUG in the published 1.5.5**: `get_update_download_file_from_url` in `src/updater/artifact.rs` still required the `rustdesk` GitHub owner, so every self-update (Windows, Mac, Update button) is refused. Missed in the merge; the unit test caught it in the Linux CI. Fixed on `master`; needs a new release (1.5.6). 1.5.5 installs must be updated by hand once.
- **Also fixed**: the "Download" link in the client's update notice opened the March nightly release; now https://rd.aspendora.com/download.
- **CI (Linux "CI" workflow)**: 8 failing tests, 2 causes. The artifact test above, and hbb_common `test_check_ws`, which expected RustDesk's public server; it stopped before restoring its settings, which left WebSocket mode on in the runner's config and is the likely cause of the 6 connection tests failing after it. `test_check_ws` passes locally with the fix.
- **Next**: CI result on the fix; Lacy approves release 1.5.6.

## 2026-12-28 08:05 CST — New Pointer logo, release 1.5.6 started
- **Goal:** replace the unreadable logo; release 1.5.6 with the self-update fix.
- **Why:** Lacy said the logo was not readable and asked for one separate from Aspendora's. Six options were shown; Lacy chose **Pointer** (cursor on a blue screen, `#1550e0`).
- **Done:** all Windows, Mac, tray, Android, iOS, in-app and website icons regenerated. Source drawing: `res/logo.svg`. Sizes 16-24 px and the Windows tray use a bolder variant. The Mac tray image is a black template with the cursor cut out.
- **Tests:** Linux CI passed on `6343b641e` (run 52305879476), including the update-address tests that failed before. Mac checks never started (no free GitHub runner).
- **Released:** `master` `01c80138b`, tag `v1.5.6`, GitHub run 52310493114 (building).
- **Website:** new frontend image deployed; five icon files verified live. Rollback: image `aspendora-console-frontend:rollback-20261228-prelogo`, `frontend-public.bak-20261228-prelogo.tgz`.
- **Next:** [x] build finishes [x] check signatures, notarization, update file [x] download page shows 1.5.6 [x] ImmyBot 181 version entry [x] Hudu 1120

## 2026-12-28 15:15 CST — 1.5.6 released and verified
- **Goal:** confirm the published 1.5.6 before the link is shared.
- **Build:** GitHub run 52310493114 succeeded at 15:09 CST after 8 reruns, mostly because no Mac runner was free.
- **Verified:** exe and msi signed by Aspendora Technologies with a valid signature and timestamp; both dmgs and the apps inside accepted by Gatekeeper as notarized; app version 1.5.6 with the Pointer icon file; update metadata signature valid, altered copy rejected, all four hashes match; `/api/version/latest` answers v1.5.6; the exe downloaded through rd.aspendora.com matches the release.
- **ImmyBot:** version 1.5.6 added to software 181. No deployment targets it.
- **Tests:** Linux CI passed on `01c80138b`. Full Flutter CI missed only the Apple Silicon job (cancelled); rerun started.
- **Files changed:** docs/claude-runlog.md, docs/app-build-progress.md
- **Not tested:** a real self-update (first possible from 1.5.6 to the next version), the Mac service installer, ImmyBot scripts on a PC.
- **Apple Silicon tests (17:30 CST):** never started; no runner free in 8 more reruns. Not a test failure. The Intel Mac tests passed. They run again with the next code push.
- **Decision (Lacy):** leave 1.5.5 on the MacBook.
- **Console API token "ImmyBot Deploy":** revoked 2026-12-28 (approved by Lacy) because its value was in this repo's history. Set `is_active=false` in `api_tokens`; the console answers 401 to it.
- **Next:** nothing open.
