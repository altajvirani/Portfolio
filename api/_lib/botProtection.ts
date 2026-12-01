// Cloudflare & Bot Mitigation Middleware
// Provides threat signature filtering, malicious crawler blocking, rate limiting, and Cloudflare Turnstile verification.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const HUMAN_SESSION_COOKIE_NAME = "portfolio_human_verified";
const HUMAN_SESSION_TTL_SECONDS = 2 * 60 * 60; // 2 hours

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// Malicious User-Agent signatures (vulnerability scanners, aggressive scrapers)
const BLOCKED_UA_SUBSTRINGS = [
  "sqlmap",
  "nikto",
  "havij",
  "acunetix",
  "nmap",
  "masscan",
  "zgrab",
  "wpscan",
  "dirbuster",
  "gobuster",
  "nessus",
  "openvas",
  "burpcollaborator",
];

// Malicious path signatures (common automated CMS/exploit probes)
const BLOCKED_PATH_PATTERNS = [
  /\/\.env/i,
  /\/\.git/i,
  /\/wp-login\.php/i,
  /\/wp-admin/i,
  /\/xmlrpc\.php/i,
  /\/phpmyadmin/i,
  /\/pma/i,
  /\/actuator/i,
  /\/etc\/passwd/i,
  /\.\.\//,
  /\.\.%2f/i,
  /<script[\s>]/i,
];

export interface ClientSecurityContext {
  clientIp: string;
  isCloudflare: boolean;
  country: string | null;
  rayId: string | null;
  userAgent: string;
}

export function extractClientSecurityContext(request: Request): ClientSecurityContext {
  const headers = request.headers;
  const cfConnectingIp = headers.get("cf-connecting-ip");
  const xForwardedFor = headers.get("x-forwarded-for");
  const xRealIp = headers.get("x-real-ip");

  const clientIp = cfConnectingIp || (xForwardedFor ? xForwardedFor.split(",")[0].trim() : xRealIp) || "127.0.0.1";
  const isCloudflare = Boolean(headers.get("cf-ray") || cfConnectingIp);
  const country = headers.get("cf-ipcountry") || null;
  const rayId = headers.get("cf-ray") || null;
  const userAgent = headers.get("user-agent") || "";

  return { clientIp, isCloudflare, country, rayId, userAgent };
}

/**
 * Checks for known malicious bot signatures, path traversal, or probing patterns.
 */
export function evaluateThreatSignatures(request: Request): { blocked: boolean; reason?: string } {
  const url = new URL(request.url);
  const ua = (request.headers.get("user-agent") || "").toLowerCase();

  // 1. Check User-Agent blacklist
  for (const blocked of BLOCKED_UA_SUBSTRINGS) {
    if (ua.includes(blocked)) {
      return { blocked: true, reason: `Blocked scanner user-agent: ${blocked}` };
    }
  }

  // 2. Check Path/Query patterns
  const fullTarget = url.pathname + url.search;
  for (const pattern of BLOCKED_PATH_PATTERNS) {
    if (pattern.test(fullTarget)) {
      return { blocked: true, reason: `Blocked malicious path signature: ${pattern}` };
    }
  }

  return { blocked: false };
}

/**
 * Sliding window in-memory rate limiter.
 * @param key unique identifier (e.g. IP + endpoint)
 * @param maxRequests maximum allowed requests within window
 * @param windowMs time window in milliseconds (default 60s)
 */
export function checkRateLimit(
  key: string,
  maxRequests: number = 60,
  windowMs: number = 60_000,
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetInMs: windowMs };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetInMs: Math.max(0, entry.resetAt - now) };
  }

  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count, resetInMs: Math.max(0, entry.resetAt - now) };
}

/**
 * Cleans expired rate limit entries periodically.
 */
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) rateLimitMap.delete(key);
  }
}, 120_000).unref?.();

/**
 * Validates Cloudflare Turnstile token if configured.
 */
export async function verifyCloudflareTurnstile(
  token: string,
  remoteIp?: string,
): Promise<{ success: boolean; error?: string }> {
  const secretKey = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    // If not configured, bypass gracefully
    return { success: true };
  }

  if (!token) {
    return { success: false, error: "Cloudflare Turnstile token is missing." };
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token);
    if (remoteIp) formData.append("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    const data = (await res.json()) as { success: boolean; "error-codes"?: string[] };
    if (!data.success) {
      return { success: false, error: `Turnstile verification failed: ${(data["error-codes"] || []).join(", ")}` };
    }

    return { success: true };
  } catch (err: unknown) {
    console.warn("Cloudflare Turnstile verification network error:", err);
    return { success: false, error: "Turnstile verification service unreachable." };
  }
}

/**
 * Injects hardened security headers into the response.
 */
export function applySecurityHeaders(headers: Headers): Headers {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return headers;
}

function getHumanSessionHmacKey(secretOverride?: string): string | null {
  const secret =
    secretOverride?.trim() ||
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    "";
  return secret ? `portfolio-human-v1:${secret}` : null;
}

function getUaFingerprint(request: Request): string {
  return createHash("sha256")
    .update(request.headers.get("user-agent") || "")
    .digest("hex")
    .slice(0, 16);
}

function parseCookieHeader(headerValue: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!headerValue) return cookies;
  for (const part of headerValue.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (typeof forwarded === "string") {
    return forwarded.split(",")[0].trim().toLowerCase() === "https";
  }
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function getAllowedOrigins(request: Request): Set<string> {
  const origins = new Set<string>([new URL(request.url).origin]);
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  return origins;
}

export function isSameOriginBrowserRequest(request: Request): boolean {
  const allowed = getAllowedOrigins(request);
  const origin = request.headers.get("origin");
  if (origin) {
    return allowed.has(origin.replace(/\/$/, ""));
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }
  // Same-origin browser GET requests do not send Origin and may omit Referer
  // under privacy policies, while modern browsers attach Sec-Fetch-Site.
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  return secFetchSite === "same-origin";
}

export function extractTurnstileToken(
  record: Record<string, unknown> | null | undefined,
): string {
  if (!record || typeof record !== "object") return "";
  if (typeof record.turnstileToken === "string" && record.turnstileToken.trim()) {
    return record.turnstileToken.trim();
  }
  if (
    typeof record["cf-turnstile-response"] === "string" &&
    record["cf-turnstile-response"].trim()
  ) {
    return record["cf-turnstile-response"].trim();
  }
  return "";
}

export function issueHumanSessionCookie(
  request: Request,
  ttlSeconds: number = HUMAN_SESSION_TTL_SECONDS,
  secretOverride?: string,
): string | null {
  const hmacKey = getHumanSessionHmacKey(secretOverride);
  if (!hmacKey) return null;

  const expiresAtSec = Math.floor(Date.now() / 1000) + ttlSeconds;
  const uaHash = getUaFingerprint(request);
  const payload = `${expiresAtSec}.${uaHash}`;
  const signature = createHmac("sha256", hmacKey)
    .update(payload)
    .digest("hex");
  const token = `${payload}.${signature}`;

  const attrs = [
    `${HUMAN_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${ttlSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isSecureRequest(request)) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

export function hasValidHumanSessionCookie(
  request: Request,
  secretOverride?: string,
): boolean {
  const hmacKey = getHumanSessionHmacKey(secretOverride);
  if (!hmacKey) return false;

  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies[HUMAN_SESSION_COOKIE_NAME];
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expRaw, uaHash, providedSig] = parts;
  const expSec = Number(expRaw);
  if (!Number.isFinite(expSec) || Math.floor(Date.now() / 1000) >= expSec) {
    return false;
  }

  if (uaHash !== getUaFingerprint(request)) {
    return false;
  }

  const expectedSig = createHmac("sha256", hmacKey)
    .update(`${expRaw}.${uaHash}`)
    .digest("hex");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Verifies once per browser session: accepts a valid signed HttpOnly cookie
 * if present, otherwise validates a Cloudflare Turnstile token and issues a
 * session cookie so subsequent Chat / WhatsApp / Call actions need zero extra clicks.
 */
export async function verifyHumanRequest(
  request: Request,
  turnstileToken: string,
): Promise<
  | {
      ok: true;
      via: "disabled" | "cookie" | "turnstile";
      setCookieHeader?: string;
    }
  | { ok: false; verificationRequired: true; error: string }
> {
  if (!process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY) {
    return { ok: true, via: "disabled" };
  }

  if (hasValidHumanSessionCookie(request)) {
    return { ok: true, via: "cookie" };
  }

  const security = extractClientSecurityContext(request);
  const verification = await verifyCloudflareTurnstile(
    turnstileToken,
    security.clientIp,
  );
  if (!verification.success) {
    return {
      ok: false,
      verificationRequired: true,
      error:
        verification.error ||
        "Human verification is required to complete this request.",
    };
  }

  const setCookieHeader = issueHumanSessionCookie(request) || undefined;
  return {
    ok: true,
    via: "turnstile",
    ...(setCookieHeader ? { setCookieHeader } : {}),
  };
}
