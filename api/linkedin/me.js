// GO RESUME — LinkedIn connected identity
import crypto from "node:crypto";

export default function handler(req, res) {
    const cookies = parseCookies(req.headers.cookie || "");
    const token = cookies.goResumeLinkedIn;
    const secret = process.env.GO_RESUME_SESSION_SECRET;

    if (!token || !secret) return res.status(401).json({ connected: false });

    try {
        const [payload, signature] = token.split(".");
        if (!payload || !signature) throw new Error("Malformed session");

        const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
        if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
            throw new Error("Invalid signature");
        }

        const identity = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        return res.status(200).json({ connected: true, profile: identity });
    } catch (_) {
        return res.status(401).json({ connected: false });
    }
}

function parseCookies(header) {
    return Object.fromEntries(header.split(";").map(part => {
        const index = part.indexOf("=");
        if (index < 0) return [part.trim(), ""];
        return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
    }));
}
