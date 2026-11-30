import { createHash } from "node:crypto";
import {
  applySecurityHeaders,
  checkRateLimit,
  evaluateThreatSignatures,
  extractClientSecurityContext,
  extractTurnstileToken,
  isSameOriginBrowserRequest,
  verifyCloudflareTurnstile,
  verifyHumanRequest,
} from "./botProtection.ts";
import {
  DEFAULT_RECIPIENT_EMAIL,
  appendWhatsAppMessageParam,
  buildEmailClientUrls,
  validateEmailInquiry,
  type DirectChannel,
} from "../../src/shared/contactChannels.ts";

export { type DirectChannel };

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

function normalizePhoneForTel(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^tel:/i, "")
    .replace(/[^\d+]/g, "");
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return `tel:+${digits}`;
}

/**
 * Resolves a protected direct channel URL strictly from server environment variables
 * so phone digits never appear in client source code or built JS bundles.
 */
export function resolveDirectChannelDestination(
  channel: DirectChannel,
  env: Record<string, string | undefined> = process.env,
  customText?: string,
): { url: string; prefillSupported: boolean } | null {
  if (channel === "call") {
    const rawPhone = env.CONTACT_PHONE?.trim();
    const telUrl = rawPhone ? normalizePhoneForTel(rawPhone) : null;
    return telUrl ? { url: telUrl, prefillSupported: false } : null;
  }

  const rawWaUrl = env.CONTACT_WHATSAPP_URL?.trim();
  if (rawWaUrl) {
    try {
      const parsed = new URL(rawWaUrl);
      if (
        parsed.protocol === "https:" &&
        (parsed.hostname === "wa.me" ||
          parsed.hostname === "api.whatsapp.com") &&
        parsed.pathname.length > 1
      ) {
        return appendWhatsAppMessageParam(parsed.toString(), customText);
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
  return appendWhatsAppMessageParam(`https://wa.me/${digits}`, customText);
}

/** Convenience wrapper returning only the resolved URL string (null when unconfigured). */
export function resolveDirectChannelUrl(
  channel: DirectChannel,
  env: Record<string, string | undefined> = process.env,
  customText?: string,
): string | null {
  return resolveDirectChannelDestination(channel, env, customText)?.url ?? null;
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

export async function dispatchContactSubmission(
  payload: unknown,
  _originHeader?: string,
  remoteIp?: string,
  options?: { skipTurnstileVerification?: boolean },
): Promise<{ status: number; body: ContactSubmissionResponse }> {
  const rawRecord =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  const turnstileToken = extractTurnstileToken(rawRecord);

  if (
    !options?.skipTurnstileVerification &&
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY &&
    turnstileToken
  ) {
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

  const validation = validateEmailInquiry(payload);
  const recipient =
    process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL;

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
  const urls = buildEmailClientUrls(recipient, data);

  return {
    status: 200,
    body: {
      ok: true,
      id: submissionId,
      delivered: false,
      channel: "client-direct",
      message: `Your message has been prepared for ${recipient}. Choose your preferred email client below to send it directly from your address.`,
      mailtoUrl: urls.mailtoUrl,
      gmailUrl: urls.gmailUrl,
      outlookUrl: urls.outlookUrl,
      yahooUrl: urls.yahooUrl,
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
        {
          ok: false,
          error: "Direct channel requests must originate from this portfolio.",
        },
        403,
      );
    }

    const ipHash = createHash("sha256").update(security.clientIp).digest("hex");
    const rateLimit = checkRateLimit(`contact-channel:${ipHash}`, 12, 60_000);
    if (!rateLimit.allowed) {
      return jsonResponse(
        {
          ok: false,
          error:
            "Too many connection attempts. Please wait a moment and try again.",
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

    const turnstileToken = extractTurnstileToken(payload);
    const humanCheck = await verifyHumanRequest(request, turnstileToken);
    if (!humanCheck.ok) {
      return jsonResponse(
        {
          ok: false,
          verificationRequired: true,
          error: humanCheck.error,
        },
        403,
      );
    }

    const customText =
      channel === "whatsapp" && typeof payload.text === "string"
        ? payload.text.trim().slice(0, 1800)
        : undefined;

    const destination = resolveDirectChannelDestination(
      channel,
      process.env,
      customText,
    );
    if (!destination) {
      return jsonResponse(
        {
          ok: false,
          unavailable: true,
          error:
            "This direct channel is not currently configured. Please use the email form instead.",
        },
        503,
        humanCheck.setCookieHeader
          ? { "Set-Cookie": humanCheck.setCookieHeader }
          : undefined,
      );
    }

    return jsonResponse(
      {
        ok: true,
        channel,
        url: destination.url,
        prefillSupported: destination.prefillSupported,
      },
      200,
      humanCheck.setCookieHeader
        ? { "Set-Cookie": humanCheck.setCookieHeader }
        : undefined,
    );
  }

  const emailTurnstileToken = extractTurnstileToken(payload);
  const emailHumanCheck = await verifyHumanRequest(
    request,
    emailTurnstileToken,
  );
  if (!emailHumanCheck.ok) {
    return jsonResponse(
      {
        ok: false,
        verificationRequired: true,
        error: emailHumanCheck.error,
      },
      403,
    );
  }

  const origin = request.headers.get("origin") || undefined;
  const result = await dispatchContactSubmission(
    payload,
    origin,
    security.clientIp,
    { skipTurnstileVerification: true },
  );
  return jsonResponse(
    result.body,
    result.status,
    emailHumanCheck.setCookieHeader
      ? { "Set-Cookie": emailHumanCheck.setCookieHeader }
      : undefined,
  );
}
