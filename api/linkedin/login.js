// GO RESUME — LinkedIn OAuth start
// Uses LinkedIn OpenID Connect.
// Required Vercel environment variables:
// LINKEDIN_CLIENT_ID
// LINKEDIN_REDIRECT_URI

import crypto from "node:crypto";

export default function handler(req, res) {
    const clientId = env("LINKEDIN_CLIENT_ID");
    const redirectUri = env("LINKEDIN_REDIRECT_URI");

    if (!clientId || !redirectUri) {
        return res.status(500).json({
            error: "LinkedIn OAuth is not configured. Add LINKEDIN_CLIENT_ID and LINKEDIN_REDIRECT_URI in Vercel."
        });
    }

    if (!isValidRedirectUri(redirectUri)) {
        return res.status(500).json({
            error: "LINKEDIN_REDIRECT_URI must be an absolute HTTPS URL."
        });
    }

    const state = crypto.randomBytes(24).toString("hex");
    const returnOrigin = getSafeReturnOrigin(req, redirectUri);
    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile email"
    });

    // Preserve both the OAuth state and the exact app origin that started the
    // connection. Browser localStorage is origin-specific, so returning to a
    // different Vercel/custom-domain origin would make the app appear logged out.
    res.setHeader("Set-Cookie", [
        `goResumeLinkedInState=${encodeURIComponent(state)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
        `goResumeLinkedInReturnOrigin=${encodeURIComponent(returnOrigin)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`
    ]);

    return res.redirect(302, `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
}

function env(name) {
    return String(process.env[name] || "").trim();
}

function isValidRedirectUri(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:";
    } catch (_) {
        return false;
    }
}

function getSafeReturnOrigin(req, redirectUri) {
    const fallback = new URL(redirectUri).origin;
    const referer = String(req.headers.referer || req.headers.referrer || "").trim();
    try {
        const url = new URL(referer);
        if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch (_) {}

    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
    if (host) {
        try { return new URL(`${proto}://${host}`).origin; }
        catch (_) {}
    }
    return fallback;
}
