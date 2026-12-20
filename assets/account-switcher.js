(() => {
    const vscode =
        acquireVsCodeApi();

    const app =
        document.getElementById("app");

    if (!app) {
        return;
    }

    const persisted =
        vscode.getState() || {};

    let state = {
        loading: true,
        current: persisted.current || null,
        accounts: Array.isArray(persisted.accounts) ? persisted.accounts : [],
        runtime: persisted.runtime || null,
        usage: persisted.usage || null,
        usageSnapshots: persisted.usageSnapshots || {},
        usageError: null,
        error: null,
        preferences: {
            version: 1,
            theme: "vscode",
            language: "auto",
            effectiveLanguage: "en",
            hideCurrent: false,
            hideSaved: false,
            hideRuntime: false,
            showCurrent: true,
            showSaved: true,
            showRuntime: true,
            showQuotaAnalytics: false,
            autoRefreshIntervalMinutes: 5,
            enableLowQuotaReminder: true,
            lowQuotaThresholdPercent: 20,
            smartQuotaFallback: true,
            autoRoundRobin: false,
            enableQuotaAudio: true,
            enableInstantSwitch: true,
            proxyMode: "system",
            proxyUrl: "",
            proxyStrictSSL: true,
        },

        vaultedEmails: [],

        meta: {
            version: "1.4.9",
            developer: "Boy Gilang Ramadhan (BoyGR)",
            website: "https://boygr.com",
            iconUri: "",
        },
    };

    let ui = {
        search:
            typeof persisted.search === "string"
                ? persisted.search
                : "",

        sortBy:
            persisted.sortCustomized && typeof persisted.sortBy === "string"
                ? persisted.sortBy
                : "recent",

        sortCustomized:
            Boolean(persisted.sortCustomized),

        currentCollapsed:
            Boolean(
                persisted.currentCollapsed
            ),

        savedCollapsed:
            Boolean(
                persisted.savedCollapsed
            ),

        runtimeCollapsed:
            persisted.runtimeCollapsed !== false,

        usageCollapsed:
            Boolean(
                persisted.usageCollapsed
            ),

        settingsOpen:
            false,

        settingsDraft:
            null,

        editingEmail:
            null,

        editingScope:
            null,

        editValue:
            "",

        editColorTag:
            "",

        editGroup:
            "",

        customGroupInputOpen:
            false,

        customGroupInputValue:
            "",

        groupFilter:
            "all",

        removeCandidate:
            null,

        removeRevokeToken:
            true,

        switchCandidate:
            null,

        runtimeModalOpen:
            false,

        quotaMatrixOpen:
            false,

        matrixSearch:
            "",

        initialProbeDone:
            false,

        matrixSort:
            "quota",

        matrixViewMode:
            "live",

        matrixHistoryDays:
            7,

        matrixFromDate:
            "",

        matrixToDate:
            "",

        clearVaultConfirmOpen:
            false,

        addAccountStep:
            null,

        addAccountRememberDefault:
            false,

        accountLimitConfirmOpen:
            false,

        signoutConfirmOpen:
            false,

        reauthConfirmOpen:
            false,

        modelInfoPopover:
            null,

        choicePrompt:
            null,

        activeTab:
            "overview",

        expandedFamilies: {
            gemini: false,
            claudeGpt: false,
        },
    };


    let operation =
        null;

    let feedback =
        null;

    let feedbackTimer =
        null;

    let initialSavedLoading = true;
    let initialSavedTimer = null;

    function resolveInitialSavedLoading() {
        if (!initialSavedLoading) {
            return;
        }
        initialSavedLoading = false;
        if (initialSavedTimer) {
            clearTimeout(initialSavedTimer);
            initialSavedTimer = null;
        }
    }

    function isGoogleVerificationRequired(errorMessage) {
        if (!errorMessage || typeof errorMessage !== "string") {
            return false;
        }
        const lower = errorMessage.toLowerCase();
        return (
            lower.includes("retrieveuserquotasummary failed with http 500") ||
            (lower.includes("500") && lower.includes("quotasummary")) ||
            lower.includes("further action is required") ||
            lower.includes("challenge") ||
            lower.includes("verify your account") ||
            lower.includes("verification")
        );
    }

    function formatFriendlyUiError(errorMessage) {
        if (!errorMessage || typeof errorMessage !== "string") {
            return "";
        }
        const lower = errorMessage.toLowerCase();
        if (
            lower.includes("rate limit reached (http 429)") ||
            lower.includes("http 429") ||
            lower.includes("too many requests") ||
            lower.includes("resource_exhausted")
        ) {
            return t("rateLimitError");
        }
        if (
            lower.includes("dns or internet connection issue") ||
            lower.includes("enotfound") ||
            lower.includes("eai_again") ||
            lower.includes("no such host") ||
            lower.includes("err_name_not_resolved") ||
            lower.includes("enetunreach")
        ) {
            return t("networkDnsError");
        }
        if (
            lower.includes("timed out") ||
            lower.includes("etimedout") ||
            lower.includes("aborterror")
        ) {
            return t("networkTimeoutError");
        }
        if (
            lower.includes("ssl/tls") ||
            lower.includes("unable_to_verify_leaf_signature") ||
            lower.includes("sec_e_untrusted_root")
        ) {
            return t("networkSslError");
        }
        if (
            lower.includes("unable to connect to antigravity or google") ||
            lower.includes("econnrefused") ||
            lower.includes("econnreset") ||
            lower.includes("fetch failed")
        ) {
            return t("networkConnectionError");
        }
        if (
            lower.includes("hasauthtoken response did not contain") ||
            lower.includes("recognized boolean field")
        ) {
            return "";
        }
        return errorMessage;
    }

    const translations = {
        en: {
            appName:
                "Antigravity Account Switcher",
            accountManager:
                "Google account manager",

            settings:
                "Settings",

            currentAccount:
                "Current account",

            savedAccounts:
                "Saved accounts",

            antigravityStatus:
                "Antigravity status",

            refresh:
                "Refresh",

            connected:
                "Connected",

            active:
                "Active",

            switch:
                "Switch",

            reauth:
                "Re-auth",

            signout:
                "Sign out",

            addGoogleAccount:
                "Add Google Account",

            addGoogleAccountHint:
                "Sign in or switch account",

            saveCurrentAccount:
                "Save Current Account",

            unavailable:
                "Antigravity account unavailable",

            waiting:
                "Waiting for Antigravity...",

            checking:
                "Checking…",

            loadingAccount:
                "Loading account…",

            loadingSavedAccounts:
                "Loading saved accounts…",

            updatingQuota:
                "Updating quota…",

            checkingAccount:
                "Checking Antigravity account state…",

            checkingExtension:
                "Checking extension status…",

            checkingBackend:
                "Checking backend status…",

            checkingHub:
                "Checking hub connection…",

            noSaved:
                "No saved accounts",

            noSavedHint:
                "Save the current Antigravity account or add another Google account.",

            cannotRemoveActive:
                "Active account cannot be removed. Sign out first.",

            cannotRemoveActiveDetail:
                "This account is currently active in Antigravity. Sign out before removing it.",

            noActiveAccount:
                "No Account Connected",

            noActiveAccountHint:
                "Sign in with your Google account to start using Google Antigravity and monitor quotas.",

            signInGoogle:
                "Sign In with Google",

            connecting:
                "Connecting…",

            connectingToAntigravity:
                "Connecting to Google Antigravity",

            connectingToAntigravityHint:
                "Establishing connection to Google servers. Your active account and quotas will load automatically.",

            waitingForConnection:
                "Waiting for Google Antigravity connection before switching accounts…",

            antigravityOffline:
                "Antigravity Offline",

            antigravityOfflineHint:
                "Unable to connect to the Antigravity backend service.",

            antigravityNotInstalled:
                "Not Installed",

            antigravityNotInstalledHint:
                "Official Google Antigravity extension is not installed.",

            noMatches:
                "No matching accounts",

            noMatchesHint:
                "Try another label, display name, or email.",

            searchPlaceholder:
                "Search accounts",

            sortBy:
                "Sort by",

            sortQuota:
                "Highest quota",

            sortName:
                "Name (A-Z)",

            sortRecent:
                "Recently used",

            clearSearch:
                "Clear search",

            clearFilter:
                "Clear filter",

            activeNow:
                "Active now",

            lastUsed:
                "Last used",

            editLabel:
                "Edit label",

            save:
                "Save",

            cancel:
                "Cancel",

            noAccountConnected:
                "No Account Signed In",

            signInHint:
                "Antigravity doesn't have an active account right now. Sign in with Google to start using Antigravity and monitoring your quotas.",

            signInHintWithSaved:
                "Antigravity doesn't have an active account right now. Switch to one of your {count} saved accounts, or sign in with Google.",

            switchAccountBtn:
                "Switch Account",

            saveCurrent:
                "Save Current",

            clearVaultBtn:
                "Clear Vault",

            addAccount:
                "Add Account",

            removeLabel:
                "Clear label",

            accountActions:
                "Account actions",

            appearance:
                "Appearance",

            theme:
                "Theme",

            language:
                "Language",

            layout:
                "Layout",

            followVsCode:
                "Follow Editor / IDE Theme",

            light:
                "Light",

            dark:
                "Dark",

            system:
                "System",

            automatic:
                "Auto",

            english:
                "English",

            indonesian:
                "Bahasa Indonesia",

            hideCurrent:
                "Hide current account",

            hideSaved:
                "Hide saved accounts",

            hideRuntime:
                "Hide Antigravity status",

            showQuotaAnalytics:
                "Show 7-day quota analytics",

            switchingAndAutomation:
                "Switching & Automation",

            quotaAndReminders:
                "Quota & Reminders",

            autoRefreshQuota:
                "Auto-refresh quota",

            autoRefreshOff:
                "Off (Manual only)",

            every1Minute:
                "Every 1 minute",

            every5Minutes:
                "Every 5 minutes (Recommended)",

            every15Minutes:
                "Every 15 minutes",

            every30Minutes:
                "Every 30 minutes",

            every1Hour:
                "Every 1 hour",

            lowQuotaReminder:
                "Low quota notification",

            reminderThreshold:
                "Warning threshold",

            percentRemaining:
                "% remaining",

            smartQuotaFallback:
                "Smart Quota Fallback (1-click switch)",

            backupAndRestore:
                "Backup & Restore",

            backupDesc:
                "Export saved accounts metadata to JSON or restore them on another machine.",

            exportAccounts:
                "Export Accounts",

            importAccounts:
                "Import Accounts",

            reconnectHub:
                "Reconnect Hub",

            restartBackend:
                "Restart Backend",

            processRecovery:
                "Process Recovery",

            settingsHint:
                "Changes apply only after Save.",

            resetToDefault:
                "Reset to Default",

            resetSettingsNotice:
                "Settings reset to default values. Click Save to apply.",

            googleExtension:
                "Google Extension",

            officialExtension:
                "Official Antigravity extension",

            agyBackend:
                "AGY Backend",

            localBackend:
                "Local Antigravity backend",

            hub:
                "Hub",

            localHub:
                "Local Hub",

            hubConnection:
                "Antigravity hub connection",

            running:
                "Running",

            stopped:
                "Stopped",

            ready:
                "Ready",

            disconnected:
                "Unavailable",

            version:
                "Version",

            refreshing:
                "Refreshing account state...",

            adding:
                "Opening Google account flow...",

            saving:
                "Saving current account...",

            reauthenticating:
                "Re-authenticating...",

            signingOut:
                "Signing out...",

            switching:
                "Switching account...",

            updatingLabel:
                "Updating account label...",

            savingSettings:
                "Saving settings...",

            stateUpdated:
                "Account state updated.",

            labelUpdated:
                "Account label updated.",

            settingsSaved:
                "Settings saved.",

            collapse:
                "Collapse section",

            expand:
                "Expand section",

            currentAccountLabel:
                "Current account",

            developedBy:
                "Developed by",

            about:
                "About",

            developer:
                "Developer",

            website:
                "Website",

            removeSavedAccount:
                "Remove saved account",

            switchAccountQuestion:
                "Switch active account?",

            switchAccountExplanation:
                "Antigravity will switch its active session to this account. Ongoing operations may refresh.",

            confirmSwitch:
                "Switch Account",

            removeSavedQuestion:
                "Remove saved account?",

            removeSavedExplanation:
                "This only removes local Account Switcher metadata. It does not sign you out, delete your Google account, or remove Google credentials.",

            remove:
                "Remove",

            accountRemoved:
                "Saved account removed.",

            usage:
                "Usage",

            weeklyLimit:
                "Weekly limit",

            fiveHourLimit:
                "5-hour limit",

            weeklyShort:
                "Weekly",

            fiveHourShort:
                "5h",

            updated:
                "Updated",

            models:
                "models",

            remaining:
                "remaining",

            resetsIn:
                "Resets in",

            resetDue:
                "Reset due",

            quotaRestored:
                "Restored",

            lastUpdated:

                "Last updated",

            quotaSnapshot:
                "Quota snapshot",

            showAllModels:
                "Show all models",

            showLess:
                "Show less",

            justNow:
                "just now",

            ago:
                "ago",

            quotaUnavailable:
                "Usage unavailable",

            quotaUnavailableHint:
                "Antigravity did not return current quota information.",

            verificationRequiredTitle:
                "Google Verification Required",

            verificationRequiredSubtitle:
                "Action needed to enable Antigravity quota",

            verificationRequiredDesc:
                "Google security temporarily restricted quota access for this account. Complete the verification challenge (QR code scan on mobile) in your browser or the official Antigravity extension, then sign in again or check below.",

            verificationStep1:
                "Open the official Google Antigravity extension and click the 'Verify' button (or sign in again).",

            verificationStep2:
                "Scan the QR code displayed in your browser with your phone's camera to complete verification.",

            verificationStep3:
                "Once verified on your phone, click 'Check Again' below.",

            signInAgain:
                "Sign in again",

            checkAgain:
                "Check Again",

            needsVerification:
                "Needs Verification",

            quotaHistory:
                "7-Day Quota Analytics",

            searchAccountsPlaceholder:
                "Filter by name, email, or group...",

            highestQuota:
                "Highest Quota",

            earliestReset:
                "Earliest Reset",

            nameAZ:
                "Name (A-Z)",

            noMatchingAccounts:
                "No accounts match your filter.",

            liveData:
                "Live data",

            quotaHistorySub:
                "Daily lowest remaining",

            exportAnalytics:
                "Export Analytics",

            autoRoundRobin:
                "Auto-Round-Robin (Switch on rate limit)",

            enableQuotaAudio:
                "Subtle Audio Alerts (Web Audio)",

            quotaMatrix:
                "Quota Matrix",

            quotaMatrixTitle:
                "Multi-Account Quota Matrix",

            quotaMatrixSub:
                "Real-time quota comparison across all accounts",

            switchNow:
                "Switch",

            noSnapshotYet:
                "No quota data yet",

            instantSwitch:
                "Instant Switch (No Browser)",

            instantSwitchHint:
                "Switch accounts seamlessly using saved session tokens without re-opening your browser.",

            smartQuotaFallbackHint:
                "Show a 1-click prompt to switch to an account with more quota before limits are reached.",

            autoRoundRobinHint:
                "Automatically rotate to the account with the highest quota when rate limits occur.",

            enableQuotaAudioHint:
                "Play gentle synthesized chimes on quota reset or critical alerts.",

            lowQuotaReminderHint:
                "Show a warning notification when remaining quota falls below threshold.",

            hideRuntimeHint:
                "Hide the Antigravity background status indicator from the bottom bar.",

            hideCurrentHint:
                "Hide the current active account panel from the main view.",

            hideSavedHint:
                "Hide the saved accounts list and manager.",

            showQuotaAnalyticsHint:
                "Display the 7-day lowest quota analytics bar chart.",

            instantBadge:
                "Instant",

            vaultTitle:
                "Token Vault",

            purgeVault:
                "Clear Token Vault...",

            clearVaultQuestion:
                "Clear Token Vault?",

            clearVaultExplanation:
                "Are you sure you want to clear all cached account credentials from Token Vault? Next account switches will require browser login.",

            vaultInfo:
                "Saved in encrypted Token Vault for 1-click seamless switching",

            plan:
                "Plan",

            accountPlan:
                "Account Plan",

            rateLimitError:
                "Rate limit reached (HTTP 429). Please wait for your quota to reset or switch to another account.",

            networkDnsError:
                "Cannot reach Google servers (DNS or internet connection issue). Check your internet, VPN, or proxy, then retry.",

            networkTimeoutError:
                "Connection to Google or Antigravity timed out. Check your network and try again.",

            networkSslError:
                "Secure connection (SSL/TLS) was blocked, possibly by a VPN, proxy, or firewall. Check your network settings.",

            networkConnectionError:
                "Unable to connect to Antigravity or Google right now. Check your connection, click Refresh, or reload the window.",

            networkOfflineRetrying:
                "Offline — retrying automatically...",

            retry:
                "Retry",

            planUpdatedHint:
                "Plan updated: {from} → {to}. Re-capture if needed.",

            accountLimitQuestion:
                "More than 50 accounts saved",

            accountLimitDescription:
                "You currently have {count} saved accounts. Adding more than 50 accounts on a single device or IP can trigger Google's anti-abuse verification or account restrictions. Continue adding another account?",

            continueAnyway:
                "Continue Anyway",

            selectPlan:
                "Select Plan",

            advancedTitle:
                "Advanced",

            proxyMode:
                "Proxy Mode",

            proxyModeSystem:
                "System / VS Code Default",

            proxyModeManual:
                "Manual Custom Proxy",

            proxyModeDirect:
                "Direct (No Proxy)",

            proxyUrl:
                "Proxy Server URL",

            proxyUrlPlaceholder:
                "http://127.0.0.1:7890 or socks5://...",

            proxyStrictSSL:
                "Strict SSL Verification",

            proxyStrictSSLHint:
                "Disable only if using internal self-signed proxy certs.",
        },

        id: {
            appName:
                "Antigravity Account Switcher",
            accountManager:
                "Pengelola akun Google",

            settings:
                "Pengaturan",

            currentAccount:
                "Akun saat ini",

            savedAccounts:
                "Akun tersimpan",

            antigravityStatus:
                "Status Antigravity",

            refresh:
                "Segarkan",

            connected:
                "Terhubung",

            active:
                "Aktif",

            switch:
                "Ganti",

            reauth:
                "Autentikasi ulang",

            signout:
                "Keluar",

            addGoogleAccount:
                "Tambah Akun Google",

            addGoogleAccountHint:
                "Masuk atau ganti akun",

            saveCurrentAccount:
                "Simpan Akun Saat Ini",

            unavailable:
                "Akun Antigravity tidak tersedia",

            waiting:
                "Menunggu Antigravity...",

            checking:
                "Memeriksa…",

            loadingAccount:
                "Memuat akun…",

            loadingSavedAccounts:
                "Memuat akun tersimpan…",

            updatingQuota:
                "Memperbarui kuota…",

            checkingAccount:
                "Memeriksa status akun Antigravity…",

            checkingExtension:
                "Memeriksa status ekstensi…",

            checkingBackend:
                "Memeriksa status backend…",

            checkingHub:
                "Memeriksa koneksi hub…",

            noSaved:
                "Belum ada akun tersimpan",

            noSavedHint:
                "Simpan akun Antigravity saat ini atau tambahkan akun Google lain.",

            cannotRemoveActive:
                "Akun aktif tidak dapat dihapus. Keluar (Sign out) terlebih dahulu.",

            cannotRemoveActiveDetail:
                "Akun ini sedang aktif di Antigravity. Keluar (Sign out) terlebih dahulu sebelum menghapusnya.",

            noActiveAccount:
                "Tidak Ada Akun Terhubung",

            noActiveAccountHint:
                "Masuk dengan akun Google Anda untuk mulai menggunakan Google Antigravity dan memantau kuota.",

            signInGoogle:
                "Masuk dengan Google",

            connecting:
                "Menghubungkan…",

            connectingToAntigravity:
                "Menghubungkan ke Google Antigravity",

            connectingToAntigravityHint:
                "Sedang menyambungkan ke server Google. Akun aktif dan kuota Anda akan dimuat secara otomatis.",

            waitingForConnection:
                "Menunggu koneksi Google Antigravity siap sebelum dapat berpindah akun…",

            antigravityOffline:
                "Antigravity Offline",

            antigravityOfflineHint:
                "Tidak dapat terhubung ke layanan backend Antigravity.",

            antigravityNotInstalled:
                "Belum Terpasang",

            antigravityNotInstalledHint:
                "Ekstensi resmi Google Antigravity belum terpasang.",

            noMatches:
                "Tidak ada akun yang cocok",

            noMatchesHint:
                "Coba label, nama, atau email lainnya.",

            searchPlaceholder:
                "Cari akun",

            sortBy:
                "Urutkan",

            sortQuota:
                "Sisa kuota",

            sortName:
                "Nama (A-Z)",

            sortRecent:
                "Terakhir dipakai",

            clearSearch:
                "Hapus pencarian",

            clearFilter:
                "Hapus filter",

            activeNow:
                "Sedang aktif",

            lastUsed:
                "Terakhir dipakai",

            editLabel:
                "Edit label",

            save:
                "Simpan",

            cancel:
                "Batal",

            noAccountConnected:
                "Belum Ada Akun yang Login",

            signInHint:
                "Saat ini belum ada akun aktif di Antigravity. Masuk dengan Google untuk mulai menggunakan Antigravity dan memantau kuota.",

            signInHintWithSaved:
                "Saat ini belum ada akun aktif di Antigravity. Coba beralih ke salah satu dari {count} akun tersimpan, atau masuk dengan Google.",

            switchAccountBtn:
                "Ganti Akun",

            saveCurrent:
                "Simpan Akun Aktif",

            clearVaultBtn:
                "Kosongkan Vault",

            addAccount:
                "Tambah Akun",

            removeLabel:
                "Hapus label",

            accountActions:
                "Tindakan akun",

            appearance:
                "Tampilan",

            theme:
                "Tema",

            language:
                "Bahasa",

            layout:
                "Tata letak",

            followVsCode:
                "Ikuti Tema Editor / IDE",

            light:
                "Terang",

            dark:
                "Gelap",

            system:
                "Sistem",

            automatic:
                "Otomatis",

            english:
                "English",

            indonesian:
                "Bahasa Indonesia",

            hideCurrent:
                "Sembunyikan akun saat ini",

            hideSaved:
                "Sembunyikan akun tersimpan",

            hideRuntime:
                "Sembunyikan status Antigravity",

            showQuotaAnalytics:
                "Tampilkan analisis kuota 7 hari",

            switchingAndAutomation:
                "Peralihan & Otomatisasi",

            quotaAndReminders:
                "Kuota & Pengingat",

            autoRefreshQuota:
                "Auto-refresh kuota",

            autoRefreshOff:
                "Nonaktif (Hanya manual)",

            every1Minute:
                "Setiap 1 menit",

            every5Minutes:
                "Setiap 5 menit (Disarankan)",

            every15Minutes:
                "Setiap 15 menit",

            every30Minutes:
                "Setiap 30 menit",

            every1Hour:
                "Setiap 1 jam",

            lowQuotaReminder:
                "Pemberitahuan kuota menipis",

            reminderThreshold:
                "Batas peringatan",

            percentRemaining:
                "% tersisa",

            smartQuotaFallback:
                "Peralihan Cepat saat Kuota Menipis",

            backupAndRestore:
                "Cadangan & Pemulihan",

            backupDesc:
                "Ekspor metadata akun tersimpan ke JSON atau pulihkan di perangkat lain.",

            exportAccounts:
                "Ekspor Akun",

            importAccounts:
                "Impor Akun",

            reconnectHub:
                "Sambungkan Ulang Hub",

            restartBackend:
                "Mulai Ulang Backend",

            processRecovery:
                "Pemulihan Proses",

            settingsHint:
                "Perubahan baru diterapkan setelah Simpan.",

            resetToDefault:
                "Atur Ulang ke Default",

            resetSettingsNotice:
                "Pengaturan dikembalikan ke nilai default. Klik Simpan untuk menerapkan.",

            googleExtension:
                "Ekstensi Google",

            officialExtension:
                "Ekstensi resmi Antigravity",

            agyBackend:
                "Backend AGY",

            localBackend:
                "Backend lokal Antigravity",

            hub:
                "Hub",

            localHub:
                "Hub Lokal",

            hubConnection:
                "Koneksi hub Antigravity",

            running:
                "Berjalan",

            stopped:
                "Berhenti",

            ready:
                "Siap",

            disconnected:
                "Tidak tersedia",

            version:
                "Versi",

            refreshing:
                "Menyegarkan status akun...",

            adding:
                "Membuka alur akun Google...",

            saving:
                "Menyimpan akun saat ini...",

            reauthenticating:
                "Melakukan autentikasi ulang...",

            signingOut:
                "Keluar dari akun...",

            switching:
                "Mengganti akun...",

            updatingLabel:
                "Memperbarui label akun...",

            savingSettings:
                "Menyimpan pengaturan...",

            stateUpdated:
                "Status akun diperbarui.",

            labelUpdated:
                "Label akun diperbarui.",

            settingsSaved:
                "Pengaturan disimpan.",

            collapse:
                "Ciutkan bagian",

            expand:
                "Buka bagian",

            currentAccountLabel:
                "Akun saat ini",

            developedBy:
                "Dikembangkan oleh",

            about:
                "Tentang",

            developer:
                "Developer",

            website:
                "Situs",

            removeSavedAccount:
                "Hapus akun tersimpan",

            switchAccountQuestion:
                "Ganti akun aktif?",

            switchAccountExplanation:
                "Antigravity akan mengganti sesi aktif ke akun ini. Operasi yang sedang berjalan mungkin akan disegarkan.",

            confirmSwitch:
                "Ganti Akun",

            removeSavedQuestion:
                "Hapus akun tersimpan?",

            removeSavedExplanation:
                "Ini hanya menghapus metadata lokal Account Switcher. Tindakan ini tidak mengeluarkan akun, menghapus akun Google, atau menghapus kredensial Google.",

            remove:
                "Hapus",

            accountRemoved:
                "Akun tersimpan dihapus.",

            usage:
                "Penggunaan",

            weeklyLimit:
                "Batas mingguan",

            fiveHourLimit:
                "Batas 5 jam",

            weeklyShort:
                "Mingguan",

            fiveHourShort:
                "5j",

            updated:
                "Diperbarui",

            models:
                "model",

            remaining:
                "tersisa",

            resetsIn:
                "Reset dalam",

            resetDue:
                "Waktunya reset",

            quotaRestored:
                "Dipulihkan",

            lastUpdated:

                "Terakhir diperbarui",

            quotaSnapshot:
                "Snapshot kuota",

            showAllModels:
                "Tampilkan semua model",

            showLess:
                "Tampilkan lebih sedikit",

            justNow:
                "baru saja",

            ago:
                "yang lalu",

            quotaUnavailable:
                "Penggunaan tidak tersedia",

            quotaUnavailableHint:
                "Antigravity tidak mengembalikan informasi kuota saat ini.",

            verificationRequiredTitle:
                "Verifikasi Akun Google Diperlukan",

            verificationRequiredSubtitle:
                "Tindakan diperlukan untuk mengaktifkan kuota Antigravity",

            verificationRequiredDesc:
                "Sistem keamanan Google membatasi sementara akses kuota akun ini. Selesaikan tahap verifikasi keamanan (scan QR code di HP) melalui browser atau ekstensi resmi Antigravity, lalu login ulang atau segarkan di bawah.",

            verificationStep1:
                "Buka ekstensi resmi Google Antigravity dan klik tombol 'Verify' (atau login ulang akun ini).",

            verificationStep2:
                "Scan kode QR yang muncul di browser menggunakan kamera HP kamu untuk menyelesaikan verifikasi.",

            verificationStep3:
                "Setelah verifikasi berhasil di HP, klik tombol 'Cek Kembali' di bawah.",

            signInAgain:
                "Login Ulang",

            checkAgain:
                "Cek Kembali",

            needsVerification:
                "Perlu Verifikasi",

            quotaHistory:
                "Analitik Kuota 7 Hari",

            searchAccountsPlaceholder:
                "Cari nama, email, atau grup...",

            highestQuota:
                "Kuota Tertinggi",

            earliestReset:
                "Reset Terdekat",

            nameAZ:
                "Nama (A-Z)",

            noMatchingAccounts:
                "Tidak ada akun yang cocok dengan filter.",

            liveData:
                "Data langsung",

            quotaHistorySub:
                "Sisa terendah harian",

            exportAnalytics:
                "Ekspor Analitik",

            autoRoundRobin:
                "Auto-Round-Robin (Ganti saat kuota habis)",

            enableQuotaAudio:
                "Notifikasi Suara Lembut (Web Audio)",

            quotaMatrix:
                "Matriks Kuota",

            quotaMatrixTitle:
                "Matriks Kuota Multi-Akun",

            quotaMatrixSub:
                "Perbandingan sisa kuota semua akun secara real-time",

            switchNow:
                "Ganti",

            noSnapshotYet:
                "Belum ada data kuota",

            instantSwitch:
                "Switch Instan (Tanpa Browser)",

            instantSwitchHint:
                "Beralih akun seketika menggunakan token sesi tersimpan tanpa membuka browser.",

            smartQuotaFallbackHint:
                "Tampilkan prompt 1-klik untuk beralih ke akun berkuota lebih banyak sebelum habis.",

            autoRoundRobinHint:
                "Otomatis rotasi ke akun dengan kuota tertinggi saat terkena rate limit (tanpa klik).",

            enableQuotaAudioHint:
                "Bunyikan nada audio lembut saat kuota reset atau mencapai batas kritis.",

            lowQuotaReminderHint:
                "Tampilkan notifikasi peringatan saat sisa kuota akun berada di bawah batas.",

            hideRuntimeHint:
                "Sembunyikan status runtime Antigravity dari bilah bawah.",

            hideCurrentHint:
                "Sembunyikan panel akun yang sedang aktif dari tampilan utama.",

            hideSavedHint:
                "Sembunyikan daftar dan pengelola akun tersimpan.",

            showQuotaAnalyticsHint:
                "Tampilkan grafik analitik dan riwayat kuota 7 hari terakhir.",

            instantBadge:
                "Instan",

            vaultTitle:
                "Brankas Token",

            purgeVault:
                "Bersihkan Brankas Token...",

            clearVaultQuestion:
                "Bersihkan Brankas Token?",

            clearVaultExplanation:
                "Apakah Anda yakin ingin menghapus semua kredensial akun yang tersimpan di Brankas Token? Pergantian akun berikutnya akan membutuhkan login browser kembali.",

            vaultInfo:
                "Tersimpan di Brankas Token terenkripsi untuk pergantian 1-klik tanpa login browser",

            plan:
                "Paket",

            rateLimitError:
                "Batas penggunaan tercapai (HTTP 429). Silakan tunggu reset kuota atau beralih ke akun lain.",

            networkDnsError:
                "Tidak dapat menjangkau server Google (masalah DNS atau koneksi internet). Periksa internet, VPN, atau proxy lalu coba lagi.",

            networkTimeoutError:
                "Koneksi ke Google atau Antigravity timeout. Periksa jaringan lalu coba lagi.",

            networkSslError:
                "Koneksi aman (SSL/TLS) diblokir, kemungkinan oleh VPN, proxy, atau firewall. Periksa pengaturan jaringan Anda.",

            networkConnectionError:
                "Tidak dapat terhubung ke Antigravity atau Google saat ini. Periksa koneksi, klik Refresh, atau muat ulang jendela.",

            networkOfflineRetrying:
                "Koneksi terputus — mencoba ulang otomatis...",

            retry:
                "Coba Lagi",

            planUpdatedHint:
                "Paket diperbarui: {from} → {to}. Tangkap ulang jika perlu.",

            accountLimitQuestion:
                "Lebih dari 50 akun tersimpan",

            accountLimitDescription:
                "Anda saat ini memiliki {count} akun tersimpan. Menambahkan lebih dari 50 akun pada satu perangkat atau IP dapat memicu verifikasi anti-abuse atau pembatasan dari Google. Tetap lanjutkan menambah akun?",

            continueAnyway:
                "Tetap Lanjutkan",

            accountPlan:
                "Paket Akun",

            selectPlan:
                "Pilih Paket",

            advancedTitle:
                "Lanjutan",

            proxyMode:
                "Mode Proxy",

            proxyModeSystem:
                "Bawaan Sistem / VS Code",

            proxyModeManual:
                "Proxy Kustom Manual",

            proxyModeDirect:
                "Langsung (Tanpa Proxy)",

            proxyUrl:
                "URL Server Proxy",

            proxyUrlPlaceholder:
                "http://127.0.0.1:7890 atau socks5://...",

            proxyStrictSSL:
                "Verifikasi SSL Ketat",

            proxyStrictSSLHint:
                "Nonaktifkan hanya jika menggunakan sertifikat proxy lokal/internal.",
        },
    };

    function language() {
        return state.preferences
            ?.effectiveLanguage === "id"
            ? "id"
            : "en";
    }

    function t(key) {
        return (
            translations[language()]?.[key] ??
            translations.en[key] ??
            key
        );
    }

    function escapeHtml(value) {
        return String(
            value ?? ""
        )
            .replaceAll(
                "&",
                "&amp;"
            )
            .replaceAll(
                "<",
                "&lt;"
            )
            .replaceAll(
                ">",
                "&gt;"
            )
            .replaceAll(
                '"',
                "&quot;"
            )
            .replaceAll(
                "'",
                "&#039;"
            );
    }

    function icon(
        name,
        className = "ui-icon"
    ) {
        const common =
            `class="${escapeHtml(className)}" viewBox="0 0 16 16" fill="none" aria-hidden="true"`;

        const icons = {
            refresh: `
                <svg ${common}>
                    <path
                        d="M13 4.5V1.8M13 1.8h-2.7M13 1.8A6 6 0 1 0 13.65 8"
                        stroke="currentColor"
                        stroke-width="1.35"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            settings: `
                <svg ${common}>
                    <path
                        d="M6.9 1.5h2.2l.35 1.45c.37.14.72.34 1.04.6l1.42-.44 1.1 1.9-1.08 1.02c.03.19.05.38.05.57s-.02.38-.05.57L13 8.19l-1.1 1.9-1.42-.44c-.32.26-.67.46-1.04.6L9.1 11.7H6.9l-.35-1.45a4.8 4.8 0 0 1-1.04-.6l-1.42.44-1.1-1.9 1.08-1.02A3.5 3.5 0 0 1 4.02 6.6c0-.19.02-.38.05-.57L3 5.01l1.1-1.9 1.42.44c.32-.26.67-.46 1.04-.6L6.9 1.5Z"
                        stroke="currentColor"
                        stroke-width="1.1"
                        stroke-linejoin="round"
                    />
                    <circle
                        cx="8"
                        cy="6.6"
                        r="1.7"
                        stroke="currentColor"
                        stroke-width="1.1"
                    />
                </svg>
            `,

            search: `
                <svg ${common}>
                    <circle
                        cx="6.8"
                        cy="6.8"
                        r="3.8"
                        stroke="currentColor"
                        stroke-width="1.35"
                    />
                    <path
                        d="m9.7 9.7 3.1 3.1"
                        stroke="currentColor"
                        stroke-width="1.35"
                        stroke-linecap="round"
                    />
                </svg>
            `,

            edit: `
                <svg ${common}>
                    <path
                        d="M3 11.7 3.5 9l6.9-6.9a1.15 1.15 0 0 1 1.63 0l.87.87a1.15 1.15 0 0 1 0 1.63L6 11.5 3 11.7Z"
                        stroke="currentColor"
                        stroke-width="1.2"
                        stroke-linejoin="round"
                    />
                    <path
                        d="m9.5 3 3 3"
                        stroke="currentColor"
                        stroke-width="1.2"
                    />
                </svg>
            `,

            trash: `
                <svg ${common}>
                    <path
                        d="M4.2 5.2h7.6M6 5.2V3.7h4v1.5M5.1 5.2l.55 7.1h4.7l.55-7.1M6.9 7.1v3.3M9.1 7.1v3.3"
                        stroke="currentColor"
                        stroke-width="1.15"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            plus: `
                <svg ${common}>
                    <path
                        d="M8 3.2v9.6M3.2 8h9.6"
                        stroke="currentColor"
                        stroke-width="1.35"
                        stroke-linecap="round"
                    />
                </svg>
            `,

            check: `
                <svg ${common}>
                    <path
                        d="m3.2 8.2 3 3 6.6-6.6"
                        stroke="currentColor"
                        stroke-width="1.45"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            close: `
                <svg ${common}>
                    <path
                        d="m4 4 8 8M12 4l-8 8"
                        stroke="currentColor"
                        stroke-width="1.35"
                        stroke-linecap="round"
                    />
                </svg>
            `,

            chevronDown: `
                <svg ${common}>
                    <path
                        d="m4.2 6.2 3.8 3.6 3.8-3.6"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            chevronRight: `
                <svg ${common}>
                    <path
                        d="m6.2 4.2 3.6 3.8-3.6 3.8"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            export: `
                <svg ${common}>
                    <path
                        d="M2.5 10v2.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V10M8 2.5v7.5M5 5.5l3-3 3 3"
                        stroke="currentColor"
                        stroke-width="1.25"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            `,

            matrix: `
                <svg ${common}>
                    <rect x="2.2" y="2.2" width="4.8" height="4.8" rx="1.2" stroke="currentColor" stroke-width="1.2"/>
                    <rect x="9" y="2.2" width="4.8" height="4.8" rx="1.2" stroke="currentColor" stroke-width="1.2"/>
                    <rect x="2.2" y="9" width="4.8" height="4.8" rx="1.2" stroke="currentColor" stroke-width="1.2"/>
                    <rect x="9" y="9" width="4.8" height="4.8" rx="1.2" stroke="currentColor" stroke-width="1.2"/>
                </svg>
            `,

            key: `
                <svg ${common}>
                    <circle cx="5" cy="8" r="3" stroke="currentColor" stroke-width="1.2"/>
                    <path d="M7.8 8H14M11.5 8v2M13.5 8v1.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                </svg>
            `,

            users: `
                <svg ${common}>
                    <circle cx="8" cy="5.2" r="2.8" stroke="currentColor" stroke-width="1.2"/>
                    <path d="M2.5 13.5c0-2.4 2.5-4 5.5-4s5.5 1.6 5.5 4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                </svg>
            `,

            star: `
                <svg ${common}>
                    <path d="M8 2.5l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
                </svg>
            `,

            connected: `
                <svg ${common}>
                    <circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.3"/>
                    <path d="m5.5 8.1 1.7 1.7 3.4-3.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `,

            tag: `
                <svg ${common}>
                    <path d="M2.5 7.5V3.5a1 1 0 0 1 1-1h4l6 6a1 1 0 0 1 0 1.4l-3.6 3.6a1 1 0 0 1-1.4 0l-6-6Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
                    <circle cx="5.5" cy="5.5" r="1" fill="currentColor"/>
                </svg>
            `,

            warning: `
                <svg ${common}>
                    <path d="M8 2.4 14 13H2L8 2.4Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
                    <path d="M8 6.4v2.8M8 11.2h.01" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
                </svg>
            `,

            info: `
                <svg ${common}>
                    <circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.25"/>
                    <path d="M8 7.2v3.6M8 5.2h.01" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
                </svg>
            `,

            pin: `
                <svg ${common}>
                    <path d="M9.8 2.6 13.4 6.2 11.7 7.9 10.6 7.4 7.7 10.3 8.2 11.6 6.8 13 4.9 11.1 2.4 13.6 4.9 11.1 3 9.2 4.4 7.8 5.7 8.3 8.6 5.4 8.1 4.3 9.8 2.6Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>
                </svg>
            `,
            pinFilled: `
                <svg ${common}>
                    <path d="M9.8 2.6 13.4 6.2 11.7 7.9 10.6 7.4 7.7 10.3 8.2 11.6 6.8 13 4.9 11.1 2.4 13.6 4.9 11.1 3 9.2 4.4 7.8 5.7 8.3 8.6 5.4 8.1 4.3 9.8 2.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/>
                </svg>
            `,

            folder: `
                <svg ${common}>
                    <path d="M2.2 4.5a1 1 0 0 1 1-1h3.1l1.3 1.4h5.2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1V4.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
                </svg>
            `,
        };

        return icons[name] || "";
    }
    function normalizeEmail(value) {
        return String(
            value ?? ""
        )
            .trim()
            .toLowerCase();
    }

    function playChime(type) {
        if (state.preferences?.enableQuotaAudio === false) {
            return;
        }

        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) {
                return;
            }

            const ctx = new AudioCtx();
            if (type === "restored") {
                const freqs = [523.25, 659.25, 783.99, 1046.5];
                freqs.forEach((freq, idx) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = "sine";
                    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.07);
                    gain.gain.setValueAtTime(0.06, ctx.currentTime + idx * 0.07);
                    gain.gain.exponentialRampToValueAtTime(
                        0.0001,
                        ctx.currentTime + idx * 0.07 + 0.55
                    );
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(ctx.currentTime + idx * 0.07);
                    osc.stop(ctx.currentTime + idx * 0.07 + 0.55);
                });
            } else if (type === "warning") {
                const freqs = [440, 369.99];
                freqs.forEach((freq, idx) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = "sine";
                    osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
                    gain.gain.setValueAtTime(0.05, ctx.currentTime + idx * 0.12);
                    gain.gain.exponentialRampToValueAtTime(
                        0.0001,
                        ctx.currentTime + idx * 0.12 + 0.4
                    );
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(ctx.currentTime + idx * 0.12);
                    osc.stop(ctx.currentTime + idx * 0.12 + 0.4);
                });
            }
        } catch {
            // Autoplay restrictions handled gracefully
        }
    }

    function persistUi() {
        vscode.setState({
            search:
                ui.search,

            sortBy:
                ui.sortBy,

            sortCustomized:
                ui.sortCustomized,

            currentCollapsed:
                ui.currentCollapsed,

            savedCollapsed:
                ui.savedCollapsed,

            runtimeCollapsed:
                ui.runtimeCollapsed,

            usageCollapsed:
                ui.usageCollapsed,

            accounts:
                state.accounts,

            current:
                state.current,

            runtime:
                state.runtime,

            usage:
                state.usage,

            usageSnapshots:
                state.usageSnapshots,
        });
    }
    function setOperation(
        nextOperation
    ) {
        operation =
            nextOperation;

        render();
    }

    function clearOperation() {
        operation =
            null;
    }

    function showFeedback(
        message,
        kind = "info"
    ) {
        feedback = {
            message,
            kind,
        };

        if (feedbackTimer) {
            clearTimeout(
                feedbackTimer
            );
        }

        feedbackTimer =
            setTimeout(
                () => {
                    feedback =
                        null;

                    feedbackTimer =
                        null;

                    render();
                },
                2600
            );

        render();
    }

    function operationLabel() {
        if (!operation) {
            return "";
        }

        const labels = {
            refresh:
                t("refreshing"),

            add:
                t("adding"),

            save:
                t("saving"),

            reauth:
                t("reauthenticating"),

            signout:
                t("signingOut"),

            switch:
                t("switching"),

            label:
                t("updatingLabel"),

            settings:
                t("savingSettings"),

            remove:
                t("removeSavedAccount"),
        };

        return (
            labels[
                operation.type
            ] ||
            "Working..."
        );
    }

    function isBusy() {
        return Boolean(
            operation
        );
    }

    function initials(
        name,
        email
    ) {
        const source =
            String(
                name || ""
            ).trim() ||
            String(
                email || ""
            ).split("@")[0];

        const parts =
            source
                .split(/\s+/)
                .filter(Boolean);

        if (
            parts.length >= 2
        ) {
            return (
                parts[0][0] +
                parts[
                    parts.length - 1
                ][0]
            ).toUpperCase();
        }

        return (
            source
                .slice(0, 2)
                .toUpperCase() ||
            "A"
        );
    }

    function currentManagedAccount() {
        if (!state.current) {
            return null;
        }

        const email =
            normalizeEmail(
                state.current.email
            );

        return (
            state.accounts.find(
                account =>
                    normalizeEmail(
                        account.email
                    ) === email
            ) || null
        );
    }

    function findAccount(email) {
        const normalized =
            normalizeEmail(
                email
            );

        return state.accounts.find(
            account =>
                normalizeEmail(
                    account.email
                ) === normalized
        );
    }

    function accountTitle(
        account
    ) {
        return (
            account.label ||
            account.displayName ||
            account.email
        );
    }

    function getAllQuotaBuckets(usageOrSnapshot) {
        if (!usageOrSnapshot) return [];
        const direct = Array.isArray(usageOrSnapshot.buckets) ? usageOrSnapshot.buckets : [];
        const fromGroups = Array.isArray(usageOrSnapshot.groups)
            ? usageOrSnapshot.groups.flatMap(g => Array.isArray(g?.buckets) ? g.buckets : [])
            : [];
        if (direct.length > 0 && fromGroups.length > 0) {
            const seen = new Set();
            const merged = [];
            for (const b of [...direct, ...fromGroups]) {
                const key = b.bucketId || b.displayName || `${b.window}:${b.remainingFraction}:${b.resetTime}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    merged.push(b);
                }
            }
            return merged;
        }
        return direct.length > 0 ? direct : fromGroups;
    }

    function getAccountQuotaPercent(account) {
        const email = normalizeEmail(account.email);
        const snapshot = state.usageSnapshots?.[email];
        const buckets = getAllQuotaBuckets(snapshot);
        if (buckets.length === 0) {
            return undefined;
        }
        let minFraction = undefined;
        for (const b of buckets) {
            if (typeof b.remainingFraction === "number" && !b.disabled) {
                if (minFraction === undefined || b.remainingFraction < minFraction) {
                    minFraction = b.remainingFraction;
                }
            }
        }
        return minFraction !== undefined ? Math.round(minFraction * 100) : undefined;
    }

    function filteredAccounts() {
        const query =
            ui.search
                .trim()
                .toLowerCase();

        let list = query
            ? state.accounts.filter(account => {
                const haystack = [
                    account.label,
                    account.displayName,
                    account.email,
                    account.group,
                ].filter(Boolean).join(" ").toLowerCase();
                return haystack.includes(query);
            })
            : state.accounts.slice();

        if (ui.groupFilter && ui.groupFilter !== "all") {
            list = list.filter(account => account.group === ui.groupFilter);
        }

        const currentEmail = normalizeEmail(state.current?.email);

        list.sort((a, b) => {
            const aIsActive = normalizeEmail(a.email) === currentEmail;
            const bIsActive = normalizeEmail(b.email) === currentEmail;
            if (aIsActive !== bIsActive) {
                return aIsActive ? -1 : 1;
            }

            const aPinned = Boolean(a.pinned);
            const bPinned = Boolean(b.pinned);
            if (aPinned !== bPinned) {
                return aPinned ? -1 : 1;
            }

            const sortBy = ui.sortBy || "recent";
            if (sortBy === "quota") {
                const aPercent = getAccountQuotaPercent(a);
                const bPercent = getAccountQuotaPercent(b);
                if (aPercent !== undefined && bPercent !== undefined) {
                    if (bPercent !== aPercent) {
                        return bPercent - aPercent;
                    }
                } else if (aPercent !== undefined) {
                    return -1;
                } else if (bPercent !== undefined) {
                    return 1;
                }
            } else if (sortBy === "recent") {
                const aTime = a.lastSeenAt ? new Date(a.lastSeenAt).getTime() : 0;
                const bTime = b.lastSeenAt ? new Date(b.lastSeenAt).getTime() : 0;
                if (bTime !== aTime) {
                    return bTime - aTime;
                }
            }

            return (a.label || a.displayName || a.email).localeCompare(b.label || b.displayName || b.email);
        });

        return list;
    }

    function applyTheme() {
        const root =
            document.documentElement;

        const preference =
            state.preferences?.theme ||
            "vscode";

        root.removeAttribute(
            "data-ag-theme"
        );

        if (
            preference === "light" ||
            preference === "dark"
        ) {
            root.setAttribute(
                "data-ag-theme",
                preference
            );

            return;
        }

        if (
            preference === "system"
        ) {
            const dark =
                window.matchMedia(
                    "(prefers-color-scheme: dark)"
                ).matches;

            root.setAttribute(
                "data-ag-theme",
                dark
                    ? "dark"
                    : "light"
            );
        }
    }

    let switchPromptTimer = null;

    function showSwitchPrompt(email, timeoutSeconds) {
        if (switchPromptTimer) {
            clearInterval(switchPromptTimer);
            switchPromptTimer = null;
        }
        ui.switchPrompt = {
            email: email,
            remaining: timeoutSeconds || 10,
        };
        render();

        switchPromptTimer = setInterval(() => {
            if (!ui.switchPrompt) {
                clearInterval(switchPromptTimer);
                switchPromptTimer = null;
                return;
            }
            ui.switchPrompt.remaining -= 1;
            if (ui.switchPrompt.remaining <= 0) {
                clearInterval(switchPromptTimer);
                switchPromptTimer = null;
                ui.switchPrompt = null;
                render();
                return;
            }
            const badge = document.getElementById("switch-prompt-countdown");
            if (badge) {
                badge.textContent = `${ui.switchPrompt.remaining}s`;
            } else {
                render();
            }
        }, 1000);
    }

    function dismissSwitchPrompt() {
        if (switchPromptTimer) {
            clearInterval(switchPromptTimer);
            switchPromptTimer = null;
        }
        if (ui.switchPrompt) {
            ui.switchPrompt = null;
            render();
        }
    }

    function renderFeedback() {
        if (ui.switchPrompt) {
            return `
                <div
                    class="toast-host"
                    aria-live="polite"
                    aria-atomic="true"
                    style="margin-bottom: 12px;"
                >
                    <div
                        class="toast"
                        role="alert"
                        style="background: #1e293b; border: 1px solid #3b82f6; border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.4); width: 100%; box-sizing: border-box;"
                    >
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 600; font-size: 0.82rem; color: #f8fafc; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                Switch to ${escapeHtml(ui.switchPrompt.email)}?
                            </span>
                            <span id="switch-prompt-countdown" style="background: #3b82f6; color: white; padding: 2px 7px; border-radius: 12px; font-size: 0.72rem; font-weight: 700; flex-shrink: 0; margin-left: 6px;">
                                ${ui.switchPrompt.remaining}s
                            </span>
                        </div>
                        <div style="display: flex; gap: 8px; margin-top: 2px;">
                            <button
                                type="button"
                                class="btn"
                                data-prompt-switch="${escapeHtml(ui.switchPrompt.email)}"
                                style="flex: 1; background: #2563eb; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 0.8rem; font-weight: 500;"
                            >
                                Switch Now
                            </button>
                            <button
                                type="button"
                                class="btn"
                                data-prompt-dismiss="true"
                                style="background: transparent; color: #94a3b8; border: 1px solid #475569; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 0.8rem;"
                            >
                                Later
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }

        if (operation) {
            return `
                <div
                    class="toast-host"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    <div
                        class="toast operation"
                        role="status"
                    >
                        <span
                            class="spinner"
                            aria-hidden="true"
                        ></span>

                        <span class="toast-message">
                            ${escapeHtml(operationLabel())}
                        </span>
                    </div>
                </div>
            `;
        }

        if (!feedback) {
            return "";
        }

        return `
            <div
                class="toast-host"
                aria-live="polite"
                aria-atomic="true"
            >
                <div
                    class="toast ${escapeHtml(feedback.kind)}"
                    role="status"
                >
                    <span
                        class="toast-symbol"
                        aria-hidden="true"
                    >
                        ${
                            feedback.kind === "error"
                                ? "!"
                                : "✓"
                        }
                    </span>

                    <span class="toast-message">
                        ${escapeHtml(feedback.message)}
                    </span>
                </div>
            </div>
        `;
    }
    function renderSectionHeader(
        title,
        action,
        collapsed,
        right = ""
    ) {
        return `
            <div class="section-header">
                <button
                    type="button"
                    class="section-toggle"
                    data-action="${escapeHtml(action)}"
                    aria-expanded="${collapsed ? "false" : "true"}"
                    title="${escapeHtml(
                        collapsed
                            ? t("expand")
                            : t("collapse")
                    )}"
                >
                    <span
                        class="chevron"
                        aria-hidden="true"
                    >
                        ${
                            collapsed
                                ? icon("chevronRight")
                                : icon("chevronDown")
                        }
                    </span>

                    <span class="section-title">
                        ${escapeHtml(title)}
                    </span>
                </button>

                <div class="section-tools">
                    ${right}
                </div>
            </div>
        `;
    }
    function renderLoading() {
        return `
            <div class="app">


                <section class="section">
                    <div class="loading-line wide"></div>
                    <div class="loading-line"></div>
                    <div class="loading-line short"></div>
                </section>

                <section class="section">
                    <div class="loading-line wide"></div>
                    <div class="loading-line"></div>
                </section>
            </div>
        `;
    }

    function renderLabelEditor(
        account
    ) {
        const colors = ["blue", "green", "purple", "amber", "rose", "teal"];
        return `
            <div
                class="label-editor"
                data-editor-email="${escapeHtml(account.email)}"
            >
                <div class="label-editor-field">
                    <label class="label-editor-meta-title" for="edit-account-label-input">Label</label>
                    <input
                        id="edit-account-label-input"
                        class="label-input"
                        type="text"
                        value="${escapeHtml(ui.editValue)}"
                        placeholder="Custom account name..."
                        data-role="label-input"
                        data-email="${escapeHtml(account.email)}"
                        maxlength="80"
                        aria-label="${escapeHtml(t("editLabel"))}"
                    >
                </div>

                <div class="label-editor-colors">
                    ${colors.map(c => `
                        <button
                            type="button"
                            class="color-picker-dot color-${c} ${ui.editColorTag === c ? "selected" : ""}"
                            data-action="select-color-tag"
                            data-color="${c}"
                            title="${c}"
                            aria-label="${c}"
                        ></button>
                    `).join("")}
                    ${ui.editColorTag ? `
                        <button
                            type="button"
                            class="color-clear-btn"
                            data-action="select-color-tag"
                            data-color=""
                            title="Clear color"
                            aria-label="Clear color"
                        >×</button>
                    ` : ""}
                </div>

                <div class="label-editor-groups">
                    <span class="label-editor-meta-title">Group:</span>
                    <div class="group-pills-row">
                        ${(() => {
                            const defaultGroups = ["Personal", "Work"];
                            const existingGroups = (state.accounts || [])
                                .map(a => (a.group || "").trim())
                                .filter(Boolean);
                            const allGroups = Array.from(new Set([...defaultGroups, ...existingGroups]));
                            if (ui.editGroup && !allGroups.includes(ui.editGroup)) {
                                allGroups.push(ui.editGroup);
                            }
                            return allGroups.map(g => `
                                <button
                                    type="button"
                                    class="group-tag-btn ${ui.editGroup === g ? "selected" : ""}"
                                    data-action="select-edit-group"
                                    data-group="${escapeHtml(g)}"
                                >${escapeHtml(g)}</button>
                            `).join("");
                        })()}
                        ${ui.customGroupInputOpen ? `
                            <div class="custom-group-input-wrapper">
                                <input
                                    type="text"
                                    class="custom-group-input"
                                    id="custom-group-input"
                                    placeholder="Group..."
                                    value="${escapeHtml(ui.customGroupInputValue || "")}"
                                    maxlength="24"
                                />
                                <button
                                    type="button"
                                    class="custom-group-btn confirm"
                                    data-action="confirm-custom-group"
                                    title="Terapkan group"
                                    aria-label="Terapkan group"
                                >✓</button>
                                <button
                                    type="button"
                                    class="custom-group-btn cancel"
                                    data-action="cancel-custom-group"
                                    title="Batal"
                                    aria-label="Batal"
                                >✕</button>
                            </div>
                        ` : `
                            <button
                                type="button"
                                class="group-tag-btn add-custom"
                                data-action="open-custom-group"
                                title="Tambah group baru"
                            >+ Custom</button>
                        `}
                        ${ui.editGroup ? `
                            <button
                                type="button"
                                class="color-clear-btn"
                                data-action="select-edit-group"
                                data-group=""
                                title="Clear group"
                                aria-label="Clear group"
                            >×</button>
                        ` : ""}
                    </div>
                </div>
            </div>
        `;
    }
    function renderEditAccountDialog() {
        if (!ui.editingEmail) {
            return "";
        }

        const account = findAccount(ui.editingEmail);
        if (!account) {
            return "";
        }

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-label"
            >
                <section
                    class="confirm-dialog edit-account-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-account-dialog-title"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="switch-symbol"
                            aria-hidden="true"
                        >
                            ${icon("edit")}
                        </div>

                        <div>
                            <h2 id="edit-account-dialog-title">
                                ${escapeHtml(t("editLabel") || "Edit Account")}
                            </h2>

                            <div class="confirm-account-name">
                                ${escapeHtml(accountTitle(account))}
                            </div>

                            <div class="confirm-account-email">
                                ${escapeHtml(account.email)}
                            </div>
                        </div>
                    </header>

                    <div class="edit-account-dialog-body">
                        ${renderLabelEditor(account)}
                    </div>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-label"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn primary-btn"
                            data-action="save-label"
                            data-email="${escapeHtml(account.email)}"
                        >
                            ${escapeHtml(t("save"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }

    function safeProfilePictureUrl(
        value
    ) {
        if (
            typeof value !==
            "string"
        ) {
            return "";
        }

        const trimmed = value.trim();

        // Antigravity Connect-RPC GetUserStatus returns genuine Google profile
        // photos as base64-encoded Data URLs (e.g. data:image/png;base64,...).
        if (
            trimmed.startsWith("data:image/png;base64,") ||
            trimmed.startsWith("data:image/jpeg;base64,") ||
            trimmed.startsWith("data:image/webp;base64,") ||
            trimmed.startsWith("data:image/gif;base64,")
        ) {
            return trimmed;
        }

        try {
            const url =
                new URL(trimmed);

            const hostname =
                url.hostname
                    .toLowerCase();

            const isGoogleHost =
                hostname === "googleusercontent.com" ||
                hostname.endsWith(".googleusercontent.com") ||
                hostname === "ggpht.com" ||
                hostname.endsWith(".ggpht.com") ||
                hostname === "gstatic.com" ||
                hostname.endsWith(".gstatic.com") ||
                hostname === "google.com" ||
                hostname.endsWith(".google.com");

            if (
                url.protocol !== "https:" ||
                !isGoogleHost
            ) {
                return "";
            }

            return url.toString();
        } catch {
            return "";
        }
    }


    function renderAvatar(
        displayName,
        email,
        profilePictureUrl,
        className = "",
        badgeHtml = ""
    ) {
        const safeUrl =
            safeProfilePictureUrl(
                profilePictureUrl
            );

        const fallback = `
            <span class="avatar-fallback">
                ${
                    escapeHtml(
                        initials(
                            displayName,
                            email
                        )
                    )
                }
            </span>
        `;

        return `
            <div
                class="avatar ${escapeHtml(className)} ${safeUrl ? "has-image" : ""}"
                aria-hidden="true"
            >
                ${fallback}

                ${
                    safeUrl
                        ? `
                            <img
                                class="avatar-image"
                                src="${escapeHtml(safeUrl)}"
                                alt=""
                                referrerpolicy="no-referrer"
                                draggable="false"
                                onerror="this.style.display='none'"
                            >
                        `
                        : ""
                }

                ${badgeHtml}
            </div>
        `;
    }
    function resolveAccountPlanInfo(account) {
        if (!account) {
            return null;
        }
        const planStr = typeof account.plan === "string" ? account.plan.trim() : "";
        const g1TierStr = typeof account.g1Tier === "string" ? account.g1Tier.trim() : "";
        const raw = planStr || g1TierStr;
        const isPro = account.isPro === true;

        if (!raw && !isPro) {
            return null;
        }

        let planName = "";
        let shortName = "";
        let planClass = "plan-free";
        let iconSymbol = "";

        const upper = raw.toUpperCase();
        if (upper.includes("ULTRA")) {
            planName = "Google AI Ultra";
            shortName = "Ultra";
            planClass = "plan-ultra";
            iconSymbol = "🌟";
        } else if (upper.includes("PLUS")) {
            planName = "Google AI Plus";
            shortName = "Plus";
            planClass = "plan-plus";
            iconSymbol = "✨";
        } else if (upper.includes("AI_PREMIUM") || upper.includes("PREMIUM")) {
            planName = "Google AI Plus";
            shortName = "Plus";
            planClass = "plan-plus";
            iconSymbol = "✨";
        } else if (upper.includes("PRO") || isPro) {
            planName = "Google AI Pro";
            shortName = "Pro";
            planClass = "plan-pro";
            iconSymbol = "⭐";
        } else if (upper.includes("ENTERPRISE")) {
            planName = "Google AI Enterprise";
            shortName = "Enterprise";
            planClass = "plan-pro";
            iconSymbol = "🏢";
        } else if (upper.includes("STARTER")) {
            planName = raw;
            shortName = "Starter";
            planClass = "plan-free";
            iconSymbol = "✦";
        } else if (upper.includes("FREE") || upper.includes("STANDARD")) {
            planName = "Google AI Free";
            shortName = "Free";
            planClass = "plan-free";
            iconSymbol = "✦";
        } else if (raw) {
            planName = raw.replace(/^G1_TIER_/, "").replace(/_/g, " ");
            shortName = planName.length > 14 ? `${planName.slice(0, 12)}…` : planName;
            planClass = "plan-custom";
            iconSymbol = "✨";
        } else {
            return null;
        }

        return {
            name: planName,
            shortName: shortName || planName,
            className: planClass,
            icon: iconSymbol,
        };
    }

    function renderPlanBadge(account) {
        try {
            const info = resolveAccountPlanInfo(account);
            if (!info || !info.name) {
                return "";
            }
            return `
                <span class="plan-pill ${escapeHtml(info.className)}" title="${escapeHtml(`Plan: ${info.name}`)}">
                    ${icon("star", "pill-icon")}
                    <span class="plan-text">${escapeHtml(info.shortName || info.name)}</span>
                </span>
            `;
        } catch {
            return "";
        }
    }

    function quotaPercent(
        value
    ) {
        if (
            typeof value !==
                "number" ||
            !Number.isFinite(
                value
            )
        ) {
            return null;
        }

        return Math.max(
            0,
            Math.min(
                100,
                value * 100
            )
        );
    }

    function formatPercent(
        value
    ) {
        const percent =
            quotaPercent(
                value
            );

        if (percent === null) {
            return "—";
        }

        const rounded =
            Math.round(
                percent * 100
            ) / 100;

        return (
            Number.isInteger(
                rounded
            )
                ? String(rounded)
                : rounded.toFixed(2)
        ) + "%";
    }

    /**
     * Calculates the real-time effective remaining fraction of a quota bucket.
     * If the server-provided resetTime has arrived or passed, the quota window
     * has elapsed and Google has replenished the quota back to 100%.
     */
    function getEffectiveRemainingFraction(bucket) {
        if (!bucket || typeof bucket.remainingFraction !== "number" || !Number.isFinite(bucket.remainingFraction)) {
            return null;
        }

        if (bucket.resetTime) {
            const resetTs = new Date(bucket.resetTime).getTime();
            if (Number.isFinite(resetTs) && resetTs <= Date.now()) {
                return 1.0;
            }
        }

        return bucket.remainingFraction;
    }


    function formatDuration(
        milliseconds
    ) {
        const totalMinutes =
            Math.max(
                0,
                Math.floor(
                    milliseconds /
                    60000
                )
            );

        if (totalMinutes < 1) {
            return "<1m";
        }

        const days =
            Math.floor(
                totalMinutes /
                1440
            );

        const hours =
            Math.floor(
                (
                    totalMinutes %
                    1440
                ) /
                60
            );

        const minutes =
            totalMinutes %
            60;

        const parts = [];

        if (days > 0) {
            parts.push(
                `${days}d`
            );
        }

        if (hours > 0) {
            parts.push(
                `${hours}h`
            );
        }

        /*
         * For multi-day weekly windows, day + hour is easier
         * to scan. For shorter windows, hour + minute.
         */
        if (
            days === 0 &&
            minutes > 0
        ) {
            parts.push(
                `${minutes}m`
            );
        }

        return (
            parts
                .slice(
                    0,
                    2
                )
                .join(" ") ||
            "<1m"
        );
    }

    function formatResetTime(
        value
    ) {
        if (!value) {
            return "";
        }

        const timestamp =
            new Date(value)
                .getTime();

        if (
            !Number.isFinite(
                timestamp
            )
        ) {
            return "";
        }

        const remaining =
            timestamp -
            Date.now();

        if (remaining <= 0) {
            const d = new Date(value);
            const hours = String(d.getHours()).padStart(2, "0");
            const minutes = String(d.getMinutes()).padStart(2, "0");
            const isToday =
                d.toDateString() === new Date().toDateString();
            const timeStr = isToday
                ? `${hours}:${minutes}`
                : `${d.getDate()}/${d.getMonth() + 1} ${hours}:${minutes}`;
            const label = t("quotaRestored") || t("resetDue");
            return `${label} (${timeStr})`;
        }


        return (
            `${t("resetsIn")} ` +
            formatDuration(
                remaining
            )
        );
    }

    function formatRelativeTime(
        value
    ) {
        if (!value) {
            return "";
        }

        const timestamp =
            new Date(value)
                .getTime();

        if (
            !Number.isFinite(
                timestamp
            )
        ) {
            return "";
        }

        const elapsed =
            Math.max(
                0,
                Date.now() -
                timestamp
            );

        if (
            elapsed <
            60000
        ) {
            return t(
                "justNow"
            );
        }

        return (
            `${formatDuration(elapsed)} ` +
            t("ago")
        );
    }

    function quotaWindowLabel(
        bucket
    ) {
        const windowName =
            String(
                bucket?.window || ""
            )
                .trim()
                .toLowerCase();

        if (
            windowName ===
            "weekly"
        ) {
            return t(
                "weeklyLimit"
            );
        }

        if (
            windowName ===
            "5h"
        ) {
            return t(
                "fiveHourLimit"
            );
        }

        /*
         * Future server windows remain forward-compatible.
         */
        return (
            bucket?.displayName ||
            bucket?.window ||
            "Quota"
        );
    }

    function sortQuotaBuckets(
        buckets
    ) {
        const order = {
            weekly: 0,
            "5h": 1,
        };

        return [
            ...(
                Array.isArray(
                    buckets
                )
                    ? buckets
                    : []
            )
        ].sort(
            (
                left,
                right
            ) => {
                const leftWindow =
                    String(
                        left?.window || ""
                    )
                        .toLowerCase();

                const rightWindow =
                    String(
                        right?.window || ""
                    )
                        .toLowerCase();

                return (
                    (
                        order[
                            leftWindow
                        ] ?? 99
                    ) -
                    (
                        order[
                            rightWindow
                        ] ?? 99
                    )
                );
            }
        );
    }

    function renderQuotaBucket(
        bucket
    ) {
        const effectiveFraction =
            getEffectiveRemainingFraction(bucket);

        const percent =
            quotaPercent(
                effectiveFraction
            );

        const percentText =
            formatPercent(
                effectiveFraction
            );


        const resetText =
            formatResetTime(
                bucket.resetTime
            );

        const label =
            quotaWindowLabel(
                bucket
            );

        const formattedLabel =
            escapeHtml(label).replace(/\s+/, "<br>");

        return `
            <div
                class="quota-bucket ${bucket.disabled ? "disabled" : ""}"
                data-window="${escapeHtml(bucket.window || "")}"
            >
                <div class="quota-bucket-heading">
                    <span
                        class="quota-window-name"
                        title="${escapeHtml(bucket.description || label)}"
                    >
                        ${formattedLabel}
                    </span>

                    <strong class="quota-percent">
                        ${escapeHtml(percentText)}
                    </strong>
                </div>

                <progress
                    class="quota-progress"
                    max="100"
                    value="${percent === null ? 0 : percent}"
                    aria-label="${escapeHtml(label)}"
                    aria-valuetext="${escapeHtml(`${percentText} ${t("remaining")}`)}"
                ></progress>

                <div class="quota-bucket-meta">
                    ${
                        resetText
                            ? `
                                <span
                                    class="quota-reset"
                                    data-reset-at="${escapeHtml(bucket.resetTime || "")}"
                                >
                                    ${escapeHtml(resetText)}
                                </span>
                            `
                            : ""
                    }
                </div>
            </div>
        `;
    }

    function quotaGroupLabel(
        group
    ) {
        const serverName =
            String(
                group?.displayName ||
                ""
            )
                .trim();

        const normalized =
            serverName
                .toLowerCase();

        if (
            normalized ===
                "gemini models" ||
            normalized ===
                "gemini"
        ) {
            return "Gemini";
        }

        if (
            normalized ===
                "claude and gpt models" ||
            normalized ===
                "claude and gpt"
        ) {
            return "Claude and GPT";
        }

        /*
         * Unknown future server groups retain their official name.
         */
        return (
            serverName ||
            "Quota"
        );
    }

    function quotaGroupLabel(
        group
    ) {
        const serverName =
            String(
                group?.displayName ||
                ""
            )
                .trim();

        const normalized =
            serverName
                .toLowerCase();

        if (
            normalized ===
                "gemini models" ||
            normalized ===
                "gemini"
        ) {
            return "Gemini";
        }

        if (
            normalized ===
                "claude and gpt models" ||
            normalized ===
                "claude and gpt"
        ) {
            return "Claude and GPT";
        }

        return (
            serverName ||
            "Quota"
        );
    }

    function renderUsageGroup(
        group
    ) {
        const buckets =
            sortQuotaBuckets(
                group.buckets
            );

        const label =
            quotaGroupLabel(
                group
            );

        const description =
            String(
                group?.description ||
                ""
            )
                .trim();

        return `
            <div class="quota-group">
                <div class="quota-group-heading">
                    <span
                        class="quota-group-title"
                        title="${escapeHtml(label)}"
                    >
                        ${escapeHtml(label)}
                    </span>

                    ${
                        description
                            ? `
                                <button
                                    type="button"
                                    class="quota-info-button"
                                    title="${escapeHtml(description)}"
                                    aria-label="${escapeHtml(`${label}: ${description}`)}"
                                >
                                    i
                                </button>
                            `
                            : ""
                    }
                </div>

                <div class="quota-buckets">
                    ${
                        buckets
                            .map(
                                renderQuotaBucket
                            )
                            .join("")
                    }
                </div>
            </div>
        `;
    }
    function renderUsage() {
        const usage =
            state.usage;

        const groups =
            Array.isArray(
                usage?.groups
            )
                ? usage.groups
                : [];

        const updated =
            usage?.fetchedAt
                ? formatRelativeTime(
                    usage.fetchedAt
                )
                : "";

        const usageUnavailable = groups.length === 0;

        const usageHtml = !usageUnavailable
            ? renderSavedUsageSummary(usage)
            : `
                <div class="usage-empty secondary-text">
                    ${
                        escapeHtml(
                            formatFriendlyUiError(state.usageError) ||
                            t("quotaUnavailable")
                        )
                    }
                </div>
                <button
                    type="button"
                    class="btn secondary-btn compact usage-retry-btn"
                    data-action="refresh"
                    ${isBusy() ? "disabled" : ""}
                    title="${escapeHtml(t("refresh"))}"
                >
                    ${icon("refresh")}
                    <span>${escapeHtml(t("refresh"))}</span>
                </button>
            `;

        return `
            <div class="usage-section current-usage-section">
                <div class="usage-heading">
                    <span class="usage-title">
                        ${escapeHtml(t("usage"))}
                    </span>

                    ${
                        updated
                            ? `
                                <span
                                    class="usage-updated"
                                    data-usage-fetched-at="${escapeHtml(usage.fetchedAt)}"
                                    title="${escapeHtml(`${t("updated")} ${updated}`)}"
                                >
                                    ${escapeHtml(updated)}
                                </span>
                            `
                            : ""
                    }
                </div>

                <div class="current-usage-body saved-account-quota-area">
                    ${usageHtml}
                </div>
            </div>
        `;
    }

    function getSevenDaysList() {
        const days = [];
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const iso = d.toISOString().split("T")[0];
            const dayName = d.toLocaleDateString(language() === "id" ? "id-ID" : "en-US", { weekday: "short" });
            days.push({ date: iso, label: dayName });
        }
        return days;
    }

    function renderQuotaHistory(email) {
        if (!email) {
            return "";
        }

        const historyMap = state.quotaHistory || {};
        const normalized = normalizeEmail(email);
        const records = historyMap[normalized] || [];
        const sevenDays = getSevenDaysList();

        const barsHtml = sevenDays.map(day => {
            const record = records.find(r => r.date === day.date);
            const hasData = record && typeof record.lowestRemainingPercent === "number";
            const pct = hasData ? record.lowestRemainingPercent : null;
            let toneClass = "history-empty";
            if (hasData) {
                toneClass = pct <= 15 ? "history-critical" : pct <= 35 ? "history-warn" : "history-healthy";
            }
            const height = hasData ? `${Math.max(12, pct)}%` : "4px";
            const tooltip = hasData
                ? `${day.label} (${day.date}): ${pct}% ${t("remaining")}`
                : `${day.label} (${day.date}): -`;

            return `
                <div class="history-bar-col" title="${escapeHtml(tooltip)}">
                    <div class="history-bar-track">
                        <div class="history-bar-fill ${toneClass}" style="height: ${height};"></div>
                    </div>
                    <span class="history-bar-label">${escapeHtml(day.label)}</span>
                    <span class="history-bar-pct">${hasData ? `${pct}%` : "-"}</span>
                </div>
            `;
        }).join("");

        return `
            <div class="quota-history-panel">
                <div class="quota-history-header">
                    <div class="quota-history-title-group">
                        <span class="quota-history-title">${escapeHtml(t("quotaHistory"))}</span>
                        <span class="quota-history-sub secondary-text">${escapeHtml(t("quotaHistorySub"))}</span>
                    </div>
                    <button type="button" class="export-analytics-btn" data-action="export-quota-analytics" title="${escapeHtml(t("exportAnalytics"))}">
                        ${icon("export", "export-btn-icon")}
                        <span>${escapeHtml(t("exportAnalytics"))}</span>
                    </button>
                </div>
                <div class="history-bars-container">
                    ${barsHtml}
                </div>
            </div>
        `;
    }

    function bindAvatarFallback() {
        document
            .querySelectorAll(
                ".avatar-image"
            )
            .forEach(
                image => {
                    image.addEventListener(
                        "error",
                        () => {
                            image.hidden =
                                true;

                            image.closest(
                                ".avatar"
                            )?.classList.remove(
                                "has-image"
                            );
                        },
                        {
                            once: true,
                        }
                    );
                }
            );
    }

    function updateUsageTimeLabels() {
        document
            .querySelectorAll(
                "[data-reset-at]"
            )
            .forEach(
                element => {
                    const reset =
                        formatResetTime(
                            element.dataset
                                .resetAt
                        );

                    const prefix =
                        element.dataset
                            .resetPrefix ||
                        "";

                    const doneText =
                        element.dataset.resetDoneText || "";

                    if (reset) {
                        element.textContent = prefix + reset;
                        element.classList.remove("is-available");
                    } else if (doneText) {
                        element.textContent = doneText;
                        element.classList.add("is-available");
                    } else {
                        element.textContent = "";
                    }
                }
            );

        document
            .querySelectorAll(
                "[data-reset-time]"
            )
            .forEach(
                element => {
                    const resetTime = element.dataset.resetTime;
                    if (resetTime) {
                        const resetTs = new Date(resetTime).getTime();
                        if (Number.isFinite(resetTs) && resetTs <= Date.now()) {
                            element.textContent = "100%";
                        } else if (element.dataset.initialPercent) {
                            element.textContent = element.dataset.initialPercent;
                        }
                    }
                }
            );

        document
            .querySelectorAll(
                "[data-usage-fetched-at]"
            )
            .forEach(
                element => {
                    element.textContent =
                        formatRelativeTime(
                            element.dataset
                                .usageFetchedAt
                        );
                }
            );

        document
            .querySelectorAll(
                "[data-snapshot-fetched-at]"
            )
            .forEach(
                element => {
                    element.textContent =
                        formatRelativeTime(
                            element.dataset
                                .snapshotFetchedAt
                        );
                }
            );
    }


    function renderCurrent() {
        if (
            state.preferences?.hideCurrent === true ||
            state.preferences?.showCurrent === false
        ) {
            return "";
        }

        const checking =
            Boolean(
                state.loading
            );

        const header = `
            <div class="section-header current-static-header">
                <div class="section-static-title">
                    <span class="section-title">
                        ${escapeHtml(t("currentAccount"))}
                    </span>
                </div>
            </div>
        `;

        if (!state.current) {
            const conn =
                state.connectionState ||
                (checking ? "connecting" : "disconnected");

            if (conn === "connecting" || checking) {
                return `
                    <section class="section current-section">
                        ${header}

                        <div
                            class="current-state-panel connecting"
                            role="status"
                            aria-live="polite"
                        >
                            <div class="connecting-header-row">
                                <span class="connection-state inline connecting">
                                    <span class="status-dot pulsing"></span>
                                    ${escapeHtml(t("connecting"))}
                                </span>
                            </div>

                            <strong class="connecting-title">
                                ${escapeHtml(t("connectingToAntigravity"))}
                            </strong>

                            <div class="secondary-text connecting-desc">
                                ${escapeHtml(t("connectingToAntigravityHint"))}
                            </div>

                            <div class="connecting-pulse-container" aria-hidden="true">
                                <div class="connecting-pulse-bar"></div>
                            </div>

                            <div class="connecting-actions">
                                <button
                                    type="button"
                                    class="btn secondary-btn compact"
                                    data-action="refresh"
                                    ${isBusy() ? "disabled" : ""}
                                >
                                    ${icon("refresh")}
                                    <span>${escapeHtml(t("refresh"))}</span>
                                </button>
                            </div>
                        </div>
                    </section>
                `;
            }

            if (conn === "not_installed") {
                return `
                    <section class="section current-section">
                        ${header}

                        <div
                            class="current-state-panel empty-disconnected not-installed"
                            role="region"
                            aria-label="${escapeHtml(t("antigravityNotInstalled"))}"
                        >
                            <div class="disconnected-header-row">
                                <span class="connection-state inline disconnected">
                                    <span class="status-dot"></span>
                                    ${escapeHtml(t("antigravityNotInstalled"))}
                                </span>
                            </div>

                            <strong class="disconnected-title">
                                ${escapeHtml(t("antigravityNotInstalled"))}
                            </strong>

                            <div class="secondary-text disconnected-desc">
                                ${escapeHtml(t("antigravityNotInstalledHint"))}
                            </div>

                            <div class="disconnected-actions">
                                <button
                                    type="button"
                                    class="btn secondary-btn compact"
                                    data-action="refresh"
                                    ${isBusy() ? "disabled" : ""}
                                >
                                    ${icon("refresh")}
                                    <span>${escapeHtml(t("refresh"))}</span>
                                </button>
                            </div>
                        </div>
                    </section>
                `;
            }

            if (conn === "offline") {
                return `
                    <section class="section current-section">
                        ${header}

                        <div
                            class="current-state-panel empty-disconnected offline"
                            role="region"
                            aria-label="${escapeHtml(t("antigravityOffline"))}"
                        >
                            <div class="disconnected-header-row">
                                <span class="connection-state inline disconnected error-state">
                                    <span class="status-dot error"></span>
                                    ${escapeHtml(t("antigravityOffline"))}
                                </span>
                            </div>

                            <strong class="disconnected-title">
                                ${escapeHtml(t("antigravityOffline"))}
                            </strong>

                            <div class="secondary-text disconnected-desc">
                                ${escapeHtml(t("antigravityOfflineHint"))}
                            </div>

                            <div class="disconnected-actions">
                                <button
                                    type="button"
                                    class="btn primary-btn empty-cta-btn"
                                    data-action="restart-backend"
                                    ${isBusy() ? "disabled" : ""}
                                >
                                    ${icon("refresh")}
                                    <span>${escapeHtml(t("restartBackend"))}</span>
                                </button>

                                <button
                                    type="button"
                                    class="btn secondary-btn compact"
                                    data-action="refresh"
                                    ${isBusy() ? "disabled" : ""}
                                >
                                    ${icon("refresh")}
                                    <span>${escapeHtml(t("refresh"))}</span>
                                </button>
                            </div>
                        </div>
                    </section>
                `;
            }

            return `
                <section class="section current-section">
                    ${header}

                    <div
                        class="current-state-panel empty-disconnected"
                        role="region"
                        aria-label="${escapeHtml(t("noActiveAccount"))}"
                    >
                        <div class="disconnected-header-row">
                            <span class="connection-state inline disconnected">
                                <span class="status-dot"></span>
                                ${escapeHtml(t("disconnected"))}
                            </span>
                        </div>

                        <strong class="disconnected-title">
                            ${escapeHtml(t("noActiveAccount"))}
                        </strong>

                        <div class="secondary-text disconnected-desc">
                            ${escapeHtml(t("noActiveAccountHint"))}
                        </div>

                        <div class="disconnected-actions">
                            <button
                                type="button"
                                class="btn secondary-btn compact"
                                data-action="refresh"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${icon("refresh")}
                                <span>${escapeHtml(t("refresh"))}</span>
                            </button>

                            <button
                                type="button"
                                class="btn primary-btn compact"
                                data-action="add"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${icon("plus")}
                                <span>${escapeHtml(t("signInGoogle"))}</span>
                            </button>
                        </div>
                    </div>
                </section>
            `;
        }

        const managed =
            currentManagedAccount();

        const displayName =
            state.current.displayName ||
            managed?.displayName ||
            state.current.email;

        const editing =
            managed &&
            ui.editingScope === "current" &&
            normalizeEmail(
                ui.editingEmail
            ) ===
            normalizeEmail(
                managed.email
            );

        const localLabel =
            managed?.label ||
            t("currentAccountLabel");

        const connectionStatus = `
            <span class="connection-state inline ${checking ? "checking" : ""}">
                ${checking ? `<span class="status-dot"></span>` : icon("connected", "pill-icon")}

                ${
                    escapeHtml(
                        checking
                            ? t("checking")
                            : t("connected")
                    )
                }
            </span>
        `;

        return `
            <section class="section current-section">
                ${header}

                <div
                    class="current-panel"
                    aria-label="${escapeHtml(t("currentAccount"))}"
                >
                    <div class="identity-row current-identity-row">
                        ${
                            renderAvatar(
                                displayName,
                                state.current.email,
                                state.current.profilePictureUrl || managed?.profilePictureUrl,
                                managed?.colorTag
                                    ? `current-avatar tag-${escapeHtml(managed.colorTag)}`
                                    : "current-avatar"
                            )
                        }


                        <div class="identity">
                            <div class="saved-title-row current-title-row">
                                <div
                                    class="identity-name current-name"
                                    title="${escapeHtml(
                                        (managed?.label && managed.label.trim() && managed.label.trim() !== displayName)
                                            ? `${managed.label.trim()} (${displayName})`
                                            : displayName
                                    )}"
                                >
                                    ${managed?.colorTag ? `<span class="color-tag-dot tag-${escapeHtml(managed.colorTag)}" title="${escapeHtml(managed.colorTag)}"></span>` : ""}${escapeHtml((managed?.label && managed.label.trim()) ? managed.label.trim() : displayName)}
                                </div>

                                <div class="saved-title-actions">
                                    ${
                                        managed
                                            ? `
                                                <button
                                                    type="button"
                                                    class="edit-icon"
                                                    data-action="edit-label"
                                                    data-scope="current"
                                                    data-email="${escapeHtml(managed.email)}"
                                                    title="${escapeHtml(t("editLabel"))}"
                                                    aria-label="${escapeHtml(t("editLabel"))}"
                                                    ${isBusy() ? "disabled" : ""}
                                                >
                                                    ${icon("edit")}
                                                </button>
                                            `
                                            : ""
                                    }
                                </div>
                            </div>

                            <div
                                class="identity-email"
                                title="${escapeHtml(state.current.email)}"
                            >
                                ${escapeHtml(state.current.email)}
                            </div>
                        </div>
                    </div>

                    ${
                        !(managed && editing)
                            ? `
                                <div class="saved-badges-row current-badges-row">
                                    ${renderPlanBadge(managed?.plan ? managed : state.current)}
                                    ${
                                        isGoogleVerificationRequired(state.usageError)
                                            ? `
                                                <span class="verification-badge-pill" title="${escapeHtml(t("verificationRequiredSubtitle"))}">
                                                    ${icon("warning", "pill-icon")}
                                                    <span>${escapeHtml(t("needsVerification"))}</span>
                                                </span>
                                            `
                                            : ""
                                    }

                                    ${
                                        managed?.group
                                            ? `
                                                <span class="group-pill" title="Group: ${escapeHtml(managed.group)}">
                                                    ${icon("tag", "pill-icon")}
                                                    <span>${escapeHtml(managed.group)}</span>
                                                </span>
                                            `
                                            : ""
                                    }

                                    ${connectionStatus}
                                </div>
                            `
                            : ""
                    }

                    <div class="action-row">
                        <button
                            type="button"
                            class="btn"
                            data-action="reauth"
                            ${
                                checking ||
                                isBusy()
                                    ? "disabled"
                                    : ""
                            }
                        >
                            ${escapeHtml(t("reauth"))}
                        </button>

                        <button
                            type="button"
                            class="btn subtle-danger"
                            data-action="signout"
                            ${
                                checking ||
                                isBusy()
                                    ? "disabled"
                                    : ""
                            }
                        >
                            ${escapeHtml(t("signout"))}
                        </button>
                    </div>

                    ${renderUsage()}
                    ${state.preferences?.showQuotaAnalytics ? renderQuotaHistory(state.current.email) : ""}
                </div>
            </section>
        `;
    }
    function snapshotGroup(
        snapshot,
        matcher
    ) {
        const groups =
            Array.isArray(
                snapshot?.groups
            )
                ? snapshot.groups
                : [];

        return groups.find(
            group =>
                matcher(
                    String(
                        group.displayName ||
                        ""
                    ).toLowerCase()
                )
        );
    }

    function snapshotBucket(
        group,
        windowName
    ) {
        return (
            Array.isArray(
                group?.buckets
            )
                ? group.buckets
                : []
        ).find(
            bucket =>
                String(
                    bucket.window || ""
                )
                    .toLowerCase() ===
                windowName
        );
    }

    function compactQuotaValue(
        bucket
    ) {
        return formatPercent(
            getEffectiveRemainingFraction(bucket)
        );
    }


    function renderSavedFamilyUsage(
        label,
        group,
        familyModels = [],
        familyKey = ""
    ) {
        if (!group) {
            return "";
        }

        const weekly =
            snapshotBucket(
                group,
                "weekly"
            );

        const fiveHour =
            snapshotBucket(
                group,
                "5h"
            );

        const weeklyReset =
            formatResetTime(
                weekly?.resetTime
            );

        const fiveHourReset =
            formatResetTime(
                fiveHour?.resetTime
            );

        const renderSavedQuotaPair = (
            quotaLabel,
            bucket,
            resetText,
            resetClass
        ) => {
            return `
                <div class="saved-quota-pair">
                    <div class="saved-usage-metric">
                        <span class="saved-usage-metric-label">
                            ${escapeHtml(quotaLabel)}
                        </span>

                        <span
                            class="saved-usage-metric-value"
                            ${bucket?.resetTime ? `data-reset-time="${escapeHtml(bucket.resetTime)}"` : ""}
                            ${typeof bucket?.remainingFraction === "number" ? `data-initial-percent="${escapeHtml(compactQuotaValue(bucket))}"` : ""}
                        >
                            ${escapeHtml(compactQuotaValue(bucket))}
                        </span>
                    </div>

                    ${
                        resetText
                            ? `
                                <div
                                    class="saved-quota-reset ${escapeHtml(resetClass)}"
                                    data-reset-at="${escapeHtml(bucket?.resetTime || "")}"
                                    data-reset-prefix=""
                                >
                                    ${
                                        escapeHtml(
                                            resetText
                                        )
                                    }
                                </div>
                            `
                            : ""
                    }
                </div>
            `;
        };

        const otherBuckets = (Array.isArray(group.buckets) ? group.buckets : []).filter(
            b => {
                if (!b || b.disabled) return false;
                const w = String(b.window || "").toLowerCase();
                return w !== "weekly" && w !== "5h";
            }
        );

        const metricRows = [];
        if (weekly) {
            metricRows.push(
                renderSavedQuotaPair(
                    t("weeklyShort"),
                    weekly,
                    weeklyReset,
                    "saved-weekly-reset"
                )
            );
        }
        if (fiveHour) {
            metricRows.push(
                renderSavedQuotaPair(
                    t("fiveHourShort"),
                    fiveHour,
                    fiveHourReset,
                    "saved-five-hour-reset"
                )
            );
        }
        for (const extraBucket of otherBuckets) {
            const rawWin = String(extraBucket.window || "").toLowerCase();
            const isImageGen =
                rawWin === "image-generator" ||
                String(extraBucket.bucketId || "").toLowerCase().includes("image-generator");
            const winLabel =
                extraBucket.displayName ||
                (rawWin && rawWin !== "standard" ? String(extraBucket.window) : "Limit");
            const extraReset = formatResetTime(extraBucket.resetTime);

            if (isImageGen) {
                const isKnownAvailable = extraBucket.remainingFraction === 1;
                metricRows.push(`
                    <div class="saved-quota-pair" title="${escapeHtml(extraBucket.description || "")}">
                        <div class="saved-usage-metric">
                            <span class="saved-usage-metric-label">
                                ${escapeHtml(winLabel)}
                            </span>
                        </div>

                        ${
                            extraReset
                                ? `
                                    <div
                                        class="saved-quota-reset saved-extra-reset"
                                        data-reset-at="${escapeHtml(extraBucket.resetTime || "")}"
                                        data-reset-prefix=""
                                        data-reset-done-text="Available"
                                    >
                                        ${escapeHtml(extraReset)}
                                    </div>
                                `
                                : isKnownAvailable
                                    ? `
                                        <div class="saved-quota-reset saved-extra-reset is-available">
                                            Available
                                        </div>
                                    `
                                    : `
                                        <div class="saved-quota-reset saved-extra-reset is-available">
                                            Available
                                        </div>
                                    `
                        }
                    </div>
                `);
                continue;
            }

            metricRows.push(
                renderSavedQuotaPair(
                    winLabel,
                    extraBucket,
                    extraReset,
                    "saved-extra-reset"
                )
            );
        }

        if (metricRows.length === 0) {
            return "";
        }

        const hasModels = Array.isArray(familyModels) && familyModels.length > 0;
        const modelsJson = hasModels
            ? encodeURIComponent(JSON.stringify({ title: label, models: familyModels }))
            : "";

        return `
            <div class="saved-usage-family-column">
                <div class="saved-usage-family-header">
                    <div class="saved-usage-family" title="${escapeHtml(label)}">
                        ${escapeHtml(label)}
                    </div>
                    ${
                        hasModels
                            ? `
                                <button
                                    type="button"
                                    class="family-info-btn"
                                    data-action="open-model-info"
                                    data-models="${escapeHtml(modelsJson)}"
                                    title="${escapeHtml(`View all ${familyModels.length} ${label} model quotas`)}"
                                    aria-label="${escapeHtml(`View all ${familyModels.length} ${label} model quotas`)}"
                                >
                                    ${icon("info", "family-info-icon")}
                                </button>
                            `
                            : ""
                    }
                </div>

                <div class="saved-usage-metrics">
                    ${metricRows.join("")}
                </div>
            </div>
        `;
    }
    function renderSavedUsageSummary(
        snapshot
    ) {
        if (!snapshot) {
            return "";
        }

        const allGroups = Array.isArray(snapshot.groups) ? snapshot.groups : [];

        const gemini =
            snapshotGroup(
                snapshot,
                name =>
                    name.includes("gemini") &&
                    name.includes("model")
            ) ||
            snapshotGroup(
                snapshot,
                name =>
                    name.includes("gemini") &&
                    Boolean(snapshotBucket(
                        allGroups.find(g => String(g.displayName || "").toLowerCase() === name),
                        "5h"
                    ))
            ) ||
            snapshotGroup(
                snapshot,
                name =>
                    name.includes(
                        "gemini"
                    )
            );

        const claudeGpt =
            snapshotGroup(
                snapshot,
                name =>
                    name.includes(
                        "claude"
                    ) ||
                    name.includes(
                        "gpt"
                    )
            );

        const extraGroups = allGroups.filter(
            g =>
                g &&
                g !== gemini &&
                g !== claudeGpt &&
                !/^model\s*quotas?$/i.test(String(g.displayName || "").trim()) &&
                Array.isArray(g.buckets) &&
                g.buckets.some(b => b && !b.disabled)
        );

        // Also check ungrouped buckets for image generator limits (only if not already inside Gemini or another group)
        const alreadyRenderedImage =
            [gemini, claudeGpt, ...extraGroups].some(g =>
                Array.isArray(g?.buckets) &&
                g.buckets.some(b => /image|imagen|banana/i.test(`${b?.bucketId || ""} ${b?.displayName || ""} ${b?.window || ""}`))
            );
        if (!alreadyRenderedImage && Array.isArray(snapshot.buckets)) {
            const imageBuckets = snapshot.buckets.filter(b => {
                if (!b || b.disabled) return false;
                const text = `${b.groupDisplayName || ""} ${b.displayName || ""} ${b.bucketId || ""}`;
                return /image|imagen|banana/i.test(text);
            });
            if (imageBuckets.length > 0) {
                extraGroups.push({
                    displayName: imageBuckets[0].groupDisplayName || "Image Generator",
                    buckets: imageBuckets,
                });
            }
        }

        if (
            !gemini &&
            !claudeGpt &&
            extraGroups.length === 0
        ) {
            return "";
        }

        const allModels = Array.isArray(snapshot.models) ? snapshot.models : [];
        const isClaudeOrGptModel = m => /claude|gpt|\bo[134]\b|anthropic|openai/i.test(`${m?.label || ""} ${m?.modelId || ""}`);
        const claudeGptModels = allModels.filter(isClaudeOrGptModel);
        const geminiModels = allModels.filter(m => !isClaudeOrGptModel(m));

        const primaryHtml = (gemini || claudeGpt)
            ? `
                <div class="saved-usage-summary">
                    ${renderSavedFamilyUsage("Gemini", gemini, geminiModels, "gemini")}
                    ${renderSavedFamilyUsage("Claude", claudeGpt, claudeGptModels, "claude-gpt")}
                </div>
            `
            : "";

        const extraHtml = extraGroups.length > 0
            ? `
                <div class="saved-usage-summary saved-usage-extra-groups">
                    ${extraGroups.map(g => renderSavedFamilyUsage(g.displayName || "Other", g)).join("")}
                </div>
            `
            : "";

        return `${primaryHtml}${extraHtml}`;
    }
    function renderSavedAccount(
        account
    ) {
        const currentEmail =
            normalizeEmail(
                state.current?.email
            );

        const isActive =
            Boolean(
                currentEmail
            ) &&
            normalizeEmail(
                account.email
            ) === currentEmail;

        const editing =
            ui.editingScope === "saved" &&
            normalizeEmail(
                ui.editingEmail
            ) ===
            normalizeEmail(
                account.email
            );

        const checking =
            Boolean(
                state.loading &&
                (!state.accounts || state.accounts.length === 0)
            );

        const snapshot =
            state.usageSnapshots?.[
                normalizeEmail(
                    account.email
                )
            ];

        // For the currently active account, prefer live real-time usage data over the stale snapshot
        const usageData = isActive
            ? (state.usage || snapshot)
            : snapshot;

        const updated =
            usageData?.fetchedAt
                ? formatRelativeTime(
                    usageData.fetchedAt
                )
                : "";

        const lastUsedText = isActive
            ? ""
            : (account.lastSeenAt ? formatRelativeTime(account.lastSeenAt) : "");

        const tooltipParts = [];
        if (isActive) {
            tooltipParts.push(t("active") || "Active account");
        } else if (account.lastSeenAt) {
            tooltipParts.push(`${t("lastUsed") || "Last used"}: ${new Date(account.lastSeenAt).toLocaleString()}`);
        }
        if (updated) {
            const updatedLabel = isActive
                ? (t("liveData") || "Live data")
                : (t("updated") || "Snapshot updated");
            tooltipParts.push(`${updatedLabel}: ${updated}`);
        }
        const lastSeenTooltip = tooltipParts.join(" • ");

        const lastSeenHtml = lastUsedText
            ? `
                <span class="last-seen-pill ${isActive ? "active" : ""}" title="${escapeHtml(lastSeenTooltip)}">
                    <span class="last-seen-clock" aria-hidden="true">⏱</span>
                    <span>${escapeHtml(lastUsedText)}</span>
                </span>
            `
            : "";

        return `
            <article
                class="account-row saved-account-row ${isActive ? "active" : ""} ${account.pinned ? "pinned" : ""}"
                data-email="${escapeHtml(account.email)}"
                ${isActive ? 'aria-current="true"' : ""}
            >
                <div class="saved-account-rail">
                    ${
                        renderAvatar(
                            account.displayName || account.label,
                            account.email,
                            account.profilePictureUrl || (isActive ? state.current?.profilePictureUrl : undefined),
                            `small ${account.colorTag ? `tag-${escapeHtml(account.colorTag)}` : ""}`,
                            isActive
                                ? `
                                    <span
                                        class="saved-avatar-active-badge"
                                        title="${escapeHtml(t("active"))}"
                                    >
                                        <span aria-hidden="true">✓</span>
                                    </span>
                                `
                                : ""
                        )
                    }
                    ${
                        isActive
                            ? `
                                <span
                                    class="saved-rail-badge active-badge"
                                    title="${escapeHtml(t("active"))}"
                                >
                                    ${escapeHtml(t("active"))}
                                </span>
                            `
                            : `
                                <button
                                    type="button"
                                    class="saved-rail-badge switch-badge-btn"
                                    data-action="switch"
                                    data-email="${escapeHtml(account.email)}"
                                    title="${escapeHtml(t("switch"))}"
                                    aria-label="${escapeHtml(t("switch"))}"
                                    ${
                                        checking ||
                                        isBusy()
                                            ? "disabled"
                                            : ""
                                    }
                                >
                                    <span
                                        class="badge-icon"
                                        aria-hidden="true"
                                    >
                                        ⇄
                                    </span>
                                    <span>${escapeHtml(t("switch"))}</span>
                                </button>
                                ${lastSeenHtml}
                            `
                    }
                </div>
                <div class="identity saved-account-identity">
                    <div class="saved-title-row">
                        <div
                            class="identity-name saved-label"
                            title="${escapeHtml(accountTitle(account))}"
                        >
                            ${account.colorTag ? `<span class="color-tag-dot tag-${escapeHtml(account.colorTag)}" title="${escapeHtml(account.colorTag)}"></span>` : ""}${escapeHtml(accountTitle(account))}
                        </div>

                        <div class="saved-title-actions">

                            <button
                                type="button"
                                class="edit-icon pin-icon-btn ${account.pinned ? "is-pinned" : ""}"
                                data-action="toggle-pin"
                                data-email="${escapeHtml(account.email)}"
                                title="${escapeHtml(account.pinned ? "Unpin account" : "Pin favorite account")}"
                                aria-label="${escapeHtml(account.pinned ? "Unpin account" : "Pin favorite account")}"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${icon(account.pinned ? "pinFilled" : "pin")}
                            </button>

                            <button
                                type="button"
                                class="edit-icon"
                                data-action="edit-label"
                                data-scope="saved"
                                data-email="${escapeHtml(account.email)}"
                                title="${escapeHtml(t("editLabel"))}"
                                aria-label="${escapeHtml(t("editLabel"))}"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${icon("edit")}
                            </button>

                            <button
                                type="button"
                                class="icon-btn compact delete-account-btn"
                                data-action="remove-account"
                                data-email="${escapeHtml(account.email)}"
                                title="${escapeHtml(isActive ? "Sign out & remove account" : t("removeSavedAccount"))}"
                                aria-label="${escapeHtml(isActive ? "Sign out & remove account" : t("removeSavedAccount"))}"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${icon("trash")}
                            </button>
                        </div>
                    </div>

                    <div class="saved-meta-row">
                        <div
                            class="identity-email"
                            title="${escapeHtml(account.email)}"
                        >
                            ${escapeHtml(account.email)}
                        </div>

                        <div class="saved-badges-row">
                            ${renderPlanBadge(account)}
                            ${
                                account.pinned
                                    ? `
                                        <span class="pinned-badge-pill" title="Pinned favorite account">
                                            ${icon("pinFilled", "pill-icon")}
                                            <span>Pinned</span>
                                        </span>
                                    `
                                    : ""
                            }
                            ${
                                isActive && isGoogleVerificationRequired(state.usageError)
                                    ? `
                                        <span class="verification-badge-pill" title="${escapeHtml(t("verificationRequiredSubtitle"))}">
                                            ${icon("warning", "pill-icon")}
                                            <span>${escapeHtml(t("needsVerification"))}</span>
                                        </span>
                                    `
                                    : ""
                            }

                            ${
                                account.group
                                    ? `
                                        <span class="group-pill" title="Group: ${escapeHtml(account.group)}">
                                            ${icon("tag", "pill-icon")}
                                            <span>${escapeHtml(account.group)}</span>
                                        </span>
                                    `
                                    : ""
                            }
                        </div>
                        ${renderPlanChangeNotice(account)}
                    </div>
                </div>

                <div class="saved-account-quota-area">
                    ${renderSavedUsageSummary(usageData)}
                </div>
            </article>
        `;
    }
    function renderSavedList() {
        if (initialSavedLoading) {
            return `
                <div class="saved-loading-panel" role="status" aria-live="polite">
                    <div class="saved-loading-spinner-row">
                        <span class="loading-spin-icon">${icon("refresh")}</span>
                        <strong>${escapeHtml(t("loadingSavedAccounts"))}</strong>
                    </div>
                    <div class="saved-skeleton-container">
                        <div class="saved-skeleton-row">
                            <div class="skeleton-avatar"></div>
                            <div class="skeleton-lines">
                                <div class="loading-line wide"></div>
                                <div class="loading-line short"></div>
                            </div>
                        </div>
                        <div class="saved-skeleton-row">
                            <div class="skeleton-avatar"></div>
                            <div class="skeleton-lines">
                                <div class="loading-line wide"></div>
                                <div class="loading-line short"></div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        const accounts =
            filteredAccounts();

        if (
            !state.accounts ||
            state.accounts.length === 0
        ) {
            return `
                <div class="empty-panel saved-empty-card">
                    <div class="empty-panel-icon">
                        ${icon("users")}
                    </div>

                    <strong class="empty-panel-title">
                        ${escapeHtml(t("noSaved"))}
                    </strong>

                    <div class="secondary-text empty-panel-desc">
                        ${escapeHtml(t("noSavedHint"))}
                    </div>

                    <div class="empty-panel-actions">
                        ${
                            state.current?.email
                                ? `
                                    <button
                                        type="button"
                                        class="btn primary-btn empty-cta-btn"
                                        data-action="save"
                                        ${isBusy() ? "disabled" : ""}
                                    >
                                        ${icon("star")}
                                        <span>${escapeHtml(t("saveCurrent"))}</span>
                                    </button>
                                `
                                : `
                                    <button
                                        type="button"
                                        class="btn primary-btn empty-cta-btn"
                                        data-action="add"
                                        ${isBusy() ? "disabled" : ""}
                                    >
                                        ${icon("plus")}
                                        <span>${escapeHtml(t("signInGoogle"))}</span>
                                    </button>
                                `
                        }
                    </div>
                </div>
            `;
        }

        if (
            accounts.length === 0
        ) {
            return `
                <div class="empty-panel">
                    <strong>
                        ${escapeHtml(t("noMatches"))}
                    </strong>

                    <div class="secondary-text">
                        ${escapeHtml(t("noMatchesHint"))}
                    </div>

                    ${ui.search.trim() || ui.groupFilter !== "all" ? `
                        <div style="margin-top: 10px;">
                            <button type="button" class="btn compact" data-action="clear-search">
                                ${escapeHtml(t("clearFilter") || "Clear filter")}
                            </button>
                        </div>
                    ` : ""}
                </div>
            `;
        }

        return accounts
            .map(
                renderSavedAccount
            )
            .join("");
    }

    function renderSaved() {
        if (
            state.preferences?.hideSaved === true ||
            state.preferences?.showSaved === false
        ) {
            return "";
        }

        const filteredCount =
            filteredAccounts().length;

        const hasManyAccounts =
            (state.accounts?.length || 0) > 3;

        const isInitialLoading =
            Boolean(initialSavedLoading);

        const isRefreshing =
            !isInitialLoading && Boolean(state.loading) && (state.accounts?.length || 0) > 0;

        const countText =
            isInitialLoading
                ? "…"
                : ui.search.trim()
                    ? `${filteredCount}/${state.accounts.length}`
                    : String(
                        state.accounts.length
                    );

        const headerActions = `
            <div class="saved-header-actions">
                ${
                    isRefreshing
                        ? `
                            <span
                                class="refreshing-indicator"
                                title="${escapeHtml(t("updatingQuota"))}"
                                aria-label="${escapeHtml(t("updatingQuota"))}"
                            >
                                <span class="loading-spin-icon">
                                    ${icon("refresh")}
                                </span>
                            </span>
                        `
                        : ""
                }

                <span
                    id="account-count"
                    class="count"
                    title="${escapeHtml(t("savedAccounts"))}"
                >
                    ${escapeHtml(countText)}
                </span>

                <button
                    type="button"
                    class="icon-btn compact saved-add-btn"
                    data-action="add"
                    title="${escapeHtml(t("addGoogleAccount"))}"
                    aria-label="${escapeHtml(t("addGoogleAccount"))}"
                    ${isBusy() || isInitialLoading ? "disabled" : ""}
                >
                    ${icon("plus")}
                </button>
            </div>
        `;

        return `
            <section class="section saved-section">
                ${
                    renderSectionHeader(
                        t("savedAccounts"),
                        "toggle-saved",
                        ui.savedCollapsed,
                        headerActions
                    )
                }

                ${
                    ui.savedCollapsed
                        ? ""
                        : `
                            <div class="saved-body">
                                <div class="saved-controls">
                                    ${
                                        !isInitialLoading && (state.accounts?.length || 0) > 0
                                            ? `
                                                <div class="saved-filter-row">
                                                    <div class="search-wrap">
                                                        <span
                                                            class="search-icon"
                                                            aria-hidden="true"
                                                        >
                                                            ${icon("search")}
                                                        </span>

                                                        <input
                                                            id="account-search"
                                                            class="search-input"
                                                            type="search"
                                                            value="${escapeHtml(ui.search)}"
                                                            placeholder="${escapeHtml(t("searchPlaceholder"))}"
                                                            autocomplete="off"
                                                            spellcheck="false"
                                                        >

                                                        <button
                                                            type="button"
                                                            class="search-clear-btn"
                                                            data-action="clear-search"
                                                            style="display: ${ui.search ? "inline-flex" : "none"};"
                                                            title="${escapeHtml(t("clearSearch") || "Clear search")}"
                                                            aria-label="${escapeHtml(t("clearSearch") || "Clear search")}"
                                                        >
                                                            ✕
                                                        </button>
                                                    </div>

                                                    <div class="sort-wrap">
                                                        <select
                                                            id="account-sort"
                                                            class="sort-select"
                                                            data-action="change-sort"
                                                            aria-label="${escapeHtml(t("sortBy"))}"
                                                            title="${escapeHtml(t("sortBy"))}"
                                                        >
                                                            <option value="recent" ${ui.sortBy === "recent" ? "selected" : ""}>${escapeHtml(t("sortRecent"))}</option>
                                                            <option value="quota" ${ui.sortBy === "quota" ? "selected" : ""}>${escapeHtml(t("sortQuota"))}</option>
                                                            <option value="name" ${ui.sortBy === "name" ? "selected" : ""}>${escapeHtml(t("sortName"))}</option>
                                                        </select>
                                                    </div>
                                                </div>

                                                ${(() => {
                                                    const groups = Array.from(new Set((state.accounts || []).map(a => a.group).filter(Boolean)));
                                                    if (groups.length === 0) return "";
                                                    return `
                                                        <div class="saved-group-filter-row">
                                                            <button type="button" class="group-filter-chip ${ui.groupFilter === "all" ? "active" : ""}" data-action="set-group-filter" data-group="all">All (${state.accounts.length})</button>
                                                            ${groups.map(g => {
                                                                const count = state.accounts.filter(a => a.group === g).length;
                                                                return `<button type="button" class="group-filter-chip ${ui.groupFilter === g ? "active" : ""}" data-action="set-group-filter" data-group="${escapeHtml(g)}">${escapeHtml(g)} (${count})</button>`;
                                                            }).join("")}
                                                        </div>
                                                    `;
                                                })()}
                                            `
                                            : ""
                                    }

                                    ${
                                        !isInitialLoading &&
                                        state.current &&
                                        !currentManagedAccount()
                                            ? `
                                                <button
                                                    type="button"
                                                    class="btn block"
                                                    data-action="save"
                                                    ${isBusy() ? "disabled" : ""}
                                                >
                                                    ${escapeHtml(t("saveCurrentAccount"))}
                                                </button>
                                            `
                                            : ""
                                    }
                                </div>

                                <div
                                    id="saved-account-list"
                                    class="account-list"
                                    tabindex="0"
                                >
                                    ${renderSavedList()}
                                </div>
                            </div>
                        `
                }
            </section>
        `;
    }
    function runtimeRow(
        symbol,
        name,
        detail,
        statusKind,
        status
    ) {
        return `
            <div class="runtime-row">
                <div
                    class="runtime-symbol"
                    aria-hidden="true"
                >
                    ${escapeHtml(symbol)}
                </div>

                <div class="runtime-copy">
                    <div class="runtime-name">
                        ${escapeHtml(name)}
                    </div>

                    <div class="runtime-detail">
                        ${escapeHtml(detail)}
                    </div>
                </div>

                <div
                    class="runtime-state ${escapeHtml(statusKind)}"
                >
                    <span class="status-dot"></span>
                    ${escapeHtml(status)}
                </div>
            </div>
        `;
    }
    function renderRuntimeTrigger() {
        if (
            state.preferences?.hideRuntime === true ||
            state.preferences?.showRuntime === false
        ) {
            return "";
        }

        const checking =
            Boolean(state.loading);

        const runtime =
            state.runtime || {};

        const extension =
            runtime.extension || {};

        const process =
            runtime.process || null;

        const health =
            runtime.health || null;

        const extensionHealthy =
            Boolean(extension.installed);

        const processHealthy =
            Boolean(process);

        const hubHealthy =
            Boolean(health?.reachable);

        const allHealthy =
            extensionHealthy &&
            processHealthy &&
            hubHealthy;

        const conn =
            state.connectionState ||
            (checking ? "connecting" : (allHealthy ? "connected" : "offline"));

        let summaryKind = "healthy";
        let summaryText = t("ready");

        if (conn === "connecting" || (checking && conn !== "connected")) {
            summaryKind = "connecting";
            summaryText = t("connecting");
        } else if (conn === "not_installed") {
            summaryKind = "warning";
            summaryText = t("antigravityNotInstalled");
        } else if (conn === "offline") {
            summaryKind = "warning";
            summaryText = t("antigravityOffline");
        } else if (conn === "disconnected") {
            summaryKind = "healthy";
            summaryText = t("ready");
        } else if (conn === "connected" || allHealthy) {
            summaryKind = "healthy";
            summaryText = t("ready");
        } else {
            summaryKind = "warning";
            summaryText = t("disconnected");
        }

        return `
            <div class="runtime-status-bar">
                <button
                    type="button"
                    class="runtime-status-pill ${escapeHtml(summaryKind)}"
                    data-action="open-runtime-modal"
                    title="${escapeHtml(t("antigravityStatus"))} · ${escapeHtml(summaryText)}"
                    aria-label="${escapeHtml(t("antigravityStatus"))}"
                >
                    <span class="status-dot"></span>
                    <span class="runtime-status-pill-label">Antigravity:</span>
                    <span class="runtime-status-pill-value">${escapeHtml(summaryText)}</span>
                </button>
                <button
                    type="button"
                    class="quota-matrix-trigger-btn"
                    data-action="open-quota-matrix"
                    title="${escapeHtml(t("quotaMatrixTitle"))}"
                    aria-label="${escapeHtml(t("quotaMatrixTitle"))}"
                >
                    ${icon("matrix", "quota-matrix-icon")}
                    <span>${escapeHtml(t("quotaMatrix"))}</span>
                </button>
            </div>
        `;
    }

    function startAddAccountFlow() {
        const method = state.preferences?.addAccountMethod || "ask";
        if (method === "local") {
            setOperation({ type: "save" });
            vscode.postMessage({ type: "saveCurrent" });
            render();
            return;
        }
        if (method === "oauth") {
            ui.addAccountStep = "tos";
            render();
            return;
        }
        ui.addAccountRememberDefault = false;
        ui.addAccountStep = "intro";
        render();
    }

    function renderAccountLimitDialog() {
        if (!ui.accountLimitConfirmOpen) {
            return "";
        }

        const count = (state.accounts || []).length;
        const desc = t("accountLimitDescription").replace("{count}", String(count));

        return `
            <div class="modal-backdrop" data-action="cancel-account-limit">
                <section
                    class="confirm-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="account-limit-dialog-title"
                    aria-describedby="account-limit-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div class="danger-symbol" aria-hidden="true">!</div>
                        <div>
                            <h2 id="account-limit-dialog-title">
                                ${escapeHtml(t("accountLimitQuestion"))}
                            </h2>
                            <p id="account-limit-dialog-description" class="confirm-dialog-description">
                                ${escapeHtml(desc)}
                            </p>
                        </div>
                    </header>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-account-limit"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>
                        <button
                            type="button"
                            class="btn primary-btn"
                            data-action="confirm-account-limit"
                        >
                            ${escapeHtml(t("continueAnyway"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }

    function renderRuntimeModal() {
        if (!ui.runtimeModalOpen) {
            return "";
        }

        const checking =
            Boolean(state.loading);

        const runtime =
            state.runtime || {};

        const extension =
            runtime.extension || {};

        const process =
            runtime.process || null;

        const health =
            runtime.health || null;

        const extensionHealthy =
            Boolean(extension.installed);

        const processHealthy =
            Boolean(process);

        const hubHealthy =
            Boolean(health?.reachable);

        const allHealthy =
            extensionHealthy &&
            processHealthy &&
            hubHealthy;

        const summaryKind =
            checking
                ? "checking"
                : (
                    allHealthy
                        ? "healthy"
                        : "warning"
                );

        const summaryText =
            checking
                ? t("checking")
                : (
                    allHealthy
                        ? t("ready")
                        : t("disconnected")
                );

        return `
            <div
                class="runtime-modal-backdrop"
                data-action="runtime-modal-backdrop"
            >
                <section
                    class="runtime-modal-panel"
                    role="dialog"
                    aria-modal="true"
                    aria-label="${escapeHtml(t("antigravityStatus"))}"
                >
                    <header class="runtime-modal-header">
                        <div class="runtime-modal-title">
                            <span class="status-dot ${escapeHtml(summaryKind)}"></span>
                            <h2>${escapeHtml(t("antigravityStatus"))}</h2>
                        </div>

                        <button
                            type="button"
                            class="icon-btn"
                            data-action="close-runtime-modal"
                            aria-label="${escapeHtml(t("cancel") || "Close")}"
                            title="${escapeHtml(t("cancel") || "Close")}"
                        >
                            ${icon("close")}
                        </button>
                    </header>

                    <div class="runtime-modal-body">
                        <div class="runtime-panel">
                            ${
                                runtimeRow(
                                    "G",
                                    t("googleExtension"),
                                    checking
                                        ? t("checkingExtension")
                                        : (
                                            extension.version
                                                ? `${t("version")} ${extension.version}`
                                                : t("officialExtension")
                                        ),
                                    checking
                                        ? "checking"
                                        : (
                                            extensionHealthy
                                                ? "healthy"
                                                : "error"
                                        ),
                                    checking
                                        ? t("checking")
                                        : (
                                            extensionHealthy
                                                ? t("connected")
                                                : t("disconnected")
                                        )
                                )
                            }

                            ${
                                runtimeRow(
                                    "A",
                                    t("agyBackend"),
                                    checking
                                        ? t("checkingBackend")
                                        : (
                                            runtime.agyVersion
                                                ? `${t("version")} ${runtime.agyVersion}`
                                                : t("localBackend")
                                        ),
                                    checking
                                        ? "checking"
                                        : (
                                            processHealthy
                                                ? "healthy"
                                                : "error"
                                        ),
                                    checking
                                        ? t("checking")
                                        : (
                                            processHealthy
                                                ? t("running")
                                                : t("stopped")
                                        )
                                )
                            }

                            ${
                                runtimeRow(
                                    "H",
                                    t("hub"),
                                    checking
                                        ? t("checkingHub")
                                        : (
                                            hubHealthy
                                                ? t("localHub")
                                                : t("hubConnection")
                                        ),
                                    checking
                                        ? "checking"
                                        : (
                                            hubHealthy
                                                ? "healthy"
                                                : "error"
                                        ),
                                    checking
                                        ? t("checking")
                                        : (
                                            hubHealthy
                                                ? t("connected")
                                                : t("disconnected")
                                        )
                                )
                            }
                        </div>

                        <div class="runtime-actions-panel">
                            <h3>${escapeHtml(t("processRecovery"))}</h3>
                            <div class="runtime-actions-row">
                                <button
                                    type="button"
                                    class="btn"
                                    data-action="reconnect-hub"
                                    ${checking ? "disabled" : ""}
                                >
                                    ${escapeHtml(t("reconnectHub"))}
                                </button>
                                <button
                                    type="button"
                                    class="btn danger-btn"
                                    data-action="restart-backend"
                                    ${checking ? "disabled" : ""}
                                >
                                    ${escapeHtml(t("restartBackend"))}
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        `;
    }

    function getEarliestResetTs(account, currentEmail, snapshots) {
        const norm = normalizeEmail(account.email);
        const usage = (norm === currentEmail && state.usage) ? state.usage : snapshots[norm];
        const buckets = getAllQuotaBuckets(usage);
        if (buckets.length === 0) return Infinity;
        let minTs = Infinity;
        for (const b of buckets) {
            if (b.resetTime && !b.disabled) {
                const ts = new Date(b.resetTime).getTime();
                if (Number.isFinite(ts) && ts > Date.now() && ts < minTs) {
                    minTs = ts;
                }
            }
        }
        return minTs;
    }

    function renderMatrixCardsHtml() {
        const accounts = state.accounts || [];
        const snapshots = state.usageSnapshots || {};
        const currentEmail = normalizeEmail(state.current?.email || "");

            const q = (ui.matrixSearch || "").trim().toLowerCase();
            let list = q
                ? accounts.filter(account => {
                    const haystack = [
                        account.label,
                        account.displayName,
                        account.email,
                        account.group,
                    ].filter(Boolean).join(" ").toLowerCase();
                    return haystack.includes(q);
                })
                : accounts.slice();

            const sortBy = ui.matrixSort || "quota";

            const sorted = list.sort((a, b) => {
                const aNorm = normalizeEmail(a.email);
                const bNorm = normalizeEmail(b.email);
                if (aNorm === currentEmail) return -1;
                if (bNorm === currentEmail) return 1;

                if (sortBy === "reset") {
                    const aReset = getEarliestResetTs(a, currentEmail, snapshots);
                    const bReset = getEarliestResetTs(b, currentEmail, snapshots);
                    if (aReset !== bReset) {
                        return aReset - bReset;
                    }
                } else if (sortBy === "quota") {
                    const aPct = getAccountQuotaPercent(a);
                    const bPct = getAccountQuotaPercent(b);
                    const aVal = typeof aPct === "number" ? aPct : -1;
                    const bVal = typeof bPct === "number" ? bPct : -1;
                    if (aVal !== bVal) {
                        return bVal - aVal;
                    }
                }

                return (a.label || a.displayName || a.email).localeCompare(b.label || b.displayName || b.email);
            });

            if (sorted.length === 0) {
                if (q) {
                    return `
                        <div class="search-empty-state">
                            <span>${escapeHtml(t("noMatchingAccounts"))}</span>
                            <button type="button" class="btn compact" data-action="clear-matrix-search">
                                ${escapeHtml(t("clearSearch") || "Clear search")}
                            </button>
                        </div>
                    `;
                }
                return `
                    <div class="matrix-empty secondary-text">
                        ${escapeHtml(t("noSaved"))}
                    </div>
                `;
            }

            return sorted.map(account => {
                const norm = normalizeEmail(account.email);
                const isActive = Boolean(currentEmail && norm === currentEmail);
                const usage = isActive ? (state.usage || snapshots[norm]) : snapshots[norm];

                const displayName = account.displayName || account.label || account.email;
                const localLabel = account.label || "";

                let fiveHourPct = null;
                let fiveHourReset = "";
                let weeklyPct = null;
                let weeklyReset = "";
                const extraModelQuotas = [];

                const rawGroups = Array.isArray(usage?.groups) ? usage.groups : [];
                const geminiGroups = rawGroups.filter(g => String(g?.displayName || "").toLowerCase().includes("gemini"));
                const isPrimaryGroup = (g) => {
                    if (geminiGroups.length > 0) {
                        return String(g?.displayName || "").toLowerCase().includes("gemini");
                    }
                    const name = String(g?.displayName || "").toLowerCase();
                    if (/claude|gpt/.test(name)) {
                        return false;
                    }
                    if (/model\s+quotas?/.test(name)) {
                        return true;
                    }
                    const gBuckets = Array.isArray(g?.buckets) ? g.buckets : [];
                    const has5h = gBuckets.some(b => {
                        const win = (b.window || b.description || "").toLowerCase();
                        return win === "5h" || win.includes("5 hour") || win.includes("5h");
                    });
                    const hasWeekly = gBuckets.some(b => {
                        const win = (b.window || b.description || "").toLowerCase();
                        return win === "weekly" || win.includes("week") || win.includes("7 day");
                    });
                    return has5h && hasWeekly;
                };

                const primaryGroups = rawGroups.filter(isPrimaryGroup);
                const extraGroups = primaryGroups.length > 0 ? rawGroups.filter(g => !isPrimaryGroup(g)) : [];
                const buckets = primaryGroups.length > 0
                    ? primaryGroups.flatMap(g => Array.isArray(g?.buckets) ? g.buckets : [])
                    : getAllQuotaBuckets(usage);

                for (const b of buckets) {
                    const id = (b.displayName || b.bucketId || "").toLowerCase();
                    const win = (b.window || b.description || "").toLowerCase();
                    const isImageGen = win === "image-generator" || id.includes("image generator") || id.includes("image-generator");
                    const is5h = !isImageGen && (win === "5h" || id.includes("5-hour") || id.includes("5h") || win.includes("5 hour") || win.includes("5h"));
                    const isWeekly = !isImageGen && (win === "weekly" || id.includes("week") || win.includes("week") || win.includes("7 day"));

                    if (typeof b.remainingFraction === "number" && !b.disabled) {
                        const effFrac = getEffectiveRemainingFraction(b);
                        const pct = typeof effFrac === "number" ? Math.max(0, Math.min(100, Math.round(effFrac * 100))) : null;
                        const resetStr = b.resetTime ? formatResetTime(b.resetTime) : "";

                        if (isImageGen) {
                            if (resetStr) {
                                extraModelQuotas.push({
                                    label: b.displayName || "Image Generator",
                                    pct: null,
                                    resetStr,
                                    hidePct: true,
                                });
                            }
                        } else if (is5h) {
                            if (fiveHourPct === null || (typeof pct === "number" && pct < fiveHourPct)) {
                                fiveHourPct = pct;
                                fiveHourReset = resetStr;
                            }
                        } else if (isWeekly) {
                            if (weeklyPct === null || (typeof pct === "number" && pct < weeklyPct)) {
                                weeklyPct = pct;
                                weeklyReset = resetStr;
                            }
                        } else if (fiveHourPct === null && !isWeekly) {
                            fiveHourPct = pct;
                            fiveHourReset = resetStr;
                        }
                    }
                }

                for (const eg of extraGroups) {
                    const gName = eg?.displayName || "";
                    const shortGroup = /claude|gpt/i.test(gName) ? "Claude" : gName;
                    const gBuckets = Array.isArray(eg?.buckets) ? eg.buckets : [];
                    for (const b of gBuckets) {
                        if (typeof b.remainingFraction === "number" && !b.disabled) {
                            const effFrac = getEffectiveRemainingFraction(b);
                            const pct = typeof effFrac === "number" ? Math.max(0, Math.min(100, Math.round(effFrac * 100))) : null;
                            const resetStr = b.resetTime ? formatResetTime(b.resetTime) : "";
                            const winRaw = (b.window || b.displayName || "").toLowerCase();
                            const winTag = /5h|5-hour|5 hour/.test(winRaw) ? "5h" : /week|7 day/.test(winRaw) ? "Weekly" : (b.displayName || "");
                            const label = shortGroup && winTag ? `${shortGroup} (${winTag})` : (shortGroup || b.displayName || b.bucketId || "Model");
                            extraModelQuotas.push({ label, pct, resetStr });
                        }
                    }
                }

                if (fiveHourPct === null) {
                    const fallbackPct = getAccountQuotaPercent(account);
                    if (typeof fallbackPct === "number") {
                        fiveHourPct = fallbackPct;
                    }
                }

                const toneClass = (pct) => {
                    if (typeof pct !== "number") return "tone-empty";
                    return pct <= 15 ? "tone-critical" : pct <= 35 ? "tone-warn" : "tone-healthy";
                };

                return `
                    <div class="matrix-card ${isActive ? "active-matrix-card" : ""}">
                        <!-- Tier 1: Header Row (Identity Left, Action Right) -->
                        <div class="matrix-card-header">
                            <div class="matrix-identity-group">
                                ${renderAvatar(
                                    displayName,
                                    account.email,
                                    account.profilePictureUrl || (isActive ? state.current?.profilePictureUrl : undefined),
                                    account.colorTag ? `matrix-avatar tag-${escapeHtml(account.colorTag)}` : "matrix-avatar"
                                )}
                                <div class="matrix-identity-text">
                                    <div class="matrix-name-row">
                                        <span class="matrix-account-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span>
                                        ${account.colorTag ? `<span class="color-tag-dot dot-${escapeHtml(account.colorTag)}"></span>` : ""}
                                    </div>
                                    <div class="matrix-email-row" title="${escapeHtml(account.email)}">${escapeHtml(account.email)}</div>
                                </div>
                            </div>

                            <div class="matrix-card-action">
                                ${isActive
                                    ? `<span class="matrix-connected-pill">✓ ${escapeHtml(t("connected"))}</span>`
                                    : `
                                        <button
                                            type="button"
                                            class="btn btn-primary compact matrix-switch-btn"
                                            data-action="switch"
                                            data-email="${escapeHtml(account.email)}"
                                            title="${escapeHtml(t("switch"))}"
                                        >
                                            ${escapeHtml(t("switchNow"))}
                                        </button>
                                    `
                                }
                            </div>
                        </div>

                        <!-- Tier 2: Badges Row -->
                        <div class="matrix-badges-row">
                            ${renderPlanBadge(isActive ? (state.current || account) : account)}
                            ${localLabel ? `<span class="account-label">${escapeHtml(localLabel)}</span>` : ""}
                            ${account.group ? `<span class="group-pill" title="Group: ${escapeHtml(account.group)}">${icon("tag", "pill-icon")}<span>${escapeHtml(account.group)}</span></span>` : ""}
                        </div>

                        <!-- Tier 3: Quota Grid (5h & Weekly Side by Side) -->
                        <div class="matrix-quota-grid">
                            <div class="matrix-quota-block">
                                <div class="matrix-quota-label-row">
                                    <span class="matrix-quota-dim">${escapeHtml(geminiGroups.length > 0 ? `Gemini ${t("fiveHourShort") || "5h"}:` : `${t("fiveHourShort") || "5h"}:`)}</span>
                                    <strong>${typeof fiveHourPct === "number" ? `${fiveHourPct}%` : "-"}</strong>
                                </div>
                                <div class="matrix-quota-track">
                                    <svg class="lp-bar-svg" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
                                        <rect class="lp-bar-rect ${toneClass(fiveHourPct)}" x="0" y="0" width="${typeof fiveHourPct === "number" ? fiveHourPct : 0}" height="4" />
                                    </svg>
                                </div>
                                ${fiveHourReset ? `<span class="matrix-reset-sub" title="${escapeHtml(fiveHourReset)}">${escapeHtml(fiveHourReset)}</span>` : ""}
                            </div>

                            <div class="matrix-quota-block">
                                <div class="matrix-quota-label-row">
                                    <span class="matrix-quota-dim">${escapeHtml(geminiGroups.length > 0 ? `Gemini ${t("weeklyShort") || "Weekly"}:` : `${t("weeklyShort") || "Weekly"}:`)}</span>
                                    <strong>${typeof weeklyPct === "number" ? `${weeklyPct}%` : "-"}</strong>
                                </div>
                                <div class="matrix-quota-track">
                                    <svg class="lp-bar-svg" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
                                        <rect class="lp-bar-rect ${toneClass(weeklyPct)}" x="0" y="0" width="${typeof weeklyPct === "number" ? weeklyPct : 0}" height="4" />
                                    </svg>
                                </div>
                                ${weeklyReset ? `<span class="matrix-reset-sub" title="${escapeHtml(weeklyReset)}">${escapeHtml(weeklyReset)}</span>` : ""}
                            </div>
                        </div>
                        ${extraModelQuotas.length > 0 ? `
                            <div class="matrix-extra-quotas">
                                ${extraModelQuotas.map(eq => `
                                    <div class="matrix-extra-quota-item" title="${escapeHtml(`${eq.label}${!eq.hidePct && typeof eq.pct === "number" ? `: ${eq.pct}%` : ""}${eq.resetStr ? ` (${eq.resetStr})` : ""}`)}">
                                        <span class="matrix-extra-quota-name">${escapeHtml(eq.label)}${eq.hidePct ? "" : ":"}</span>
                                        ${eq.hidePct ? "" : `<strong class="matrix-extra-quota-pct ${toneClass(eq.pct)}">${typeof eq.pct === "number" ? `${eq.pct}%` : "-"}</strong>`}
                                        ${eq.resetStr ? `<span class="matrix-extra-quota-reset">${escapeHtml(eq.resetStr)}</span>` : ""}
                                    </div>
                                `).join("")}
                            </div>
                        ` : ""}
                    </div>
                `;
            }).join("");
    }

    function renderMatrixHistoryHtml() {
        const accounts = state.accounts || [];
        const historyMap = state.quotaHistory || {};
        const today = new Date().toISOString().split("T")[0];
        const days = ui.matrixHistoryDays || 7;
        const defaultFrom = new Date(Date.now() - (days - 1) * 86400000).toISOString().split("T")[0];
        const fromDate = ui.matrixFromDate || defaultFrom;
        const toDate = ui.matrixToDate || today;

        const q = (ui.matrixSearch || "").trim().toLowerCase();
        const filteredAccounts = q
            ? accounts.filter(a =>
                  [a.label, a.displayName, a.email, a.group]
                      .filter(Boolean)
                      .join(" ")
                      .toLowerCase()
                      .includes(q),
              )
            : accounts;

        const accountRows = filteredAccounts.map(account => {
            const norm = normalizeEmail(account.email);
            const recs = (historyMap[norm] || [])
                .filter(r => r.date >= fromDate && r.date <= toDate)
                .sort((a, b) => a.date.localeCompare(b.date));
            const avg =
                recs.length > 0
                    ? Math.round(recs.reduce((s, r) => s + r.lowestRemainingPercent, 0) / recs.length)
                    : null;
            const min =
                recs.length > 0
                    ? Math.min(...recs.map(r => r.lowestRemainingPercent))
                    : null;
            const accountName = account.displayName || account.email.split("@")[0];
            const accountLabel = (account.label || "").trim();
            const showLabelBadge =
                Boolean(accountLabel) &&
                accountLabel.toLowerCase() !== accountName.toLowerCase();

            const sparkBars = recs
                .slice(-14)
                .map((r, idx) => {
                    const h = Math.max(2, Math.round((r.lowestRemainingPercent / 100) * 18));
                    const y = 20 - h;
                    const fill =
                        r.lowestRemainingPercent <= 15
                            ? "#ef4444"
                            : r.lowestRemainingPercent <= 35
                              ? "#f59e0b"
                              : "#10b981";
                    return `<rect x="${idx * 7}" y="${y}" width="5" height="${h}" rx="1" fill="${fill}"><title>${escapeHtml(r.date)}: ${r.lowestRemainingPercent}%</title></rect>`;
                })
                .join("");
            const svgWidth = Math.max(14, recs.slice(-14).length * 7);

            return {
                account,
                displayName: accountName,
                accountLabel: showLabelBadge ? accountLabel : "",
                recs,
                avg,
                min,
                sparkBars,
                svgWidth,
            };
        });

        const dailyRows = [];
        for (const item of accountRows) {
            for (const r of item.recs) {
                dailyRows.push({
                    date: r.date,
                    displayName: item.displayName,
                    accountLabel: item.accountLabel,
                    email: item.account.email,
                    pct: r.lowestRemainingPercent,
                });
            }
        }
        dailyRows.sort(
            (a, b) =>
                b.date.localeCompare(a.date) ||
                a.displayName.localeCompare(b.displayName) ||
                a.email.localeCompare(b.email),
        );

        return `
            <div class="matrix-history-wrap">
                <div class="matrix-history-controls">
                    <div class="matrix-sort-chips">
                        ${[7, 14, 30]
                            .map(
                                d => `
                            <button
                                type="button"
                                class="matrix-sort-chip ${!ui.matrixFromDate && !ui.matrixToDate && days === d ? "active" : ""}"
                                data-action="set-matrix-history-days"
                                data-days="${d}"
                            >${d}d</button>
                        `,
                            )
                            .join("")}
                    </div>
                    <div class="matrix-date-range">
                        <label class="matrix-date-label">
                            <span>From</span>
                            <input id="matrix-from-date" type="date" class="matrix-date-input" value="${escapeHtml(fromDate)}" />
                        </label>
                        <label class="matrix-date-label">
                            <span>To</span>
                            <input id="matrix-to-date" type="date" class="matrix-date-input" value="${escapeHtml(toDate)}" />
                        </label>
                    </div>
                </div>

                <div class="matrix-history-compare">
                    <div class="matrix-section-title">Account Comparison (${escapeHtml(fromDate)} → ${escapeHtml(toDate)})</div>
                    ${
                        accountRows.length === 0
                            ? `<div class="matrix-empty secondary-text">${escapeHtml(t("noMatchingAccounts"))}</div>`
                            : `
                        <table class="matrix-history-table">
                            <thead>
                                <tr>
                                    <th>Account</th>
                                    <th>Plan</th>
                                    <th>Avg</th>
                                    <th>Lowest</th>
                                    <th>Trend</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${accountRows
                                    .map(
                                        row => `
                                    <tr>
                                        <td>
                                            <div class="matrix-hist-acc-row">
                                                <span class="matrix-hist-acc">${escapeHtml(row.displayName)}</span>
                                                ${row.accountLabel ? `<span class="matrix-hist-label-pill">${escapeHtml(row.accountLabel)}</span>` : ""}
                                            </div>
                                            <div class="matrix-hist-email secondary-text">${escapeHtml(row.account.email)}</div>
                                        </td>
                                        <td>${renderPlanBadge(row.account) || '<span class="secondary-text">-</span>'}</td>
                                        <td><strong>${row.avg !== null ? `${row.avg}%` : "-"}</strong></td>
                                        <td><strong>${row.min !== null ? `${row.min}%` : "-"}</strong></td>
                                        <td>
                                            ${
                                                row.recs.length > 0
                                                    ? `<svg width="${row.svgWidth}" height="20" viewBox="0 0 ${row.svgWidth} 20" class="matrix-spark-svg">${row.sparkBars}</svg>`
                                                    : '<span class="secondary-text">No data</span>'
                                            }
                                        </td>
                                    </tr>
                                `,
                                    )
                                    .join("")}
                            </tbody>
                        </table>
                    `
                    }
                </div>

                <div class="matrix-history-daily">
                    <div class="matrix-section-title">Daily Snapshot Log (${dailyRows.length})</div>
                    ${
                        dailyRows.length === 0
                            ? `<div class="matrix-empty secondary-text">No usage history recorded in this date range yet.</div>`
                            : `
                        <table class="matrix-history-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Account</th>
                                    <th>Lowest Remaining</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${dailyRows
                                    .slice(0, 60)
                                    .map(
                                        r => `
                                    <tr>
                                        <td>${escapeHtml(r.date)}</td>
                                        <td>
                                            <div class="matrix-hist-acc-row">
                                                <span class="matrix-hist-acc">${escapeHtml(r.displayName)}</span>
                                                ${r.accountLabel ? `<span class="matrix-hist-label-pill">${escapeHtml(r.accountLabel)}</span>` : ""}
                                            </div>
                                            <div class="matrix-hist-email secondary-text">${escapeHtml(r.email)}</div>
                                        </td>
                                        <td><strong>${r.pct}%</strong></td>
                                    </tr>
                                `,
                                    )
                                    .join("")}
                            </tbody>
                        </table>
                    `
                    }
                </div>
            </div>
        `;
    }

    function renderMatrixModalBodyInner() {
        const accounts = state.accounts || [];
        const viewMode = ui.matrixViewMode === "history" ? "history" : "live";
        const bodyContentHtml = viewMode === "history" ? renderMatrixHistoryHtml() : renderMatrixCardsHtml();

        return `
            <div class="matrix-mode-tabs">
                <button
                    type="button"
                    class="matrix-sort-chip ${viewMode === "live" ? "active" : ""}"
                    data-action="set-matrix-mode"
                    data-mode="live"
                >Live Comparison</button>
                <button
                    type="button"
                    class="matrix-sort-chip ${viewMode === "history" ? "active" : ""}"
                    data-action="set-matrix-mode"
                    data-mode="history"
                >Usage History &amp; Dates</button>
            </div>

            ${accounts.length > 1 ? `
                <div class="matrix-filter-row">
                    <div class="search-input-wrapper">
                        <span class="search-input-icon">${icon("search")}</span>
                        <input
                            id="matrix-search"
                            class="accounts-search-input"
                            type="search"
                            value="${escapeHtml(ui.matrixSearch || "")}"
                            placeholder="${escapeHtml(t("searchAccountsPlaceholder"))}"
                            autocomplete="off"
                            spellcheck="false"
                        >
                        ${ui.matrixSearch ? `
                            <button
                                type="button"
                                class="search-clear-btn"
                                data-action="clear-matrix-search"
                                title="${escapeHtml(t("clearSearch") || "Clear search")}"
                                aria-label="${escapeHtml(t("clearSearch") || "Clear search")}"
                            >✕</button>
                        ` : ""}
                    </div>

                    ${viewMode === "live" ? `
                        <div class="matrix-sort-chips">
                            <span class="matrix-sort-label">${escapeHtml(t("sortBy") || "Sort:")}</span>
                            <button
                                type="button"
                                class="matrix-sort-chip ${(!ui.matrixSort || ui.matrixSort === "quota") ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="quota"
                            >
                                🟢 ${escapeHtml(t("highestQuota"))}
                            </button>
                            <button
                                type="button"
                                class="matrix-sort-chip ${ui.matrixSort === "reset" ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="reset"
                            >
                                ⏱ ${escapeHtml(t("earliestReset"))}
                            </button>
                            <button
                                type="button"
                                class="matrix-sort-chip ${ui.matrixSort === "name" ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="name"
                            >
                                🔤 ${escapeHtml(t("nameAZ"))}
                            </button>
                        </div>
                    ` : ""}
                </div>
            ` : ""}

            <div class="matrix-list" id="matrix-account-list">
                ${bodyContentHtml}
            </div>
        `;
    }

    function renderQuotaMatrixModal() {
        if (!ui.quotaMatrixOpen) {
            return "";
        }

        const accounts = state.accounts || [];

        return `
            <div class="matrix-modal-backdrop" data-action="close-quota-matrix">
                <section
                    class="matrix-modal-panel"
                    role="dialog"
                    aria-modal="true"
                    aria-label="${escapeHtml(t("quotaMatrixTitle"))}"
                >
                    <header class="matrix-modal-header">
                        <div class="matrix-modal-title-group">
                            <h2>${icon("matrix", "modal-header-icon")} ${escapeHtml(t("quotaMatrixTitle"))}</h2>
                            <span class="secondary-text">${escapeHtml(t("quotaMatrixSub"))}</span>
                        </div>
                        <button
                            type="button"
                            class="icon-btn"
                            data-action="close-quota-matrix"
                            aria-label="${escapeHtml(t("cancel") || "Close")}"
                            title="${escapeHtml(t("cancel") || "Close")}"
                        >
                            ${icon("close")}
                        </button>
                    </header>

                    <div class="matrix-modal-body" id="matrix-modal-body">
                        ${renderMatrixModalBodyInner()}
                    </div>

                    <footer class="matrix-modal-footer">
                        <span class="secondary-text">${accounts.length} ${escapeHtml(t("savedAccounts"))}</span>
                        <button
                            type="button"
                            class="btn"
                            data-action="close-quota-matrix"
                        >
                            ${escapeHtml(t("close") || "Close")}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }

    function renderSettings() {
        if (
            !ui.settingsOpen ||
            !ui.settingsDraft
        ) {
            return "";
        }

        const draft =
            ui.settingsDraft;

        return `
            <div
                class="settings-backdrop"
                data-action="settings-backdrop"
            >
                <section
                    class="settings-panel"
                    role="dialog"
                    aria-modal="true"
                    aria-label="${escapeHtml(t("settings"))}"
                >
                    <header class="settings-header">
                        <h2>
                            ${escapeHtml(t("settings"))}
                        </h2>

                        <button
                            type="button"
                            class="icon-btn"
                            data-action="cancel-settings"
                            aria-label="${escapeHtml(t("cancel"))}"
                            title="${escapeHtml(t("cancel"))}"
                        >
                            ×
                        </button>
                    </header>

                    <div class="settings-body">
                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("appearance"))}
                            </h3>

                            <label class="field">
                                <span>
                                    ${escapeHtml(t("theme"))}
                                </span>

                                <select
                                    data-setting="theme"
                                >
                                    <option
                                        value="vscode"
                                        ${draft.theme === "vscode" || draft.theme === "editor" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("followVsCode"))}
                                    </option>

                                    <option
                                        value="dark"
                                        ${draft.theme === "dark" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("dark"))}
                                    </option>

                                    <option
                                        value="light"
                                        ${draft.theme === "light" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("light"))}
                                    </option>

                                    <option
                                        value="system"
                                        ${draft.theme === "system" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("system"))}
                                    </option>
                                </select>
                            </label>

                            <label class="field">
                                <span>
                                    ${escapeHtml(t("language"))}
                                </span>

                                <select
                                    data-setting="language"
                                >
                                    <option
                                        value="auto"
                                        ${draft.language === "auto" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("automatic"))}
                                    </option>

                                    <option
                                        value="en"
                                        ${draft.language === "en" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("english"))}
                                    </option>

                                    <option
                                        value="id"
                                        ${draft.language === "id" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("indonesian"))}
                                    </option>
                                </select>
                            </label>
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("layout"))}
                            </h3>

                            ${
                                renderCheckbox(
                                    "hideRuntime",
                                    t("hideRuntime"),
                                    draft.hideRuntime === true || draft.showRuntime === false,
                                    t("hideRuntimeHint")
                                )
                            }

                            ${
                                renderCheckbox(
                                    "hideCurrent",
                                    t("hideCurrent"),
                                    draft.hideCurrent === true || draft.showCurrent === false,
                                    t("hideCurrentHint")
                                )
                            }

                            ${
                                renderCheckbox(
                                    "hideSaved",
                                    t("hideSaved"),
                                    draft.hideSaved === true || draft.showSaved === false,
                                    t("hideSavedHint")
                                )
                            }

                            ${
                                renderCheckbox(
                                    "showQuotaAnalytics",
                                    t("showQuotaAnalytics"),
                                    draft.showQuotaAnalytics === true,
                                    t("showQuotaAnalyticsHint")
                                )
                            }
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("quotaAndReminders"))}
                            </h3>

                            <label class="field">
                                <span>
                                    ${escapeHtml(t("autoRefreshQuota"))}
                                </span>

                                <select
                                    data-setting="autoRefreshIntervalMinutes"
                                >
                                    <option
                                        value="0"
                                        ${draft.autoRefreshIntervalMinutes === 0 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("autoRefreshOff"))}
                                    </option>
                                    <option
                                        value="1"
                                        ${draft.autoRefreshIntervalMinutes === 1 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("every1Minute"))}
                                    </option>
                                    <option
                                        value="5"
                                        ${draft.autoRefreshIntervalMinutes === 5 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("every5Minutes"))}
                                    </option>
                                    <option
                                        value="15"
                                        ${draft.autoRefreshIntervalMinutes === 15 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("every15Minutes"))}
                                    </option>
                                    <option
                                        value="30"
                                        ${draft.autoRefreshIntervalMinutes === 30 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("every30Minutes"))}
                                    </option>
                                    <option
                                        value="60"
                                        ${draft.autoRefreshIntervalMinutes === 60 ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("every1Hour"))}
                                    </option>
                                </select>
                            </label>

                            ${
                                renderCheckbox(
                                    "enableLowQuotaReminder",
                                    t("lowQuotaReminder"),
                                    draft.enableLowQuotaReminder,
                                    t("lowQuotaReminderHint")
                                )
                            }

                            ${
                                draft.enableLowQuotaReminder
                                    ? `
                                        <label class="field subfield">
                                            <span>
                                                ${escapeHtml(t("reminderThreshold"))}
                                            </span>

                                            <select
                                                data-setting="lowQuotaThresholdPercent"
                                            >
                                                <option
                                                    value="5"
                                                    ${draft.lowQuotaThresholdPercent === 5 ? "selected" : ""}
                                                >
                                                    5${escapeHtml(t("percentRemaining"))}
                                                </option>
                                                <option
                                                    value="10"
                                                    ${draft.lowQuotaThresholdPercent === 10 ? "selected" : ""}
                                                >
                                                    10${escapeHtml(t("percentRemaining"))}
                                                </option>
                                                <option
                                                    value="15"
                                                    ${draft.lowQuotaThresholdPercent === 15 ? "selected" : ""}
                                                >
                                                    15${escapeHtml(t("percentRemaining"))}
                                                </option>
                                                <option
                                                    value="20"
                                                    ${draft.lowQuotaThresholdPercent === 20 ? "selected" : ""}
                                                >
                                                    20${escapeHtml(t("percentRemaining"))}
                                                </option>
                                                <option
                                                    value="25"
                                                    ${draft.lowQuotaThresholdPercent === 25 ? "selected" : ""}
                                                >
                                                    25${escapeHtml(t("percentRemaining"))}
                                                </option>
                                                <option
                                                    value="30"
                                                    ${draft.lowQuotaThresholdPercent === 30 ? "selected" : ""}
                                                >
                                                    30${escapeHtml(t("percentRemaining"))}
                                                </option>
                                            </select>
                                        </label>
                                    `
                                    : ""
                            }

                            ${
                                renderCheckbox(
                                    "enableQuotaAudio",
                                    t("enableQuotaAudio"),
                                    draft.enableQuotaAudio !== false,
                                    t("enableQuotaAudioHint")
                                )
                            }
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("switchingAndAutomation"))}
                            </h3>

                            ${
                                renderCheckbox(
                                    "enableInstantSwitch",
                                    t("instantSwitch"),
                                    draft.enableInstantSwitch !== false,
                                    t("instantSwitchHint")
                                )
                            }

                            ${
                                renderCheckbox(
                                    "smartQuotaFallback",
                                    t("smartQuotaFallback"),
                                    draft.smartQuotaFallback !== false,
                                    t("smartQuotaFallbackHint")
                                )
                            }

                            ${
                                renderCheckbox(
                                    "autoRoundRobin",
                                    t("autoRoundRobin"),
                                    draft.autoRoundRobin === true,
                                    t("autoRoundRobinHint")
                                )
                            }

                            <label class="field">
                                <span>Quota Alert Scope</span>
                                <select data-setting="quotaAlertScope">
                                    <option value="all" ${(!draft.quotaAlertScope || draft.quotaAlertScope === "all") ? "selected" : ""}>All models (Gemini + Claude/GPT)</option>
                                    <option value="gemini" ${draft.quotaAlertScope === "gemini" ? "selected" : ""}>Gemini only (ignore Claude/GPT alerts)</option>
                                    <option value="claude-gpt" ${draft.quotaAlertScope === "claude-gpt" ? "selected" : ""}>Claude only</option>
                                </select>
                            </label>

                            <label class="field">
                                <span>Auto-Switch Trigger Bucket</span>
                                <select data-setting="autoSwitchTriggerBucket">
                                    <option value="any" ${(!draft.autoSwitchTriggerBucket || draft.autoSwitchTriggerBucket === "any") ? "selected" : ""}>Any primary quota</option>
                                    <option value="gemini-5h" ${draft.autoSwitchTriggerBucket === "gemini-5h" ? "selected" : ""}>Gemini 5-hour only</option>
                                    <option value="gemini-weekly" ${draft.autoSwitchTriggerBucket === "gemini-weekly" ? "selected" : ""}>Gemini Weekly only</option>
                                    <option value="claude-gpt" ${draft.autoSwitchTriggerBucket === "claude-gpt" ? "selected" : ""}>Claude only</option>
                                </select>
                            </label>

                            <label class="field">
                                <span>Auto-Switch Threshold</span>
                                <select data-setting="autoSwitchThresholdPercent">
                                    <option value="0" ${(!draft.autoSwitchThresholdPercent || draft.autoSwitchThresholdPercent === 0) ? "selected" : ""}>0% (Exhausted only)</option>
                                    <option value="5" ${draft.autoSwitchThresholdPercent === 5 ? "selected" : ""}>5% remaining</option>
                                    <option value="10" ${draft.autoSwitchThresholdPercent === 10 ? "selected" : ""}>10% remaining</option>
                                    <option value="15" ${draft.autoSwitchThresholdPercent === 15 ? "selected" : ""}>15% remaining</option>
                                    <option value="20" ${draft.autoSwitchThresholdPercent === 20 ? "selected" : ""}>20% remaining</option>
                                </select>
                            </label>

                            <label class="field">
                                <span>Group Rotation Priority</span>
                                <input
                                    type="text"
                                    class="settings-text-input"
                                    data-setting="autoSwitchGroupPriority"
                                    value="${escapeHtml(draft.autoSwitchGroupPriority || "")}"
                                    placeholder="e.g. Work, Personal"
                                />
                            </label>

                            <label class="field">
                                <span>Default Add Account Method</span>
                                <select data-setting="addAccountMethod">
                                    <option value="ask" ${(!draft.addAccountMethod || draft.addAccountMethod === "ask") ? "selected" : ""}>Ask every time (Show both options)</option>
                                    <option value="local" ${draft.addAccountMethod === "local" ? "selected" : ""}>Capture Active Session (Recommended · ToS-Safe)</option>
                                    <option value="oauth" ${draft.addAccountMethod === "oauth" ? "selected" : ""}>Direct Google Sign-In (OAuth · ToS Risk)</option>
                                </select>
                                <span class="field-hint secondary-text">
                                    Capture Active Session requires the official Google Antigravity IDE or Antigravity extension installed on this machine.
                                </span>
                            </label>
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("backupAndRestore"))}
                            </h3>
                            <p class="settings-desc">
                                ${escapeHtml(t("backupDesc"))}
                            </p>
                            <div class="settings-actions-row">
                                <button
                                    type="button"
                                    class="btn block"
                                    data-action="export-accounts"
                                >
                                    ${escapeHtml(t("exportAccounts"))}
                                </button>
                                <button
                                    type="button"
                                    class="btn block"
                                    data-action="import-accounts"
                                >
                                    ${escapeHtml(t("importAccounts"))}
                                </button>
                            </div>
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("vaultTitle"))}
                            </h3>
                            <p class="settings-desc">
                                ${escapeHtml(t("vaultInfo"))}
                            </p>
                            <div class="settings-actions-row">
                                <button
                                    type="button"
                                    class="btn block"
                                    data-action="clear-token-vault"
                                >
                                    ${icon("key")} ${escapeHtml(t("purgeVault"))}
                                </button>
                            </div>
                        </div>

                        <div class="settings-group">
                            <h3>
                                ${escapeHtml(t("advancedTitle"))}
                            </h3>

                            <label class="field">
                                <span>
                                    ${escapeHtml(t("proxyMode"))}
                                </span>

                                <select
                                    data-setting="proxyMode"
                                >
                                    <option
                                        value="system"
                                        ${draft.proxyMode === "system" || !draft.proxyMode ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("proxyModeSystem"))}
                                    </option>
                                    <option
                                        value="manual"
                                        ${draft.proxyMode === "manual" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("proxyModeManual"))}
                                    </option>
                                    <option
                                        value="direct"
                                        ${draft.proxyMode === "direct" ? "selected" : ""}
                                    >
                                        ${escapeHtml(t("proxyModeDirect"))}
                                    </option>
                                </select>
                            </label>

                            ${
                                draft.proxyMode === "manual"
                                    ? `
                                        <label class="field subfield">
                                            <span>
                                                ${escapeHtml(t("proxyUrl"))}
                                            </span>

                                            <input
                                                type="text"
                                                class="label-input"
                                                data-setting="proxyUrl"
                                                value="${escapeHtml(draft.proxyUrl || "")}"
                                                placeholder="${escapeHtml(t("proxyUrlPlaceholder"))}"
                                            />
                                        </label>
                                    `
                                    : ""
                            }

                            ${
                                draft.proxyMode !== "direct"
                                    ? renderCheckbox(
                                        "proxyStrictSSL",
                                        t("proxyStrictSSL"),
                                        draft.proxyStrictSSL !== false,
                                        t("proxyStrictSSLHint")
                                    )
                                    : ""
                            }
                        </div>

                        <div class="settings-group about-group">
                            <h3>
                                ${escapeHtml(t("about"))}
                            </h3>

                            ${state.meta?.iconUri ? `
                            <div style="text-align: center; margin: 8px 0 16px 0;">
                                <img src="${escapeHtml(state.meta.iconUri)}" width="64" height="64" style="border-radius: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.35); vertical-align: middle;" alt="Logo" />
                            </div>` : ""}

                            <div class="about-row">
                                <span>
                                    Antigravity Account Switcher
                                </span>

                                <span>
                                    v${escapeHtml(state.meta?.version || "1.0.1")}
                                </span>
                            </div>

                            <div class="about-row">
                                <span>
                                    ${escapeHtml(t("developer"))}
                                </span>

                                <strong>
                                    ${escapeHtml(state.meta?.developer || "Boy Gilang Ramadhan (BoyGR)")}
                                </strong>
                            </div>

                            <div class="about-row">
                                <span>
                                    ${escapeHtml(t("website"))}
                                </span>

                                <a
                                    href="${escapeHtml(state.meta?.website || "https://boygr.com")}"
                                    data-external-url="${escapeHtml(state.meta?.website || "https://boygr.com")}"
                                >
                                    boygr.com
                                </a>
                            </div>
                        </div>

                        <div class="settings-note">
                            ${escapeHtml(t("settingsHint"))}
                        </div>
                    </div>

                    <footer class="settings-footer">
                        <button
                            type="button"
                            class="btn btn-reset"
                            data-action="reset-settings"
                            title="${escapeHtml(t("resetToDefault"))}"
                        >
                            ${escapeHtml(t("resetToDefault"))}
                        </button>

                        <div class="settings-footer-actions">
                            <button
                                type="button"
                                class="btn"
                                data-action="cancel-settings"
                            >
                                ${escapeHtml(t("cancel"))}
                            </button>

                            <button
                                type="button"
                                class="btn primary"
                                data-action="save-settings"
                                ${isBusy() ? "disabled" : ""}
                            >
                                ${escapeHtml(t("save"))}
                            </button>
                        </div>
                    </footer>
                </section>
            </div>
        `;
    }

    function renderCheckbox(
        key,
        label,
        checked,
        hint
    ) {
        return `
            <div class="check-setting-wrap">
                <label class="check-row">
                    <input
                        type="checkbox"
                        data-setting="${escapeHtml(key)}"
                        ${checked ? "checked" : ""}
                    >

                    <span class="check-label-text">
                        ${escapeHtml(label)}
                    </span>
                </label>
                ${hint ? `<div class="field-hint">${escapeHtml(hint)}</div>` : ""}
            </div>
        `;
    }

    function renderFooter() {
        const meta =
            state.meta || {};

        const developer =
            meta.developer ||
            "Boy Gilang Ramadhan (BoyGR)";

        const website =
            meta.website ||
            "https://boygr.com";

        const version =
            meta.version ||
            "0.5.1";

        return `
            <footer class="developer-footer">
                <div class="developer-footer-copy">
                    <span class="footer-prefix">${escapeHtml(t("developedBy"))}</span>
                    <a
                        href="${escapeHtml(website)}"
                        data-external-url="${escapeHtml(website)}"
                        title="${escapeHtml(website)}"
                        class="developer-link"
                    >
                        ${escapeHtml(developer)}
                    </a>
                </div>

                <span class="footer-version">
                    v${escapeHtml(version)}
                </span>
            </footer>
        `;
    }
    function renderRemoveDialog() {
        const account =
            ui.removeCandidate;

        if (!account) {
            return "";
        }

        const currentEmail = normalizeEmail(state.current?.email);
        const isActive = Boolean(currentEmail && normalizeEmail(account.email) === currentEmail);
        const isVaulted = Boolean(state.vaultedEmails?.includes(normalizeEmail(account.email)));
        const revokeChecked = ui.removeRevokeToken !== false;

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-remove"
            >
                <section
                    class="confirm-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="remove-dialog-title"
                    aria-describedby="remove-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="danger-symbol"
                            aria-hidden="true"
                        >
                            !
                        </div>

                        <div>
                            <h2 id="remove-dialog-title">
                                ${escapeHtml(isActive ? "Sign out & remove account?" : t("removeSavedQuestion"))}
                            </h2>

                            <div class="confirm-account-name">
                                ${escapeHtml(accountTitle(account))}
                            </div>

                            <div class="confirm-account-email">
                                ${escapeHtml(account.email)}
                            </div>
                        </div>
                    </header>

                    <p
                        id="remove-dialog-description"
                        class="confirm-description"
                    >
                        ${escapeHtml(
                            isActive
                                ? "This will sign out from your active Antigravity session, clear and revoke its saved Token Vault credentials, and remove all local metadata."
                                : "Removes this account's local metadata, cached quota history, workspace bindings, and stored Token Vault credentials."
                        )}
                    </p>

                    ${
                        isVaulted || isActive
                            ? `
                                <label class="remove-revoke-toggle">
                                    <input
                                        type="checkbox"
                                        data-action="toggle-remove-revoke"
                                        ${revokeChecked ? "checked" : ""}
                                    />
                                    <span>Also revoke saved OAuth token (Sign out from Google OAuth)</span>
                                </label>
                            `
                            : ""
                    }

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-remove"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn destructive"
                            data-action="confirm-remove"
                        >
                            ${escapeHtml(isActive ? "Sign Out & Remove" : t("remove"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function renderClearVaultDialog() {
        if (!ui.clearVaultConfirmOpen) {
            return "";
        }

        const vaultedCount = (state.vaultedEmails || []).length;

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-clear-vault"
            >
                <section
                    class="confirm-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="clear-vault-dialog-title"
                    aria-describedby="clear-vault-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="danger-symbol"
                            aria-hidden="true"
                        >
                            !
                        </div>

                        <div>
                            <h2 id="clear-vault-dialog-title">
                                ${escapeHtml(t("clearVaultQuestion"))}
                            </h2>

                            <div class="confirm-account-name" style="color: var(--ag-warning, #f59e0b);">
                                ${vaultedCount > 0 ? `${vaultedCount} cached account credential(s)` : "Encrypted Token Storage"}
                            </div>
                        </div>
                    </header>

                    <p
                        id="clear-vault-dialog-description"
                        class="confirm-description"
                    >
                        ${escapeHtml(t("clearVaultExplanation"))}
                    </p>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-clear-vault"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn destructive"
                            data-action="confirm-clear-vault"
                        >
                            ${escapeHtml(t("clearVaultBtn") !== "clearVaultBtn" ? t("clearVaultBtn") : "Clear Vault")}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function renderAddAccountDialog() {
        if (!ui.addAccountStep) {
            return "";
        }

        const currentEmail = state.current?.email || "";

        if (ui.addAccountStep === "tos") {
            return `
                <div
                    class="dialog-backdrop"
                    data-action="cancel-add-account"
                >
                    <section
                        class="confirm-dialog"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="add-account-tos-title"
                        aria-describedby="add-account-tos-description"
                    >
                        <header class="confirm-dialog-header">
                            <div
                                class="danger-symbol"
                                aria-hidden="true"
                            >
                                !
                            </div>

                            <div>
                                <h2 id="add-account-tos-title">
                                    Direct Google Sign-In Notice
                                </h2>

                                <div class="confirm-account-name" style="color: var(--ag-warning, #f59e0b);">
                                    Terms of Service (ToS) Risk
                                </div>
                            </div>
                        </header>

                        <p
                            id="add-account-tos-description"
                            class="confirm-description"
                        >
                            Some users have reported that signing in through third-party Google OAuth flows can trigger Google Antigravity Terms of Service (ToS) flags on their accounts. For a safer approach, sign in directly via the official Antigravity IDE/extension and let this extension detect your local session instead.
                        </p>

                        <footer class="confirm-dialog-actions">
                            <button
                                type="button"
                                class="btn"
                                data-action="cancel-add-account"
                            >
                                ${escapeHtml(t("cancel"))}
                            </button>

                            <button
                                type="button"
                                class="btn destructive"
                                data-action="confirm-add-account"
                            >
                                Continue Anyway
                            </button>
                        </footer>
                    </section>
                </div>
            `;
        }

        const rememberChecked = ui.addAccountRememberDefault === true;

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-add-account"
            >
                <section
                    class="confirm-dialog switch-dialog add-account-modal"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="add-account-dialog-title"
                    aria-describedby="add-account-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="switch-symbol"
                            aria-hidden="true"
                        >
                            ${icon("plus")}
                        </div>

                        <div>
                            <h2 id="add-account-dialog-title">
                                Add Antigravity Account
                            </h2>

                            <div class="confirm-account-name">
                                ${currentEmail ? `Active: ${escapeHtml(currentEmail)}` : "Choose how you want to add an account"}
                            </div>
                        </div>
                    </header>

                    <div id="add-account-dialog-description" class="add-method-cards">
                        <button
                            type="button"
                            class="add-method-card recommended"
                            data-action="capture-local-session"
                        >
                            <div class="add-method-head">
                                <span class="add-method-title">Capture Active Session</span>
                                <span class="add-method-badge recommended">Recommended</span>
                            </div>
                            <p class="add-method-desc">
                                Saves your currently active session from the official <strong>Google Antigravity IDE</strong> or <strong>Antigravity extension</strong> locally (ToS-safe, no third-party OAuth). To add another account, sign out and sign into it in Antigravity first, then capture it here.
                            </p>
                        </button>

                        <button
                            type="button"
                            class="add-method-card"
                            data-action="next-add-account-tos"
                        >
                            <div class="add-method-head">
                                <span class="add-method-title">Direct Google Sign-In</span>
                                <span class="add-method-badge warn">OAuth</span>
                            </div>
                            <p class="add-method-desc">
                                Opens Google OAuth in your browser to sign in directly. Shows a Terms of Service (ToS) notice before proceeding.
                            </p>
                        </button>
                    </div>

                    <label class="remove-revoke-toggle add-remember-toggle">
                        <input
                            type="checkbox"
                            data-action="toggle-add-remember"
                            ${rememberChecked ? "checked" : ""}
                        />
                        <span>Set selected method as default for next time</span>
                    </label>

                    <div class="add-settings-note">
                        You can change the default sign-in method anytime in <strong>Settings (⚙)</strong>.
                    </div>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-add-account"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function renderSignOutDialog() {
        if (!ui.signoutConfirmOpen) {
            return "";
        }

        const currentEmail = state.current?.email || "";

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-signout"
            >
                <section
                    class="confirm-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="signout-dialog-title"
                    aria-describedby="signout-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="danger-symbol"
                            aria-hidden="true"
                        >
                            !
                        </div>

                        <div>
                            <h2 id="signout-dialog-title">
                                Sign Out?
                            </h2>

                            ${currentEmail ? `<div class="confirm-account-email">${escapeHtml(currentEmail)}</div>` : ""}
                        </div>
                    </header>

                    <p
                        id="signout-dialog-description"
                        class="confirm-description"
                    >
                        Sign out from the active Antigravity Google session? This calls Antigravity's AuthLogout backend and you may need to sign in again afterward.
                    </p>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-signout"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn destructive"
                            data-action="confirm-signout"
                        >
                            ${escapeHtml(t("signout"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function renderReauthDialog() {
        if (!ui.reauthConfirmOpen) {
            return "";
        }

        const currentEmail = state.current?.email || "";

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-reauth"
            >
                <section
                    class="confirm-dialog switch-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="reauth-dialog-title"
                    aria-describedby="reauth-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="switch-symbol"
                            aria-hidden="true"
                        >
                            ${icon("refresh")}
                        </div>

                        <div>
                            <h2 id="reauth-dialog-title">
                                Re-authenticate Account?
                            </h2>

                            ${currentEmail ? `<div class="confirm-account-email">${escapeHtml(currentEmail)}</div>` : ""}
                        </div>
                    </header>

                    <p
                        id="reauth-dialog-description"
                        class="confirm-description"
                    >
                        Re-authenticate the active Antigravity Google session using Antigravity's own Login backend? Your browser or Google account chooser may open.
                    </p>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-reauth"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn primary-btn"
                            data-action="confirm-reauth"
                        >
                            Start Re-auth
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function renderModelInfoPopover() {
        const data = ui.modelInfoPopover;
        if (!data || !Array.isArray(data.models) || data.models.length === 0) {
            return "";
        }

        const rowsHtml = data.models.map(m => {
            const eff = getEffectiveRemainingFraction(m);
            const pctText = formatPercent(eff);
            const pctNum = typeof eff === "number" ? Math.round(eff * 100) : null;
            const toneClass =
                pctNum === null
                    ? "tone-muted"
                    : pctNum <= 15
                        ? "tone-critical"
                        : pctNum <= 35
                            ? "tone-warn"
                            : "tone-healthy";
            const resetStr = m.resetTime ? formatResetTime(m.resetTime) : "";
            return `
                <div class="model-quota-row">
                    <div class="model-quota-name" title="${escapeHtml(m.label)}">
                        ${escapeHtml(m.label)}
                    </div>
                    <div class="model-quota-meta">
                        <span class="model-quota-pct ${toneClass}">${escapeHtml(pctText)}</span>
                        ${resetStr ? `<span class="model-quota-reset">${escapeHtml(resetStr)}</span>` : ""}
                    </div>
                </div>
            `;
        }).join("");

        return `
            <div
                class="dialog-backdrop"
                data-action="close-model-info"
            >
                <section
                    class="confirm-dialog model-info-popover"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="model-info-title"
                >
                    <header class="model-info-header">
                        <div class="model-info-title-wrap">
                            ${icon("info", "model-info-header-icon")}
                            <h2 id="model-info-title">${escapeHtml(data.title)} Models</h2>
                            <span class="model-info-count">${data.models.length}</span>
                        </div>
                        <button
                            type="button"
                            class="icon-btn compact"
                            data-action="close-model-info"
                            aria-label="${escapeHtml(t("cancel") || "Close")}"
                            title="${escapeHtml(t("cancel") || "Close")}"
                        >
                            ${icon("close")}
                        </button>
                    </header>

                    <div class="model-info-list">
                        ${rowsHtml}
                    </div>
                </section>
            </div>
        `;
    }

    function renderSwitchDialog() {
        const account =
            ui.switchCandidate;

        if (!account) {
            return "";
        }

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-switch"
            >
                <section
                    class="confirm-dialog switch-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="switch-dialog-title"
                    aria-describedby="switch-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="switch-symbol"
                            aria-hidden="true"
                        >
                            ⇄
                        </div>

                        <div>
                            <h2 id="switch-dialog-title">
                                ${escapeHtml(t("switchAccountQuestion"))}
                            </h2>

                            <div class="confirm-account-name">
                                ${escapeHtml(accountTitle(account))}
                            </div>

                            <div class="confirm-account-email">
                                ${escapeHtml(account.email)}
                            </div>
                        </div>
                    </header>

                    <p
                        id="switch-dialog-description"
                        class="confirm-description"
                    >
                        ${escapeHtml(t("switchAccountExplanation"))}
                    </p>

                    <footer class="confirm-dialog-actions">
                        <button
                            type="button"
                            class="btn"
                            data-action="cancel-switch"
                        >
                            ${escapeHtml(t("cancel"))}
                        </button>

                        <button
                            type="button"
                            class="btn primary-btn"
                            data-action="confirm-switch"
                        >
                            ${escapeHtml(t("confirmSwitch"))}
                        </button>
                    </footer>
                </section>
            </div>
        `;
    }
    function resolveChoicePrompt(choiceId) {
        const current = ui.choicePrompt;
        if (!current) {
            return;
        }
        ui.choicePrompt = null;
        render();
        vscode.postMessage({
            type: "choiceResult",
            requestId: current.requestId,
            choiceId,
        });
    }

    function renderChoiceDialog() {
        const prompt = ui.choicePrompt;
        if (!prompt) {
            return "";
        }

        const actionsHtml = (prompt.actions || [])
            .map(action => `
                <button
                    type="button"
                    class="btn ${action.primary ? "primary-btn" : ""}"
                    data-action="pick-choice"
                    data-choice-id="${escapeHtml(action.id)}"
                >
                    ${escapeHtml(action.label)}
                </button>
            `)
            .join("");

        return `
            <div
                class="dialog-backdrop"
                data-action="cancel-choice"
            >
                <section
                    class="confirm-dialog choice-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="choice-dialog-title"
                    aria-describedby="choice-dialog-description"
                >
                    <header class="confirm-dialog-header">
                        <div
                            class="switch-symbol"
                            aria-hidden="true"
                        >
                            i
                        </div>

                        <div>
                            <h2 id="choice-dialog-title">
                                ${escapeHtml(prompt.title)}
                            </h2>

                            ${
                                prompt.subject
                                    ? `
                                        <div class="confirm-account-email">
                                            ${escapeHtml(prompt.subject)}
                                        </div>
                                    `
                                    : ""
                            }
                        </div>
                    </header>

                    <p
                        id="choice-dialog-description"
                        class="confirm-description"
                    >
                        ${escapeHtml(prompt.message)}
                    </p>

                    ${
                        prompt.hint
                            ? `
                                <p class="confirm-description choice-dialog-hint">
                                    ${escapeHtml(prompt.hint)}
                                </p>
                            `
                            : ""
                    }

                    <footer class="confirm-dialog-actions choice-dialog-actions">
                        ${actionsHtml}
                    </footer>
                </section>
            </div>
        `;
    }

    function renderPlanChangeNotice(account) {
        if (!account?.planChangedFrom || !account?.planChangedTo) {
            return "";
        }
        const strip = v => String(v).replace(/^Google AI\s+/i, "");
        const fullMsg = t("planUpdatedHint")
            .replace("{from}", account.planChangedFrom)
            .replace("{to}", account.planChangedTo);
        const shortMsg = `${strip(account.planChangedFrom)} → ${strip(account.planChangedTo)}`;
        return `
            <div class="plan-change-notice" role="status" title="${escapeHtml(fullMsg)}">
                <span class="plan-change-text">${escapeHtml(shortMsg)}</span>
                <button
                    type="button"
                    class="plan-change-dismiss"
                    data-action="dismiss-plan-notice"
                    data-email="${escapeHtml(account.email)}"
                    title="${escapeHtml(t("dismiss") || "Dismiss")}"
                    aria-label="${escapeHtml(t("dismiss") || "Dismiss")}"
                >×</button>
            </div>
        `;
    }

    function renderLinearTopBar() {
        const checking = Boolean(state.loading);
        const runtime = state.runtime || {};
        const extensionHealthy = Boolean(runtime.extension?.installed);
        const processHealthy = Boolean(runtime.process);
        const hubHealthy = Boolean(runtime.health?.reachable);
        const allHealthy = extensionHealthy && processHealthy && hubHealthy;
        const conn = state.connectionState || (checking ? "connecting" : (allHealthy ? "connected" : "offline"));

        let summaryKind = "healthy";
        let summaryText = t("ready");
        if (conn === "connecting" || (checking && conn !== "connected")) {
            summaryKind = "connecting";
            summaryText = t("connecting");
        } else if (conn === "not_installed") {
            summaryKind = "warning";
            summaryText = t("antigravityNotInstalled");
        } else if (conn === "offline") {
            summaryKind = "warning";
            summaryText = t("antigravityOffline");
        } else if (conn !== "disconnected" && conn !== "connected" && !allHealthy) {
            summaryKind = "warning";
            summaryText = t("disconnected");
        }

        const totalAccounts = (state.accounts || []).length;
        const tab = ui.activeTab || "overview";

        return `
            <div class="lp-topbar">
                <button
                    type="button"
                    class="lp-status-btn ${escapeHtml(summaryKind)}"
                    data-action="open-runtime-modal"
                    title="${escapeHtml(t("antigravityStatus"))} · ${escapeHtml(summaryText)}"
                >
                    <span class="lp-status-dot"></span>
                    <span class="lp-status-name">Antigravity</span>
                    <span class="lp-status-sep">·</span>
                    <span class="lp-status-val">${escapeHtml(summaryText)}</span>
                </button>
                <div class="lp-topbar-actions">
                    <button
                        type="button"
                        class="lp-ghost-btn"
                        data-action="add"
                        ${isBusy() ? "disabled" : ""}
                        title="${escapeHtml(t("addAccount"))}"
                    >
                        ${icon("plus", "lp-btn-icon")}
                        <span>Add</span>
                    </button>
                </div>
            </div>

            <nav class="lp-tabs" role="tablist" aria-label="Dashboard sections">
                <button
                    type="button"
                    role="tab"
                    aria-selected="${tab === "overview" ? "true" : "false"}"
                    class="lp-tab ${tab === "overview" ? "active" : ""}"
                    data-action="set-tab"
                    data-tab="overview"
                >
                    Overview
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected="${tab === "accounts" ? "true" : "false"}"
                    class="lp-tab ${tab === "accounts" ? "active" : ""}"
                    data-action="set-tab"
                    data-tab="accounts"
                >
                    Accounts${totalAccounts > 0 ? ` (${totalAccounts})` : ""}
                </button>
            </nav>
        `;
    }

    function renderLinearProgressRow(label, bucket) {
        if (!bucket) {
            return "";
        }
        const eff = getEffectiveRemainingFraction(bucket);
        const pct = typeof eff === "number" ? Math.max(0, Math.min(100, eff * 100)) : null;
        const pctDisplay = formatPercent(eff);
        const tone = pct === null ? "tone-empty" : pct <= 15 ? "tone-critical" : pct <= 35 ? "tone-warn" : "tone-healthy";
        const resetText = formatResetTime(bucket.resetTime);
        const burnRate = bucket.bucketId ? state.burnRates?.[bucket.bucketId] : undefined;

        return `
            <div class="lp-meter-row">
                <div class="lp-meter-top">
                    <span class="lp-meter-label">
                        ${escapeHtml(label)}${resetText ? ` <span class="lp-meter-reset" data-reset-at="${escapeHtml(bucket.resetTime || "")}" data-reset-prefix="· ">· ${escapeHtml(resetText)}</span>` : ""}
                    </span>
                    <span
                        class="lp-meter-pct ${tone}"
                        ${bucket.resetTime ? `data-reset-time="${escapeHtml(bucket.resetTime)}"` : ""}
                        ${typeof bucket.remainingFraction === "number" ? `data-initial-percent="${escapeHtml(pctDisplay)}"` : ""}
                    >
                        ${escapeHtml(pctDisplay)}
                    </span>
                </div>
                <div class="lp-bar-track">
                    <svg class="lp-bar-svg" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true">
                        <rect class="lp-bar-rect ${tone}" x="0" y="0" width="${pct !== null ? pct.toFixed(1) : 0}" height="5" />
                    </svg>
                </div>
                ${burnRate?.label ? `<div class="lp-burn-rate">${escapeHtml(burnRate.label)}</div>` : ""}
            </div>
        `;
    }

    function renderLinearFamilyBlock(title, group, models, familyKey) {
        if (!group) {
            return "";
        }
        const weekly = snapshotBucket(group, "weekly");
        const fiveHour = snapshotBucket(group, "5h");
        const extraBuckets = (Array.isArray(group.buckets) ? group.buckets : []).filter(b => {
            if (!b || b.disabled) return false;
            const w = String(b.window || "").toLowerCase();
            return w !== "weekly" && w !== "5h";
        });
        const isExpanded = Boolean(ui.expandedFamilies?.[familyKey]);
        const hasModels = Array.isArray(models) && models.length > 0;

        const extraHtml = extraBuckets.map(b => {
            const rawWin = String(b.window || "").toLowerCase();
            const isImageGen = rawWin === "image-generator" || String(b.bucketId || "").toLowerCase().includes("image-generator");
            const resetText = formatResetTime(b.resetTime);
            if (isImageGen) {
                const isKnownAvailable = b.remainingFraction === 1;
                return `
                    <div class="lp-inline-stat" title="${escapeHtml(b.description || "")}">
                        <span class="lp-meter-label">${escapeHtml(b.displayName || "Image Generator")}</span>
                        ${
                            resetText
                                ? `<span class="lp-inline-val tone-warn" data-reset-at="${escapeHtml(b.resetTime || "")}" data-reset-prefix="" data-reset-done-text="Available">${escapeHtml(resetText)}</span>`
                                : `<span class="lp-inline-val is-available">Available</span>`
                        }
                    </div>
                `;
            }
            return renderLinearProgressRow(b.displayName || rawWin || "Limit", b);
        }).join("");

        const drawerHtml = (hasModels && isExpanded)
            ? `
                <div class="lp-model-drawer">
                    ${models.map(m => {
                        const eff = getEffectiveRemainingFraction(m);
                        const pctNum = typeof eff === "number" ? Math.round(eff * 100) : null;
                        const tone = pctNum === null ? "tone-empty" : pctNum <= 15 ? "tone-critical" : pctNum <= 35 ? "tone-warn" : "tone-healthy";
                        return `
                            <div class="lp-model-line">
                                <span class="lp-model-line-name" title="${escapeHtml(m.label)}">${escapeHtml(m.label)}</span>
                                <span class="lp-model-line-pct ${tone}">${escapeHtml(formatPercent(eff))}</span>
                            </div>
                        `;
                    }).join("")}
                </div>
            `
            : "";

        return `
            <div class="lp-family-block">
                <div class="lp-family-head">
                    <span class="lp-family-title">${escapeHtml(title)}</span>
                    ${
                        hasModels
                            ? `
                                <button
                                    type="button"
                                    class="lp-models-toggle ${isExpanded ? "open" : ""}"
                                    data-action="toggle-family-models"
                                    data-family="${escapeHtml(familyKey)}"
                                >
                                    <span>${models.length} models</span>
                                    ${icon(isExpanded ? "chevronDown" : "chevronRight", "lp-chev-icon")}
                                </button>
                            `
                            : ""
                    }
                </div>
                <div class="lp-family-meters">
                    ${renderLinearProgressRow(t("weeklyShort") || "Weekly", weekly)}
                    ${renderLinearProgressRow(t("fiveHourShort") || "5h", fiveHour)}
                    ${extraHtml}
                </div>
                ${drawerHtml}
            </div>
        `;
    }

    function renderLinearOverview() {
        const checking = Boolean(state.loading);
        if (!ui.initialProbeDone || (!state.current && checking)) {
            return `
                <div class="lp-section lp-empty-state lp-checking-state">
                    <div class="lp-empty-title">${escapeHtml(t("checking"))}</div>
                    <p class="lp-empty-desc">Reading Antigravity session...</p>
                </div>
            `;
        }
        if (!state.current) {
            const isOffline = state.connectionState === "offline";
            const savedCount = (state.accounts || []).length;
            const friendlyError = formatFriendlyUiError(state.error);
            const emptyTitle = isOffline ? t("antigravityOffline") : t("noAccountConnected");
            const emptyDesc = isOffline
                ? t("antigravityOfflineHint")
                : friendlyError ||
                  (savedCount > 0
                      ? t("signInHintWithSaved").replace("{count}", String(savedCount))
                      : t("signInHint"));

            return `
                <div class="lp-section lp-empty-state">
                    <div class="lp-empty-title">${escapeHtml(emptyTitle)}</div>
                    <p class="lp-empty-desc">${escapeHtml(emptyDesc)}</p>
                    <div class="lp-empty-actions">
                        <button type="button" class="btn secondary-btn compact" data-action="refresh" ${isBusy() ? "disabled" : ""}>
                            ${icon("refresh")}
                            <span>${escapeHtml(t("refresh"))}</span>
                        </button>
                        ${
                            !isOffline && savedCount > 0
                                ? `<button type="button" class="btn secondary-btn compact" data-action="set-tab" data-tab="accounts" ${isBusy() ? "disabled" : ""}>
                            <span>${escapeHtml(t("switchAccountBtn"))}</span>
                        </button>`
                                : ""
                        }
                        <button type="button" class="btn primary-btn compact" data-action="add" ${isBusy() ? "disabled" : ""}>
                            ${icon("plus")}
                            <span>${escapeHtml(t("signInGoogle"))}</span>
                        </button>
                    </div>
                </div>
            `;
        }

        const managed = currentManagedAccount();
        const displayName = state.current.displayName || managed?.displayName || state.current.email;
        const editing =
            managed &&
            ui.editingScope === "current" &&
            normalizeEmail(ui.editingEmail) === normalizeEmail(managed.email);

        const usage = state.usage;
        const updated = usage?.fetchedAt ? formatRelativeTime(usage.fetchedAt) : "";
        const allGroups = Array.isArray(usage?.groups) ? usage.groups : [];
        const gemini =
            snapshotGroup(usage, name => name.includes("gemini") && name.includes("model")) ||
            snapshotGroup(usage, name => name.includes("gemini"));
        const claudeGpt =
            snapshotGroup(usage, name => name.includes("claude") || name.includes("gpt"));
        const extraGroups = allGroups.filter(
            g =>
                g &&
                g !== gemini &&
                g !== claudeGpt &&
                !/^model\s*quotas?$/i.test(String(g.displayName || "").trim()) &&
                Array.isArray(g.buckets) &&
                g.buckets.some(b => b && !b.disabled)
        );

        const allModels = Array.isArray(usage?.models) ? usage.models : [];
        const isClaudeOrGptModel = m => /claude|gpt|\bo[134]\b|anthropic|openai/i.test(`${m?.label || ""} ${m?.modelId || ""}`);
        const claudeGptModels = allModels.filter(isClaudeOrGptModel);
        const geminiModels = allModels.filter(m => !isClaudeOrGptModel(m));

        const usageUnavailable = allGroups.length === 0;
        const totalAccounts = (state.accounts || []).length;
        const wsBinding = state.workspaceBinding;
        const currentNorm = normalizeEmail(state.current.email);
        const isCurrentBound = Boolean(wsBinding?.boundEmail && wsBinding.boundEmail === currentNorm);
        const boundAccount = wsBinding?.boundEmail ? findAccount(wsBinding.boundEmail) : null;
        const wsMismatch = Boolean(wsBinding?.boundEmail && wsBinding.boundEmail !== currentNorm);

        return `
            <div class="lp-overview">
                ${
                    wsMismatch
                        ? `
                            <div class="lp-ws-banner">
                                <div class="lp-ws-banner-text">
                                    ${icon("folder", "pill-icon")}
                                    <span>Workspace <strong>${escapeHtml(wsBinding.workspaceName)}</strong> bound to <strong>${escapeHtml(boundAccount?.label || wsBinding.boundEmail)}</strong></span>
                                </div>
                                <button
                                    type="button"
                                    class="lp-switch-chip"
                                    data-action="switch"
                                    data-email="${escapeHtml(wsBinding.boundEmail)}"
                                >
                                    Switch
                                </button>
                            </div>
                        `
                        : ""
                }

                <!-- Identity Block -->
                <div class="lp-section lp-identity-section">
                    <div class="lp-identity-top">
                        ${renderAvatar(
                            displayName,
                            state.current.email,
                            state.current.profilePictureUrl || managed?.profilePictureUrl,
                            managed?.colorTag ? `lp-avatar tag-${escapeHtml(managed.colorTag)}` : "lp-avatar"
                        )}
                        <div class="lp-identity-meta">
                            <div class="lp-name-row">
                                <span class="lp-name" title="${escapeHtml(displayName)}">
                                    ${managed?.colorTag ? `<span class="color-tag-dot tag-${escapeHtml(managed.colorTag)}"></span>` : ""}${escapeHtml((managed?.label && managed.label.trim()) ? managed.label.trim() : displayName)}
                                </span>
                                ${
                                    managed
                                        ? `
                                            <button
                                                type="button"
                                                class="edit-icon"
                                                data-action="edit-label"
                                                data-scope="current"
                                                data-email="${escapeHtml(managed.email)}"
                                                title="${escapeHtml(t("editLabel"))}"
                                                ${isBusy() ? "disabled" : ""}
                                            >
                                                ${icon("edit")}
                                            </button>
                                        `
                                        : ""
                                }
                            </div>
                            <div class="lp-email" title="${escapeHtml(state.current.email)}">${escapeHtml(state.current.email)}</div>
                        </div>
                        ${
                            totalAccounts > 1
                                ? `
                                    <button
                                        type="button"
                                        class="lp-switch-chip"
                                        data-action="set-tab"
                                        data-tab="accounts"
                                    >
                                        Switch
                                    </button>
                                `
                                : ""
                        }
                    </div>

                    ${
                        !(managed && editing)
                            ? `
                                <div class="lp-badges-strip">
                                    ${renderPlanBadge(managed?.plan ? managed : state.current)}
                                    ${
                                        managed?.group
                                            ? `
                                                <span class="group-pill" title="Group: ${escapeHtml(managed.group)}">
                                                    ${icon("tag", "pill-icon")}
                                                    <span>${escapeHtml(managed.group)}</span>
                                                </span>
                                            `
                                            : ""
                                    }
                                    ${
                                        isCurrentBound
                                            ? `
                                                <span class="group-pill lp-ws-pill" title="${escapeHtml(`Bound to workspace: ${wsBinding.workspaceName}`)}">
                                                    ${icon("folder", "pill-icon")}
                                                    <span>${escapeHtml(wsBinding.workspaceName)}</span>
                                                </span>
                                            `
                                            : ""
                                    }
                                    ${
                                        updated
                                            ? `<span class="lp-updated" data-usage-fetched-at="${escapeHtml(usage.fetchedAt)}" title="${escapeHtml(`${t("updated")} ${updated}`)}">${escapeHtml(updated)}</span>`
                                            : ""
                                    }
                                </div>
                                ${renderPlanChangeNotice(managed)}
                            `
                            : ""
                    }
                </div>

                <!-- Quota Telemetry Section -->
                <div class="lp-section lp-quota-section">
                    ${
                        usageUnavailable
                            ? `
                                <div class="usage-empty secondary-text">
                                    ${escapeHtml(formatFriendlyUiError(state.usageError) || t("quotaUnavailable"))}
                                </div>
                                <button
                                    type="button"
                                    class="btn secondary-btn compact usage-retry-btn"
                                    data-action="refresh"
                                    ${isBusy() ? "disabled" : ""}
                                >
                                    ${icon("refresh")}
                                    <span>${escapeHtml(t("refresh"))}</span>
                                </button>
                            `
                            : `
                                ${renderLinearFamilyBlock("Gemini", gemini, geminiModels, "gemini")}
                                ${renderLinearFamilyBlock("Claude", claudeGpt, claudeGptModels, "claudeGpt")}
                                ${extraGroups.map((g, idx) => renderLinearFamilyBlock(g.displayName || "Other", g, [], `extra-${idx}`)).join("")}
                            `
                    }
                </div>

                <!-- Hairline Action Strip -->
                <div class="lp-section lp-action-strip">
                    <div class="lp-action-links">
                        <button type="button" class="lp-text-btn" data-action="reauth" ${checking || isBusy() ? "disabled" : ""}>
                            ${escapeHtml(t("reauth"))}
                        </button>
                        <span class="lp-dot-sep">·</span>
                        <button type="button" class="lp-text-btn danger" data-action="signout" ${checking || isBusy() ? "disabled" : ""}>
                            ${escapeHtml(t("signout"))}
                        </button>
                        ${
                            wsBinding
                                ? `
                                    <span class="lp-dot-sep">·</span>
                                    <button
                                        type="button"
                                        class="lp-text-btn"
                                        data-action="toggle-workspace-bind"
                                        data-email="${escapeHtml(isCurrentBound ? "" : state.current.email)}"
                                        title="${escapeHtml(isCurrentBound ? `Unbind from ${wsBinding.workspaceName}` : `Bind to workspace ${wsBinding.workspaceName}`)}"
                                    >
                                        ${isCurrentBound ? "Unbind" : "Bind workspace"}
                                    </button>
                                `
                                : ""
                        }
                    </div>
                    <button type="button" class="lp-text-btn accent" data-action="refresh" ${isBusy() ? "disabled" : ""}>
                        ${escapeHtml(t("refresh"))}
                    </button>
                </div>
            </div>
        `;
    }

    function renderLinearMatrixTab() {
        const accounts = state.accounts || [];
        const cardsHtml = renderMatrixCardsHtml();

        return `
            <div class="lp-matrix-tab">
                ${accounts.length > 1 ? `
                    <div class="matrix-filter-row lp-matrix-filters">
                        <div class="search-input-wrapper">
                            <span class="search-input-icon">${icon("search")}</span>
                            <input
                                id="matrix-search"
                                class="accounts-search-input"
                                type="search"
                                value="${escapeHtml(ui.matrixSearch || "")}"
                                placeholder="${escapeHtml(t("searchAccountsPlaceholder"))}"
                                autocomplete="off"
                                spellcheck="false"
                            >
                            ${ui.matrixSearch ? `
                                <button
                                    type="button"
                                    class="search-clear-btn"
                                    data-action="clear-matrix-search"
                                    title="${escapeHtml(t("clearSearch") || "Clear search")}"
                                >✕</button>
                            ` : ""}
                        </div>

                        <div class="matrix-sort-chips">
                            <button
                                type="button"
                                class="matrix-sort-chip ${(!ui.matrixSort || ui.matrixSort === "quota") ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="quota"
                            >
                                ${escapeHtml(t("highestQuota"))}
                            </button>
                            <button
                                type="button"
                                class="matrix-sort-chip ${ui.matrixSort === "reset" ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="reset"
                            >
                                ${escapeHtml(t("earliestReset"))}
                            </button>
                            <button
                                type="button"
                                class="matrix-sort-chip ${ui.matrixSort === "name" ? "active" : ""}"
                                data-action="set-matrix-sort"
                                data-sort="name"
                            >
                                Name
                            </button>
                        </div>
                    </div>
                ` : ""}

                <div class="matrix-list lp-matrix-list" id="matrix-account-list">
                    ${cardsHtml}
                </div>
            </div>
        `;
    }

    let lastRenderedStateSig = "";

    function getStateSignature(s) {
        if (!s) {
            return "";
        }
        try {
            return JSON.stringify({
                loading: Boolean(s.loading),
                conn: s.connectionState || "",
                err: s.error || "",
                uErr: s.usageError || "",
                netOff: Boolean(s.networkOffline),
                cur: s.current ? [s.current.email, s.current.plan, s.current.displayName] : null,
                accs: (s.accounts || []).map(a => [a.email, a.label, a.plan, a.planChangedFrom, a.planChangedTo, a.pinned, a.group]),
                usage: s.usage ? (s.usage.buckets || []).map(b => [b.bucketId, b.remainingFraction, b.resetTime]) : null,
                snaps: Object.keys(s.usageSnapshots || {}).map(k => [k, s.usageSnapshots[k]?.fetchedAt]),
                ws: s.workspaceBinding ? [s.workspaceBinding.workspaceName, s.workspaceBinding.boundEmail] : null,
            });
        } catch {
            return String(Date.now());
        }
    }

    function render() {
        const prevAppScroll = app.querySelector(".lp-app")?.scrollTop || 0;
        const prevShellScroll = app.querySelector(".content-shell")?.scrollTop || 0;
        const prevSettingsScroll = app.querySelector(".settings-body")?.scrollTop || 0;
        const prevMatrixScroll = app.querySelector(".matrix-modal-body")?.scrollTop || 0;

        applyTheme();

        document.documentElement.lang =
            language();

        const tab = ui.activeTab === "accounts" ? "accounts" : "overview";
        const tabContent =
            tab === "accounts"
                ? renderSaved()
                : renderLinearOverview();

        const offlineBannerHtml = state.networkOffline
            ? `
                <div class="offline-retry-banner" role="status">
                    <span class="offline-retry-text">${escapeHtml(t("networkOfflineRetrying"))}</span>
                    <button
                        type="button"
                        class="btn secondary-btn compact offline-retry-btn"
                        data-action="refresh"
                        ${isBusy() ? "disabled" : ""}
                    >
                        ${escapeHtml(t("retry"))}
                    </button>
                </div>
            `
            : "";

        app.innerHTML = `
            <div
                class="app lp-app"
                aria-busy="${
                    state.loading ||
                    isBusy()
                        ? "true"
                        : "false"
                }"
            >
                <div class="content-shell lp-shell">
                    ${renderFeedback()}
                    ${renderLinearTopBar()}
                    ${offlineBannerHtml}
                    ${tabContent}
                </div>

                ${renderFooter()}
            </div>

            ${renderSettings()}
            ${renderRemoveDialog()}
            ${renderClearVaultDialog()}
            ${renderAddAccountDialog()}
            ${renderSignOutDialog()}
            ${renderReauthDialog()}
            ${renderModelInfoPopover()}
            ${renderSwitchDialog()}
            ${renderEditAccountDialog()}
            ${renderChoiceDialog()}
            ${renderAccountLimitDialog()}
            ${renderRuntimeModal()}
            ${renderQuotaMatrixModal()}
        `;

        bindAvatarFallback();
        updateUsageTimeLabels();

        if (
            ui.editingEmail
        ) {
            window.requestAnimationFrame(
                () => {
                    const input =
                        document.querySelector(
                            '[data-role="label-input"]'
                        );

                    if (input) {
                        input.focus();

                        input.setSelectionRange(
                            input.value.length,
                            input.value.length
                        );
                    }
                }
            );
        }

        const nextApp = app.querySelector(".lp-app");
        if (nextApp && prevAppScroll) nextApp.scrollTop = prevAppScroll;
        const nextShell = app.querySelector(".content-shell");
        if (nextShell && prevShellScroll) nextShell.scrollTop = prevShellScroll;
        const nextSettings = app.querySelector(".settings-body");
        if (nextSettings && prevSettingsScroll) nextSettings.scrollTop = prevSettingsScroll;
        const nextMatrix = app.querySelector(".matrix-modal-body");
        if (nextMatrix && prevMatrixScroll) nextMatrix.scrollTop = prevMatrixScroll;

        lastRenderedStateSig = getStateSignature(state);
    }
    function updateSavedListOnly() {
        const list =
            document.getElementById(
                "saved-account-list"
            );

        if (list) {
            list.innerHTML =
                renderSavedList();
        }

        const count =
            document.getElementById(
                "account-count"
            );

        if (count) {
            const filteredCount =
                filteredAccounts().length;

            count.textContent =
                ui.search.trim()
                    ? `${filteredCount}/${state.accounts.length}`
                    : String(
                        state.accounts.length
                    );
        }
    }

    function updateMatrixListOnly() {
        const list = document.getElementById("matrix-account-list");
        if (list) {
            list.innerHTML = ui.matrixViewMode === "history"
                ? renderMatrixHistoryHtml()
                : renderMatrixCardsHtml();
        }
    }

    function updateMatrixModalBodyOnly() {
        const body = document.getElementById("matrix-modal-body");
        if (body) {
            body.innerHTML = renderMatrixModalBodyInner();
        } else {
            render();
        }
    }

    function beginLabelEdit(
        email,
        scope = "saved"
    ) {
        const account =
            findAccount(email);

        if (!account) {
            return;
        }

        ui.editingEmail =
            account.email;

        ui.editingScope =
            scope;

        ui.editValue =
            account.label || "";

        ui.editColorTag =
            account.colorTag || "";

        ui.editGroup =
            account.group || "";

        ui.customGroupInputOpen =
            false;

        ui.customGroupInputValue =
            "";

        render();
    }

    function cancelLabelEdit() {
        ui.editingEmail =
            null;

        ui.editingScope =
            null;

        ui.editValue =
            "";

        ui.editColorTag =
            "";

        ui.editGroup =
            "";

        ui.customGroupInputOpen =
            false;

        ui.customGroupInputValue =
            "";

        render();
    }

    function saveLabel(
        email
    ) {
        const account =
            findAccount(email);

        if (!account) {
            return;
        }

        setOperation({
            type: "label",
            email:
                account.email,
        });

        vscode.postMessage({
            type: "updateLabel",
            email:
                account.email,
            label:
                ui.editValue,
            colorTag:
                ui.editColorTag,
            group:
                ui.editGroup,
        });
    }

    function openSettings() {
        const preferences =
            state.preferences || {};

        ui.settingsDraft = {
            theme:
                preferences.theme ||
                "vscode",

            language:
                preferences.language ||
                "auto",

            hideCurrent:
                preferences.hideCurrent === true || preferences.showCurrent === false,

            hideSaved:
                preferences.hideSaved === true || preferences.showSaved === false,

            hideRuntime:
                preferences.hideRuntime === true || preferences.showRuntime === false,

            showQuotaAnalytics:
                preferences.showQuotaAnalytics === true,

            autoRefreshIntervalMinutes:
                typeof preferences.autoRefreshIntervalMinutes === "number"
                    ? preferences.autoRefreshIntervalMinutes
                    : 5,

            enableLowQuotaReminder:
                preferences.enableLowQuotaReminder !== false,

            lowQuotaThresholdPercent:
                typeof preferences.lowQuotaThresholdPercent === "number"
                    ? preferences.lowQuotaThresholdPercent
                    : 20,

            smartQuotaFallback:
                preferences.smartQuotaFallback !== false,

            autoRoundRobin:
                preferences.autoRoundRobin === true,

            enableQuotaAudio:
                preferences.enableQuotaAudio !== false,

            enableInstantSwitch:
                preferences.enableInstantSwitch !== false,

            proxyMode:
                preferences.proxyMode || "system",

            proxyUrl:
                preferences.proxyUrl || "",

            proxyStrictSSL:
                preferences.proxyStrictSSL !== false,

            allowDirectGoogleOAuth:
                preferences.allowDirectGoogleOAuth === true,

            addAccountMethod:
                preferences.addAccountMethod || "ask",

            autoSwitchTriggerBucket:
                preferences.autoSwitchTriggerBucket || "any",

            quotaAlertScope:
                preferences.quotaAlertScope || "all",

            autoSwitchThresholdPercent:
                typeof preferences.autoSwitchThresholdPercent === "number"
                    ? preferences.autoSwitchThresholdPercent
                    : 0,

            autoSwitchGroupPriority:
                preferences.autoSwitchGroupPriority || "",
        };

        ui.settingsOpen =
            true;

        render();
    }

    function resetSettingsToDefault() {
        ui.settingsDraft = {
            theme: "vscode",
            language: "auto",
            hideCurrent: false,
            hideSaved: false,
            hideRuntime: false,
            showQuotaAnalytics: false,
            autoRefreshIntervalMinutes: 5,
            enableLowQuotaReminder: true,
            lowQuotaThresholdPercent: 20,
            smartQuotaFallback: true,
            autoRoundRobin: false,
            enableQuotaAudio: true,
            enableInstantSwitch: true,
            proxyMode: "system",
            proxyUrl: "",
            proxyStrictSSL: true,
            allowDirectGoogleOAuth: false,
            addAccountMethod: "ask",
            autoSwitchTriggerBucket: "any",
            quotaAlertScope: "all",
            autoSwitchThresholdPercent: 0,
            autoSwitchGroupPriority: "",
        };

        showFeedback(t("resetSettingsNotice"), "info");
        render();
    }

    function cancelSettings() {
        ui.settingsOpen =
            false;

        ui.settingsDraft =
            null;

        render();
    }

    function saveSettings() {
        if (
            !ui.settingsDraft
        ) {
            return;
        }

        setOperation({
            type: "settings",
        });

        vscode.postMessage({
            type: "saveSettings",
            preferences: {
                ...ui.settingsDraft,
                showCurrent: !ui.settingsDraft.hideCurrent,
                showSaved: !ui.settingsDraft.hideSaved,
                showRuntime: !ui.settingsDraft.hideRuntime,
            },
        });
    }

    app.addEventListener(
        "input",
        event => {
            const target =
                event.target;

            if (
                target instanceof HTMLInputElement &&
                target.id ===
                    "account-search"
            ) {
                ui.search =
                    target.value;

                const clearBtn = target.closest(".search-input-wrapper")?.querySelector(".search-clear-btn");
                if (clearBtn) {
                    clearBtn.style.display = ui.search ? "inline-flex" : "none";
                }

                persistUi();
                updateSavedListOnly();
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                target.id === "matrix-from-date"
            ) {
                ui.matrixFromDate = target.value;
                updateMatrixListOnly();
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                target.id === "matrix-to-date"
            ) {
                ui.matrixToDate = target.value;
                updateMatrixListOnly();
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                target.id === "matrix-search"
            ) {
                ui.matrixSearch = target.value;

                const clearBtn = target.closest(".search-input-wrapper")?.querySelector(".search-clear-btn");
                if (clearBtn) {
                    clearBtn.style.display = ui.matrixSearch ? "inline-flex" : "none";
                }

                updateMatrixListOnly();
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                target.dataset.role ===
                    "label-input"
            ) {
                ui.editValue =
                    target.value;
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                target.id ===
                    "custom-group-input"
            ) {
                ui.customGroupInputValue =
                    target.value;
                return;
            }

            if (
                target instanceof HTMLInputElement &&
                (target.dataset.setting === "proxyUrl" ||
                    target.dataset.setting === "autoSwitchGroupPriority")
            ) {
                if (ui.settingsDraft) {
                    ui.settingsDraft[target.dataset.setting] = target.value;
                }
                return;
            }
        }
    );

    app.addEventListener(
        "keydown",
        event => {
            const target = event.target;
            if (
                target instanceof HTMLInputElement &&
                target.id === "custom-group-input"
            ) {
                if (event.key === "Enter") {
                    event.preventDefault();
                    const val = target.value.trim();
                    if (val) {
                        ui.editGroup = val;
                    }
                    ui.customGroupInputOpen = false;
                    ui.customGroupInputValue = "";
                    render();
                } else if (event.key === "Escape") {
                    event.preventDefault();
                    ui.customGroupInputOpen = false;
                    ui.customGroupInputValue = "";
                    render();
                }
            }
        }
    );

    app.addEventListener(
        "change",
        event => {
            const target =
                event.target;

            if (
                target instanceof HTMLSelectElement &&
                target.dataset.action === "change-sort"
            ) {
                ui.sortBy = target.value;
                ui.sortCustomized = true;
                persistUi();
                updateSavedListOnly();
                return;
            }

            if (
                !ui.settingsDraft ||
                !(
                    target instanceof
                        HTMLInputElement ||
                    target instanceof
                        HTMLSelectElement
                )
            ) {
                return;
            }

            const key =
                target.dataset.setting;

            if (!key) {
                return;
            }

            if (
                target instanceof
                    HTMLInputElement &&
                target.type === "checkbox"
            ) {
                ui.settingsDraft[
                    key
                ] =
                    target.checked;

                if (key === "enableLowQuotaReminder") {
                    render();
                }

                return;
            }

            if (
                key === "autoRefreshIntervalMinutes" ||
                key === "lowQuotaThresholdPercent" ||
                key === "autoSwitchThresholdPercent"
            ) {
                ui.settingsDraft[key] = Number.parseInt(target.value, 10);
                return;
            }

            if (key === "proxyMode") {
                ui.settingsDraft.proxyMode = target.value;
                render();
                return;
            }

            ui.settingsDraft[
                key
            ] =
                target.value;
        }
    );

    app.addEventListener(
        "click",
        event => {
            const rawTarget =
                event.target;

            if (
                !(
                    rawTarget instanceof
                    Element
                )
            ) {
                return;
            }

            const promptSwitchBtn = rawTarget.closest("[data-prompt-switch]");
            if (promptSwitchBtn) {
                const targetEmail = promptSwitchBtn.dataset.promptSwitch;
                dismissSwitchPrompt();
                vscode.postMessage({
                    type: "switchAccount",
                    account: { email: targetEmail }
                });
                return;
            }

            const promptDismissBtn = rawTarget.closest("[data-prompt-dismiss]");
            if (promptDismissBtn) {
                dismissSwitchPrompt();
                return;
            }

            const target =
                rawTarget.closest(
                    "[data-action]"
                );

            if (!target) {
                return;
            }

            const action =
                target.dataset.action;

            const email =
                target.dataset.email;

            if (
                action ===
                    "open-settings"
            ) {
                openSettings();
                return;
            }

            if (
                action ===
                    "cancel-settings"
            ) {
                cancelSettings();
                return;
            }

            if (
                action ===
                    "settings-backdrop" &&
                rawTarget === target
            ) {
                cancelSettings();
                return;
            }

            if (
                action ===
                    "reset-settings"
            ) {
                resetSettingsToDefault();
                return;
            }

            if (
                action ===
                    "save-settings"
            ) {
                if (!isBusy()) {
                    saveSettings();
                }

                return;
            }

            if (
                action ===
                    "toggle-current"
            ) {
                ui.currentCollapsed =
                    !ui.currentCollapsed;

                persistUi();
                render();
                return;
            }

            if (
                action ===
                    "toggle-saved"
            ) {
                ui.savedCollapsed =
                    !ui.savedCollapsed;

                persistUi();
                render();
                return;
            }

            if (
                action ===
                    "clear-search"
            ) {
                ui.search = "";
                ui.groupFilter = "all";
                const searchInput = document.getElementById("account-search");
                if (searchInput) {
                    searchInput.value = "";
                    searchInput.focus();
                }
                const clearBtn = document.querySelector(".search-clear-btn");
                if (clearBtn) {
                    clearBtn.style.display = "none";
                }
                persistUi();
                render();
                return;
            }

            if (
                action ===
                    "open-runtime-modal"
            ) {
                ui.runtimeModalOpen = true;
                render();
                return;
            }

            if (
                action === "close-runtime-modal" ||
                (action === "runtime-modal-backdrop" && rawTarget === target)
            ) {
                ui.runtimeModalOpen = false;
                render();
                return;
            }

            if (action === "open-quota-matrix") {
                ui.quotaMatrixOpen = true;
                render();
                return;
            }

            if (action === "close-quota-matrix") {
                if (target.classList.contains("matrix-modal-backdrop") && rawTarget !== target) {
                    return;
                }
                ui.quotaMatrixOpen = false;
                ui.matrixSearch = "";
                render();
                return;
            }

            if (action === "set-matrix-mode") {
                const mode = target.dataset.mode;
                if (mode === "live" || mode === "history") {
                    ui.matrixViewMode = mode;
                    updateMatrixModalBodyOnly();
                }
                return;
            }

            if (action === "set-matrix-history-days") {
                const days = Number(target.dataset.days);
                if (days === 7 || days === 14 || days === 30) {
                    ui.matrixHistoryDays = days;
                    ui.matrixFromDate = "";
                    ui.matrixToDate = "";
                    updateMatrixListOnly();
                }
                return;
            }

            if (action === "dismiss-plan-notice") {
                const email = target.dataset.email || "";
                if (email) {
                    vscode.postMessage({
                        type: "dismissPlanNotice",
                        email,
                    });
                }
                return;
            }

            if (action === "clear-matrix-search") {
                ui.matrixSearch = "";
                const searchInput = document.getElementById("matrix-search");
                if (searchInput) {
                    searchInput.value = "";
                    searchInput.focus();
                }
                const clearBtn = target.closest(".search-input-wrapper")?.querySelector(".search-clear-btn")
                    || document.querySelector(".matrix-filter-row .search-clear-btn");
                if (clearBtn) {
                    clearBtn.style.display = "none";
                }
                updateMatrixListOnly();
                return;
            }

            if (action === "set-matrix-sort") {
                const sortType = target.dataset.sort || "quota";
                ui.matrixSort = sortType;
                const chips = document.querySelectorAll(".matrix-filter-row .matrix-sort-chip");
                chips.forEach(chip => {
                    chip.classList.toggle("active", chip.dataset.sort === sortType);
                });
                updateMatrixListOnly();
                return;
            }

            if (action === "export-accounts") {
                vscode.postMessage({
                    type: "exportAccounts",
                });
                return;
            }

            if (action === "import-accounts") {
                vscode.postMessage({
                    type: "importAccounts",
                });
                return;
            }

            if (action === "clear-token-vault") {
                ui.clearVaultConfirmOpen = true;
                render();
                return;
            }

            if (action === "reconnect-hub") {
                ui.runtimeModalOpen = false;
                setOperation({
                    type: "refresh",
                });
                vscode.postMessage({
                    type: "reconnectHub",
                });
                return;
            }

            if (action === "restart-backend") {
                ui.runtimeModalOpen = false;
                setOperation({
                    type: "refresh",
                });
                vscode.postMessage({
                    type: "restartBackend",
                });
                return;
            }

            if (action === "select-color-tag") {
                const color = target.dataset.color || "";
                ui.editColorTag = ui.editColorTag === color ? "" : color;
                render();
                return;
            }

            if (action === "select-edit-group") {
                const group = target.dataset.group || "";
                ui.editGroup = ui.editGroup === group ? "" : group;
                render();
                return;
            }

            if (action === "open-custom-group") {
                ui.customGroupInputOpen = true;
                ui.customGroupInputValue = "";
                render();
                setTimeout(() => {
                    const inputEl = document.getElementById("custom-group-input");
                    if (inputEl) {
                        inputEl.focus();
                    }
                }, 20);
                return;
            }

            if (action === "cancel-custom-group") {
                ui.customGroupInputOpen = false;
                ui.customGroupInputValue = "";
                render();
                return;
            }

            if (action === "confirm-custom-group") {
                const inputEl = document.getElementById("custom-group-input");
                const val = (inputEl ? inputEl.value : ui.customGroupInputValue || "").trim();
                if (val) {
                    ui.editGroup = val;
                }
                ui.customGroupInputOpen = false;
                ui.customGroupInputValue = "";
                render();
                return;
            }

            if (action === "set-group-filter") {
                ui.groupFilter = target.dataset.group || "all";
                render();
                return;
            }

            if (action === "export-quota-analytics") {
                vscode.postMessage({
                    type: "exportQuotaAnalytics",
                });
                return;
            }

            if (
                action ===
                    "edit-label"
            ) {
                if (!isBusy()) {
                    beginLabelEdit(
                        email,
                        target.getAttribute("data-scope") || "saved"
                    );
                }

                return;
            }

            if (
                action ===
                    "cancel-label"
            ) {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }

                cancelLabelEdit();
                return;
            }

            if (
                action ===
                    "save-label"
            ) {
                if (!isBusy()) {
                    saveLabel(
                        email
                    );
                }

                return;
            }

            if (action === "active-locked-remove") {
                showFeedback(t("cannotRemoveActive"), "warning");
                return;
            }

            if (
                action ===
                    "remove-account"
            ) {
                const account =
                    findAccount(
                        email
                    );

                if (
                    account &&
                    !isBusy()
                ) {
                    ui.removeCandidate =
                        account;
                    ui.removeRevokeToken = true;

                    render();
                }

                return;
            }

            if (action === "toggle-remove-revoke") {
                if (rawTarget instanceof HTMLInputElement) {
                    ui.removeRevokeToken = rawTarget.checked;
                } else {
                    ui.removeRevokeToken = !(ui.removeRevokeToken !== false);
                }
                return;
            }

            if (
                action ===
                    "cancel-remove"
            ) {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }

                ui.removeCandidate =
                    null;

                render();
                return;
            }

            if (
                action ===
                    "cancel-clear-vault"
            ) {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }

                ui.clearVaultConfirmOpen = false;
                render();
                return;
            }

            if (
                action ===
                    "confirm-clear-vault"
            ) {
                ui.clearVaultConfirmOpen = false;
                render();
                vscode.postMessage({
                    type: "clearTokenVault",
                });
                return;
            }

            if (
                action ===
                    "confirm-remove"
            ) {
                const account =
                    ui.removeCandidate;

                if (
                    account &&
                    !isBusy()
                ) {
                    const currentEmail = normalizeEmail(state.current?.email);
                    const isActive = Boolean(currentEmail && normalizeEmail(account.email) === currentEmail);
                    const revokeToken = ui.removeRevokeToken !== false;

                    ui.removeCandidate = null;
                    setOperation({
                        type: "remove",
                        email:
                            account.email,
                    });

                    vscode.postMessage({
                        type:
                            "removeAccount",

                        email:
                            account.email,

                        signOutActive:
                            isActive,

                        revokeToken,
                    });
                }

                return;
            }

            if (
                action ===
                    "switch"
            ) {
                const account =
                    findAccount(
                        email
                    );

                if (
                    account &&
                    !isBusy()
                ) {
                    ui.switchCandidate =
                        account;
                    render();
                }

                return;
            }

            if (
                action ===
                    "cancel-choice"
            ) {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }

                resolveChoicePrompt(undefined);
                return;
            }

            if (
                action ===
                    "pick-choice"
            ) {
                const choiceId = target.getAttribute("data-choice-id") || undefined;
                resolveChoicePrompt(choiceId);
                return;
            }

            if (
                action ===
                    "cancel-switch"
            ) {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }

                ui.switchCandidate =
                    null;
                render();
                return;
            }

            if (
                action ===
                    "confirm-switch"
            ) {
                const account =
                    ui.switchCandidate;

                ui.switchCandidate =
                    null;

                if (
                    account &&
                    !isBusy()
                ) {
                    ui.quotaMatrixOpen = false;
                    setOperation({
                        type: "switch",
                        email:
                            account.email,
                    });

                    vscode.postMessage({
                        type:
                            "switchAccount",
                        account,
                    });
                }

                render();
                return;
            }

            if (action === "set-tab") {
                const nextTab = target.getAttribute("data-tab");
                if (nextTab === "overview" || nextTab === "accounts" || nextTab === "matrix") {
                    ui.activeTab = nextTab;
                    ui.quotaMatrixOpen = false;
                    render();
                }
                return;
            }

            if (action === "toggle-family-models") {
                const fam = target.getAttribute("data-family");
                if (fam) {
                    ui.expandedFamilies = {
                        ...(ui.expandedFamilies || {}),
                        [fam]: !ui.expandedFamilies?.[fam],
                    };
                    render();
                }
                return;
            }

            if (action === "open-model-info") {
                const raw = target.getAttribute("data-models");
                if (raw) {
                    try {
                        ui.modelInfoPopover = JSON.parse(decodeURIComponent(raw));
                        render();
                    } catch {
                        // Ignore malformed payload
                    }
                }
                return;
            }

            if (action === "close-model-info") {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }
                ui.modelInfoPopover = null;
                render();
                return;
            }

            if (action === "cancel-add-account") {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }
                ui.addAccountStep = null;
                render();
                return;
            }

            if (action === "next-add-account-tos") {
                if (ui.addAccountRememberDefault === true) {
                    vscode.postMessage({ type: "setAddAccountMethod", method: "oauth" });
                }
                ui.addAccountRememberDefault = false;
                ui.addAccountStep = "tos";
                render();
                return;
            }

            if (action === "toggle-add-remember") {
                if (rawTarget instanceof HTMLInputElement) {
                    ui.addAccountRememberDefault = rawTarget.checked;
                } else {
                    ui.addAccountRememberDefault = !ui.addAccountRememberDefault;
                }
                return;
            }

            if (action === "capture-local-session") {
                const shouldRemember = ui.addAccountRememberDefault === true;
                ui.addAccountStep = null;
                ui.addAccountRememberDefault = false;
                if (shouldRemember) {
                    vscode.postMessage({ type: "setAddAccountMethod", method: "local" });
                }
                if (!isBusy()) {
                    setOperation({ type: "save" });
                    vscode.postMessage({ type: "saveCurrent" });
                }
                render();
                return;
            }

            if (action === "toggle-pin") {
                if (email && !isBusy()) {
                    vscode.postMessage({ type: "togglePin", email });
                }
                return;
            }

            if (action === "toggle-workspace-bind") {
                if (!isBusy()) {
                    vscode.postMessage({
                        type: "setWorkspaceBinding",
                        email: email || undefined,
                    });
                }
                return;
            }

            if (action === "confirm-add-account") {
                ui.addAccountStep = null;
                if (!isBusy()) {
                    setOperation({ type: "add" });
                    vscode.postMessage({ type: "addAccount" });
                }
                render();
                return;
            }

            if (action === "cancel-signout") {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }
                ui.signoutConfirmOpen = false;
                render();
                return;
            }

            if (action === "confirm-signout") {
                ui.signoutConfirmOpen = false;
                if (!isBusy()) {
                    setOperation({ type: "signout" });
                    vscode.postMessage({ type: "signout" });
                }
                render();
                return;
            }

            if (action === "cancel-reauth") {
                if (target.classList.contains("dialog-backdrop") && rawTarget !== target) {
                    return;
                }
                ui.reauthConfirmOpen = false;
                render();
                return;
            }

            if (action === "confirm-reauth") {
                ui.reauthConfirmOpen = false;
                if (!isBusy()) {
                    setOperation({ type: "reauth" });
                    vscode.postMessage({ type: "reauth" });
                }
                render();
                return;
            }

            if (isBusy()) {
                return;
            }

            if (action === "add") {
                if ((state.accounts || []).length >= 50) {
                    ui.accountLimitConfirmOpen = true;
                    render();
                    return;
                }
                startAddAccountFlow();
                return;
            }

            if (action === "cancel-account-limit") {
                ui.accountLimitConfirmOpen = false;
                render();
                return;
            }

            if (action === "confirm-account-limit") {
                ui.accountLimitConfirmOpen = false;
                startAddAccountFlow();
                return;
            }

            if (action === "signout") {
                ui.signoutConfirmOpen = true;
                render();
                return;
            }

            if (action === "reauth") {
                ui.reauthConfirmOpen = true;
                render();
                return;
            }

            const map = {
                add:
                    "addAccount",

                save:
                    "saveCurrent",

                refresh:
                    "refresh",

                reauth:
                    "reauth",

                signout:
                    "signout",

                "restart-backend":
                    "restartBackend",
            };

            if (
                map[action]
            ) {
                const operationTypes = {
                    add:
                        "add",

                    save:
                        "save",

                    refresh:
                        "refresh",

                    reauth:
                        "reauth",

                    signout:
                        "signout",

                    "restart-backend":
                        "refresh",
                };

                setOperation({
                    type:
                        operationTypes[
                            action
                        ],
                });

                vscode.postMessage({
                    type:
                        map[action],
                });
            }
        }
    );

    window.addEventListener(
        "keydown",
        event => {
            if (
                event.key ===
                    "Escape"
            ) {
                if (ui.choicePrompt) {
                    resolveChoicePrompt(undefined);
                    return;
                }

                if (ui.accountLimitConfirmOpen) {
                    ui.accountLimitConfirmOpen = false;
                    render();
                    return;
                }

                if (ui.quotaMatrixOpen) {
                    ui.quotaMatrixOpen = false;
                    render();
                    return;
                }

                if (ui.runtimeModalOpen) {
                    ui.runtimeModalOpen = false;
                    render();
                    return;
                }

                if (ui.switchCandidate) {
                    ui.switchCandidate = null;
                    render();
                    return;
                }

                if (ui.removeCandidate) {
                    ui.removeCandidate = null;
                    render();
                    return;
                }

                if (
                    ui.settingsOpen
                ) {
                    cancelSettings();
                    return;
                }

                if (
                    ui.editingEmail &&
                    !operation
                ) {
                    cancelLabelEdit();
                    return;
                }

                if (
                    feedback &&
                    !operation
                ) {
                    feedback =
                        null;

                    if (
                        feedbackTimer
                    ) {
                        clearTimeout(
                            feedbackTimer
                        );

                        feedbackTimer =
                            null;
                    }

                    render();
                }

                return;
            }

            if (
                event.key ===
                    "Enter" &&
                ui.editingEmail &&
                !operation
            ) {
                const active =
                    document.activeElement;

                if (
                    active instanceof
                        HTMLInputElement &&
                    active.dataset.role ===
                        "label-input"
                ) {
                    event.preventDefault();

                    saveLabel(
                        ui.editingEmail
                    );
                }
            }
        }
    );

    app.addEventListener(
        "click",
        event => {
            const rawTarget =
                event.target;

            if (
                !(
                    rawTarget instanceof
                        Element
                )
            ) {
                return;
            }

            const link =
                rawTarget.closest(
                    "[data-external-url]"
                );

            if (!link) {
                return;
            }

            event.preventDefault();

            const url =
                link.dataset.externalUrl;

            if (url) {
                vscode.postMessage({
                    type:
                        "openExternal",

                    url,
                });
            }
        }
    );

    window.addEventListener(
        "message",
        event => {
            const message =
                event.data;

            if (!message) {
                return;
            }

            if (
                message.type ===
                    "openSettings"
            ) {
                openSettings();
                return;
            }

            if (message.type === "openQuotaMatrix") {
                ui.quotaMatrixOpen = true;
                render();
                return;
            }

            if (message.type === "playChime") {
                playChime(message.chime);
                return;
            }

            if (message.type === "promptSwitch") {
                showSwitchPrompt(message.email, message.timeoutSeconds || 10);
                return;
            }

            if (message.type === "dismissSwitchPrompt") {
                dismissSwitchPrompt();
                return;
            }

            if (message.type === "showChoice") {
                if (ui.choicePrompt) {
                    vscode.postMessage({
                        type: "choiceResult",
                        requestId: ui.choicePrompt.requestId,
                        choiceId: undefined,
                    });
                }
                ui.choicePrompt = {
                    requestId: message.requestId,
                    title: message.title || "",
                    subject: message.subject || "",
                    message: message.message || "",
                    hint: message.hint || "",
                    actions: Array.isArray(message.actions) ? message.actions : [],
                };
                render();
                return;
            }

            if (
                message.type !==
                    "state"
            ) {
                return;
            }

            const previousOperation =
                operation;

            const nextSig = getStateSignature(message.state);
            const wasProbedBefore = ui.initialProbeDone;

            state =
                message.state;

            if (state && state.loading === false) {
                ui.initialProbeDone = true;
            }

            if (initialSavedLoading) {
                const isCurrentLoaded = Boolean(state.current);
                const isProbeFinished = !state.loading;
                const isFailedOrOffline =
                    state.connectionState === "offline" ||
                    state.connectionState === "disconnected" ||
                    state.connectionState === "not_installed";
                const hasError = Boolean(state.error || state.usageError);

                if (isCurrentLoaded || isProbeFinished || isFailedOrOffline || hasError) {
                    resolveInitialSavedLoading();
                }
            }

            persistUi();

            clearOperation();

            if (
                previousOperation?.type ===
                    "remove"
            ) {
                ui.removeCandidate =
                    null;

                showFeedback(
                    t("accountRemoved"),
                    "success"
                );

                return;
            }

            if (
                previousOperation?.type ===
                    "label"
            ) {
                ui.editingEmail =
                    null;

                ui.editingScope =
                    null;

                ui.editValue =
                    "";

                showFeedback(
                    t("labelUpdated"),
                    "success"
                );

                return;
            }

            if (
                previousOperation?.type ===
                    "settings"
            ) {
                ui.settingsOpen =
                    false;

                ui.settingsDraft =
                    null;

                showFeedback(
                    t("settingsSaved"),
                    "success"
                );

                return;
            }

            if (
                previousOperation &&
                previousOperation.type !==
                    "refresh"
            ) {
                showFeedback(
                    t("stateUpdated"),
                    "success"
                );

                return;
            }

            if (
                !previousOperation &&
                wasProbedBefore &&
                (nextSig === lastRenderedStateSig ||
                    ui.settingsOpen ||
                    ui.quotaMatrixOpen ||
                    ui.addAccountStep ||
                    ui.editingEmail)
            ) {
                return;
            }

            render();
        }
    );

    window.matchMedia(
        "(prefers-color-scheme: dark)"
    ).addEventListener(
        "change",
        () => {
            if (
                state.preferences
                    ?.theme ===
                "system"
            ) {
                applyTheme();
            }
        }
    );

    window.setInterval(
        () => {
            updateUsageTimeLabels();
        },
        30000
    );

    initialSavedTimer = window.setTimeout(() => {
        if (initialSavedLoading) {
            resolveInitialSavedLoading();
            render();
        }
    }, 4000);

    render();

    vscode.postMessage({
        type: "ready",
    });
})();

/* === M7.3A SAVED QUOTA PROGRESS ENHANCER START === */

/**
 * Enhances Saved Account quota metrics after they are rendered.
 *
 * Presentation only:
 * - reads the already-rendered percentage text
 * - creates a progress bar
 * - creates "<percentage> remaining"
 * - shortens "Resets in ..." to "Reset ..."
 *
 * It does not fetch quota, switch account, access credentials,
 * or alter quota snapshots.
 */
function enhanceSavedQuotaMetrics(root = document) {
    const quotaAreas = root.querySelectorAll(
        ".saved-account-quota-area"
    );

    for (const quotaArea of quotaAreas) {
        const metrics = quotaArea.querySelectorAll(
            [
                ".saved-family-metric",
                ".saved-usage-metric",
                ".saved-quota-metric",
                ".saved-metric-row",
                ".saved-usage-row"
            ].join(",")
        );

        for (const metric of metrics) {
            const main = metric.querySelector(
                ".saved-quota-main"
            );

            const value = metric.querySelector(
                ".saved-quota-value"
            );

            if (!main || !value) {
                continue;
            }

            const rawValue = value.textContent?.trim() ?? "";

            const percentageMatch = rawValue.match(
                /(-?\d+(?:\.\d+)?)\s*%/
            );

            if (!percentageMatch) {
                continue;
            }

            const numericValue = Number(
                percentageMatch[1]
            );

            if (!Number.isFinite(numericValue)) {
                continue;
            }

            const boundedValue = Math.max(
                0,
                Math.min(100, numericValue)
            );

            let progress = metric.querySelector(
                ":scope > .saved-quota-progress"
            );

            if (!progress) {
                progress = document.createElement("div");
                progress.className = "saved-quota-progress";
                progress.setAttribute(
                    "aria-hidden",
                    "true"
                );

                const fill = document.createElement("span");
                fill.className = "saved-quota-progress-fill";

                progress.append(fill);

                main.insertAdjacentElement(
                    "afterend",
                    progress
                );
            }

            progress.style.setProperty(
                "--saved-quota-percent",
                `${boundedValue}%`
            );

            let remaining = metric.querySelector(
                ":scope > .saved-quota-remaining"
            );

            if (!remaining) {
                remaining = document.createElement("div");
                remaining.className = "saved-quota-remaining";

                progress.insertAdjacentElement(
                    "afterend",
                    remaining
                );
            }

            remaining.textContent =
                `${rawValue} remaining`;

            const reset = metric.querySelector(
                [
                    ".saved-quota-reset",
                    ".saved-usage-reset",
                    ".saved-metric-reset"
                ].join(",")
            );

            if (reset) {
                const resetText =
                    reset.textContent?.trim() ?? "";

                reset.textContent = resetText
                    .replace(
                        /^Resets\s+in\s+/i,
                        "Reset "
                    )
                    .replace(
                        /^Reset\s+in\s+/i,
                        "Reset "
                    );
            }
        }
    }
}


/*
 * Saved-account HTML can be refreshed independently, so enhance
 * both the initial DOM and later quota/account rerenders.
 */
let savedQuotaEnhancementQueued = false;

function queueSavedQuotaEnhancement() {
    if (savedQuotaEnhancementQueued) {
        return;
    }

    savedQuotaEnhancementQueued = true;

    queueMicrotask(() => {
        savedQuotaEnhancementQueued = false;
        enhanceSavedQuotaMetrics(document);
    });
}


if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        () => {
            enhanceSavedQuotaMetrics(document);
        },
        { once: true }
    );
}
else {
    enhanceSavedQuotaMetrics(document);
}


const savedQuotaObserver = new MutationObserver(() => {
    queueSavedQuotaEnhancement();
});

savedQuotaObserver.observe(
    document.documentElement,
    {
        childList: true,
        subtree: true
    }
);

/* === M7.3A SAVED QUOTA PROGRESS ENHANCER END === */
