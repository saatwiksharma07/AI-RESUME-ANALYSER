// GO RESUME — LinkedIn OAuth start
// Uses a signed, short-lived OAuth state instead of relying on a browser cookie.
// This keeps the flow working when Vercel/LinkedIn redirects cross aliases.

import crypto from "node:crypto";

export default function handler(req, res) {
    const clientId = env("LINKEDIN_CLIENT_ID");
    const redirectUri = env("LINKEDIN_REDIRECT_URI");
    const sessionSecret = env("GO_RESUME_SESSION_SECRET");

    if (!clientId || !redirectUri || !sessionSecret) {
        return res.status(500).json({
            error: "LinkedIn OAuth is not configured correctly on the server."
        });
    }

    if (!isValidRedirectUri(redirectUri)) {
        return res.status(500).json({ error: "LINKEDIN_REDIRECT_URI must be an absolute HTTPS URL." });
    }

    const state = signState({
        nonce: crypto.randomBytes(24).toString("hex"),
        origin: getSafeReturnOrigin(req, redirectUri),
        exp: Date.now() + 10 * 60 * 1000
    }, sessionSecret);

    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile email"
    });

    res.setHeader("Cache-Control", "no-store");
    return res.redirect(302, `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
}

function env(name) { return String(process.env[name] || "").trim(); }

function isValidRedirectUri(value) {
    try { return new URL(value).protocol === "https:"; }
    catch (_) { return false; }
}

function getRequestOrigin(req) {
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
    try { return host ? new URL(`${proto}://${host}`).origin : ""; }
    catch (_) { return ""; }
}

function getSafeReturnOrigin(req, redirectUri) {
    const requestOrigin = getRequestOrigin(req);
    const fallback = requestOrigin || new URL(redirectUri).origin;
    const referer = String(req.headers.referer || req.headers.referrer || "").trim();
    try {
        const origin = new URL(referer).origin;
        // Only preserve the app origin when it is the same deployment serving
        // this OAuth endpoint. This prevents arbitrary open redirects.
        if (origin === requestOrigin) return origin;
    } catch (_) {}
    return fallback;
}

function signState(payload, secret) {
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    return `${encoded}.${signature}`;
}
