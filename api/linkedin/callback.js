// GO RESUME — LinkedIn OAuth callback
// LinkedIn ownership is persisted server-side in Supabase and is always tied
// to the currently authenticated GO RESUME user. No LinkedIn identity token is
// stored in the browser.

import crypto from "node:crypto";
import auth from "../_auth.js";

const { getCurrentUser, supabase } = auth;
const HOME_PATH = "/frontend/home.html";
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
    if (stateData.userId && String(stateData.userId) !== String(currentUser.id)) {
        return redirectWithError(res, "Your GO RESUME account changed while LinkedIn was connecting. Please start the connection again.", returnHome);
    }
    if (!code) return redirectWithError(res, "LinkedIn did not return an authorization code. Please try again.", returnHome);

    const config = {
        clientId: env("LINKEDIN_CLIENT_ID"),
        clientSecret: env("LINKEDIN_CLIENT_SECRET"),
        redirectUri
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
                grant_type: "authorization_code",
                code: String(code),
                client_id: config.clientId,
                client_secret: config.clientSecret,
                redirect_uri: config.redirectUri
            }).toString()
        }, LINKEDIN_FETCH_TIMEOUT_MS);

        const token = await safeJson(tokenResponse);
        if (!tokenResponse.ok || !token.access_token) {
            return redirectWithError(res, explainTokenError(token, tokenResponse.status), returnHome);
        }

        const profileResponse = await fetchWithTimeout("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${token.access_token}`, Accept: "application/json" }
        }, LINKEDIN_FETCH_TIMEOUT_MS);

        const profile = await safeJson(profileResponse);
        if (!profileResponse.ok) {
            return redirectWithError(res, "LinkedIn approved the connection, but GO RESUME could not read the profile. Check that the OpenID Connect product is enabled for the LinkedIn app.", returnHome);
        }

        const sub = String(profile.sub || "").trim();
        if (!sub) return redirectWithError(res, "LinkedIn did not return a member identity for this app.", returnHome);

        // Never silently move an existing LinkedIn identity between GO RESUME
        // accounts. The LinkedIn subject is globally unique within this app.
        const existingRows = await supabase(
            `linkedin_connections?select=user_id&linkedin_sub=eq.${encodeURIComponent(sub)}&limit=1`
        );
        const existing = Array.isArray(existingRows) ? existingRows[0] : null;
        if (existing?.user_id && String(existing.user_id) !== String(currentUser.id)) {
            return redirectWithError(
                res,
                "This LinkedIn account is already connected to another GO RESUME account. Sign into that account to disconnect it before connecting here.",
                returnHome
            );
        }

        const givenName = String(profile.given_name || "");
        const familyName = String(profile.family_name || "");
        const fallbackName = [givenName, familyName].filter(Boolean).join(" ");
        const record = {
            user_id: String(currentUser.id),
            linkedin_sub: sub,
            linkedin_name: String(profile.name || fallbackName),
            linkedin_given_name: givenName,
            linkedin_family_name: familyName,
            linkedin_email: String(profile.email || ""),
            linkedin_picture: String(profile.picture || ""),
            linkedin_locale: profile.locale || null,
            connected_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        try {
            await supabase("linkedin_connections?on_conflict=user_id", {
                method: "POST",
                headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
                body: JSON.stringify(record)
            });
        } catch (dbError) {
            if (dbError?.status === 409 || dbError?.code === "23505") {
                return redirectWithError(
                    res,
                    "This LinkedIn account is already connected to another GO RESUME account. Sign into that account to disconnect it before connecting here.",
                    returnHome
                );
            }
            throw dbError;
        }

        // Clear any legacy cookie from the old cookie-only implementation.
        res.setHeader("Set-Cookie", "goResumeLinkedIn=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
        res.setHeader("Cache-Control", "no-store");
        return res.redirect(302, `${returnHome}?linkedin=connected`);
    } catch (err) {
        // Do not log upstream error objects: they can contain account or OAuth data.
        console.error("LinkedIn callback error", {
            category: String(err?.name || "Error").slice(0, 40),
            status: Number.isInteger(err?.status) ? err.status : undefined
        });
        const message = err?.name === "AbortError"
            ? "LinkedIn took too long to respond. Please try connecting again."
            : "LinkedIn connection failed on the server. Please try again.";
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

async function safeJson(response) {
    try { return await response.json(); } catch (_) { return {}; }
}

function explainTokenError(data, status) {
    const raw = String(data?.error_description || data?.message || data?.error || "").trim();
    const normalized = raw.toLowerCase();
    if (normalized.includes("client authentication failed") || normalized.includes("invalid_client")) return "LinkedIn rejected the client credentials. Check LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Vercel.";
    if (normalized.includes("redirect uri") || normalized.includes("invalid_redirect_uri")) return "The redirect URI does not match the LinkedIn app settings.";
    if (normalized.includes("authorization code") || normalized.includes("code verifier") || normalized.includes("code not found")) return "The LinkedIn authorization code expired or was already used. Please start the connection again.";
    // Never reflect arbitrary provider responses into a redirect URL or history.
    return `LinkedIn could not exchange the authorization code (HTTP ${Number.isInteger(status) ? status : "error"}).`;
}

function friendlyError(message) {
    const text = String(message || "").trim();
    return /cancel|denied|access_denied/i.test(text)
        ? "LinkedIn authorization was cancelled."
        : "LinkedIn authorization could not be completed. Please try again.";
}

function verifyState(value, secret) {
    const [encoded, signature] = String(value || "").split(".");
    if (!encoded || !signature) return null;
    const expected = cryptoHmac(secret, encoded);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
        const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
        const origin = new URL(String(data.origin || "")).origin;
        if (!Number.isFinite(Number(data.exp)) || Number(data.exp) < Date.now()) return null;
        return { origin, userId: data.userId ? String(data.userId) : "", exp: Number(data.exp) };
    } catch (_) { return null; }
}

function cryptoHmac(secret, value) {
    return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function timingSafeEqual(a, b) {
    return crypto.timingSafeEqual(a, b);
}

function getFallbackHome(req, redirectUri) {
    try {
        const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
        const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
        if (host) return `${new URL(`${proto}://${host}`).origin}${HOME_PATH}`;
    } catch (_) {}
    try { return `${new URL(String(redirectUri || "")).origin}${HOME_PATH}`; }
    catch (_) { return HOME_PATH; }
}

function redirectWithError(res, message, returnHome) {
    return res.redirect(302, `${returnHome}?linkedin=error&message=${encodeURIComponent(message)}`);
}
