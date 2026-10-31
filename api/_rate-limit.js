// Durable fixed-window rate limiting via atomic Supabase/PostgreSQL RPC.
// Enable only after database/rate-limits.sql is applied to the target project.
// No raw email address, IP address, user ID, or resume content is persisted.
const crypto = require("node:crypto");
const { isIP } = require("node:net");
const { json, supabase, normalizeEmail } = require("./_auth");

const ENABLED = process.env.GO_RESUME_RATE_LIMIT_ENABLED === "true";
const RULES = Object.freeze({
  "auth-ip": { limit: 60, windowSeconds: 600 },
  "auth-email": { limit: 12, windowSeconds: 600 },
  "ai-user": { limit: 30, windowSeconds: 3600 },
  "ai-ip": { limit: 100, windowSeconds: 3600 },
  "ml-user": { limit: 120, windowSeconds: 3600 }
});

function trustedIp(req) {
  // Only Vercel-managed client-IP headers may be used in production.
  // Do not use user-controlled X-Forwarded-For or arbitrary headers to
  // construct rate limit identities (they can be spoofed).
  const primary = String(req.headers?.["x-vercel-forwarded-for"] || req.headers?.["x-real-ip"] || "").split(",")[0].trim();
  if (isIP(primary)) return primary;
  // One shared bucket is safer than letting missing-IP traffic bypass limits.
  return "unknown";
}

function identityHash(bucket, subject) {
  const secret = process.env.GO_RESUME_RATE_LIMIT_SALT || process.env.GO_RESUME_SESSION_SECRET;
  if (!secret || secret.trim().length < 24) throw new Error("Missing strong server-side rate limit hashing secret");
  return crypto.createHmac("sha256", secret).update(bucket).update("\x00").update(String(subject)).digest("hex");
}

async function consume(bucket, subject, store = supabase) {
  const rule = RULES[bucket];
  if (!rule || !subject) throw new Error("Invalid rate limit rule or identity");
  const rows = await store("rpc/consume_go_resume_rate_limit", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      p_bucket: bucket,
      p_subject_hash: identityHash(bucket, subject),
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds
    })
  });
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row || typeof row.allowed !== "boolean" ||
      !Number.isInteger(row.retry_after_seconds) || row.retry_after_seconds < 0) {
    throw new Error("Invalid rate limit RPC response");
  }
  return row;
}

async function enforceRateLimits(req, res, checks, store = supabase) {
  if (!ENABLED) return true;
  try {
    for (const [bucket, subject] of checks) {
      const result = await consume(bucket, subject, store);
      if (!result.allowed) {
        const retryAfter = Math.max(1, Math.min(3600, result.retry_after_seconds));
        res.setHeader("Retry-After", String(retryAfter));
        json(res, 429, {
          code: "RATE_LIMITED",
          error: "Too many requests. Please try again later.",
          retryAfterSeconds: retryAfter
        });
        return false;
      }
    }
    return true;
  } catch (_) {
    // Fail closed when enabled. A missing SQL function or database outage
    // must not silently make the costly endpoints unlimited.
    json(res, 503, { code: "RATE_LIMIT_UNAVAILABLE", error: "This service is temporarily unavailable. Please try again later." });
    return false;
  }
}

function authChecks(req, email) {
  return [
    ["auth-ip", trustedIp(req)],
    // Rate-limit each target account independently without storing email.
    ["auth-email", normalizeEmail(email) || "missing-email"]
  ];
}

function aiChecks(req, userId) {
  return [["ai-user", String(userId)], ["ai-ip", trustedIp(req)]];
}

function mlChecks(userId) {
  return [["ml-user", String(userId)]];
}

module.exports = { enforceRateLimits, authChecks, aiChecks, mlChecks, trustedIp, identityHash, RULES };
