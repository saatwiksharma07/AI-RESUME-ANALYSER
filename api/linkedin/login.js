// GO RESUME — LinkedIn OAuth start
// Uses a signed, short-lived OAuth state.
// The callback stores the LinkedIn identity in an HttpOnly cookie, so the
// OAuth return URL must stay on the same origin as LINKEDIN_REDIRECT_URI.

import crypto from "node:crypto";

export default async function handler(req, res) {
    const { getCurrentUser } = await import("../_auth.js");
    const currentUser = await getCurrentUser(req).catch(() => null);
    if (!currentUser?.id) return res.status(401).json({ error: "Sign in to GO RESUME before connecting LinkedIn." });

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

    // The LinkedIn callback sets an HttpOnly cookie. Never return the user to
    // a different Vercel preview alias, because cookies cannot cross aliases.
    // Always use the callback origin for the OAuth return URL.
    const callbackOrigin = new URL(redirectUri).origin;

    const state = signState({
        nonce: crypto.randomBytes(24).toString("hex"),
        userId: String(currentUser.id),
        origin: callbackOrigin,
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

function signState(payload, secret) {
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    return `${encoded}.${signature}`;
}
