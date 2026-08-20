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
    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile email"
    });

    // Short-lived OAuth state cookie. It is used by callback.js to prevent
    // accepting a callback that was not initiated by GO RESUME.
    res.setHeader(
        "Set-Cookie",
        `goResumeLinkedInState=${encodeURIComponent(state)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`
    );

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
