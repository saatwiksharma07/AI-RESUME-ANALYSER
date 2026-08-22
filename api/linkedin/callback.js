// GO RESUME — LinkedIn OAuth callback
// Required Vercel environment variables:
// LINKEDIN_CLIENT_ID
// LINKEDIN_CLIENT_SECRET
// LINKEDIN_REDIRECT_URI
// GO_RESUME_SESSION_SECRET

import crypto from "node:crypto";

const HOME_PATH = "/frontend/home.html";

export default async function handler(req, res) {
    const { code, state, error, error_description } = req.query || {};
    const cookies = parseCookies(req.headers.cookie || "");
    const returnHome = getReturnHome(req, cookies.goResumeLinkedInReturnOrigin);

    if (error) return redirectWithError(res, friendlyError(error_description || error), returnHome);

    if (!state || !cookies.goResumeLinkedInState || state !== cookies.goResumeLinkedInState) {
        return redirectWithError(res, "The LinkedIn sign-in session expired. Please connect again.", returnHome);
    }

    if (!code) {
        return redirectWithError(res, "LinkedIn did not return an authorization code. Please try again.", returnHome);
    }

    const config = {
        clientId: env("LINKEDIN_CLIENT_ID"),
        clientSecret: env("LINKEDIN_CLIENT_SECRET"),
        redirectUri: env("LINKEDIN_REDIRECT_URI"),
        sessionSecret: env("GO_RESUME_SESSION_SECRET")
    };

    const missing = [];
    if (!config.clientId) missing.push("LINKEDIN_CLIENT_ID");
    if (!config.clientSecret) missing.push("LINKEDIN_CLIENT_SECRET");
    if (!config.redirectUri) missing.push("LINKEDIN_REDIRECT_URI");
    if (!config.sessionSecret) missing.push("GO_RESUME_SESSION_SECRET");
    if (missing.length) return redirectWithError(res, `Server configuration is incomplete: ${missing.join(", ")}`, returnHome);

    try {
        const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                code: String(code),
                client_id: config.clientId,
                client_secret: config.clientSecret,
                redirect_uri: config.redirectUri
            }).toString()
        });

        const token = await safeJson(tokenResponse);
        if (!tokenResponse.ok || !token.access_token) {
            console.error("LinkedIn token exchange failed", { status: tokenResponse.status, error: token?.error, error_description: token?.error_description, message: token?.message });
            return redirectWithError(res, explainTokenError(token, tokenResponse.status), returnHome);
        }

        const profileResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" }
        });
        const profile = await safeJson(profileResponse);

        if (!profileResponse.ok) {
            console.error("LinkedIn userinfo failed", { status: profileResponse.status, error: profile?.error, message: profile?.message });
            return redirectWithError(res, "LinkedIn approved the sign-in, but GO RESUME could not read the profile. Check that the OpenID Connect product is enabled for the LinkedIn app.", returnHome);
        }

        const linkedInIdentity = {
            sub: String(profile.sub || ""),
            name: String(profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(" ")),
            email: String(profile.email || ""),
            picture: String(profile.picture || ""),
            connectedAt: Date.now()
        };

        if (!linkedInIdentity.sub) return redirectWithError(res, "LinkedIn did not return a member identity for this app.", returnHome);

        const session = signPayload(linkedInIdentity, config.sessionSecret);
        res.setHeader("Set-Cookie", [
            "goResumeLinkedInState=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
            "goResumeLinkedInReturnOrigin=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
            `goResumeLinkedIn=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`
        ]);

        return res.redirect(302, `${returnHome}?linkedin=connected`);
    } catch (err) {
        console.error("LinkedIn callback error", err);
        return redirectWithError(res, "LinkedIn connection failed on the server. Please try again.", returnHome);
    }
}

function env(name) { return String(process.env[name] || "").trim(); }
async function safeJson(response) { try { return await response.json(); } catch (_) { return {}; } }

function explainTokenError(data, status) {
    const raw = String(data?.error_description || data?.message || data?.error || "").trim();
    const normalized = raw.toLowerCase();
    if (normalized.includes("client authentication failed") || normalized.includes("invalid_client")) return "LinkedIn rejected the client credentials. Replace LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Vercel with the exact current values from your LinkedIn app, without quotes or extra spaces, then redeploy.";
    if (normalized.includes("redirect uri") || normalized.includes("invalid_redirect_uri")) return "The redirect URI does not match. LINKEDIN_REDIRECT_URI in Vercel, the LinkedIn Auth settings, and the OAuth request must be exactly the same URL.";
    if (normalized.includes("authorization code") || normalized.includes("code verifier") || normalized.includes("code not found")) return "The LinkedIn authorization code expired or no longer matches this sign-in attempt. Please start the connection again and approve it once.";
    if (raw) return raw.slice(0, 220);
    return `LinkedIn could not exchange the authorization code (HTTP ${status || "error"}).`;
}

function friendlyError(message) {
    const text = String(message || "LinkedIn authorization was cancelled.").trim();
    if (/cancel/i.test(text)) return "LinkedIn authorization was cancelled.";
    return text.slice(0, 220);
}

function signPayload(payload, secret) {
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    return `${encoded}.${signature}`;
}

function parseCookies(header) {
    return Object.fromEntries(header.split(";").filter(Boolean).map(part => {
        const index = part.indexOf("=");
        if (index < 0) return [part.trim(), ""];
        return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
    }));
}

function getReturnHome(req, value) {
    const requestOrigin = `${String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim()}://${String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim()}`;
    const fallback = `${requestOrigin}${HOME_PATH}`;
    try {
        const url = new URL(String(value || ""));
        if (url.protocol !== "https:" && url.protocol !== "http:") return fallback;
        return `${url.origin}${HOME_PATH}`;
    } catch (_) { return fallback; }
}

function redirectWithError(res, message, returnHome) {
    return res.redirect(302, `${returnHome}?linkedin=error&message=${encodeURIComponent(message)}`);
}
