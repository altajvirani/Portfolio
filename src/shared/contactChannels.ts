import { z } from "zod";

// Avoid Zod's `new Function("")` JIT probe under strict Content-Security-Policy headers.
z.config({ jitless: true });

export const DEFAULT_RECIPIENT_EMAIL = "altajatwork@gmail.com";

export type ComposerMode = "email" | "whatsapp";
export type DirectChannel = "call" | "whatsapp";
export type EmailClient = "default" | "gmail" | "outlook" | "yahoo";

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

export interface WhatsAppPreset {
  id: string;
  label: string;
  buildMessage: (senderName?: string) => string;
}

export const WHATSAPP_PRESETS: ReadonlyArray<WhatsAppPreset> = [
  {
    id: "hiring",
    label: "Role / Opportunity",
    buildMessage: (senderName) =>
      `I'd love to discuss an engineering opportunity${senderName ? ` with ${senderName}` : ""} regarding AI/cloud systems.`,
  },
  {
    id: "collaboration",
    label: "Project / Consulting",
    buildMessage: () =>
      "I reviewed your portfolio and would like to explore collaborating on an AI/cloud architecture project.",
  },
  {
    id: "intro",
    label: "Quick Intro",
    buildMessage: () =>
      "Quick hello after checking out your portfolio — are you open for a brief chat this week?",
  },
];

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
    lines.push(`— ${name}`);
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
    }
  | {
      id: string;
      type: "whatsapp-message";
      label: string;
      draft: WhatsAppDraft;
      formattedText: string;
    }
  | {
      id: string;
      type: "phone-call";
      label: string;
    };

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
  name: "prepare_email_inquiry" | "prepare_whatsapp_message" | "initiate_phone_call";
  description: string;
  properties: Record<string, ContactToolPropertySpec>;
  required?: readonly string[];
}

/** Pure tool metadata descriptors consumed by the backend Gemini tool mapper. */
export const CONTACT_TOOL_SPECS: ReadonlyArray<ContactToolSpec> = [
  {
    name: "prepare_email_inquiry",
    description:
      "Draft and validate a pre-filled email inquiry to Altaj Virani once the visitor's name, email address, and message body are known (use defaults for subject and client if omitted). Produces direct launch buttons and syncs the Contact form.",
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
      "Compose a custom WhatsApp message draft to Altaj Virani when the visitor wants to message him on WhatsApp. Never reveals any phone number; attaches a Turnstile-protected launch button in the chat.",
    properties: {
      name: {
        type: "STRING",
        description: "Optional visitor name or company for greeting signature.",
      },
      topic: {
        type: "STRING",
        description:
          "Optional short topic context (e.g. Role, Project, Quick Intro).",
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
      "Provide a Turnstile-protected button in chat allowing the visitor to call Altaj Virani directly when they ask to phone or call him. Never reveals or outputs any phone number.",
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
 * builders used by the ContactSection UI and /api/contact endpoint.
 */
export function executeContactToolCall(
  toolName: string,
  args: Record<string, unknown> | undefined,
  recipientEmail = DEFAULT_RECIPIENT_EMAIL,
): ContactToolExecutionResult {
  const safeArgs = args && typeof args === "object" ? args : {};

  if (toolName === "prepare_email_inquiry") {
    const validation = validateEmailInquiry(safeArgs);
    if (!validation.valid || !validation.sanitized) {
      return {
        ok: false,
        error: validation.error,
        summaryForModel: `Missing or invalid email field: ${validation.error}. Ask the visitor briefly for what is missing.`,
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
      summaryForModel: `Prepared a pre-filled ${label} email draft to ${recipientEmail} with subject "${subject}". The visitor now has direct one-click buttons in chat to open it or edit it in the Contact form.`,
    };
  }

  if (toolName === "prepare_whatsapp_message") {
    const validation = validateWhatsAppInquiry(safeArgs);
    if (!validation.valid || !validation.sanitized) {
      return {
        ok: false,
        error: validation.error,
        summaryForModel: `Invalid WhatsApp draft: ${validation.error}. Ask the visitor what note they want to send.`,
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
        "Prepared the custom WhatsApp message draft and synced it into the Contact section. A Turnstile-protected WhatsApp launch button and copy button are attached below (do not output any phone number).",
    };
  }

  if (toolName === "initiate_phone_call") {
    phoneCallSchema.safeParse(safeArgs);
    return {
      ok: true,
      action: {
        id: `call-${Date.now()}`,
        type: "phone-call",
        label: "Call Direct Voice Line",
      },
      summaryForModel:
        "Attached a Turnstile-protected direct phone call button for the visitor below (no phone number is shown or disclosed).",
    };
  }

  return {
    ok: false,
    error: `Unknown tool: ${toolName}`,
    summaryForModel: `Unknown contact tool "${toolName}".`,
  };
}
