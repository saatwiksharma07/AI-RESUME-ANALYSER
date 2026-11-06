const crypto = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);
const SESSION_COOKIE = "go_resume_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const MAX_PASSWORD_LENGTH = 256;

function json(res, status, body) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}

function isSameOriginRequest(req) {
  const origin = String(req.headers?.origin || "").trim();
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "").split(",")[0].trim();
    const protocol = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim().toLowerCase();
    if (!host) return true;
    return parsed.host === host && parsed.protocol === `${protocol}:`;
  } catch (_) {
    return false;
  }
}

// Guard the parsed body too: Content-Length may be absent or inaccurate.
function requestTooLarge(req, maxBytes) {
  const declaredBytes = Number(req.headers?.["content-length"] ?? 0);
  if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) return true;
  if (req.body == null) return false;
  try {
    const serialized = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    return Buffer.byteLength(serialized || "", "utf8") > maxBytes;
  } catch (_) {
    // Reject un-serializable inputs rather than bypassing the limit.
    return true;
  }
}

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value.trim().replace(/\/$/, "");
}

function supabaseBaseUrl() {
  return env("SUPABASE_URL").replace(/\/rest\/v1\/?$/i, "");
}

function supabaseKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || (() => {
    throw new Error("Missing SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY");
  })();
}

function supabaseHeaders() {
  const key = String(supabaseKey()).trim();
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    Accept: "application/json"
  };
  if (!key.startsWith("sb_secret_")) headers.Authorization = `Bearer ${key}`;
  return headers;
}

async function supabase(path, options = {}) {
  const response = await fetch(`${supabaseBaseUrl()}/rest/v1/${path}`, {
    ...options,
    headers: { ...supabaseHeaders(), ...(options.headers || {}) }
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  if (!response.ok) {
    const error = new Error(data?.message || data?.hint || `Supabase request failed (${response.status})`);
    error.status = response.status;
    error.code = data?.code;
    error.details = data?.details;
    error.data = data;
    throw error;
  }
  return data;
}

function parseCookies(req) {
  const header = req.headers?.cookie || "";
  return header.split(";").reduce((out, part) => {
    const index = part.indexOf("=");
    if (index < 0) return out;
    const key = part.slice(0, index).trim();
    let value = part.slice(index + 1).trim();
    try { value = decodeURIComponent(value); } catch (_) { return out; }
    if (key) out[key] = value;
    return out;
  }, {});
}

function setSessionCookie(res, token, maxAge = SESSION_TTL_MS / 1000) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; Max-Age=${Math.max(0, Math.floor(maxAge))}; Path=/; HttpOnly; SameSite=Lax${secure}`);
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validPassword(password) {
  const value = String(password || "");
  return value.length >= 8 && value.length <= MAX_PASSWORD_LENGTH;
}

function validCredentials(email, password) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && validPassword(password);
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scrypt(String(password), salt, 64);
  return `scrypt$${salt}$${Buffer.from(derived).toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 64) return false;
  const derived = Buffer.from(await scrypt(String(password), salt, expected.length));
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}

function newToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function tokenHash(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

async function createSession(userId) {
  // Keep the session table bounded for active users. Expired rows are never
  // useful for authentication and can otherwise accumulate indefinitely.
  try {
    await supabase(`auth_sessions?user_id=eq.${encodeURIComponent(userId)}&expires_at=lt.${encodeURIComponent(new Date().toISOString())}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    });
  } catch (error) {
    // Session creation remains available if cleanup is temporarily unavailable.
    console.warn("GO RESUME expired-session cleanup skipped", error?.message || error);
  }
  const token = newToken();
  const tokenHashValue = tokenHash(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await supabase("auth_sessions", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ user_id: userId, token_hash: tokenHashValue, expires_at: expiresAt })
  });
  return { token, expiresAt };
}

async function getCurrentUser(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const userFields = process.env.GO_RESUME_EMAIL_VERIFICATION_ENABLED === "true"
    ? "id,name,email,email_verified_at" : "id,name,email";
  const rows = await supabase(`auth_sessions?select=user_id,expires_at,users(${userFields})&token_hash=eq.${encodeURIComponent(tokenHash(token))}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row?.users) return null;
  if (process.env.GO_RESUME_EMAIL_VERIFICATION_ENABLED === "true" &&
      !row.users.email_verified_at) return null;
  return { id: row.users.id, name: row.users.name, email: row.users.email, expiresAt: row.expires_at, token };
}

async function deleteCurrentSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return;
  await supabase(`auth_sessions?token_hash=eq.${encodeURIComponent(tokenHash(token))}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
}

module.exports = {
  json,
  supabase,
  normalizeEmail,
  validPassword,
  validCredentials,
  hashPassword,
  verifyPassword,
  createSession,
  getCurrentUser,
  deleteCurrentSession,
  setSessionCookie,
  clearSessionCookie,
  isSameOriginRequest,
  requestTooLarge
};
