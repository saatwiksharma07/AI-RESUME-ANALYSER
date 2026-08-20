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

    if (error) {
        return redirectWithError(res, error_description || error);
    }

    const cookies = parseCookies(req.headers.cookie || "");
    if (!state || !cookies.goResumeLinkedInState || state !== cookies.goResumeLinkedInState) {
        return res.status(400).send("Invalid LinkedIn OAuth state.");
    }

    if (!code) return res.status(400).send("Missing LinkedIn authorization code.");

    const required = ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_REDIRECT_URI", "GO_RESUME_SESSION_SECRET"];
    const missing = required.filter(name => !process.env[name]);
    if (missing.length) return res.status(500).send(`Missing Vercel environment variables: ${missing.join(", ")}`);

    try {
        const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                code,
                redirect_uri: process.env.LINKEDIN_REDIRECT_URI,
                client_id: process.env.LINKEDIN_CLIENT_ID,
                client_secret: process.env.LINKEDIN_CLIENT_SECRET
            })
        });

        const token = await tokenResponse.json();
        if (!tokenResponse.ok || !token.access_token) {
            console.error("LinkedIn token exchange failed", token);
            return redirectWithError(res, "LinkedIn authorization could not be completed.");
        }

        const profileResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
            headers: { Authorization: `Bearer ${token.access_token}` }
        });
        const profile = await profileResponse.json();

        if (!profileResponse.ok) {
            console.error("LinkedIn userinfo failed", profile);
            return redirectWithError(res, "LinkedIn profile information could not be read.");
        }

        // Only store the minimum non-sensitive identity data in the signed cookie.
        // The LinkedIn access token itself is deliberately never sent to the browser.
        const linkedInIdentity = {
            sub: profile.sub || "",
            name: profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(" "),
            email: profile.email || "",
            picture: profile.picture || "",
            connectedAt: Date.now()
        };

        const session = signPayload(linkedInIdentity, process.env.GO_RESUME_SESSION_SECRET);
        res.setHeader("Set-Cookie", [
            `goResumeLinkedInState=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
            `goResumeLinkedIn=${encodeURIComponent(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`
        ]);

        return res.redirect(`${HOME_PATH}?linkedin=connected`);
    } catch (err) {
        console.error("LinkedIn callback error", err);
        return redirectWithError(res, "LinkedIn connection failed. Please try again.");
    }
}

function signPayload(payload, secret) {
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    return `${encoded}.${signature}`;
}

function parseCookies(header) {
    return Object.fromEntries(header.split(";").map(part => {
        const index = part.indexOf("=");
        if (index < 0) return [part.trim(), ""];
        return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
    }));
}

function redirectWithError(res, message) {
    return res.redirect(`${HOME_PATH}?linkedin=error&message=${encodeURIComponent(message)}`);
}
