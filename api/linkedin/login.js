// GO RESUME — LinkedIn OAuth start
// Required Vercel environment variables:
// LINKEDIN_CLIENT_ID
// LINKEDIN_REDIRECT_URI

export default function handler(req, res) {
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URI;

    if (!clientId || !redirectUri) {
        return res.status(500).json({
            error: "LinkedIn OAuth is not configured. Add LINKEDIN_CLIENT_ID and LINKEDIN_REDIRECT_URI in Vercel."
        });
    }

    const state = cryptoRandomState();
    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        state,
        scope: "openid profile email"
    });

    // Short-lived OAuth state cookie. It is used by callback.js to prevent
    // accepting a callback that was not initiated by GO RESUME.
    res.setHeader("Set-Cookie", `goResumeLinkedInState=${encodeURIComponent(state)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    return res.redirect(`https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
}

function cryptoRandomState() {
    const bytes = new Uint8Array(24);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}
