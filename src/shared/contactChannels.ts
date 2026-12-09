import { z } from "zod";
import applicationData from "../data/applicationDataStore.json" with { type: "json" };

// Avoid Zod's `new Function("")` JIT probe under strict Content-Security-Policy headers.
z.config({ jitless: true });

export const DEFAULT_RECIPIENT_EMAIL =
  applicationData.contact?.defaultRecipient ||
  applicationData.portfolio?.socialLinks?.email ||
  "";

export type ComposerMode = "email" | "whatsapp";
export type DirectChannel = "call" | "whatsapp";
export type ChatContactChannel = "email" | DirectChannel;
export type InlineContactChannelTarget = ChatContactChannel | "all";
export type EmailClient = "default" | "gmail" | "outlook" | "yahoo";

export interface InlineContactTrigger {
  channel: InlineContactChannelTarget;
  templateId?: string;
}

export type SocialPlatform = string;

export interface VerifiedSocialProfile {
  platform: SocialPlatform;
  label: string;
  url: string;
  handle: string;
}

export type InlineSocialTrigger = VerifiedSocialProfile;

export interface ActionDraftPatch {
  client?: EmailClient;
  draft?: EmailDraft | WhatsAppDraft;
  formattedText?: string;
  needsCompletion?: boolean;
}

export const EMAIL_CLIENTS: ReadonlyArray<{
  id: EmailClient;
  label: string;
  desc: string;
}> = [
  { id: "gmail", label: "Gmail", desc: "Web Browser" },
  { id: "default", label: "Default App", desc: "Apple/Windows Mail" },
  { id: "outlook", label: "Outlook", desc: "Office 365" },
  { id: "yahoo", label: "Yahoo", desc: "Webmail" },
];

export interface EmailClientUrls {
  mailtoUrl: string;
  gmailUrl: string;
  outlookUrl: string;
  yahooUrl: string;
  formattedText: string;
}

export interface EmailDraft {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface WhatsAppDraft {
  name: string;
  message: string;
}

export interface ContactMessageTemplate {
  id: string;
  label: string;
  subject: string;
  buildMessage: (senderName?: string) => string;
}

/** Shared starter templates used consistently across Email, WhatsApp, and in-chat agent cards. */
export const CONTACT_MESSAGE_TEMPLATES: ReadonlyArray<ContactMessageTemplate> = [
  {
    id: "hiring",
    label: "Role / Opportunity",
    subject: "Engineering Role Opportunity",
    buildMessage: (senderName) =>
      `I'd love to discuss an engineering opportunity${senderName ? ` with ${senderName}` : ""} regarding AI/cloud systems.`,
  },
  {
    id: "collaboration",
    label: "Project / Consulting",
    subject: "AI & Cloud Architecture Collaboration",
    buildMessage: () =>
      "I reviewed your portfolio and would like to explore collaborating on an AI/cloud architecture project.",
  },
  {
    id: "intro",
    label: "Quick Intro",
    subject: "Quick Intro via Portfolio",
    buildMessage: () =>
      "Quick hello after checking out your portfolio. Are you open for a brief chat this week?",
  },
];

export interface WhatsAppPreset {
  id: string;
  label: string;
  buildMessage: (senderName?: string) => string;
}

export const WHATSAPP_PRESETS: ReadonlyArray<WhatsAppPreset> =
  CONTACT_MESSAGE_TEMPLATES.map((t) => ({
    id: t.id,
    label: t.label,
    buildMessage: t.buildMessage,
  }));

export const EMAIL_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  subject: string;
  buildMessage: (senderName?: string) => string;
}> = CONTACT_MESSAGE_TEMPLATES.map((t) => ({
  id: t.id,
  label: t.label,
  subject: t.subject,
  buildMessage: t.buildMessage,
}));

export const emailInquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please provide your name (at least 2 characters).")
    .max(120, "Name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .max(160, "Email must be 160 characters or fewer.")
    .email("Please provide a valid email address."),
  subject: z.string().trim().max(180).optional(),
  message: z
    .string()
    .trim()
    .min(5, "Please write a brief message (at least 5 characters).")
    .max(4000, "Message must be 4000 characters or fewer."),
  client: z.enum(["gmail", "default", "outlook", "yahoo"]).optional(),
});

export const whatsappMessageSchema = z.object({
  name: z.string().trim().max(120).optional(),
  message: z
    .string()
    .trim()
    .min(3, "Please enter a WhatsApp message (at least 3 characters).")
    .max(1500, "WhatsApp message must be 1500 characters or fewer."),
  topic: z.string().trim().max(80).optional(),
});

export const phoneCallSchema = z.object({
  reason: z.string().trim().max(200).optional(),
});

export function validateEmailInquiry(raw: unknown): {
  valid: boolean;
  error?: string;
  sanitized?: {
    name: string;
    email: string;
    subject: string;
    message: string;
    client: EmailClient;
  };
} {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Invalid request payload." };
  }
  const parsed = emailInquirySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      error: parsed.error.issues[0]?.message || "Invalid email inquiry.",
    };
  }
  const { name, email, subject, message, client } = parsed.data;
  return {
    valid: true,
    sanitized: {
      name,
      email,
      subject: subject || `Portfolio Inquiry from ${name}`,
      message,
      client: client || "gmail",
    },
  };
}

export function validateWhatsAppInquiry(raw: unknown): {
  valid: boolean;
  error?: string;
  sanitized?: {
    name: string;
    message: string;
    topic?: string;
  };
} {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Invalid WhatsApp draft payload." };
  }
  const parsed = whatsappMessageSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      error: parsed.error.issues[0]?.message || "Invalid WhatsApp message.",
    };
  }
  return {
    valid: true,
    sanitized: {
      name: parsed.data.name || "",
      message: parsed.data.message,
      topic: parsed.data.topic,
    },
  };
}

/** Single canonical email compose URL & clipboard draft generator shared by UI, API, and AI tools. */
export function buildEmailClientUrls(
  recipient: string,
  data: { name: string; email: string; subject: string; message: string },
): EmailClientUrls {
  const subject = data.subject.trim() || `Inquiry from ${data.name.trim()} via Portfolio`;
  const body = `Hi Altaj,\n\n${data.message.trim()}\n\n---\nFrom: ${data.name.trim()} (${data.email.trim()})`;
  return {
    mailtoUrl: `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipient)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    outlookUrl: `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(recipient)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    yahooUrl: `https://compose.mail.yahoo.com/?to=${encodeURIComponent(recipient)}&subj=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    formattedText: `To: ${recipient}\nSubject: ${subject}\n\n${body}`,
  };
}

export function getEmailClientLabel(client: EmailClient): string {
  return EMAIL_CLIENTS.find((c) => c.id === client)?.label || "Your Email App";
}

export function openEmailClientWindow(
  client: EmailClient,
  urls: EmailClientUrls,
): void {
  if (client === "gmail") {
    window.open(urls.gmailUrl, "_blank", "noopener,noreferrer");
  } else if (client === "outlook") {
    window.open(urls.outlookUrl, "_blank", "noopener,noreferrer");
  } else if (client === "yahoo") {
    window.open(urls.yahooUrl, "_blank", "noopener,noreferrer");
  } else {
    window.location.assign(urls.mailtoUrl);
  }
}

/** Non-blocking inquiry backup log shared by ContactSection and self-contained in-chat email cards. */
export async function backupEmailInquiry(
  sanitized: {
    name: string;
    email: string;
    subject: string;
    message: string;
    client: EmailClient;
  },
  turnstileToken?: string,
): Promise<void> {
  try {
    await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...sanitized,
        ...(turnstileToken
          ? { turnstileToken, "cf-turnstile-response": turnstileToken }
          : {}),
      }),
    });
  } catch {
    // Non-blocking background log
  }
}

/** Browser clipboard helper with textarea fallback shared across contact/chat/palette components. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/** Single canonical formatter for custom WhatsApp drafts (shared by WhatsApp UI tab & AI Twin tool). */
export function formatWhatsAppMessage(input: {
  name?: string;
  message: string;
  topic?: string;
}): string {
  const body = input.message.trim();
  if (!body) return "";

  const name = input.name?.trim();
  const topic = input.topic?.trim();
  const hasGreeting = /^(hi|hello|hey)\b/i.test(body);

  const lines: string[] = [];
  if (!hasGreeting) {
    lines.push(topic ? `Hi Altaj (${topic}),` : "Hi Altaj,");
    lines.push("");
  }
  lines.push(body);
  if (name && !body.toLowerCase().includes(name.toLowerCase())) {
    lines.push("");
    lines.push(`- ${name}`);
  }
  return lines.join("\n").slice(0, 1800);
}

/**
 * Safely appends a custom prefilled message to standard numeric WhatsApp links
 * (https://wa.me/<digits> or https://api.whatsapp.com/send). Business short links
 * (/message/<code>) carry static server-side templates and are returned unchanged.
 */
export function appendWhatsAppMessageParam(
  baseUrl: string,
  customText?: string,
): { url: string; prefillSupported: boolean } {
  const cleanedText = customText?.trim().slice(0, 1800);
  if (!cleanedText) {
    return { url: baseUrl, prefillSupported: true };
  }
  try {
    const parsed = new URL(baseUrl);
    if (parsed.pathname.startsWith("/message/")) {
      return { url: parsed.toString(), prefillSupported: false };
    }
    parsed.searchParams.set("text", cleanedText);
    return { url: parsed.toString(), prefillSupported: true };
  } catch {
    return { url: baseUrl, prefillSupported: false };
  }
}

export type ContactAssistantAction =
  | {
      id: string;
      type: "email-inquiry";
      label: string;
      client: EmailClient;
      draft: EmailDraft;
      urls: EmailClientUrls;
      needsCompletion?: boolean;
      defaultOpen?: boolean;
    }
  | {
      id: string;
      type: "whatsapp-message";
      label: string;
      draft: WhatsAppDraft;
      formattedText: string;
      needsCompletion?: boolean;
      defaultOpen?: boolean;
    }
  | {
      id: string;
      type: "phone-call";
      label: string;
      defaultOpen?: boolean;
    };

export function createEmailComposerAction(
  opts: {
    id?: string;
    name?: string;
    email?: string;
    subject?: string;
    message?: string;
    client?: EmailClient;
    templateId?: string;
    recipientEmail?: string;
  } = {},
): Extract<ContactAssistantAction, { type: "email-inquiry" }> {
  const template = opts.templateId
    ? CONTACT_MESSAGE_TEMPLATES.find((t) => t.id === opts.templateId)
    : undefined;
  const name = (opts.name || "").trim();
  const email = (opts.email || "").trim();
  const subject =
    (opts.subject || "").trim() ||
    template?.subject ||
    (name ? `Portfolio Inquiry from ${name}` : "Portfolio Inquiry");
  const message =
    (opts.message || "").trim() ||
    template?.buildMessage(name || undefined) ||
    "";
  const client: EmailClient = opts.client || "gmail";
  const recipient = opts.recipientEmail || DEFAULT_RECIPIENT_EMAIL;
  const validation = validateEmailInquiry({
    name,
    email,
    subject,
    message,
    client,
  });
  const urls = buildEmailClientUrls(recipient, {
    name: name || "Visitor",
    email: email || "",
    subject,
    message: message || "",
  });

  return {
    id: opts.id || `email-${Date.now()}`,
    type: "email-inquiry",
    label: `Open in ${getEmailClientLabel(client)}`,
    client,
    draft: { name, email, subject, message },
    urls,
    ...(validation.valid ? {} : { needsCompletion: true }),
  };
}

export function createWhatsAppComposerAction(
  opts: {
    id?: string;
    name?: string;
    topic?: string;
    message?: string;
    templateId?: string;
  } = {},
): Extract<ContactAssistantAction, { type: "whatsapp-message" }> {
  const template = opts.templateId
    ? CONTACT_MESSAGE_TEMPLATES.find((t) => t.id === opts.templateId)
    : undefined;
  const name = (opts.name || "").trim();
  const topic = (opts.topic || template?.label || "").trim() || undefined;
  const message =
    (opts.message || "").trim() ||
    template?.buildMessage(name || undefined) ||
    "";
  const formattedText = message
    ? formatWhatsAppMessage({ name, topic, message })
    : "";
  const validation = validateWhatsAppInquiry({ name, message, topic });

  return {
    id: opts.id || `wa-${Date.now()}`,
    type: "whatsapp-message",
    label: "Send via WhatsApp",
    draft: { name, message },
    formattedText,
    ...(validation.valid ? {} : { needsCompletion: true }),
  };
}

export function createPhoneCallAction(
  id = `call-${Date.now()}`,
): Extract<ContactAssistantAction, { type: "phone-call" }> {
  return {
    id,
    type: "phone-call",
    label: "Call Direct Voice Line",
  };
}

export interface ChatUiContext {
  composerMode?: ComposerMode;
  selectedEmailClient?: EmailClient;
  emailDraft?: Partial<EmailDraft>;
  whatsappDraft?: Partial<WhatsAppDraft>;
}

export interface ContactToolPropertySpec {
  type: "STRING";
  description: string;
  enum?: readonly string[];
}

export interface ContactToolSpec {
  name:
    | "prepare_email_inquiry"
    | "prepare_whatsapp_message"
    | "initiate_phone_call"
    | "open_contact_composer";
  description: string;
  properties: Record<string, ContactToolPropertySpec>;
  required?: readonly string[];
}

/** Pure tool metadata descriptors consumed by the backend Gemini tool mapper. */
export const CONTACT_TOOL_SPECS: ReadonlyArray<ContactToolSpec> = [
  {
    name: "open_contact_composer",
    description:
      "Open a self-contained, interactive Email, WhatsApp, or Phone Call composer card directly inside the chat bubble whenever the visitor wants to contact Altaj or draft/customize a message (even before all fields are known). Supports starter templates cleanly.",
    properties: {
      channel: {
        type: "STRING",
        enum: ["email", "whatsapp", "call"],
        description: "Contact channel card to render directly inside chat.",
      },
      templateId: {
        type: "STRING",
        enum: CONTACT_MESSAGE_TEMPLATES.map((t) => t.id),
        description:
          "Optional starter template ('hiring', 'collaboration', or 'intro').",
      },
      name: {
        type: "STRING",
        description: "Optional visitor name.",
      },
      email: {
        type: "STRING",
        description: "Optional visitor reply-to email.",
      },
      subject: {
        type: "STRING",
        description: "Optional email subject line.",
      },
      topic: {
        type: "STRING",
        description: "Optional WhatsApp greeting topic.",
      },
      message: {
        type: "STRING",
        description: "Optional drafted message body.",
      },
      client: {
        type: "STRING",
        enum: EMAIL_CLIENTS.map((c) => c.id),
        description: "Preferred email client (defaults to gmail).",
      },
    },
    required: ["channel"],
  },
  {
    name: "prepare_email_inquiry",
    description:
      "Validate and prepare a complete pre-filled email inquiry card right inside the chat bubble when the visitor's name, valid email address, and message body are already known.",
    properties: {
      name: {
        type: "STRING",
        description: "Visitor's full name (minimum 2 characters).",
      },
      email: {
        type: "STRING",
        description: "Visitor's reply-to email address.",
      },
      subject: {
        type: "STRING",
        description: "Concise email subject line.",
      },
      message: {
        type: "STRING",
        description: "Polished inquiry message body ready to send.",
      },
      client: {
        type: "STRING",
        enum: EMAIL_CLIENTS.map((c) => c.id),
        description: "Preferred email client to open (defaults to gmail).",
      },
    },
    required: ["name", "email", "message"],
  },
  {
    name: "prepare_whatsapp_message",
    description:
      "Compose an interactive custom WhatsApp message card right inside chat when the visitor wants to message Altaj on WhatsApp. Never reveals any phone number; includes editable fields and Turnstile-protected launch inside the chat card.",
    properties: {
      name: {
        type: "STRING",
        description: "Optional visitor name or company for greeting signature.",
      },
      topic: {
        type: "STRING",
        description:
          "Optional short topic context (e.g. Role / Opportunity, Project / Consulting, Quick Intro).",
      },
      message: {
        type: "STRING",
        description: "Custom message body for WhatsApp (minimum 3 characters).",
      },
    },
    required: ["message"],
  },
  {
    name: "initiate_phone_call",
    description:
      "Provide a Turnstile-protected direct phone call button right inside chat when the visitor asks to phone or call Altaj. Never reveals or outputs any phone number.",
    properties: {
      reason: {
        type: "STRING",
        description: "Optional brief note on why the visitor wants to call.",
      },
    },
  },
];

export interface ContactToolExecutionResult {
  ok: boolean;
  error?: string;
  action?: ContactAssistantAction;
  summaryForModel: string;
}

/**
 * Executes a contact tool call server-side using the exact same schemas and URL/text
 * builders used by the ContactSection UI, /api/contact, and in-chat cards.
 */
export function executeContactToolCall(
  toolName: string,
  args: Record<string, unknown> | undefined,
  recipientEmail = DEFAULT_RECIPIENT_EMAIL,
): ContactToolExecutionResult {
  const safeArgs = args && typeof args === "object" ? args : {};

  if (toolName === "open_contact_composer") {
    const channel = safeArgs.channel;
    const templateId =
      typeof safeArgs.templateId === "string" ? safeArgs.templateId : undefined;
    const name = typeof safeArgs.name === "string" ? safeArgs.name : undefined;
    const email =
      typeof safeArgs.email === "string" ? safeArgs.email : undefined;
    const subject =
      typeof safeArgs.subject === "string" ? safeArgs.subject : undefined;
    const topic =
      typeof safeArgs.topic === "string" ? safeArgs.topic : undefined;
    const message =
      typeof safeArgs.message === "string" ? safeArgs.message : undefined;
    const client = EMAIL_CLIENTS.some((c) => c.id === safeArgs.client)
      ? (safeArgs.client as EmailClient)
      : "gmail";

    if (channel === "email") {
      const action = createEmailComposerAction({
        name,
        email,
        subject,
        message,
        client,
        templateId: templateId || (!message ? "intro" : undefined),
        recipientEmail,
      });
      return {
        ok: true,
        action,
        summaryForModel: action.needsCompletion
          ? `Opened an interactive email composer card right inside the chat for ${recipientEmail}. Tell the visitor they can pick a starter template, fill in any missing fields directly in the card below, and open it in Gmail, Outlook, Yahoo, or their mail app.`
          : `Prepared a pre-filled ${getEmailClientLabel(client)} email draft card directly inside chat for ${recipientEmail}. The visitor can edit or send it right below.`,
      };
    }

    if (channel === "whatsapp") {
      const action = createWhatsAppComposerAction({
        name,
        topic,
        message,
        templateId: templateId || (!message ? "intro" : undefined),
      });
      return {
        ok: true,
        action,
        summaryForModel:
          "Opened an interactive WhatsApp message card right inside chat with quick templates, inline editing, and a Turnstile-protected launch button (do not output any phone number).",
      };
    }

    if (channel === "call") {
      return {
        ok: true,
        action: createPhoneCallAction(),
        summaryForModel:
          "Attached a Turnstile-protected direct phone call button right inside chat (no phone number is shown or disclosed).",
      };
    }

    return {
      ok: false,
      error: "Unsupported contact channel.",
      summaryForModel: "Unsupported contact channel requested.",
    };
  }

  if (toolName === "prepare_email_inquiry") {
    const validation = validateEmailInquiry(safeArgs);
    if (!validation.valid || !validation.sanitized) {
      return {
        ok: false,
        error: validation.error,
        summaryForModel: `Missing or invalid email field: ${validation.error}. Ask briefly or call open_contact_composer(channel="email") to let the visitor fill it inside chat.`,
      };
    }

    const { name, email, subject, message, client } = validation.sanitized;
    const urls = buildEmailClientUrls(recipientEmail, {
      name,
      email,
      subject,
      message,
    });
    const label = getEmailClientLabel(client);

    return {
      ok: true,
      action: {
        id: `email-${Date.now()}`,
        type: "email-inquiry",
        label: `Open in ${label}`,
        client,
        draft: { name, email, subject, message },
        urls,
      },
      summaryForModel: `Prepared a pre-filled ${label} email draft to ${recipientEmail} with subject "${subject}". Tell the visitor they can review, customize, copy, or launch it directly from the interactive card below.`,
    };
  }

  if (toolName === "prepare_whatsapp_message") {
    const validation = validateWhatsAppInquiry(safeArgs);
    if (!validation.valid || !validation.sanitized) {
      return {
        ok: false,
        error: validation.error,
        summaryForModel: `Invalid WhatsApp draft: ${validation.error}. Ask the visitor what note they want to send or call open_contact_composer(channel="whatsapp").`,
      };
    }

    const formattedText = formatWhatsAppMessage(validation.sanitized);
    return {
      ok: true,
      action: {
        id: `wa-${Date.now()}`,
        type: "whatsapp-message",
        label: "Send via WhatsApp",
        draft: {
          name: validation.sanitized.name,
          message: validation.sanitized.message,
        },
        formattedText,
      },
      summaryForModel:
        "Prepared the custom WhatsApp message directly inside the chat card. A Turnstile-protected launch button, inline editor, templates, and copy button are attached below (do not output any phone number).",
    };
  }

  if (toolName === "initiate_phone_call") {
    phoneCallSchema.safeParse(safeArgs);
    return {
      ok: true,
      action: createPhoneCallAction(),
      summaryForModel:
        "Attached a Turnstile-protected direct phone call button right inside chat below (no phone number is shown or disclosed).",
    };
  }

  return {
    ok: false,
    error: `Unknown tool: ${toolName}`,
    summaryForModel: `Unknown contact tool "${toolName}".`,
  };
}

const VALID_TEMPLATE_IDS = new Set(CONTACT_MESSAGE_TEMPLATES.map((t) => t.id));
const KNOWN_PORTFOLIO_HOSTS: Set<string> = (() => {
  const hosts = new Set<string>();
  const canonical = applicationData.site?.canonicalUrl;
  if (typeof canonical === "string" && canonical.trim()) {
    try {
      const host = new URL(canonical.trim()).hostname.toLowerCase();
      hosts.add(host);
      hosts.add(host.replace(/^www\./, ""));
    } catch {
      // Ignore invalid canonicalUrl
    }
  }
  return hosts;
})();

function inferChannelFromLabel(text?: string | null): InlineContactChannelTarget {
  const label = (text || "").trim().toLowerCase();
  if (!label) return "all";
  if (/\bwhatsapp\b/.test(label)) return "whatsapp";
  if (/\b(call|phone|dial|voice)\b/.test(label)) return "call";
  if (/\b(e-?mail|mail)\b/.test(label)) return "email";
  return "all";
}

function sanitizeTemplateId(raw: string | null): string | undefined {
  const normalized = (raw || "").trim().toLowerCase();
  return VALID_TEMPLATE_IDS.has(normalized) ? normalized : undefined;
}

/**
 * Resolves an in-chat markdown link into an interactive channel trigger so clicking
 * email, WhatsApp, call, or self-referential contact links toggles an in-chat card
 * instead of navigating away to the portfolio site.
 */
export function resolveInlineContactTrigger(
  href?: string | null,
  linkText?: string | null,
  currentOrigin?: string | null,
): InlineContactTrigger | null {
  if (typeof href !== "string") return null;
  const raw = href.trim();
  if (!raw) return null;

  const hashIdx = raw.indexOf("#");
  if (hashIdx !== -1) {
    const hashPart = raw.slice(hashIdx + 1);
    const [rawName, rawQuery = ""] = hashPart.split("?");
    const hashName = rawName.trim().toLowerCase();
    const params = new URLSearchParams(rawQuery);
    const templateId = sanitizeTemplateId(params.get("template"));

    if (hashName === "chat-email") {
      return { channel: "email", ...(templateId ? { templateId } : {}) };
    }
    if (hashName === "chat-whatsapp") {
      return { channel: "whatsapp", ...(templateId ? { templateId } : {}) };
    }
    if (hashName === "chat-call") {
      return { channel: "call" };
    }
    if (hashName === "chat-contact") {
      return { channel: "all", ...(templateId ? { templateId } : {}) };
    }
  }

  if (/^mailto:/i.test(raw)) {
    const withoutScheme = raw.slice(7);
    const [addressPart, queryPart = ""] = withoutScheme.split("?");
    const recipient = addressPart.trim().toLowerCase();
    if (!recipient || recipient === DEFAULT_RECIPIENT_EMAIL.toLowerCase()) {
      const params = new URLSearchParams(queryPart);
      const templateId = sanitizeTemplateId(params.get("template"));
      return { channel: "email", ...(templateId ? { templateId } : {}) };
    }
    return null;
  }

  const hasContactLabel =
    /\b(email|e-mail|mail|whatsapp|call|phone|dial|contact|reach\s*out|message|inquir|connect|talk|hire|chat)\b/i.test(
      linkText || "",
    );

  if (
    raw === "#" ||
    raw === "#contact" ||
    raw === "/#contact" ||
    raw === "/contact" ||
    raw === "/"
  ) {
    if ((raw === "#" || raw === "/") && !hasContactLabel) return null;
    return { channel: inferChannelFromLabel(linkText) };
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;

    const browserOrigin =
      currentOrigin !== undefined
        ? currentOrigin
        : typeof window !== "undefined"
          ? window.location.origin
          : null;
    const isSamePortfolioHost =
      (browserOrigin && parsed.origin === browserOrigin) ||
      KNOWN_PORTFOLIO_HOSTS.has(parsed.hostname.toLowerCase());

    if (!isSamePortfolioHost) return null;

    const pathNorm = parsed.pathname.replace(/\/+$/, "") || "/";
    const hashNorm = parsed.hash.toLowerCase();
    if (
      hashNorm === "#contact" ||
      pathNorm === "/contact" ||
      (pathNorm === "/" && hasContactLabel)
    ) {
      return { channel: inferChannelFromLabel(linkText) };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Infers if a visitor query clearly asks for one distinct contact channel.
 * Returns null when zero or multiple channels are named so multi-channel trays stay toggled off.
 */
export function inferRequestedContactChannel(
  query?: string | null,
): ChatContactChannel | null {
  if (!query || !query.trim()) return null;
  const q = query.toLowerCase();
  const matched: ChatContactChannel[] = [];
  if (/\b(e-?mail|mail|gmail|outlook|yahoo)\b/.test(q)) {
    matched.push("email");
  }
  if (/\b(whatsapp|wa)\b/.test(q)) {
    matched.push("whatsapp");
  }
  if (/\b(call|phone|dial|ring|speak|voice)\b/.test(q)) {
    matched.push("call");
  }
  return matched.length === 1 ? matched[0] : null;
}

/**
 * Computes initial collapsed state for actions attached to a chat message.
 * Multiple contact channels default to collapsed unless a specific single channel
 * is explicitly flagged `defaultOpen` or uniquely indicated by the user's query.
 */
export function computeDefaultCollapsedActionIds(
  actions: readonly ContactAssistantAction[] | undefined,
  query?: string | null,
): Record<string, boolean> {
  if (!actions || actions.length <= 1) return {};

  const explicitlyOpen = actions.filter((a) => a.defaultOpen === true);
  if (explicitlyOpen.length === 1) {
    const keepId = explicitlyOpen[0].id;
    return Object.fromEntries(
      actions.filter((a) => a.id !== keepId).map((a) => [a.id, true]),
    );
  }

  const targetedChannel = inferRequestedContactChannel(query);
  if (targetedChannel) {
    const matchingIds = new Set(
      actions
        .filter((a) => getActionChannel(a) === targetedChannel)
        .map((a) => a.id),
    );
    if (matchingIds.size > 0) {
      return Object.fromEntries(
        actions.filter((a) => !matchingIds.has(a.id)).map((a) => [a.id, true]),
      );
    }
  }

  return Object.fromEntries(actions.map((a) => [a.id, true]));
}

const CONTACT_CHIP_LABELS: Record<InlineContactChannelTarget, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  call: "Call",
  all: "Contact",
};

/**
 * Returns the canonical display name for an inline contact channel chip so chips
 * consistently render the channel name rather than raw addresses or URLs.
 */
export function getContactChipLabel(
  channel: InlineContactChannelTarget,
): string {
  return CONTACT_CHIP_LABELS[channel];
}

export function getActionChannel(
  action: ContactAssistantAction,
): ChatContactChannel {
  if (action.type === "email-inquiry") return "email";
  if (action.type === "whatsapp-message") return "whatsapp";
  return "call";
}

export function createComposerActionForChannel(
  channel: ChatContactChannel,
  opts: { id?: string; templateId?: string } = {},
): ContactAssistantAction {
  if (channel === "email") {
    return createEmailComposerAction({
      id: opts.id,
      templateId: opts.templateId || "intro",
    });
  }
  if (channel === "whatsapp") {
    return createWhatsAppComposerAction({
      id: opts.id,
      templateId: opts.templateId || "intro",
    });
  }
  return createPhoneCallAction(opts.id);
}

export function applyActionDraftPatch(
  action: ContactAssistantAction,
  patch: ActionDraftPatch,
  recipientEmail = DEFAULT_RECIPIENT_EMAIL,
): ContactAssistantAction {
  if (action.type === "email-inquiry") {
    const nextClient: EmailClient = patch.client || action.client;
    const rawDraft = patch.draft as Partial<EmailDraft> | undefined;
    const nextDraft: EmailDraft = {
      name: typeof rawDraft?.name === "string" ? rawDraft.name : action.draft.name,
      email: typeof rawDraft?.email === "string" ? rawDraft.email : action.draft.email,
      subject:
        typeof rawDraft?.subject === "string"
          ? rawDraft.subject
          : action.draft.subject,
      message:
        typeof rawDraft?.message === "string"
          ? rawDraft.message
          : action.draft.message,
    };
    const nextNeedsCompletion =
      typeof patch.needsCompletion === "boolean"
        ? patch.needsCompletion
        : !(
            nextDraft.name.trim() &&
            nextDraft.email.trim() &&
            nextDraft.message.trim()
          );
    return {
      ...action,
      label: `Open in ${getEmailClientLabel(nextClient)}`,
      client: nextClient,
      draft: nextDraft,
      urls: buildEmailClientUrls(recipientEmail, {
        name: nextDraft.name.trim() || "Visitor",
        email: nextDraft.email.trim() || "",
        subject: nextDraft.subject,
        message: nextDraft.message,
      }),
      ...(nextNeedsCompletion ? { needsCompletion: true } : { needsCompletion: false }),
    };
  }

  if (action.type === "whatsapp-message") {
    const rawDraft = patch.draft as Partial<WhatsAppDraft> | undefined;
    const nextDraft: WhatsAppDraft = {
      name: typeof rawDraft?.name === "string" ? rawDraft.name : action.draft.name,
      message:
        typeof rawDraft?.message === "string"
          ? rawDraft.message
          : action.draft.message,
    };
    const nextFormattedText =
      typeof patch.formattedText === "string"
        ? patch.formattedText
        : nextDraft.message.trim()
          ? formatWhatsAppMessage(nextDraft)
          : "";
    const nextNeedsCompletion =
      typeof patch.needsCompletion === "boolean"
        ? patch.needsCompletion
        : !nextDraft.message.trim();
    return {
      ...action,
      draft: nextDraft,
      formattedText: nextFormattedText,
      ...(nextNeedsCompletion ? { needsCompletion: true } : { needsCompletion: false }),
    };
  }

  return action;
}

export function toggleMessageContactChannel(params: {
  messageId: string;
  actions: readonly ContactAssistantAction[] | undefined;
  collapsedActionIds: Readonly<Record<string, boolean>>;
  channel: InlineContactChannelTarget;
  templateId?: string;
}): {
  actions: ContactAssistantAction[];
  collapsedActionIds: Record<string, boolean>;
} {
  const nextActions: ContactAssistantAction[] = [...(params.actions || [])];
  const nextCollapsed: Record<string, boolean> = { ...params.collapsedActionIds };
  const targetChannels: ChatContactChannel[] =
    params.channel === "all" ? ["email", "whatsapp", "call"] : [params.channel];

  if (params.channel === "all") {
    const existingTargets = nextActions.filter((a) =>
      targetChannels.includes(getActionChannel(a)),
    );
    const anyVisible = existingTargets.some((a) => !nextCollapsed[a.id]);
    let openedOne = false;

    for (const ch of targetChannels) {
      let action = nextActions.find((a) => getActionChannel(a) === ch);
      if (!action) {
        action = createComposerActionForChannel(ch, {
          id: `inline-${params.messageId}-${ch}`,
          templateId: params.templateId,
        });
        nextActions.push(action);
      }
      if (anyVisible || openedOne) {
        nextCollapsed[action.id] = true;
      } else {
        delete nextCollapsed[action.id];
        openedOne = true;
      }
    }
    return { actions: nextActions, collapsedActionIds: nextCollapsed };
  }

  let target = nextActions.find(
    (a) => getActionChannel(a) === params.channel,
  );
  const wasHidden = !target || Boolean(nextCollapsed[target.id]);

  if (!target) {
    target = createComposerActionForChannel(params.channel, {
      id: `inline-${params.messageId}-${params.channel}`,
      templateId: params.templateId,
    });
    nextActions.push(target);
  }

  if (wasHidden) {
    delete nextCollapsed[target.id];
    for (const other of nextActions) {
      if (other.id !== target.id) {
        nextCollapsed[other.id] = true;
      }
    }
  } else {
    nextCollapsed[target.id] = true;
  }

  return { actions: nextActions, collapsedActionIds: nextCollapsed };
}

const SOCIAL_PLATFORM_LABELS: Record<string, string> = {
  linkedin: "LinkedIn",
  github: "GitHub",
  stackoverflow: "Stack Overflow",
  x: "X (Twitter)",
  instagram: "Instagram",
};

const PREFERRED_SOCIAL_ORDER: readonly string[] = [
  "linkedin",
  "github",
  "stackoverflow",
  "x",
  "instagram",
];

const SOCIAL_HOST_SYNONYMS: Record<string, readonly string[]> = {
  "x.com": ["x.com", "twitter.com"],
  "twitter.com": ["x.com", "twitter.com"],
};

const SOCIAL_HASH_SYNONYMS: Record<string, string> = {
  twitter: "x",
};

function deriveSocialHandle(platform: string, parsed: URL): string {
  const host = parsed.hostname.replace(/^www\./i, "");
  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  const segments = cleanPath.split("/").filter(Boolean);
  if ((platform === "x" || platform === "instagram") && segments[0]) {
    return `@${segments[0]}`;
  }
  if (platform === "stackoverflow" && segments.length >= 2) {
    return `${host}/${segments.slice(0, 2).join("/")}`;
  }
  return `${host}${cleanPath}`;
}

function buildSocialHostMatchers(
  platform: string,
  parsed: URL,
): { hosts: string[]; matchPath: (normalizedPath: string) => boolean } {
  const baseHost = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const synonyms = SOCIAL_HOST_SYNONYMS[baseHost] || [baseHost];
  const hosts = synonyms.flatMap((h) => [h, `www.${h}`]);
  const cleanPath = parsed.pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const segments = cleanPath.split("/").filter(Boolean);

  if (platform === "stackoverflow" && segments[0] === "users" && segments[1]) {
    const baseUserPath = `/users/${segments[1]}`;
    return {
      hosts,
      matchPath: (p) => p === cleanPath || p === baseUserPath,
    };
  }

  return {
    hosts,
    matchPath: (p) => p === cleanPath,
  };
}

/**
 * Dynamically builds the verified social profile list from a datastore socialLinks object
 * (skipping non-URL contact metadata such as email and location).
 */
export function buildVerifiedSocialProfiles(
  rawLinks: Record<string, unknown> | null | undefined =
    applicationData.portfolio?.socialLinks as Record<string, unknown> | undefined,
): VerifiedSocialProfile[] {
  if (!rawLinks || typeof rawLinks !== "object") return [];

  const entries: VerifiedSocialProfile[] = [];
  for (const [rawKey, rawVal] of Object.entries(rawLinks)) {
    if (typeof rawVal !== "string") continue;
    const trimmed = rawVal.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      const platform = rawKey.trim().toLowerCase();
      const label =
        SOCIAL_PLATFORM_LABELS[platform] ||
        platform.charAt(0).toUpperCase() + platform.slice(1);
      entries.push({
        platform,
        label,
        url: parsed.toString(),
        handle: deriveSocialHandle(platform, parsed),
      });
    } catch {
      // Non-URL strings such as email/location are excluded from external social profiles
    }
  }

  return entries.sort((a, b) => {
    const rankA = PREFERRED_SOCIAL_ORDER.indexOf(a.platform);
    const rankB = PREFERRED_SOCIAL_ORDER.indexOf(b.platform);
    const orderA = rankA === -1 ? Number.MAX_SAFE_INTEGER : rankA;
    const orderB = rankB === -1 ? Number.MAX_SAFE_INTEGER : rankB;
    return orderA - orderB;
  });
}

export const VERIFIED_SOCIAL_PROFILES: ReadonlyArray<VerifiedSocialProfile> =
  buildVerifiedSocialProfiles();

export function formatSocialProfileMarkdownLinks(
  profiles: readonly VerifiedSocialProfile[] = VERIFIED_SOCIAL_PROFILES,
): string {
  return profiles.map((p) => `[${p.label}](${p.url})`).join(" ");
}

/**
 * Resolves an in-chat Markdown social profile link or #chat-social alias
 * into a tactile external social chip, while preserving repository/document links.
 */
export function resolveInlineSocialTrigger(
  href?: string | null,
  profiles: readonly VerifiedSocialProfile[] = VERIFIED_SOCIAL_PROFILES,
): InlineSocialTrigger | null {
  if (typeof href !== "string") return null;
  const raw = href.trim();
  if (!raw) return null;

  const hashIdx = raw.indexOf("#");
  if (hashIdx !== -1) {
    const hashName = raw
      .slice(hashIdx + 1)
      .split("?")[0]
      .trim()
      .toLowerCase();
    const aliasMatch = /^(?:chat|social)-([a-z0-9_-]+)$/.exec(hashName);
    if (aliasMatch) {
      const rawKey = aliasMatch[1];
      const canonicalPlatform = SOCIAL_HASH_SYNONYMS[rawKey] || rawKey;
      const found = profiles.find((p) => p.platform === canonicalPlatform);
      if (found) return found;
    }
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const normalizedPath =
      parsed.pathname.replace(/\/+$/, "").toLowerCase() || "/";
    for (const profile of profiles) {
      const profileUrl = new URL(profile.url);
      const { hosts, matchPath } = buildSocialHostMatchers(
        profile.platform,
        profileUrl,
      );
      if (hosts.includes(host) && matchPath(normalizedPath)) {
        return profile;
      }
    }
  } catch {
    return null;
  }

  return null;
}
