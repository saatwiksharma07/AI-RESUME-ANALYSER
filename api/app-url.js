// GO RESUME — canonical application origin
// Vercel preview/deployment URLs are temporary. Authentication and OAuth must
// stay on the project's stable production origin so HttpOnly cookies remain
// available after redirects.

export default function handler(req, res) {
    const origin = getCanonicalOrigin(req);
    res.setHeader("Cache-Control", "no-store");
    // Report feature readiness without another serverless function.
    // Never expose the email provider key or OTP hashing secret.
    const otpSecret = process.env.GO_RESUME_OTP_SECRET || process.env.GO_RESUME_SESSION_SECRET || "";
    const from = process.env.GO_RESUME_EMAIL_FROM || "";
    const emailVerificationEnabled =
        process.env.GO_RESUME_EMAIL_VERIFICATION_ENABLED === "true" &&
        process.env.GO_RESUME_RATE_LIMIT_ENABLED === "true" &&
        otpSecret.trim().length >= 32 &&
        Boolean(process.env.RESEND_API_KEY?.trim()) &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from);
    return res.status(200).json({ origin, emailVerificationEnabled });
}

function getCanonicalOrigin(req) {
    const configured = String(process.env.GO_RESUME_APP_URL || "").trim();
    const vercelProduction = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || "").trim();
    const redirectUri = String(process.env.LINKEDIN_REDIRECT_URI || "").trim();

    for (const candidate of [configured, vercelProduction, redirectUri]) {
        try {
            const value = candidate.includes("://") ? candidate : `https://${candidate}`;
            return new URL(value).origin;
        } catch (_) {}
    }

    try {
        const host = String(req.headers?.host || "").split(",")[0].trim();
        const proto = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
        if (host) return new URL(`${proto}://${host}`).origin;
    } catch (_) {}

    return "";
}
