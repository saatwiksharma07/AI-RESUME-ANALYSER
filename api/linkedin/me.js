// GO RESUME — LinkedIn connected identity
// The HttpOnly cookie is the canonical browser session. An Authorization
// bearer token is accepted only as a compatibility fallback for older sessions.
import crypto from "node:crypto";
import auth from "../_auth.js";

const { getCurrentUser } = auth;

export default async function handler(req, res) {
    const secret = String(process.env.GO_RESUME_SESSION_SECRET || "").trim();
    const cookies = parseCookies(req.headers.cookie || "");
    const cookieToken = cookies.goResumeLinkedIn || "";
    const bearerToken = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();

    res.setHeader("Cache-Control", "no-store");
    if (!secret) return res.status(200).json({ connected: false, reason: "server_secret_missing" });

    const currentUser = await getCurrentUser(req).catch(() => null);
    if (!currentUser?.id) return res.status(200).json({ connected: false });

    // Prefer the HttpOnly cookie so an old/stale browser token cannot override
    // a valid LinkedIn connection stored by the current OAuth callback.
    const identity = verifyToken(cookieToken, secret) || verifyToken(bearerToken, secret);
    if (!identity) return res.status(200).json({ connected: false });
    if (String(identity.userId || "") !== String(currentUser.id)) return res.status(200).json({ connected: false });

    return res.status(200).json({ connected: true, profile: identity });
}

function verifyToken(token, secret) {
    try {
        const [payload, signature] = String(token).split(".");
        if (!payload || !signature) return null;
        const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
        const actual = Buffer.from(signature);
        const expectedBuffer = Buffer.from(expected);
        if (actual.length !== expectedBuffer.length || !crypto.timingSafeEqual(actual, expectedBuffer)) return null;
        const identity = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!identity || !identity.sub) return null;
        if (identity.exp && Number(identity.exp) < Date.now()) return null;
        return identity;
    } catch (_) { return null; }
}

function parseCookies(header) {
    return String(header).split(";").filter(Boolean).reduce((out, part) => {
        const index = part.indexOf("=");
        if (index < 0) return out;
        const key = part.slice(0, index).trim();
        if (!key) return out;
        try {
            out[key] = decodeURIComponent(part.slice(index + 1).trim());
        } catch (_) {
            // Ignore malformed cookies rather than turning an invalid browser
            // value into a 500 response from the identity endpoint.
        }
        return out;
    }, {});
}
