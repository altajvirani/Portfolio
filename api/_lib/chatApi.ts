import {
  getChatMemory,
  normalizeConversationId,
  patchChatActionState,
} from "./chatMemory.ts";
import { processAgentQuery } from "./groundingEngine.ts";
import { createHash } from "node:crypto";
import { checkChatRateLimit } from "./chatRateLimit.ts";
import {
  evaluateThreatSignatures,
  applySecurityHeaders,
  extractTurnstileToken,
  isSameOriginBrowserRequest,
  verifyHumanRequest,
} from "./botProtection.ts";
import {
  EMAIL_CLIENTS,
  type ChatUiContext,
  type ComposerMode,
  type EmailClient,
} from "../../src/shared/contactChannels.ts";

function sanitizeStringField(val: unknown, maxLen: number): string | undefined {
  return typeof val === "string" && val.trim()
    ? val.trim().slice(0, maxLen)
    : undefined;
}

function sanitizeChatUiContext(raw: unknown): ChatUiContext | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const composerMode: ComposerMode | undefined =
    obj.composerMode === "email" || obj.composerMode === "whatsapp"
      ? obj.composerMode
      : undefined;
  const allowedClients = new Set(EMAIL_CLIENTS.map((c) => c.id));
  const selectedEmailClient: EmailClient | undefined =
    typeof obj.selectedEmailClient === "string" &&
    allowedClients.has(obj.selectedEmailClient as EmailClient)
      ? (obj.selectedEmailClient as EmailClient)
      : undefined;

  const emailObj =
    obj.emailDraft && typeof obj.emailDraft === "object"
      ? (obj.emailDraft as Record<string, unknown>)
      : undefined;
  const emailDraft = emailObj
    ? {
        name: sanitizeStringField(emailObj.name, 120),
        email: sanitizeStringField(emailObj.email, 160),
        subject: sanitizeStringField(emailObj.subject, 180),
        message: sanitizeStringField(emailObj.message, 1500),
      }
    : undefined;

  const waObj =
    obj.whatsappDraft && typeof obj.whatsappDraft === "object"
      ? (obj.whatsappDraft as Record<string, unknown>)
      : undefined;
  const whatsappDraft = waObj
    ? {
        name: sanitizeStringField(waObj.name, 120),
        message: sanitizeStringField(waObj.message, 1200),
      }
    : undefined;

  if (!composerMode && !selectedEmailClient && !emailDraft && !whatsappDraft) {
    return undefined;
  }
  return { composerMode, selectedEmailClient, emailDraft, whatsappDraft };
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

export async function handleChatRequest(request: Request) {
  if (
    request.method !== "POST" &&
    request.method !== "GET" &&
    request.method !== "PATCH"
  ) {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const threat = evaluateThreatSignatures(request);
  if (threat.blocked) {
    return jsonResponse({ error: "Access Denied by Security Policy.", reason: threat.reason }, 403);
  }
  if (!isSameOriginBrowserRequest(request)) {
    return jsonResponse({ error: "Chat requests must originate from this portfolio." }, 403);
  }

  if (request.method === "GET") {
    const requestedId =
      new URL(request.url).searchParams.get("conversationId")?.trim() || "";
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(requestedId)) {
      return jsonResponse({ conversationId: "", messages: [] });
    }
    try {
      const memory = await getChatMemory(requestedId);
      return jsonResponse({
        conversationId: requestedId,
        messages: memory.recentMessages,
      });
    } catch {
      return jsonResponse({ conversationId: requestedId, messages: [] });
    }
  }

  if (request.method === "PATCH") {
    let patchBody: {
      conversationId?: unknown;
      actionId?: unknown;
      patch?: {
        client?: unknown;
        draft?: unknown;
        formattedText?: unknown;
        needsCompletion?: unknown;
      };
    };
    try {
      patchBody = (await request.json()) as typeof patchBody;
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }

    const requestedId =
      typeof patchBody.conversationId === "string"
        ? patchBody.conversationId.trim()
        : "";
    const actionId =
      typeof patchBody.actionId === "string" ? patchBody.actionId.trim() : "";
    if (
      !/^[a-zA-Z0-9_-]{8,128}$/.test(requestedId) ||
      !actionId ||
      !patchBody.patch ||
      typeof patchBody.patch !== "object"
    ) {
      return jsonResponse({ updated: false }, 400);
    }

    try {
      const updated = await patchChatActionState(
        requestedId,
        actionId,
        patchBody.patch,
      );
      return jsonResponse({ updated });
    } catch {
      return jsonResponse({ updated: false }, 500);
    }
  }
  let payload: {
    message?: unknown;
    history?: unknown;
    conversationId?: unknown;
    uiContext?: unknown;
    turnstileToken?: unknown;
    "cf-turnstile-response"?: unknown;
  };
  try {
    payload = await request.json() as typeof payload;
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }

  const turnstileToken = extractTurnstileToken(
    payload as Record<string, unknown>,
  );

  const humanCheck = await verifyHumanRequest(request, turnstileToken);
  if (!humanCheck.ok) {
    return jsonResponse(
      {
        error: humanCheck.error,
        verificationRequired: true,
      },
      403,
    );
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || request.headers.get("cf-connecting-ip")
    || "unknown";
  const ipKey = createHash("sha256").update(ip).digest("hex");
  const limit = await checkChatRateLimit(ipKey);
  if (!limit.allowed) {
    const isGlobal = limit.reason === "global_budget";
    return jsonResponse(
      {
        error: isGlobal
          ? "The AI Twin has reached its daily showcase budget to protect compute quotas. Please feel free to explore the interactive portfolio sections or reach out directly via the Contact section below!"
          : "You have reached the temporary chat usage limit. Please wait a moment before sending another message, or reach out directly via the Contact section below.",
        rateLimited: true,
        reason: limit.reason,
      },
      429,
      {
        "Retry-After": String(limit.retryAfterSeconds),
        ...(humanCheck.setCookieHeader
          ? { "Set-Cookie": humanCheck.setCookieHeader }
          : {}),
      },
    );
  }
  if (typeof payload.message !== "string" || !payload.message.trim()) {
    return jsonResponse({ error: "A message is required." }, 400);
  }
  if (payload.message.length > 4000) {
    return jsonResponse({ error: "Message is too long." }, 413);
  }
  const history = Array.isArray(payload.history)
    ? payload.history
      .filter((item): item is { role: "user" | "model"; text: string } =>
        Boolean(item) && typeof item === "object"
        && ("role" in item) && ("text" in item)
        && (item.role === "user" || item.role === "model")
        && typeof item.text === "string")
      .slice(-12)
      .map((item) => ({ role: item.role, text: item.text.slice(0, 4000) }))
    : [];
  const conversationId = normalizeConversationId(payload.conversationId);
  const uiContext = sanitizeChatUiContext(payload.uiContext);
  const result = await processAgentQuery(
    payload.message.trim(),
    history,
    conversationId,
    uiContext,
  );
  return jsonResponse(
    { ...result, conversationId },
    200,
    humanCheck.setCookieHeader
      ? { "Set-Cookie": humanCheck.setCookieHeader }
      : undefined,
  );
}
