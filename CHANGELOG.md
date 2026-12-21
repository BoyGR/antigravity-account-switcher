# Changelog

All notable changes to the **Antigravity Account Switcher** extension will be documented in this file.

## [2.1.8] - 2026-12-21

### Fixed & Improved
- **OAuth Loopback Port Leak on Cancel/Error** (thanks `@Shaunakrane914`, PR #17):
  - Added `OAuthServer.close()` and invoked it inside `finally` in `OAuthService.login()` so cancelling the sign-in dialog or hitting a `clipboard`/`openExternal` error always releases loopback ports `9120–9124`.
- **Clearer Add Account & Status Indicator Copy** (PR #17):
  - Clarified **Capture Active Session** in the Add Account modal so it's clear users must sign out and sign into the new account in the official Antigravity IDE/extension first.
  - Prevented the top bar and runtime status pill from flipping back to **Connecting…** during background refreshes when already connected.

## [2.1.7] - 2026-12-19

### Improved
- **Friendly Signed-Out Overview & Quick Switch CTA**:
  - Replaced the raw `HasAuthToken response did not contain a recognized boolean field.` error in Overview with natural, localized copy (**No Account Signed In** / **Belum Ada Akun yang Login**).
  - When saved accounts already exist, the Overview empty state now suggests switching to one of them and adds a **Switch Account** / **Ganti Akun** button that jumps straight to the **Accounts** tab.
  - Mapped unrecognized `HasAuthToken` response errors in `formatFriendlyUiError()` so internal RPC parsing text never leaks into the UI.
- **Clearer Account vs. Label Separation in Quota Matrix History**:
  - Always display the account's actual display name (or email prefix) in the **Account** column of both **Account Comparison** and **Daily Snapshot Log**, instead of letting labels like `Personal` replace the account name.
  - Render custom labels as a distinct compact badge pill alongside the account name and show the email address underneath in **Daily Snapshot Log** so accounts sharing the same display name remain unambiguous.

## [2.1.6] - 2026-12-19

### Fixed & Added
- **Unified Credential Store Support (`gemini:antigravity-unified`)**:
  - Updated `TokenVaultService` to read and write both `gemini:antigravity-unified` (used by newer Antigravity v1.6+ builds) and legacy `gemini:antigravity`, setting `unified: true` on the unified entry so account switches actually take effect after reload.
  - Recognized `id_token_email` when identifying credentials and rejected mismatched/unidentifiable blobs on Windows to prevent cross-account vault contamination.
- **In-Panel Re-Login & Copy Link Modal**:
  - Added `src/antigravity/ui-prompt.ts` and an in-webview choice modal so switching to an account that needs re-login never launches the browser unexpectedly. Users get a concise message with **Cancel**, **Copy Link** (for pasting into any browser/profile), and **Open Browser**.
- **Accurate Google AI Plus Plan Detection & Compact Notice**:
  - Prioritized `userTier.id` (e.g. `g1-plus-tier`) over `planStatus.planInfo.planName` (`Pro`) in `hub-auth-client.ts`, fixing **Google AI Plus** accounts displayed as **Pro**.
  - Removed the duplicate plan-change notice on account cards and shortened it to a single-line `Pro → Plus` pill with the full message in a tooltip so narrow Activity Bar widths stay tidy.
- **Signed-Out State & `HasAuthToken` Compatibility**:
  - Treated empty Proto3 JSON `{}` responses from `HasAuthToken` as `false` instead of throwing an error, cleanly clearing stale session state and using `signInToAntigravity()` when signed out.
- **Pinned Accounts, Edit Modal & Cleaner Quota Labels**:
  - Sorted pinned accounts immediately below the active account regardless of sort mode, added a filled amber pin icon, **Pinned** badge pill, and subtle border highlight.
  - Converted account editing from an inline form into a dedicated **Edit Account** modal matching the other panel dialogs.
  - Renamed `Claude + GPT` labels to `Claude` and defaulted **Image Generator** status to `Available` when no reset countdown is active.
- **Quieter Quota Alerts & Faster External Switch Sync**:
  - Only cleared `QuotaMonitorService` deduplication cache on manual refreshes (not background focus/poll refreshes) and dropped the redundant `"Antigravity Account Switcher · "` prefix from quota alert toasts.
  - Added configurable `boygr.antigravityAccountSwitcher.activeAccountPollSeconds` (default `30`, `0` to disable), invalidated cached backend sessions on refresh/switch, and properly cleaned up polling and retry timers on view dispose.
- **Accurate Switch Status & Cancel Handling**:
  - Stopped reporting VS Code hub switches as instant when live verification did not pick up the new account (prompting reload instead) and treated cancelling the Antigravity IDE switch confirmation as a quiet cancel.
- **Custom >50 Accounts Warning Modal**:
  - Added a custom in-webview confirmation modal (matching Quota Matrix and Settings styling, EN & ID) when adding an account beyond 50 saved accounts, warning about Google's anti-abuse verification heuristics before proceeding.

---

## [2.1.5] - 2026-12-17

### Fixed & Improved
- **Antigravity `lsVersion 2.41.1+` HTTP Hub & Realtime Quota Sync**:
  - Added HTTP Language Server fallback in `hub-auth-client.ts` when `hub_<port>.json` reports `httpsPort: 0` and `httpPort === hubPort`, resolving `"No Antigravity HTTPS Language Server listener was found."` on newer Antigravity backends.
  - Restored consistent **Image Generator** status display during background `QuotaMonitorService` refreshes by attaching `attachDetectedImageQuota(...)` on every background poll as well.
- **Zero-Flicker Background Updates**:
  - Added state-signature deduplication and scroll-position preservation in `assets/account-switcher.js` so background quota refreshes never blink or reset open modals/editors.
- **Cleaner Switch Notification & Label Format**:
  - Formatted switch notifications as `<email> (<label>)` (e.g. `boy.gira@gmail.com (Personal)`), skipped the reload prompt if the live IDE session already switched to the target account, and auto-dismissed instant-switch confirmations after a few seconds.

---

## [2.1.4] - 2026-12-13

### Improved & Fixed
- **Consistent Extension Prefix & Combined Quota Alerts**:
  - Prefixed all progress notifications (`Switching to ...`, `Google Sign-In`, `Reconnecting to Hub...`, `Restarting Backend Process...`, `Reading auth status...`, `Re-authentication in progress...`, `Waiting for sign-in...`, `Signing out...`) with `Antigravity Account Switcher:`.
  - Combined simultaneous exhausted (`0%`) and low-quota (`≤ threshold%`) buckets into a single aggregated notification per check cycle instead of stacking two separate popups.
- **Toolbar Matrix Button, 50:50 Tabs & Cleaner Startup State**:
  - Balanced the **Overview** and **Accounts** tabs to an even 50:50 grid (`repeat(2, minmax(0, 1fr))`), and moved **Quota Matrix** (`$(table)`) into the top-right toolbar next to **Refresh**.
  - Upgraded **Quota Matrix** with a **Usage History & Dates** view supporting `7d`/`14d`/`30d` presets, custom `From`–`To` date range filtering, cross-account average/lowest comparison, SVG trend bars, and a 30-day daily snapshot log.
  - Shortened plan badge labels (`Pro`, `Ultra`, `Plus`, `Starter`, `Free`, keeping the full name in tooltips) and removed the redundant `Instant` pill across Overview, Accounts, and Matrix for clean narrow-sidebar alignment.
  - Added **Quota Alert Scope** (`All models`, `Gemini only`, or `Claude + GPT only`) in Settings and `QuotaMonitorService` so users focused on Gemini can mute Claude/GPT quota alerts.
  - Hid the **Refresh** and **+ Sign In with Google** buttons while initial session probing (`Checking...` / `Reading Antigravity session...`) is still in progress; they appear only once Antigravity responds with an offline or disconnected state.
- **Polish, HTTP 429 Handling & Asset Hygiene**:
  - Separated Gemini (`Gemini 5h` / `Gemini Weekly`) from `Claude + GPT` in Quota Matrix Live Comparison, updated the Matrix modal button to `Close`, and switched Matrix filter/history controls to partial DOM updates so clicking `7d`/`14d`/`30d` or switching modes never flashes the modal.
  - Added friendly HTTP `429` / `RESOURCE_EXHAUSTED` error formatting (EN & ID) in `error-utils.ts` and the webview.
  - Tightened saved quota card spacing, fixed narrow-sidebar (`≤ 280px`) modal/Settings footer wrapping and `Clear Token Vault...` icon alignment, renamed `media/` to `assets/`, and excluded `scripts/**` from `.vsix` packaging.
- **Offline Retry Banner & Plan Change Hint**:
  - Added a lightweight `Offline — retrying automatically...` banner with a **Retry** button when network/DNS errors occur, backed by automatic retry scheduling that clears as soon as connectivity returns.
  - Added a subtle, dismissible `Plan updated: <old> → <new>. Re-capture if needed.` notice inside account cards whenever a plan upgrade or downgrade is detected.

---

## [2.1.3] - 2026-12-12

### Fixed
- **Shared Linux Remote SSH Hosts (Issue #14, PR #16)**:
  - On Linux, AGY Hub and `language_server` discovery now only lists processes owned by the extension host's effective UID (`ps -u <uid>`), so another user's Hub on a shared server is no longer picked by mistake. macOS and Windows behavior is unchanged.
  - Added `scripts/validate-process-discovery.js` (part of `npm test`) covering the UID scoping and invalid UID handling.
  - Thanks to @Occeanx for the report and the original approach, and to @yashanshrastogi for the implementation and tests.

---

## [2.1.2] - 2026-12-10

### Fixed
- **Clean Rebuild & Marketplace Sync for Windows PowerShell 5.1 (Issue #13)**:
  - Republished a clean production build from `main` containing the `(\S+)` PowerShell process-discovery regex fix (eliminating the `ParserError` that appeared in the earlier `v2.1.1` Marketplace/Open VSX upload).
  - Added `scripts/validate-bundle.js` (`npm test`) to verify `dist/extension.js` syntax and validate the Windows PowerShell 5.1 query with `System.Management.Automation.Language.Parser` before packaging.

---

## [2.1.1] - 2026-12-09

### Fixed & Improved
- **POSIX `language_server` & `--csrf_token` Detection (Issue #12)**:
  - Filtered POSIX `language_server` processes to require `--csrf_token`, preventing unrelated language servers from being matched.
  - Broadened `--csrf_token` parsing to support both `--csrf_token <token>` and `--csrf_token=<token>` formats.
- **Smoother Account Switch UI Sync**:
  - Coalesced rapid back-to-back `syncAntigravityUi()` calls within 2.5s so the official Antigravity Chat / Agent Panel refreshes once instead of 2–3 times on account switch.
- **Live Plan & Focus Quota Refresh**:
  - `QuotaMonitorService` now persists updated active account metadata (including plan upgrades/downgrades) on every background check, and the webview re-reads managed accounts immediately after saving metadata.
  - Added a throttled window-focus refresh (`20s` cooldown) so quota updates appear faster after returning from chat or hitting a rate limit.
- **UI/UX & Branding Polish**:
  - Clarified in the **Add Account** modal and **Settings** that **Capture Active Session (Recommended)** requires the official Google Antigravity IDE or Antigravity extension to be installed and signed in.
  - Fixed the `last used` pill inside `.saved-account-rail` so relative timestamps never overflow the pill border.
  - Prefixed Quota Monitor notifications with `Antigravity Account Switcher`.

---

## [2.1.0] - 2026-12-06

### Added & Improved
- **Sign Out & OAuth Token Revoke on Account Removal**:
  - Unlocked account removal on the active account card with a dedicated **Sign Out & Remove** confirmation flow that signs out of the active Antigravity session (`AuthLogout`), clears & revokes stored Token Vault credentials, and removes local metadata and workspace bindings in one step.
  - Added an **Also revoke saved OAuth token (Sign out from Google OAuth)** option (checked by default) when removing vaulted accounts, calling Google's official `oauth2.googleapis.com/revoke` endpoint before purging the local vault entry.
- **Live Plan Sync & Clean Quota Summary Fallback**:
  - Live account plan/tier fields (`planStatus.planInfo`, `userTier`) now overwrite stale cached plans (e.g. upgrading from `Antigravity Starter Quota` to `Google AI Pro` updates immediately on refresh or switch).
  - Added a short retry before falling back from `RetrieveUserQuotaSummary` to `GetUserStatus`, and synthesized clean `Gemini Models` / `Claude and GPT models` summary groups instead of rendering a 20-row `Model Quotas` fallback wall.
- **Flexible 2-Way Add Account Flow & Default Preference**:
  - Updated the **Add Account** modal to present both **Capture Active Session (Recommended · ToS-Safe)** and **Direct Google Sign-In (OAuth · shows ToS notice)** side-by-side with clear explanations.
  - Added a **"Set selected method as default for next time"** checkbox and a **Default Add Account Method** selector in **Settings (⚙)** (`Ask every time`, `Capture Active Session (Recommended)`, or `Direct Google Sign-In`).
- **Narrow Activity Bar Responsiveness (Overview, Accounts, Matrix)**:
  - Removed the redundant `Active` pill in Matrix headers so `✓ Connected` never overlaps account names, stacked the Accounts search/sort bar cleanly on narrow widths (`≤ 270px`), and ensured long plan badges truncate cleanly without clipping.
  - Added missing i18n strings (`noAccountConnected`, `signInHint`, `saveCurrent`, `clearVaultBtn`, `addAccount`) in English and Indonesian so no raw translation keys appear, and enabled clean button wrapping on narrow sidebars.
  - Refined responsive styling for narrow Activity Bar widths (`≤ 270px`) so account names, tabs, and action links stay readable without clipping, and moved the `last used` pill neatly beneath the `Switch` button on Saved Accounts.
- **Honest Image Generator Status & Unexpected Reset Detection**:
  - Image Generator now displays `Unknown` (muted) when no recent 429 rate-limit has been observed yet, `Resets in ...` when rate-limited, and `Available` once a known cooldown elapses.
  - Added sudden server-side quota jump detection in `QuotaMonitorService` so unexpected Google quota resets automatically clear alert deduplication keys.
- **Friendly Network & DNS Error Handling**:
  - Translated raw technical network/DNS errors (`ENOTFOUND`, `no such host`, `ETIMEDOUT`, `ECONNREFUSED`, `fetch failed`, SSL/TLS blocks) into clear, actionable English & Indonesian messages while preserving Google verification prompts and cached quota fallbacks.

---

## [2.0.0] - 2026-12-03

### Major Redesign & New Features
- **Linear Precision UI Overhaul**:
  - Complete Activity Bar redesign with a compact top status strip, segmented 3-tab navigation (**Overview** / **Accounts** / **Matrix**), hairline dividers, crisp CSP-safe SVG progress bars, monospace `tabular-nums` telemetry, and inline expandable per-model drawers (`14 models`, `6 models`).
  - Inline Quota Matrix tab with clean search and sort controls (`Highest Quota`, `Earliest Reset`, `Name`).
- **Workspace / Project Account Binding**:
  - Bind any saved Google Antigravity account to the active workspace folder (`Bind workspace` toggle in Overview or Command Palette: `Bind Account to Current Workspace...`).
  - Displays a non-intrusive mismatch banner with a 1-click `Switch` button whenever the active account differs from the workspace's bound account.
- **Zero-OAuth / Local-First Capture Mode (ToS-Safe by Default)**:
  - **Add Account** now defaults to **Local-First Session Capture** (sign in via official Antigravity IDE/extension, then capture & vault locally without third-party OAuth).
  - Direct Google OAuth Sign-In is now opt-in via Settings (`allowDirectGoogleOAuth`, disabled by default) and protected by an in-webview ToS warning modal.
- **Smart Auto-Switch Policy Engine**:
  - Configurable rotation trigger bucket (`Any primary quota`, `Gemini 5-hour only`, `Gemini Weekly only`, `Claude + GPT only`), custom threshold (`0%`–`20%`), and comma-separated group rotation priority (e.g. `Work, Personal`).
- **Quota Burn-Rate & Time-to-Empty Estimation**:
  - Tracks rolling quota deltas across refreshes and displays live consumption pace & estimated time remaining (e.g. `−12.5%/h · ~2h 15m left`) beneath active quota bars.
- **Keyboard-First Quick Switcher (`Ctrl+Alt+S` / `Cmd+Alt+S`) & Pin Favorite Accounts**:
  - Upgraded the Quick Switcher QuickPick to show pinned accounts first, workspace binding, `Instant` vault status, and live Gemini / Claude+GPT quota percentages.
  - Added a Pin button on Saved Account cards so favorite accounts stay pinned to the top.

### Upgrade Note (from v1.x)
- Existing saved accounts, labels, groups, and quota history from `v1.x` are preserved automatically — no manual reset required.
- If you previously added accounts using third-party Direct Google OAuth and want to switch fully to the new ToS-safe **Local-First** capture flow, you can optionally click **Clear Vault** in Settings and re-capture your official Antigravity sessions locally.

---

## [1.5.0] - 2026-12-03

### Added & Improved
- **Cross-Platform Token Vault for Linux & macOS (#11)**:
  - Enabled Token Vault instant switching on **Linux** (via GNOME Keyring / libsecret `secret-tool` using stdin + `~/.gemini/jetski-standalone-oauth-token` fallback) and **macOS** (via macOS Keychain `security` + `~/.gemini/jetski-standalone-oauth-token` fallback), alongside existing Windows Credential Manager support.
  - Added `go-keyring-base64:` prefix normalization and flexible OAuth JSON payload handling so captured credentials swap cleanly across VS Code hub mode and Antigravity IDE on all platforms.
- **Unified In-Webview Confirmation Modals**:
  - Replaced native OS/VS Code modal popups for **Add Google Account**, **Direct Google Sign-In ToS Notice**, **Sign Out**, **Re-authenticate**, and **Switch Account** with sleek custom dark in-webview dialogs matching the Activity Bar theme.
  - Fixed the `Clear Token Vault` modal confirm button label.
- **Refined Account Card UI & Crisp SVG Icons**:
  - Replaced generic emoji badges (`⚡`, `⭐`, `🏷️`, `⚠️`, status dot) with clean, native-IDE inline SVG icons.
  - Moved the Current Account badge row (`Plan`, `Instant`, `Connected`, `Group`) cleanly beneath the avatar & identity header and left-aligned the `Re-auth` / `Sign out` action row.
  - Removed the redundant `Active now` pill on Saved Accounts where the `Active` badge already appears beneath the avatar.
  - Scoped inline label editing (`Current account` vs `Saved accounts`) so editing an account label under *Saved accounts* keeps the input right in place instead of jumping focus up to *Current account*.
- **Accurate "Instant" Badge & Dynamic Image Generator 429 Quota Detection (#11)**:
  - `hasCredential()` and the webview's `vaultedEmails` list now verify that a vaulted record actually contains the credential format required for the current editor & platform (`blobBase64` for VS Code/hub mode; `blobBase64` or `ideState` for Antigravity IDE) and that `isVaultSupported` is true.
  - Automatically detects recent HTTP 429 `image generation quota exceeded` responses (and their exact reset countdowns) from local Antigravity transcripts, dynamically displaying **Image Generator** status (`Resets in ...` / `Available`) right inside the **Gemini** quota card scoped per account.
  - Added an info (`ⓘ`) button next to **Gemini** and **Claude + GPT** usage headers that opens a detailed per-model quota breakdown popover listing every individual model (e.g. Gemini 4 Neon/Carbon/Argon/Hydrogen, Orchestrator, Gemini 3.8 Flash, Claude, GPT) with remaining percentage and reset countdown.

---

## [1.4.18] - 2026-11-26

### Fixed & Improved
- **Concise Quota Alert Notifications**:
  - Replaced long walls of text in low-quota and exhausted-quota toasts when many per-model limits trigger at once with a compact summary (showing the top 2 limits plus `+N more`, stripping redundant `[Model Quota]` prefixes, and collapsing identical percentages).
- **README Layout Polish**:
  - Moved the *Important Notice Regarding Google Sign-In & Terms of Service (ToS)* warning block directly above the **License** section for cleaner top-of-page presentation.

---

## [1.4.17] - 2026-11-25

### Fixed & Improved
- **Graceful IDE Shutdown & Conversation History Preservation (#7)**:
  - Switched Antigravity IDE account-switch teardown to use `workbench.action.quit` (falling back to `workbench.action.closeWindow`) so all open IDE windows close cleanly.
  - Replaced immediate forceful termination with a 3-stage graceful shutdown: wait up to 12s for natural exit, then send a graceful close signal (`taskkill /PID` without `/F` on Windows / `SIGTERM` on macOS & Linux) and wait 8s, escalating to force kill only as a last resort after 20s.
  - Added SQLite WAL checkpoint waiting, `.bak` backup, and atomic temp-file writes when updating `state.vscdb`, plus an active-chat reminder in the switch confirmation modal.
- **Accurate Weekly Reset & Model-Specific Quota Separation (#8)**:
  - Separated primary model family groups (`Gemini Models`, `Claude and GPT models`) from standalone per-model limits (such as `Gemini 4 Argon`) in the Multi-Account Quota Matrix so a single-model cap no longer overrides the main `Weekly:` progress bar and reset timer.
  - Extra model-specific limits are now displayed clearly in a compact secondary row beneath the main `5h` / `Weekly` grid.
- **Direct Google Sign-In ToS Warning Notice (#10)**:
  - Added a prominent warning notice at the top of `README.md` (and Marketplace listing) regarding reported Terms of Service (ToS) risks when using third-party Direct Google OAuth Sign-In, recommending local session detection from the official Antigravity IDE/extension instead.
  - Added an explicit confirmation dialog before launching Direct Google OAuth Sign-In inside the extension.
- **Daemon Hub Metadata Fallback for CSRF Token & Language Server Port (#9)**:
  - Merged community fix by `@puppywang` adding fallback reading of `csrfToken` and `httpsPort` from `~/.gemini/antigravity/daemon/hub_<hubPort>.json` for newer Google Antigravity builds where the HTML bootstrap page no longer embeds the token.

---

## [1.4.16] - 2026-09-23

### Fixed & Improved
- **Aggregated Quota Exhaustion Toast**:
  - Multiple exhausted quota buckets (e.g. Gemini Weekly and Claude+GPT Weekly) now produce a single combined error notification instead of separate toasts for each bucket.
  - The aggregated toast lists all exhausted limits together and still provides a one-click switch to the best available account.
- **Usage Refresh Button on Load Failure**:
  - When the usage/quota information for the current account fails to load (e.g. after switching accounts or a network timeout), a compact **Refresh** button now appears below the "Usage unavailable" message.
  - Clicking the button retriggers the full refresh cycle without needing to find the global refresh button in the header.
- **Footer Border Full Width Fix**:
  - Fixed the footer separator line not extending fully to both edges of the panel (it was clipped by the parent container's horizontal padding).
  - The border-top on the footer now spans edge-to-edge, consistent with other extensions.

---

## [1.4.15] - 2026-09-22

### Fixed & Improved
- **Current Account State Retention**:
  - Fixed an issue where deleting an inactive saved account unexpectedly reset the top "Current account" card to "No Account Connected".
  - Retains known active account state during account removals and across transient backend query errors.
- **Quota Timeout Fallback & Resilience**:
  - Catch `RetrieveUserQuotaSummary` request timeouts and gracefully fallback to the local `GetUserStatus` quota matrix.
  - Reduced `RetrieveUserQuotaSummary` RPC timeout from 10s to 4s, preventing UI freezes when remote quota servers are slow or unresponsive.
  - Automatically fallback to the cached local usage snapshot if quota queries fail.
- **"No Account Connected" UI Enhancements**:
  - Swapped button layout: moved the **Refresh** button to the left and the **Sign In with Google** button to the right.
  - Adjusted **Sign In with Google** button to match the compact sizing of the Refresh button for a clean, cohesive appearance.

---

## [1.4.14] - 2026-09-22

### Fixed & Improved
- **Seamless Antigravity IDE Account Switching via State DB Injection**:
  - Implemented standalone detached worker (`ELECTRON_RUN_AS_NODE: '1'`) and bit-exact Protobuf encoder for Antigravity IDE's internal SQLite state database (`state.vscdb`).
  - Solved in-memory cache overwrites during window reload by gracefully waiting for `Antigravity IDE.exe` process exit, injecting `antigravityUnifiedStateSync.oauthToken` and `antigravityUnifiedStateSync.userStatus` directly into `ItemTable`, and automatically relaunching the editor.
  - Keeps standard VS Code workflow intact using non-closing Windows Credential Manager / keytar swaps.
- **Instant Account Switching without Browser Prompts**:
  - Replaced disruptive process termination (`taskkill /F`) with safe authentication refresh signals (`antigravity.handleAuthRefresh`), eliminating `connection got disposed` and `server crashed unexpectedly` errors.
  - Strictly prevented unwanted browser OAuth fallback when switching between accounts that are already saved in the Token Vault.
  - Implemented fast parallel Connect RPC probing, reducing backend listening port detection latency from 10–15s to ~15ms.
- **macOS Path Handling with Spaces (Fixes Issue #4)**:
  - Fixed POSIX process command-line parsing failing when application install paths contain spaces (e.g., `/Applications/Antigravity IDE.app`), which previously caused the backend to be falsely detected as "Offline".
  - Made the `Diagnose` command cross-platform by scanning macOS (`~/Library/Application Support`) and Linux (`~/.config`) global storage locations alongside Windows.
- **Quota Matrix 404 Fallback (Fixes Issue #5)**:
  - Added automatic fallback to `GetUserStatus` when `RetrieveUserQuotaSummary` returns HTTP 404 on standalone or specific Language Server builds, preventing empty Quota Matrix displays and error toasts.
- **Vault Integrity Protection & Self-Healing**:
  - Implemented automatic JWT decoding and validation (`extractEmailFromCredentialBlob` & `extractEmailFromIdeState`) preventing cross-account token contamination in the Token Vault.
  - Added self-healing integrity verification on access with auto-purge of invalid records.
- **Backend Session Caching & Fast Probing**:
  - Added a 30s TTL session cache for `detectAntigravityBackend` with quick 300ms RPC probes, reducing repeated process inspection latency from 2–3s to ~15ms and resolving persistent "Connecting..." delays.
- **Aggregated Low Quota Notifications**:
  - Combined multiple simultaneous low-quota warnings (e.g. 5-hour limit and weekly limit) into a single unified alert toast instead of flooding the screen with separate duplicate notifications.
- **Activity Bar UI/UX Refinements**:
  - Single-line horizontal layout for the *Refresh* action button.
  - Eliminated duplicate bottom-right notification toast when adding a new account, focusing the countdown switch banner solely in the Activity Bar.
  - Integrated *Clear Token Vault* confirmation into an in-view Activity Bar modal dialog, replacing the default VS Code modal window.

---

## [1.4.13] - 2026-09-21

### Added & Improved
- **Model-Specific Quota Breakdown in Command Palette**:
  - Status bar QuickPick menu now displays a clear per-model-family quota breakdown (e.g., `Gemini: 100% · Claude: 5%`) instead of a single ambiguous percentage.
  - Falls back gracefully to a single percentage if group data is unavailable.
- **Google AI Pro Plan Badge Icon**:
  - Updated the Pro plan icon from `⚡` to `⭐` to distinguish it from the Instant Switch badge and harmonize the Google AI plan tier hierarchy: 🌟 Ultra · ⭐ Pro · ✨ Plus · ✦ Free.

---

## [1.4.12] - 2026-09-21

### Added & Improved
- **Model-Specific Quota Alerts**:
  - Quota notifications (rate limit exhaustion, low quota warnings, reset alarms) now explicitly specify the affected model family (e.g., `[Claude and GPT]` or `[Gemini]`), eliminating ambiguity when limits are reached.
  - Enriched quota snapshot bucket normalization with `groupDisplayName` propagated from backend model groups.
- **Clean & Professional Notification UX**:
  - Removed `⚡` emoji and unnecessary symbols from user-facing toasts, progress indicators, and QuickPick descriptions for a native, distraction-free IDE experience.

---

## [1.4.11] - 2026-09-21

### Added & Improved
- **Cross-Platform Support for macOS and Linux (Issue #2, PR #3)**:
  - Added POSIX `ps -eo pid,command` and `ps -eo pid,ppid,command` process discovery for non-Windows platforms.
  - Implemented cross-platform listening port discovery in `getAgyListeners` using POSIX `lsof` (`lsof -nP -iTCP -sTCP:LISTEN`) with fallback to `ss -tlnp` on modern Linux systems.
  - Fully resolved false "Offline" status reporting when running VS Code, Cursor, or Antigravity IDE on macOS and Linux.
  - Special thanks to `@sid-lakhani` for contributing the initial POSIX process discovery!

---

## [1.4.10] - 2026-09-21

### Fixed & Improved
- **Multi-Account Quota Matrix Display (5h & Weekly Windows)**:
  - Fixed an issue where 5-hour (`5h`) and weekly (`Weekly`) quota metrics were displayed as empty (`-`) with 0% progress bars.
  - Added automatic bucket flattening from `groups[].buckets` returned by the Language Server when root `buckets` are empty.
  - Enhanced `getAllSnapshotBuckets` and `getAllQuotaBuckets` utilities to seamlessly aggregate quota buckets across model groups (*Gemini*, *Claude + GPT*).
  - Ensured saved account snapshots maintain backwards compatibility and calculate remaining quota accurately.
  - Fixed quota monitor low-quota evaluation and reset timer synchronization for grouped quota buckets.

---

## [1.4.9] - 2026-09-21

### Added & Improved
- **Smart Error Handling for Google Account Verification (IAP Challenge)**:
  - Intelligently detects Google security challenge errors (`RetrieveUserQuotaSummary failed with HTTP 500`) when adding or switching to new accounts.
  - Replaces confusing technical 500 error messages with a clear, guided alert card (`verification-alert-card`).
  - Provides a 3-step actionable walkthrough explaining how to complete the QR code verification on smartphone via the official Antigravity extension.
  - Added dedicated quick-action buttons: **Sign in again / Login Ulang** and **Check Again / Cek Kembali**.
  - Added a warning pill badge (`⚠️ Needs Verification`) on the affected account identity row.
  - Full bilingual localization support across English (EN) and Indonesian (ID).
  - Preserved upstream Connect RPC JSON error details in `invokeConnectJson` for enhanced diagnostics.

---

## [1.4.8] - 2026-09-20

### Added & Improved
- **Startup Skeleton Loading on Saved Accounts**:
  - Implemented an animated 2-row shimmer skeleton placeholder for the Saved Accounts section during cold startup.
  - Saved accounts smoothly reveal when Current Account data finishes loading (email, quota, and connection status resolved).
  - Built-in graceful fallback: automatically resolves and displays saved accounts immediately if Current Account loading fails, disconnects, or goes offline, ensuring uninterrupted access.
  - Added a 4-second safety guard timeout to prevent any permanent loading lock.
  - Refined webview initialization to eliminate initial connection status flicker.
  - Added subtle fade-in transition (`agFadeIn`) when saved accounts list renders.

---

## [1.4.7] - 2026-09-20

### Improved
- **About Section Icon Centering**:
  - Applied proper flexbox-based centering (`display: flex; flex-direction: column; align-items: center`) to the `.about-group` container in Settings modal.
  - Icon/logo now horizontally centered within the About section, consistent with the `antigravity-conversation-manager` project pattern.
  - `.about-group > h3` and `.about-row` retain full-width alignment so labels and values remain correctly laid out.

---

## [1.4.6] - 2026-09-19

### Added & Improved
- **Settings Reset to Default**:
  - Added a dedicated "Reset to Default" (`Atur Ulang ke Default`) action button in the Settings modal footer.
  - Instantly resets all draft configuration preferences back to initial defaults with a visual confirmation notice prior to saving.
  - Full bilingual localization support across English (EN) and Indonesian (ID).
- **Developer Attribution & Direct Link**:
  - Updated developer branding in the persistent sidebar footer and About view to `Boy Gilang Ramadhan (BoyGR)`.
  - Configured full interactive hyperlink opening `https://boygr.com` directly via native VS Code environment handler.

---

## [1.4.5] - 2026-09-19

### Added & Improved
- **Switch Account Confirmation Dialog**:
  - Clicking the `Switch` button on any saved account now displays an interactive confirmation dialog modal before initiating the account change.
  - Presents clear account details, target email, informative explanation, and dual `Cancel` / `Switch Account` actions.
  - Fully cancelable via Cancel button, backdrop click, or keyboard Escape key.
  - Complete bilingual localization across English (EN) and Indonesian (ID) with High Contrast support.
- **Clean Developer-Centric Documentation**:
  - Extensively rewritten `README.md` to remove marketing fluff, hyperbolic buzzwords, and emoji spam.
  - Streamlined feature breakdown into 4 concise, functional pillars for clear developer onboarding.

---

## [1.4.4] - 2026-09-19

### Fixed & Restored
- **Account Switching Functionality**:
  - Restored full, unrestricted clickability for the `Switch` button across all saved accounts.
  - Removed unintended disabled lockouts and waiting state guards that previously prevented users from switching accounts while the backend connection state was initializing or disconnected.
  - Refined backend connection state evaluation so reachable backend sessions without an active user correctly settle as `disconnected` rather than endlessly retrying in `connecting`.

---

## [1.4.3] - 2026-09-19

### Added & Improved
- **Friendly Connecting State UX & Connection Lifecycle**:
  - Introduced an explicit `AntigravityConnectionState` (`connecting`, `connected`, `disconnected`, `not_installed`, `offline`) to accurately track the Antigravity extension startup and handshake lifecycle.
  - **Runtime Status Bar**: Replaced premature `Unavailable` warning pills with an animated amber pulsing dot and `Connecting...` (`Menghubungkan...`) during startup, probe, and retry periods.
  - **Current Account Card**: Replaced confusing `No Account Connected - Sign In with Google` panels with a dedicated **Connecting to Google Antigravity** state card featuring a smooth animated shimmer bar, informative hints, and a quick `Refresh` button while the backend language server establishes its session.
  - **Safe Account Switching Protection**: Saved Accounts `Switch` buttons now display a temporary `Waiting` state (`⏳ Switch` with tooltip *"Waiting for Google Antigravity connection before switching accounts..."*) to prevent broken switches or race conditions during startup.
  - **Distinct Offline & Missing Extension States**: Structured specific panels for `not_installed` and `offline` scenarios with direct `Restart Backend` and `Refresh` recovery triggers.
  - Complete bilingual support across English (EN) and Indonesian (ID).

---

## [1.4.2] - 2026-09-17

### Added & Improved
- **Active Account Deletion Protection**:
  - Prevented the currently active Antigravity account (`Active now` / `Current account`) from being accidentally deleted from Saved Accounts.
  - The delete button on the active account card is automatically locked with disabled styling, a descriptive tooltip (`Active account cannot be removed. Sign out first.`), and an interactive warning feedback banner if clicked.
  - Added robust validation in backend handlers (`removeAccount` webview message, `removeSavedAccount` context command, and `manage-accounts` menu) to guarantee that an account in active use cannot be removed until the user explicitly signs out.
- **Enhanced Empty State & Disconnected UX**:
  - Resolved an issue where deleting all saved accounts or having no connected account caused an endless loading/skeleton spinner.
  - Skeleton loader now only renders during initial uninitialized state and gracefully yields once data is loaded.
  - Replaced bland error and empty boxes with structured empty state cards:
    - **Saved Accounts Empty State**: Features an intuitive users badge, helpful description, and clear Call-to-Action button (`⭐ Save Current Account` if an active account exists, or `+ Sign In with Google` if no account is connected).
    - **Current Account Disconnected State**: Features a clean `Disconnected` status indicator, informative explanation, and dual action buttons (`+ Sign In with Google` and `🔄 Refresh`).
  - Added bilingual translations in English and Indonesian for all new empty state and protection messaging.

---

## [1.4.1] - 2026-09-17

### Fixed & Improved
- **Current Account Quota Cards Equal Height & Alignment**:
  - Integrated the comprehensive `saved-account-quota-area` layout geometry into the Current Account usage container (`current-usage-body saved-account-quota-area`).
  - Fixed uneven card heights between **Gemini** and **Claude + GPT** caused by unreset sibling margins. Both cards now strictly align to 100% matching height, matching the Saved Accounts quota cards.
  - Standardized title headers (`28px` minimum height) so Weekly and 5h quota rows and reset countdowns across Gemini and Claude + GPT align down to the pixel.

---

## [1.4.0] - 2026-09-17

### Added
- **Advanced Proxy Configuration & Routing**:
  - Introduced a dedicated **"Advanced"** settings group in the Webview Settings modal with dynamic controls for proxy routing:
    - **Proxy Mode**: Select between `System / VS Code Default` (`system`), `Manual Custom Proxy` (`manual`), and `Direct (No Proxy)` (`direct`).
    - **Proxy Server URL**: Configure custom HTTP or SOCKS5 proxy endpoint (`http://127.0.0.1:7890`, `socks5://127.0.0.1:10808`), dynamically shown when manual mode is selected.
    - **Strict SSL Verification**: Easily toggle strict SSL/TLS certificate checking for environments utilizing custom CA or internal corporate inspection proxies.
  - Added full configuration properties in `package.json` (`boygr.antigravityAccountSwitcher.proxyMode`, `proxyUrl`, `proxyStrictSSL`), synchronizing seamlessly between IDE settings and webview preferences.
  - Complete bilingual localization support in English (EN) and Indonesian (ID).
- **Guaranteed Localhost Proxy Bypass**:
  - Implemented strict localhost bypass validation ensuring all internal communications with Antigravity Language Server and Hub (`127.0.0.1`, `localhost`, `::1`) bypass any external or manual proxy configuration unconditionally, preventing routing conflicts or connection failures.

---

## [1.3.4] - 2026-09-17

### Improved
- **Current Account Quota 2-Sided Card Display**:
  - Arranged the Current Account quota section into two distinct side-by-side cards: **Gemini** on the left and **Claude + GPT** on the right, matching the saved accounts styling with card borders, backgrounds, and vertical limit hierarchies.

---

## [1.3.3] - 2026-09-17

### Added & Improved
- **Consistent Compact Quota Layout Across Current & Saved Accounts**:
  - Unified the quota layout between the **Current Account** section and **Saved Accounts** cards.
  - The Current Account section now adopts the clean, compact 2-column vertical hierarchy (`Gemini` | `Claude + GPT`) with individual lines for `Weekly` and `5h` limits and reset countdown timers, maintaining aesthetic consistency across the entire extension.
- **Dynamic Quota Replenishment & Automatic Snapshot Sync**:
  - Saved accounts' snapshot data now auto-replenishes to 100% in real-time as soon as the server-allotted `resetTime` passes, preventing misleading stale percentages.
  - Integrated `refreshExpiredManagedAccountUsageSnapshots` into background `QuotaMonitorService` cycles, ensuring all saved accounts' quota information stays accurate, realistic, and synchronized without requiring manual account switching.

---

## [1.3.2] - 2026-09-16

### Improved
- **Real-time Quota Sync for Active Account in Saved Accounts List**:
  - The saved account card for the **currently active account** now displays real-time quota data (Gemini, Claude + GPT — both Weekly and 5h buckets) identical to the live "Current Account" section, instead of relying on a potentially stale snapshot.
  - Falls back to the cached snapshot if live data is not yet available.
  - Updated tooltip to reflect "Live data" label (vs "Snapshot updated") for the active account card to make the data source clear at a glance.

---

## [1.3.1] - 2026-09-16

### Fixed & Improved (Brand Identity)
- **Status Bar Custom Extension Logo**:
  - Replaced the generic VS Code `$(account)` silhouette with the authentic **Antigravity Account Switcher** icon/logo (`$(antigravity-logo)`).
  - Packaged a lightweight, sharp vector icon font (`antigravity.woff`) derived directly from `media/antigravity.svg` via `contributes.icons`, ensuring crisp rendering and theme-adaptive coloring across dark, light, and high-contrast status bars.

---

## [1.3.0] - 2026-09-16

### Added
- **Quota Matrix Instant Search & Filter**:
  - Integrated real-time search bar inside the Quota Matrix modal, matching the Saved Accounts search design.
  - Instantly filters accounts across labels, display names, email addresses, and group tags without losing scroll or modal state.
  - Includes search clear (`✕`) button and dedicated empty state with clear search shortcut.
- **Quota Matrix Dynamic Sorting**:
  - Added quick-sort chips to arrange accounts by:
    - 🟢 **Highest Quota**: Prioritizes accounts with highest remaining quota percentage for fast switching when reaching quota limits.
    - ⏱ **Earliest Reset**: Prioritizes accounts whose replenishment window expires next.
    - 🔤 **Name A-Z**: Alphabetical sorting by account label or display name.
  - Active account remains conveniently pinned to top for easy reference.
- **Status Bar One-Click QuickSwitch**:
  - Clicking the status bar item now directly opens the multi-account QuickPick (`statusBarMenu`) for instantaneous account switching or viewing quota breakdown, reducing clicks.

---

## [1.2.14] - 2026-09-15

### Fixed (Performance)
- **Resolved Quota Matrix Modal Opening Lag/Hang**:
  - Eliminated a severe recursive re-render loop inside `updateUsageTimeLabels()`.
  - When opening the modal, newly injected DOM elements previously triggered repeated synchronous `render()` invocations and high-frequency backend refresh messages, freezing the webview UI thread.
  - `updateUsageTimeLabels()` now safely updates label text in place without recursive re-render cascades, restoring instant, lag-free opening of the Quota Matrix modal.

---

## [1.2.13] - 2026-09-15


### Fixed & Improved (UI/UX)
- **Quota Matrix Modal Layout Overlap (Redesign)**:
  - Redesigned `.matrix-card` from a single-row 3-column flex into a clean, modern **3-tiered vertical layout**:
    1. **Header Tier**: Avatar + Display Name & Email on the left; Switch Button / `✓ Connected` pill on the right.
    2. **Badges Tier**: Plan Badge, `⚡ Instant` vault indicator, Custom Group, and Label in a flexible horizontal row.
    3. **Quota Tier**: Responsive 2-column grid displaying `5h` and `Weekly` quota bars side by side with full width, percentage, and reset details.
  - Completely eliminates badge and progress bar collisions, cramped text ellipsis, and awkward wrapping on narrow sidebar widths.

### Fixed & Real-Time Enhancements
- **Real-Time Quota Replenishment on Expired Reset Windows**:
  - Added `getEffectiveRemainingFraction(bucket)` helper: when a quota bucket's `resetTime` has arrived or passed (e.g. `Reset due (18:03)` when local clock is 18:09), the quota window has completed and Google has replenished the quota back to 100%.
  - The UI now immediately reflects the restored status (100%) across **Current Account**, **Saved Accounts**, and **Quota Matrix Modal**.
  - Updated reset status text from `Reset due (HH:MM)` to `Restored (HH:MM)` / `Dipulihkan (HH:MM)`.
  - Timer interval (every 30 seconds) now automatically detects elapsed reset times, triggering a real-time re-render of progress bars without requiring a manual window click or reload.

### Fixed (Avatars & Profile Photos)
- **Google Profile Photo (Base64 Data URL Support)**:
  - Antigravity's Connect-RPC `GetUserStatus` returns genuine Google profile photos in `data:image/png;base64,...` format.
  - Fixed `safeProfilePictureUrl` validator which previously restricted URLs to `https:`, unblocking real Google profile avatars to render directly across the Active Account, Saved Accounts list, and Quota Matrix modal.
  - Added fallback to saved registry avatars if the active session temporarily lacks the image payload.

---

## [1.2.12] - 2026-09-14


### Changed & Improved (UI/UX)
- **Current Account Layout Redesign**:
  - Restructured the active account card to match the sleek horizontal badges flow of saved accounts.
  - Replaced redundant layered names with a unified header row: Custom Label / Google Display Name + inline edit button.
  - Grouped account badges into a single clean horizontal chip row: Subscription Plan (`Pro`, `Plus`, `Ultra`, `Free`), `⚡ Instant` vault indicator, Custom Group tag (`🏷️ Group`), and live connection status (`● Connected` / `Checking...`).
- **Eliminated Redundant "Last Updated" Chip from Saved Accounts**:
  - Removed the confusing `Updated Xm ago` text chip that sat beside the `⏱ Last used` badge.
  - Seamlessly integrated the exact quota snapshot timestamp into the hover tooltip of the `Last used` pill (`Last used: ... • Snapshot updated: ...`), delivering a pristine, distraction-free badge row.

---

## [1.2.11] - 2026-09-14

### Changed & Improved
- **Saved Accounts Metadata Redesign**:
  - Replaced the vertical metadata stack with a compact, modern horizontal badge row (`saved-badges-row`).
  - Optimized the visual hierarchy across all saved account cards: Subscription Plan badge $\rightarrow$ `⚡ Instant` vault indicator $\rightarrow$ `🏷️ Custom Group` tag $\rightarrow$ `⏱ Last used` pill $\rightarrow$ `Updated snapshot` timestamp.
  - Ensures responsive wrapping and clean alignment without vertical clutter.
- **Removed Workspace Association**:
  - Retired the workspace/folder association feature (`setWorkspaceAccount`, `clearWorkspaceAccount`, `autoPromptWorkspaceAccount`) to eliminate startup popups and reduce cognitive overhead.
  - Users switch accounts seamlessly with 1 click using Instant Token Swapping.
- **Refined IDE Support Hierarchy**:
  - Aligned documentation, manifest, and setup instructions to standard hierarchy: **Visual Studio Code**, **Google Antigravity Standalone IDE**, **Cursor**, and other VS Code-compatible editors.

---

## [1.2.10] - 2026-09-14

### Changed & Improved (UI/UX)
- **Relocated Quota Matrix Button**:
  - Moved the **Quota Matrix** trigger button from the VS Code Activity Bar header (`view/title`) directly into the Webview runtime status bar, positioned neatly alongside the **Antigravity: Ready** status pill.
  - Streamlined the Activity Bar title bar to only show **Refresh** and **Settings**, preventing button crowding.
- **Manifest Schema & Activation Events Optimization**:
  - Streamlined `activationEvents` to `onStartupFinished` to utilize VS Code's Automatic Activation Events and eliminate deprecation warnings.
  - Added the recommended `icon` property to the view definition in `package.json`.
  - Broadened package and documentation descriptions for full **Visual Studio Code**, **Cursor**, and **Antigravity IDE** support.

---

## [1.2.9] - 2026-09-14

### Fixed
- **Duplicate Command Manifest Registration**:
  - Removed duplicate `boygr.antigravityAccountSwitcher.diagnose` command declaration in `package.json` (`contributes.commands`), preventing VS Code extension registry warning *"Command boygr.antigravityAccountSwitcher.diagnose already registered by Antigravity Account Switcher"*.
  - Verified zero duplicate command and activation event declarations across the entire extension manifest.

---

## [1.2.8] - 2026-09-14

### Improved & Polished (UI/UX)
- **Search Clear Button & Filter Recovery**:
  - Added an inline `✕` clear button inside the Saved Accounts search field for instant 1-click query clearing.
  - Added a "Clear filter" button directly on empty search states to easily restore the full account list.
- **Relative "Last Used" Timestamp Indicators**:
  - Displayed subtle, theme-adaptive relative time pills (`Active now`, `Xm ago`, `Xh ago`, `Xd ago`) in the metadata row of each saved account card.
- **Settings Menu Descriptions & Section Dividers**:
  - Added clear, 1-line muted helper descriptions under all automation, layout, and reminder toggles in the Settings modal (explaining *Smart Quota Fallback*, *Auto Round Robin*, *Instant Switch*, etc.).
  - Added clean visual dividers between settings categories for a modern preferences panel aesthetic.

---

## [1.2.7] - 2026-09-14

### Changed & Improved
- **Saved Accounts Default Sorting (`Last used`)**:
  - Changed the default sorting strategy of saved accounts in both the Webview and Status Bar menu to **Last used** (`recent`).
  - Positioned the "Last used" option first in the sort selection dropdown for seamless, intuitive account list navigation.
  - Preserved explicit user preferences when manually switching between Quota, Name, or Last used.

---

## [1.2.6] - 2026-09-14

### Improved & Enhanced
- **Automatic-Only Account Plan Identification**:
  - Removed manual plan modification from account editor; account plans are strictly detected automatically from Antigravity Language Server / RPC data and immutable to user edits.
- **Current Account Badge Layout Alignment**:
  - Relocated the plan badge to the right side of the account name and email (`.current-identity-heading`), preventing it from obstructing or crowding the local account label and pencil edit button.
- **Google Account Profile Pictures**:
  - Added full support for Google account avatar photos across **Current Account**, **Saved Accounts**, and the **Quota Matrix Modal**.
  - Stored and persisted `profilePictureUrl` across account registry, backups, and exports.
  - Expanded Webview Content Security Policy (CSP) and URL validator to permit `googleusercontent.com`, `ggpht.com`, `gstatic.com`, and `google.com` avatar CDNs with seamless fallback to initials.

---

## [1.2.5] - 2026-09-14

### Fixed & Hardened
- **Safe Tier & Plan Parsing**:
  - Resolved `e.userTier?.trim is not a function` error when inspecting Antigravity account status by adding robust `safeExtractString` validation for all Language Server RPC payload fields (`userTier`, `g1Tier`, `tier`, `subscriptionTier`, `email`, `name`, `profilePictureUrl`).
  - Added safe fallbacks for accounts without identifiable plan metadata: instead of throwing runtime exceptions or forcing unverified plan badges, the extension gracefully hides the badge or defaults safely.
  - Hardened webview plan badge renderer and account registry import with safe string checks.

---

## [1.2.4] - 2026-09-14

### Added & Improved
- **Account Plan & Subscription Tier Badges**:
  - Automatically identifies, detects, and formats subscription plans per account (e.g. `Google AI Plus`, `Google AI Ultra`, `Google AI Pro`, `Google AI Free`, and Google One tiers) from Antigravity user status & language server RPC.
  - Displayed stylish, theme-adaptive plan badges across all account views: **Current Account**, **Saved Accounts**, and the **Quota Matrix Modal**.
  - Added interactive Plan selection buttons inside the account editor (Edit Modal) allowing users to switch or customize account plans with 1 click.
  - Full persistence of plan info in local account registry, export/import JSON backups, and workspace account mappings.
- **Smart Quota Fallback Default & Interaction**:
  - Clarified and preserved `smartQuotaFallback` enabled (`true`) by default: it initiates a non-disruptive notification with a 1-click confirmation button (`Switch to <Candidate>`), ensuring account switching only occurs upon explicit user click.

---

## [1.2.3] - 2026-09-14

### Improved & Enhanced
- **Status Bar Integration & Focus Flow**:
  - Upgraded status bar label and icon from generic `AGY` to `$(account) Antigravity Account Switcher`.
  - Clicking the status bar item now seamlessly focuses and opens the Antigravity Account Switcher view in the Activity Bar rather than opening the command palette.
- **Interface Streamlining & Quota Matrix De-duplication**:
  - Removed redundant Quota Matrix trigger pill from the webview status bar, avoiding duplicate buttons since a dedicated Quota Matrix icon already exists directly in the Activity Bar view header (`view/title`).
- **Inverted Visibility Toggles in Settings ("Hide ...")**:
  - Converted previously pre-checked visibility options into intuitive `Hide ...` toggles:
    - `Hide Antigravity status` (default: unchecked / visible)
    - `Hide current account` (default: unchecked / visible)
    - `Hide saved accounts` (default: unchecked / visible)
    - `Show 7-day quota analytics` (default: unchecked / hidden)
  - All layout checkboxes now default to unchecked for consistent user expectation.

---

## [1.2.2] - 2026-09-14

### Improved & Fixed
- **Light Mode UI/UX & High-Contrast Visual Polish**:
  - Fixed dark rectangular blocks on Saved Accounts quota panels (`Gemini` & `Claude + GPT`) in light mode by replacing editor-inherited backgrounds with `--ag-card-subtle` and `--ag-card-border`.
  - Fixed dark `#252526` pill background on Antigravity status pill (`.runtime-status-pill`) and Quota Matrix trigger button (`.quota-matrix-trigger-btn`), styling them with crisp, theme-aware surface cards and readable text colors.
  - Enhanced Quota Matrix Modal with dedicated light/dark theme variables, preventing dark overlays, invisible quota tracks, or hardcoded dark fills.
  - Fixed dark square button artifacts on Saved Accounts action buttons (Add `+`, Edit pencil, Delete trash, and Switch badge) to seamlessly adapt to light and dark themes.
  - Added clean native custom scrollbar styling (`scrollbar-color` & `::-webkit-scrollbar`) to eliminate dark scrollbar tracks on light backgrounds.
  - Ensured active account avatar checkmark badge maintains crisp white contrast across all themes.

---

## [1.2.1] - 2026-09-14

### Added
- **Quota Matrix & 7-Day Analytics Display Controls**:
  - Added user-configurable settings to toggle the visibility of the Quota Matrix overview button (`showQuotaMatrix`, default: `false`) and the 7-day quota usage analytics chart (`showQuotaAnalytics`, default: `false`).
  - Default view is now cleaner, more streamlined, and focuses on the active account and fast switching.
- **Universal Theme Naming & Reordered Options**:
  - Replaced editor-specific `"Follow VS Code"` wording with universal `"Follow Editor / IDE Theme"` (ID: `"Ikuti Tema Editor / IDE"`).
  - Reordered theme options logically: Follow Editor/IDE Theme, Dark, Light, System.
- **Reorganized Settings Hierarchy**:
  - Restructured the Settings modal and package configurations into intuitive functional groups: Appearance & Language, Layout & Display, Quota & Notifications, Account Switching & Automation, Backup & Vault, and About.

---

## [1.2.0] - 2026-09-14

### Added
- **Universal Multi-IDE Support (Antigravity IDE & Visual Studio Code)**:
  - Added native support for standalone **Antigravity IDE** (`google.antigravity` core extension).
  - Automatically identifies whether running inside standard VS Code (with `agy.exe --hub`) or standalone Antigravity IDE (with direct `language_server_windows_x64.exe`).
  - Dynamic discovery of Language Server HTTPS Connect-RPC listener ports and process CSRF token extraction.
  - Transparent dual-mode session handling: queries account information via `GetUserStatus` and quotas via `RetrieveUserQuotaSummary` directly on standalone language server without failing on unsupported interactive hub RPCs.
  - Retains 100% backward compatibility with classic VS Code and `agy.exe --hub` workflow.

---

## [1.1.0] - 2026-09-14

### Added
- **Custom Account Groups Support**:
  - Added an inline `+ Custom` group creator in the account label editor, allowing users to type and assign arbitrary group names up to 24 characters.
  - Keyboard shortcuts for rapid editing: **Enter** to confirm and apply group, **Escape** to cancel.
  - Automatic cross-account group aggregation: any custom group used across accounts is automatically gathered into quick-selection pills for other accounts.
  - Streamlined default preset groups down to `Personal` and `Work`.
  - Full automatic integration with the top group filter chips and account search.

---

## [1.0.1] - 2026-09-14

### Fixed
- **Label Editor Vertical Layout**:
  - Replaced horizontal grid styling in `.label-editor` with vertical flex column layout, preventing color picker dots and group pills from overlapping the label input box and Save button.
  - Ensured label input box expands to full available width with dedicated confirm and cancel action buttons.
- **Instant Switch Process Respawn Timing**:
  - Sent official extension reconnect signal (`syncAntigravityUi()`) immediately after terminating `agy.exe`, prompting the Antigravity extension host to instantly spawn a new worker process with the new credentials.
  - Resolved false error message *"Unable to verify the Antigravity account after authentication: No running Antigravity agy --hub process was found"*.
- **Workspace Association Startup Tolerance**:
  - Added polling tolerance during VS Code startup to wait for the Antigravity background process to finish booting before verifying workspace account links.
  - Eliminated false *"Workspace is linked to ... Switch accounts now?"* confirmation prompts when already running as the associated account.

---

## [1.0.0] - 2026-09-14

### Added
- **Instant Token Swapping (Switch Tanpa Login Browser)**:
  - 1-click seamless account switching without opening a browser or repeating OAuth login prompts.
  - Interacts directly with Windows Credential Manager (`Advapi32.dll` via PowerShell interop) to read, backup, and restore active authentication blobs under `gemini:antigravity`.
  - Secure local token encryption using VS Code's native `vscode.SecretStorage` (`context.secrets`) backed by OS DPAPI.
  - Instant process reload: cleanly cycles `agy.exe` background worker process, triggering Antigravity to immediately adopt the new account session without UI disruptions.
  - Visual `⚡ Instant` vault badge on saved account rows and Quota Matrix dashboard for all securely vaulted accounts.
- **Encrypted Token Vault Management**:
  - Automatically captures active account tokens into the encrypted vault on startup and after successful logins.
  - Graceful fallback: non-vaulted accounts trigger the official browser login once, and are then automatically vaulted for future instant switches.
  - New setting `boygr.antigravityAccountSwitcher.enableInstantSwitch` (enabled by default).
  - New command `boygr.antigravityAccountSwitcher.clearTokenVault` with full user confirmation modal.
  - "Clear Token Vault" control in the extension Settings modal.

---

## [0.9.0] - 2026-09-14

### Added
- **Multi-Account Quota Matrix Dashboard**:
  - Modal comparison view displaying real-time 5-hour and weekly quota progress bars, exact reset countdowns, and 1-click switch buttons for all saved accounts side-by-side.
  - Dedicated "Quota Matrix" trigger button in the runtime status bar and title navigation action (`boygr.antigravityAccountSwitcher.quotaOverview`).
- **Auto-Round-Robin Account Rotation**:
  - Automatically rotates to the best backup account with the highest available quota when active account quota drops to 0% exhaustion or encounters rate limit errors.
  - Built-in 60-second cooldown protection against rapid switching loops.
  - Configurable setting `boygr.antigravityAccountSwitcher.autoRoundRobin` (disabled by default for safe opt-in).
- **Subtle Quota Audio Chimes**:
  - Pure synthesized Web Audio API (`AudioContext`) melodic sound feedback on quota restoration (ascending chime) and critical quota warnings (gentle descending tone).
  - Zero external MP3/WAV dependencies, lightweight and non-intrusive.
  - Configurable setting `boygr.antigravityAccountSwitcher.enableQuotaAudio` (enabled by default).

---

## [0.8.0] - 2026-09-13

### Added
- **Account Grouping & Profiles**:
  - Categorize accounts into groups (`Personal`, `Work`, `Client`, or custom group tags) directly within the label editor.
  - Interactive group filter chips above saved accounts to filter view in 1 click.
  - Visual group badge chips rendered on active and saved accounts.
  - Search accounts by group name dynamically.
  - Group metadata preserved during JSON Export and Import.
- **Rate Limit Auto-Switch Detection**:
  - Instant failover notification when active account quota drops to 0% (exhaustion / rate limit).
  - Prominently prompts a 1-click switch to the best available backup account with the highest remaining quota.
  - Configurable setting `boygr.antigravityAccountSwitcher.autoSwitchOnExhaustion` (enabled by default).
- **Quota Analytics CSV / JSON Export**:
  - Export historical quota usage records to CSV or JSON formats for spreadsheet reporting or external telemetry.
  - New command `boygr.antigravityAccountSwitcher.exportQuotaAnalytics`.
  - In-dashboard "Export" button right beside the 7-Day Quota Analytics chart header.

---

## [0.7.0] - 2026-09-13

### Added
- **Quota Reset Alarms & Restoration Notifications**:
  - Automatically tracks exhausted or low-quota accounts and calculates exact reset completion countdowns.
  - Fires high-priority desktop notification as soon as the quota reset window completes, allowing immediate resumption of AI tasks.
  - Configurable setting `boygr.antigravityAccountSwitcher.notifyQuotaReset` (enabled by default).
- **Account Color Tags & Visual Badges**:
  - Pick personal color accents for accounts (`Blue`, `Green`, `Purple`, `Amber`, `Rose`, `Teal`) with an interactive palette dot picker in the label editor.
  - Colored indicator dots rendered next to account labels and colored avatar ring accents on both Current Account and Saved Accounts.
  - Color tag metadata fully preserved during JSON Export and Import.
- **Workspace / Project Folder Auto-Switch Association**:
  - Associate specific VS Code project folders or workspaces with default Antigravity accounts.
  - Commands `boygr.antigravityAccountSwitcher.setWorkspaceAccount` and `clearWorkspaceAccount`.
  - Automatic prompt upon opening workspace to switch to the linked account (`autoPromptWorkspaceAccount` setting).
  - Visual workspace badge and 1-click link/unlink controls in the Accounts view.
- **7-Day Quota Usage History & Analytics**:
  - Automatically records daily lowest remaining quota percentages for each account.
  - Sleek 7-day mini bar chart rendered in the accounts dashboard with color-coded consumption levels (Healthy, Warning, Critical).
  - Hover tooltip for each day showing weekday, calendar date, and minimum remaining quota percentage.

---

## [0.6.0] - 2026-09-13

### Added
- **Keyboard Shortcuts & Keybindings**:
  - `Alt+A` (`Cmd+Alt+A` on macOS) to instantly open the QuickPick Account Switcher from anywhere.
  - `Alt+Shift+A` (`Cmd+Alt+Shift+A` on macOS) to immediately refresh the Accounts View and sync quota.
- **Smart Account Sorting**:
  - Sort saved accounts dynamically by Remaining Quota (highest first), Name (A-Z), or Recently Used.
  - Dedicated sort dropdown filter integrated right next to the search box in Saved Accounts.
  - Status Bar QuickPick menu intelligently sorts accounts by remaining quota and shows live quota badges.
- **Smart Quota Fallback & 1-Click Auto-Switch**:
  - Automatically identifies the saved backup account with highest available quota when active quota drops low.
  - Direct 1-click switch notification button to switch accounts seamlessly.
  - Configurable toggle in Settings modal and `boygr.antigravityAccountSwitcher.smartQuotaFallback`.
- **Account Backup, Export & Import**:
  - Export saved accounts metadata to JSON (`boygr.antigravityAccountSwitcher.exportAccounts`).
  - Import and merge accounts from JSON files (`boygr.antigravityAccountSwitcher.importAccounts`) with deduplication.
  - 1-click Export and Import buttons inside Settings modal.
- **Antigravity Process Recovery & Reconnect**:
  - Reconnect Hub action (`boygr.antigravityAccountSwitcher.reconnectHub`) to recover dropped sessions.
  - Restart Backend action (`boygr.antigravityAccountSwitcher.restartBackend`) to terminate stuck `agy` processes and re-initialize connection.
  - Integrated Process Recovery section inside the Antigravity Status modal.

---

## [0.5.1] - 2026-09-13

### Fixed
- **Seamless Saved Accounts Persistence**:
  - Saved accounts list remains continuously visible and interactive when switching tabs or refocusing the Activity Bar view.
  - Eliminated full-view blanking during background quota synchronization.
  - Added non-disruptive inline refresh indicator (`⟳ Updating quota…`) in the header during background polling.
- **Startup Loading Skeleton**:
  - Added animated pulse skeleton placeholder and explicit loading feedback (`Loading saved accounts…`) during initial startup and account detection so the feature is immediately clear to the user.
- **Action Button Responsiveness**:
  - Quick-switch buttons in the saved accounts list remain clickable during background quota refreshes.

---

## [0.5.0] - 2026-09-13

### Added
- **Status Bar Quota Indicator**:
  - Real-time remaining quota display on VS Code's status bar (`AGY: 85%`).
  - Dynamic severity color coding: warning background at $\le 20\%$ quota, error background at $\le 10\%$ quota.
  - Rich Markdown hover tooltip showing active account email, 5-hour quota, weekly quota, next reset countdown, and quick navigation shortcuts.
  - Customizable display formats: `compact` (`AGY: 85%`), `detailed` (`AGY: 85% (1h 45m)`), and `percentageOnly` (`85%`).
  - Configurable status bar visibility (`boygr.antigravityAccountSwitcher.showStatusBarItem`).
- **1-Click Status Bar QuickPick Menu**:
  - Quick action popup accessible directly by clicking the status bar item.
  - One-click account switching between all saved Antigravity accounts with active status indicator.
  - Shortcut actions to Add / Switch Account, Open Dashboard, Refresh Quota, and Open Settings.

---

## [0.4.1] - 2026-09-13

### Added
- **Official Transparent Branding**: High-resolution 256x256 transparent PNG extension icon and matching Activity Bar vector silhouette.
- **Settings Modal Brand Integration**: Integrated official extension logo inside Settings About modal.

### Changed
- Standardized package identifier to `boygr.antigravity-account-switcher`.
- Removed redundant prefix for clean, professional marketplace presence.

---

## [0.4.0] - 2026-09-13

### Added
- **Interactive Webview Dashboard**:
  - Full-featured custom Webview in the Activity Bar with modern styling and VS Code theme integration.
  - Antigravity runtime status pill with responsive modal showing PID, Hub port, and Language Server port.
  - Active account card displaying avatar, display name, email, and action buttons.
  - Quota & Usage dashboard with 5-hour limit and weekly limit progress bars, percentage indicators, and reset countdowns.
  - Model-by-model quota breakdown accordion.
  - Scrollable saved accounts container with live search, account filtering, and active badges.
  - Skeleton placeholder screen for smooth initial load.
  - Inline label editing and delete confirmation dialogs.
  - Developer footer with safe external link handling (`boygr.com`).
- **Quota Monitor Service**:
  - Background auto-refresh service for active account quota with configurable intervals (1m, 5m, 15m, 30m, 1h).
  - Low-quota warning notifications with `[Switch Account]` and `[View Details]` quick actions.
  - Smart deduplication per quota reset window.
- **Antigravity Official UI Sync**:
  - Automatic reconnection and refresh of official Antigravity panel (`google.google-antigravity`) using internal `antigravity.reconnect` and `antigravity.triggerUpdate` hooks.
  - Graceful fallback prompt to reload window only when auto-sync is unavailable.
- **Settings & Personalization Modal**:
  - Multi-language support: English and Bahasa Indonesia.
  - Theme switching (Follow VS Code, Dark, Light, System).
  - Configurable Quota & Reminders settings directly from the UI.
  - Section visibility toggles for layout customization.
- **F5 Development Host Reliability**:
  - Configured `npm: compile` preLaunchTask for 100% reliable, crash-free launch debugging.
  - Interactive QuickPick fallback for `boygr.antigravityAccountSwitcher.switchAccount` when triggered without arguments.

### Changed
- Refactored title bar refresh command title to **"Refresh"** to accurately reflect its full-state refresh behavior.
- Shielded all sync, refresh, and auth lifecycle methods with comprehensive `try/catch` error handlers.

---

## [0.3.0] - 2026-09-12

### Added
- Enhanced GUI and Activity Bar contributions.
- Model quota caching and snapshot storage.
- Improved error handling for backend discovery.

---

## [0.2.0] - 2026-09-11

### Added
- Native TreeView account provider.
- QuickPick account management and label editing.
- Target-aware account verification.

---

## [0.1.0] - 2026-09-10

### Added
- Initial release of Antigravity Account Switcher.
- Dynamic AGY process and port discovery.
- Read Antigravity authentication status via local RPC.
- Switch Google account using Antigravity's official authentication flow.
- Verified active account detection.

