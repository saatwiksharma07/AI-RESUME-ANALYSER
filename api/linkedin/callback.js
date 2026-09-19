// GO RESUME — LinkedIn OAuth callback
// Uses a signed state for OAuth validation and a signed LinkedIn identity token.
// The identity is kept in an HttpOnly cookie; no OAuth/session token is exposed
// to browser JavaScript, URL fragments, or sessionStorage.

import crypto from "node:crypto";
import auth from "../_auth.js";

const { getCurrentUser } = auth;

const HOME_PATH = "/frontend/home.html";
const LINKEDIN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const LINKEDIN_FETCH_TIMEOUT_MS = 15_000;

export default async function handler(req, res) {
    const { code, state, error, error_description } = req.query || {};
    const sessionSecret = env("GO_RESUME_SESSION_SECRET");
    const redirectUri = env("LINKEDIN_REDIRECT_URI");
    const fallbackHome = getFallbackHome(req, redirectUri);

    if (error) return redirectWithError(res, friendlyError(error_description || error), fallbackHome);
    if (!sessionSecret) return redirectWithError(res, "Server configuration is incomplete: GO_RESUME_SESSION_SECRET", fallbackHome);

    const stateData = verifyState(state, sessionSecret);
    const currentUser = await getCurrentUser(req).catch(() => null);
    const returnHome = stateData ? `${stateData.origin}${HOME_PATH}` : fallbackHome;
    if (!stateData) return redirectWithError(res, "The LinkedIn connection session expired or could not be verified. Please connect again.", fallbackHome);
    if (!currentUser?.id) return redirectWithError(res, "You must be signed in to connect LinkedIn to your GO RESUME account.", returnHome);
    if (stateData.userId && String(stateData.userId) !== String(currentUser.id)) return redirectWithError(res, "Your GO RESUME account changed while LinkedIn was connecting. Please start the connection again.", returnHome);
    if (!code) return redirectWithError(res, "LinkedIn did not return an authorization code. Please try again.", returnHome);

    const config = {
        clientId: env("LINKEDIN_CLIENT_ID"),
        clientSecret: env("LINKEDIN_CLIENT_SECRET"),
        redirectUri,
        sessionSecret
    };
    const missing = [];
    if (!config.clientId) missing.push("LINKEDIN_CLIENT_ID");
    if (!config.clientSecret) missing.push("LINKEDIN_CLIENT_SECRET");
    if (!config.redirectUri) missing.push("LINKEDIN_REDIRECT_URI");
    if (missing.length) return redirectWithError(res, `Server configuration is incomplete: ${missing.join(", ")}`, returnHome);

    try {
        const tokenResponse = await fetchWithTimeout("https://www.linkedin.com/oauth/v2/accessToken", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
            body: new URLSearchParams({
                grant_type: "authorization_code", code: String(code), client_id: config.clientId,
                client_secret: config.clientSecret, redirect_uri: config.redirectUri
            }).toString()
        }, LINKEDIN_FETCH_TIMEOUT_MS);
        const token = await safeJson(tokenResponse);
        if (!tokenResponse.ok || !token.access_token) return redirectWithError(res, explainTokenError(token, tokenResponse.status), returnHome);

        const profileResponse = await fetchWithTimeout("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" }
        }, LINKEDIN_FETCH_TIMEOUT_MS);
        const profile = await safeJson(profileResponse);
        if (!profileResponse.ok) return redirectWithError(res, "LinkedIn approved the sign-in, but GO RESUME could not read the profile. Check that the OpenID Connect product is enabled for the LinkedIn app.", returnHome);

        const givenName = String(profile.given_name || "");
        const familyName = String(profile.family_name || "");
        const fallbackName = [givenName, familyName].filter(Boolean).join(" ");
        const linkedInIdentity = {
            userId: String(currentUser.id),
            sub: String(profile.sub || ""),
            name: String(profile.name || fallbackName),
            given_name: givenName,
            family_name: familyName,
            email: String(profile.email || ""),
            picture: String(profile.picture || ""),
            locale: profile.locale || null,
            connectedAt: Date.now(),
            exp: Date.now() + LINKEDIN_TTL_MS
        };
        if (!linkedInIdentity.sub) return redirectWithError(res, "LinkedIn did not return a member identity for this app.", returnHome);

        const session = signPayload(linkedInIdentity, config.sessionSecret);
        res.setHeader("Set-Cookie", `goResumeLinkedIn=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`);
        res.setHeader("Cache-Control", "no-store");
        // The session is intentionally not placed in a URL fragment. The browser
        // authenticates future /api/linkedin/me requests with the HttpOnly cookie.
        return res.redirect(302, `${returnHome}?linkedin=connected`);
    } catch (err) {
        console.error("LinkedIn callback error", err);
        const message = err?.name === "AbortError" ? "LinkedIn took too long to respond. Please try connecting again." : "LinkedIn connection failed on the server. Please try again.";
        return redirectWithError(res, message, returnHome);
    }
}

function env(name) { return String(process.env[name] || "").trim(); }
async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try { return await fetch(url, { ...options, signal: controller.signal }); }
    finally { clearTimeout(timer); }
}
async function safeJson(response) { try { return await response.json(); } catch (_) { return {}; } }
function explainTokenError(data, status) {
    const raw = String(data?.error_description || data?.message || data?.error || "").trim();
    const normalized = raw.toLowerCase();
    if (normalized.includes("client authentication failed") || normalized.includes("invalid_client")) return "LinkedIn rejected the client credentials. Check LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Vercel.";
    if (normalized.includes("redirect uri") || normalized.includes("invalid_redirect_uri")) return "The redirect URI does not match the LinkedIn app settings.";
    if (normalized.includes("authorization code") || normalized.includes("code verifier") || normalized.includes("code not found")) return "The LinkedIn authorization code expired or was already used. Please start the connection again.";
    return raw ? raw.slice(0, 220) : `LinkedIn could not exchange the authorization code (HTTP ${status || "error"}).`;
}
function friendlyError(message) { const text = String(message || "LinkedIn authorization was cancelled.").trim(); return /cancel/i.test(text) ? "LinkedIn authorization was cancelled." : text.slice(0, 220); }
function signPayload(payload, secret) { const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url"); const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url"); return `${encoded}.${signature}`; }
function verifyState(value, secret) {
    const [encoded, signature] = String(value || "").split("."); if (!encoded || !signature) return null;
    const expected = crypto.createHmac("sha256", secret).update(encoded).digest("base64url"); const a = Buffer.from(signature); const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try { const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")); const origin = new URL(String(data.origin || "")).origin; if (!Number.isFinite(Number(data.exp)) || Number(data.exp) < Date.now()) return null; return { origin, userId: data.userId ? String(data.userId) : "", exp: Number(data.exp) }; } catch (_) { return null; }
}
function getFallbackHome(req, redirectUri) { try { const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim(); const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim(); if (host) return `${new URL(`${proto}://${host}`).origin}${HOME_PATH}`; } catch (_) {} try { return `${new URL(String(redirectUri || "")).origin}${HOME_PATH}`; } catch (_) { return HOME_PATH; } }
function redirectWithError(res, message, returnHome) { return res.redirect(302, `${returnHome}?linkedin=error&message=${encodeURIComponent(message)}`); }
