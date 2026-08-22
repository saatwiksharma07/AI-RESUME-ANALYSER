// GO RESUME — LinkedIn connected identity
import crypto from "node:crypto";

export default function handler(req, res) {
    const cookies = parseCookies(req.headers.cookie || "");
    const token = cookies.goResumeLinkedIn;
    const secret = process.env.GO_RESUME_SESSION_SECRET;

    // "Not connected" is a normal application state, not a server failure.
    // Always return 200 so routine status checks do not create noisy 401 errors
    // in the browser console.
    if (!token || !secret) return res.status(200).json({ connected: false });

    try {
        const [payload, signature] = token.split(".");
        if (!payload || !signature) throw new Error("Malformed session");

        const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
        const actual = Buffer.from(signature);
        const expectedBuffer = Buffer.from(expected);

        if (actual.length !== expectedBuffer.length || !crypto.timingSafeEqual(actual, expectedBuffer)) {
            throw new Error("Invalid signature");
        }

        const identity = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (!identity || !identity.sub) throw new Error("Invalid identity");

        return res.status(200).json({ connected: true, profile: identity });
    } catch (_) {
        // Invalid or expired sessions are also represented as a normal,
        // reconnectable state. This prevents repeated console errors during
        // routine resume analysis and lets the UI show "Not connected".
        return res.status(200).json({ connected: false });
    }
}

function parseCookies(header) {
    return Object.fromEntries(header.split(";").filter(Boolean).map(part => {
        const index = part.indexOf("=");
        if (index < 0) return [part.trim(), ""];
        return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
    }));
}
