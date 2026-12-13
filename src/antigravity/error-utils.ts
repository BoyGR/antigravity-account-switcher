function extractErrorDetails(error: unknown): {
    message: string;
    combined: string;
} {
    if (error instanceof Error) {
        const parts: string[] = [error.message];
        const anyErr = error as {
            code?: unknown;
            cause?: unknown;
        };

        if (typeof anyErr.code === "string" && anyErr.code) {
            parts.push(anyErr.code);
        }

        if (anyErr.cause && typeof anyErr.cause === "object") {
            const cause = anyErr.cause as {
                code?: unknown;
                message?: unknown;
            };
            if (typeof cause.code === "string" && cause.code) {
                parts.push(cause.code);
            }
            if (typeof cause.message === "string" && cause.message) {
                parts.push(cause.message);
            }
        } else if (typeof anyErr.cause === "string" && anyErr.cause) {
            parts.push(anyErr.cause);
        }

        return {
            message: error.message,
            combined: parts.join(" | ").toLowerCase(),
        };
    }

    const message = String(error ?? "");
    return {
        message,
        combined: message.toLowerCase(),
    };
}

export function isNetworkError(error: unknown): boolean {
    const { combined } = extractErrorDetails(error);
    return (
        combined.includes("enotfound") ||
        combined.includes("eai_again") ||
        combined.includes("no such host") ||
        combined.includes("getaddrinfo") ||
        combined.includes("err_name_not_resolved") ||
        combined.includes("enetunreach") ||
        combined.includes("ehostunreach") ||
        combined.includes("network is unreachable") ||
        combined.includes("etimedout") ||
        combined.includes("esockettimedout") ||
        combined.includes("und_err_connect_timeout") ||
        combined.includes("und_err_headers_timeout") ||
        combined.includes("timed out") ||
        combined.includes("econnrefused") ||
        combined.includes("econnreset") ||
        combined.includes("und_err_socket") ||
        combined.includes("fetch failed")
    );
}

export function formatFriendlyErrorMessage(error: unknown): string {
    const { message, combined } = extractErrorDetails(error);

    if (
        combined.includes("429") ||
        combined.includes("too many requests") ||
        combined.includes("resource_exhausted") ||
        combined.includes("rate limit") ||
        combined.includes("quota exceeded")
    ) {
        return "Rate limit reached (HTTP 429). Please wait for your quota to reset or switch to another account.";
    }

    if (
        combined.includes("enotfound") ||
        combined.includes("eai_again") ||
        combined.includes("no such host") ||
        combined.includes("getaddrinfo") ||
        combined.includes("err_name_not_resolved") ||
        combined.includes("enetunreach") ||
        combined.includes("ehostunreach") ||
        combined.includes("network is unreachable")
    ) {
        return "Cannot reach Google servers (DNS or internet connection issue). Check your internet, VPN, or proxy, then retry.";
    }

    if (
        combined.includes("etimedout") ||
        combined.includes("esockettimedout") ||
        combined.includes("und_err_connect_timeout") ||
        combined.includes("und_err_headers_timeout") ||
        combined.includes("timed out") ||
        combined.includes("aborterror")
    ) {
        return "Connection to Google or Antigravity timed out. Check your network and try again.";
    }

    if (
        combined.includes("unable_to_verify_leaf_signature") ||
        combined.includes("self_signed_cert") ||
        combined.includes("sec_e_untrusted_root") ||
        ((combined.includes("x509") || combined.includes("tls") || combined.includes("ssl")) &&
            combined.includes("certificate"))
    ) {
        return "Secure connection (SSL/TLS) was blocked, possibly by a VPN, proxy, or firewall. Check your network settings.";
    }

    if (
        combined.includes("econnrefused") ||
        combined.includes("econnreset") ||
        combined.includes("und_err_socket") ||
        combined.includes("fetch failed")
    ) {
        return "Unable to connect to Antigravity or Google right now. Check your connection, click Refresh, or reload the window.";
    }

    return message || "An unexpected error occurred.";
}
