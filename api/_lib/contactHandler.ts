import { createHash } from "node:crypto";
import {
  applySecurityHeaders,
  checkRateLimit,
  evaluateThreatSignatures,
  extractClientSecurityContext,
  verifyCloudflareTurnstile,
} from "./botProtection.ts";

export type DirectChannel = "call" | "whatsapp";

export interface ContactPayload {
  name: string;
  email: string;
  subject?: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  sanitized?: {
    name: string;
    email: string;
    subject: string;
    message: string;
  };
}

export interface ContactSubmissionResponse {
  ok: boolean;
  id: string;
  delivered: boolean;
  channel: "client-direct";
  message: string;
  mailtoUrl: string;
  gmailUrl: string;
  outlookUrl: string;
  yahooUrl: string;
  error?: string;
}

const DEFAULT_RECIPIENT = "altajatwork@gmail.com";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePhoneForTel(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^tel:/i, "")
    .replace(/[^\d+]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  const e164 = cleaned.startsWith("+") ? `+${digits}` : `+${digits}`;
  return `tel:${e164}`;
}

/**
 * Resolves a protected direct channel URL strictly from server environment variables
 * so phone digits are never embedded in client source code or built JS bundles.
 */
export function resolveDirectChannelUrl(
  channel: DirectChannel,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (channel === "call") {
    const rawPhone = env.CONTACT_PHONE?.trim();
    return rawPhone ? normalizePhoneForTel(rawPhone) : null;
  }

  const rawWaUrl = env.CONTACT_WHATSAPP_URL?.trim();
  if (rawWaUrl) {
    try {
      const parsed = new URL(rawWaUrl);
      if (
        parsed.protocol === "https:" &&
        (parsed.hostname === "wa.me" || parsed.hostname === "api.whatsapp.com") &&
        parsed.pathname.length > 1
      ) {
        return parsed.toString();
      }
    } catch {
      // Fall back to digit-based derivation below
    }
  }

  const rawNumber =
    env.CONTACT_WHATSAPP_NUMBER?.trim() || env.CONTACT_PHONE?.trim();
  if (!rawNumber) return null;
  const digits = rawNumber.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return `https://wa.me/${digits}`;
}

export function validateContactPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Invalid request payload." };
  }

  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const subject =
    typeof record.subject === "string" ? record.subject.trim() : "";
  const message =
    typeof record.message === "string" ? record.message.trim() : "";

  if (name.length < 2) {
    return {
      valid: false,
      error: "Please enter your name (at least 2 characters).",
    };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, error: "Please enter a valid email address." };
  }
  if (message.length < 5) {
    return {
      valid: false,
      error: "Please enter a message (at least 5 characters).",
    };
  }

  return {
    valid: true,
    sanitized: {
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      subject: (subject || `Portfolio Inquiry from ${name}`).slice(0, 180),
      message: message.slice(0, 4000),
    },
  };
}

export function buildMailtoUrl(
  recipient: string,
  data: { name: string; email: string; subject: string; message: string },
): string {
  const body = `From: ${data.name} (${data.email})\n\n${data.message}`;
  return `mailto:${recipient}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
}

export function buildGmailComposeUrl(
  recipient: string,
  data: { name: string; email: string; subject: string; message: string },
): string {
  const body = `From: ${data.name} (${data.email})\n\n${data.message}`;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipient)}&su=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
}

export function buildOutlookComposeUrl(
  recipient: string,
  data: { name: string; email: string; subject: string; message: string },
): string {
  const body = `From: ${data.name} (${data.email})\n\n${data.message}`;
  return `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(recipient)}&subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
}

export function buildYahooComposeUrl(
  recipient: string,
  data: { name: string; email: string; subject: string; message: string },
): string {
  const body = `From: ${data.name} (${data.email})\n\n${data.message}`;
  return `https://compose.mail.yahoo.com/?to=${encodeURIComponent(recipient)}&subj=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store, private",
    ...extraHeaders,
  });
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

function getAllowedOrigins(request: Request): Set<string> {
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

function isSameOriginBrowserRequest(request: Request): boolean {
  const allowed = getAllowedOrigins(request);
  const origin = request.headers.get("origin");
  if (origin) {
    return allowed.has(origin.replace(/\/$/, ""));
  }
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return allowed.has(new URL(referer).origin);
  } catch {
    return false;
  }
}

export async function dispatchContactSubmission(
  payload: unknown,
  _originHeader?: string,
  remoteIp?: string,
): Promise<{ status: number; body: ContactSubmissionResponse }> {
  const rawRecord =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const turnstileToken =
    (typeof rawRecord.turnstileToken === "string"
      ? rawRecord.turnstileToken
      : "") ||
    (typeof rawRecord["cf-turnstile-response"] === "string"
      ? rawRecord["cf-turnstile-response"]
      : "");

  if (process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY && turnstileToken) {
    const verification = await verifyCloudflareTurnstile(
      turnstileToken,
      remoteIp,
    );
    if (!verification.success) {
      return {
        status: 403,
        body: {
          ok: false,
          id: "",
          delivered: false,
          channel: "client-direct",
          message:
            verification.error ||
            "Cloudflare bot verification failed. Please try again.",
          mailtoUrl: "",
          gmailUrl: "",
          outlookUrl: "",
          yahooUrl: "",
          error: "Bot verification failed.",
        },
      };
    }
  }

  const validation = validateContactPayload(payload);
  const recipient = process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT;

  if (!validation.valid || !validation.sanitized) {
    return {
      status: 400,
      body: {
        ok: false,
        id: "",
        delivered: false,
        channel: "client-direct",
        message: validation.error || "Invalid form submission.",
        mailtoUrl: `mailto:${recipient}`,
        gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipient)}`,
        outlookUrl: `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(recipient)}`,
        yahooUrl: `https://compose.mail.yahoo.com/?to=${encodeURIComponent(recipient)}`,
        error: validation.error,
      },
    };
  }

  const data = validation.sanitized;
  const submissionId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const mailtoUrl = buildMailtoUrl(recipient, data);
  const gmailUrl = buildGmailComposeUrl(recipient, data);
  const outlookUrl = buildOutlookComposeUrl(recipient, data);
  const yahooUrl = buildYahooComposeUrl(recipient, data);

  return {
    status: 200,
    body: {
      ok: true,
      id: submissionId,
      delivered: false,
      channel: "client-direct",
      message: `Your message has been prepared for ${recipient}. Choose your preferred email client below to send it directly from your address.`,
      mailtoUrl,
      gmailUrl,
      outlookUrl,
      yahooUrl,
    },
  };
}

/**
 * Unified POST /api/contact handler supporting both email inquiry drafting and
 * Turnstile-verified, rate-limited direct channel resolution (Call / WhatsApp).
 */
export async function handleContactRequest(
  request: Request,
): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed." }, 405);
  }

  const threat = evaluateThreatSignatures(request);
  if (threat.blocked) {
    return jsonResponse(
      { ok: false, error: "Access denied by security policy." },
      403,
    );
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = await request.json();
    payload =
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
  } catch {
    return jsonResponse(
      { ok: false, error: "Request body must be valid JSON." },
      400,
    );
  }

  const security = extractClientSecurityContext(request);

  if (payload.action === "resolve-channel") {
    if (!isSameOriginBrowserRequest(request)) {
      return jsonResponse(
        { ok: false, error: "Direct channel requests must originate from this portfolio." },
        403,
      );
    }

    const ipHash = createHash("sha256").update(security.clientIp).digest("hex");
    const rateLimit = checkRateLimit(`contact-channel:${ipHash}`, 12, 60_000);
    if (!rateLimit.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: "Too many connection attempts. Please wait a moment and try again.",
        },
        429,
        { "Retry-After": String(Math.ceil(rateLimit.resetInMs / 1000)) },
      );
    }

    const channel = payload.channel;
    if (channel !== "call" && channel !== "whatsapp") {
      return jsonResponse(
        { ok: false, error: "Unsupported contact channel." },
        400,
      );
    }

    const turnstileToken =
      (typeof payload.turnstileToken === "string"
        ? payload.turnstileToken.trim()
        : "") ||
      (typeof payload["cf-turnstile-response"] === "string"
        ? payload["cf-turnstile-response"].trim()
        : "");

    if (process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY) {
      const verification = await verifyCloudflareTurnstile(
        turnstileToken,
        security.clientIp,
      );
      if (!verification.success) {
        return jsonResponse(
          {
            ok: false,
            verificationRequired: true,
            error:
              verification.error ||
              "Human verification is required before opening direct contact.",
          },
          403,
        );
      }
    }

    const url = resolveDirectChannelUrl(channel);
    if (!url) {
      return jsonResponse(
        {
          ok: false,
          unavailable: true,
          error:
            "This direct channel is not currently configured. Please use the email form instead.",
        },
        503,
      );
    }

    return jsonResponse({ ok: true, channel, url }, 200);
  }

  const origin = request.headers.get("origin") || undefined;
  const result = await dispatchContactSubmission(
    payload,
    origin,
    security.clientIp,
  );
  return jsonResponse(result.body, result.status);
}
