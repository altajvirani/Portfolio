import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  isFailedOrErrorTurn,
  normalizeConversationText,
} from "../../src/shared/chatHistory.ts";
import {
  DEFAULT_RECIPIENT_EMAIL,
  EMAIL_CLIENTS,
  buildEmailClientUrls,
  getEmailClientLabel,
  type ContactAssistantAction,
  type EmailClient,
} from "../../src/shared/contactChannels.ts";

export type ChatRole = "user" | "model";

export interface ChatChunkRef {
  id: string;
  title: string;
  source: string;
}

export interface ChatHistoryMessage {
  id?: string;
  role: ChatRole;
  text: string;
  sources?: string[];
  chunks?: ChatChunkRef[];
  actions?: ContactAssistantAction[];
  retryQuery?: string;
  timestamp?: string;
}

export type ChatMemory = {
  summary: string;
  recentMessages: ChatHistoryMessage[];
};

interface StoredSessionRecord extends ChatMemory {
  updatedAt: number;
}

const MAX_RECENT_MESSAGES = 20;
const MAX_LOCAL_SESSIONS = 200;
const LOCAL_STORE_PATH = path.join(
  process.cwd(),
  ".local",
  "chat-conversations.json",
);
const ALLOWED_EMAIL_CLIENTS = new Set<EmailClient>(
  EMAIL_CLIENTS.map((client) => client.id),
);

const localMemory = new Map<string, ChatMemory>();
let localDiskWriteQueue = Promise.resolve();
let schemaPromise: Promise<void> | undefined;

function getSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured.");
  return neon(connectionString);
}

function getStorageMode(): "memory" | "postgres" | "disk" {
  if (process.env.CHAT_MEMORY_MODE === "memory") {
    return "memory";
  }
  if (process.env.DATABASE_URL?.trim()) {
    return "postgres";
  }
  if (process.env.VERCEL === "1") {
    return "memory";
  }
  return "disk";
}

function isProductionServerless(): boolean {
  return process.env.VERCEL === "1";
}

async function ensureSchema() {
  if (getStorageMode() !== "postgres") return;
  if (!schemaPromise) {
    const sql = getSql();
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS chat_conversations (
          id TEXT PRIMARY KEY,
          summary TEXT NOT NULL DEFAULT '',
          recent_messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  await schemaPromise;
}

function trimString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function sanitizeChunkRefs(raw: unknown): ChatChunkRef[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: ChatChunkRef[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = trimString(obj.id, 120);
    const title = trimString(obj.title, 200);
    const source = trimString(obj.source, 160);
    if (id && title && source) {
      result.push({ id, title, source });
    }
  }
  return result.length > 0 ? result : undefined;
}

function sanitizeActionDescriptor(
  raw: unknown,
): ContactAssistantAction | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const id = trimString(obj.id, 120);
  if (!id) return undefined;

  if (obj.type === "email-inquiry") {
    const client: EmailClient =
      typeof obj.client === "string" &&
      ALLOWED_EMAIL_CLIENTS.has(obj.client as EmailClient)
        ? (obj.client as EmailClient)
        : "gmail";
    const draftObj =
      obj.draft && typeof obj.draft === "object"
        ? (obj.draft as Record<string, unknown>)
        : {};
    const draft = {
      name: typeof draftObj.name === "string" ? draftObj.name.slice(0, 120) : "",
      email:
        typeof draftObj.email === "string" ? draftObj.email.slice(0, 160) : "",
      subject:
        typeof draftObj.subject === "string"
          ? draftObj.subject.slice(0, 180)
          : "",
      message:
        typeof draftObj.message === "string"
          ? draftObj.message.slice(0, 4000)
          : "",
    };
    const rebuiltUrls = buildEmailClientUrls(DEFAULT_RECIPIENT_EMAIL, {
      name: draft.name.trim() || "Visitor",
      email: draft.email.trim(),
      subject: draft.subject,
      message: draft.message,
    });
    const label =
      trimString(obj.label, 120) || `Open in ${getEmailClientLabel(client)}`;
    return {
      type: "email-inquiry",
      id,
      label,
      client,
      draft,
      urls: rebuiltUrls,
      ...(typeof obj.needsCompletion === "boolean"
        ? { needsCompletion: obj.needsCompletion }
        : {}),
    };
  }

  if (obj.type === "whatsapp-message") {
    const draftObj =
      obj.draft && typeof obj.draft === "object"
        ? (obj.draft as Record<string, unknown>)
        : {};
    const draft = {
      name: typeof draftObj.name === "string" ? draftObj.name.slice(0, 120) : "",
      message:
        typeof draftObj.message === "string"
          ? draftObj.message.slice(0, 1800)
          : "",
    };
    const formattedText =
      typeof obj.formattedText === "string"
        ? obj.formattedText.slice(0, 2000)
        : "";
    const label = trimString(obj.label, 120) || "Message on WhatsApp";
    return {
      type: "whatsapp-message",
      id,
      label,
      draft,
      formattedText,
      ...(typeof obj.needsCompletion === "boolean"
        ? { needsCompletion: obj.needsCompletion }
        : {}),
    };
  }

  if (obj.type === "phone-call") {
    const label = trimString(obj.label, 120) || "Call Altaj Virani";
    return {
      type: "phone-call",
      id,
      label,
    };
  }

  return undefined;
}

export function sanitizeMessages(raw: unknown): ChatHistoryMessage[] {
  if (!Array.isArray(raw)) return [];
  const sanitized: ChatHistoryMessage[] = [];
  for (const item of raw.slice(-MAX_RECENT_MESSAGES)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (obj.role !== "user" && obj.role !== "model") continue;
    if (typeof obj.text !== "string" || !obj.text.trim()) continue;

    const id = trimString(obj.id, 128);
    const sources = Array.isArray(obj.sources)
      ? obj.sources
          .map((s) => trimString(s, 120))
          .filter((s): s is string => Boolean(s))
          .slice(0, 8)
      : undefined;
    const chunks = sanitizeChunkRefs(obj.chunks);
    const actions = Array.isArray(obj.actions)
      ? obj.actions
          .map((a) => sanitizeActionDescriptor(a))
          .filter((a): a is ContactAssistantAction => Boolean(a))
          .slice(0, 6)
      : undefined;
    const retryQuery = trimString(obj.retryQuery, 4000);
    const timestamp = trimString(obj.timestamp, 40);

    sanitized.push({
      ...(id ? { id } : {}),
      role: obj.role,
      text: obj.text.slice(0, 16_000),
      ...(sources && sources.length > 0 ? { sources } : {}),
      ...(chunks ? { chunks } : {}),
      ...(actions && actions.length > 0 ? { actions } : {}),
      ...(retryQuery ? { retryQuery } : {}),
      ...(timestamp ? { timestamp } : {}),
    });
  }
  return sanitized;
}

function sanitizeMemory(memory: ChatMemory): ChatMemory {
  return {
    summary: typeof memory.summary === "string" ? memory.summary.slice(0, 4000) : "",
    recentMessages: sanitizeMessages(memory.recentMessages),
  };
}

async function readDiskStore(): Promise<Record<string, StoredSessionRecord>> {
  try {
    const raw = await readFile(LOCAL_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, StoredSessionRecord>;
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT") {
      return {};
    }
    return {};
  }
}

async function writeDiskStore(
  records: Record<string, StoredSessionRecord>,
): Promise<void> {
  const entries = Object.entries(records)
    .sort(([, a], [, b]) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, MAX_LOCAL_SESSIONS);
  const pruned = Object.fromEntries(entries);
  await mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  const tempPath = `${LOCAL_STORE_PATH}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(pruned, null, 2)}\n`, "utf8");
  await rename(tempPath, LOCAL_STORE_PATH);
}

async function withDiskWrite<T>(op: () => Promise<T>): Promise<T> {
  const result = localDiskWriteQueue.then(op);
  localDiskWriteQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function getDiskOrLocalMemory(conversationId: string): Promise<ChatMemory> {
  const cached = localMemory.get(conversationId);
  if (cached) return sanitizeMemory(cached);
  const store = await readDiskStore();
  const record = store[conversationId];
  if (!record) return { summary: "", recentMessages: [] };
  const sanitized = sanitizeMemory(record);
  localMemory.set(conversationId, sanitized);
  return sanitized;
}

async function saveDiskOrLocalMemory(
  conversationId: string,
  bounded: ChatMemory,
): Promise<void> {
  localMemory.set(conversationId, bounded);
  await withDiskWrite(async () => {
    const store = await readDiskStore();
    store[conversationId] = {
      ...bounded,
      updatedAt: Date.now(),
    };
    await writeDiskStore(store);
  });
}

export function normalizeConversationId(value: unknown) {
  if (typeof value !== "string") return randomUUID();
  const trimmed = value.trim();
  if (!trimmed) return randomUUID();
  return /^[a-zA-Z0-9_-]{8,128}$/.test(trimmed) ? trimmed : randomUUID();
}

export async function getChatMemory(conversationId: string): Promise<ChatMemory> {
  const mode = getStorageMode();
  if (mode === "memory") {
    return sanitizeMemory(
      localMemory.get(conversationId) || { summary: "", recentMessages: [] },
    );
  }
  if (mode === "disk") {
    return getDiskOrLocalMemory(conversationId);
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT summary, recent_messages AS "recentMessages"
      FROM chat_conversations
      WHERE id = ${conversationId}
    `;
    const row = rows[0] as ChatMemory | undefined;
    if (!row) {
      return isProductionServerless()
        ? { summary: "", recentMessages: [] }
        : getDiskOrLocalMemory(conversationId);
    }
    return sanitizeMemory({
      summary: typeof row.summary === "string" ? row.summary : "",
      recentMessages: Array.isArray(row.recentMessages) ? row.recentMessages : [],
    });
  } catch (err) {
    if (!isProductionServerless()) {
      console.warn(
        "Postgres chat read failed locally, falling back to disk session store:",
        err,
      );
      return getDiskOrLocalMemory(conversationId);
    }
    throw err;
  }
}

export async function saveChatMemory(conversationId: string, memory: ChatMemory) {
  const bounded = sanitizeMemory(memory);
  const mode = getStorageMode();

  if (mode === "memory") {
    localMemory.set(conversationId, bounded);
    return;
  }
  if (mode === "disk") {
    await saveDiskOrLocalMemory(conversationId, bounded);
    return;
  }

  try {
    await ensureSchema();
    const sql = getSql();
    await sql`
      INSERT INTO chat_conversations (id, summary, recent_messages)
      VALUES (${conversationId}, ${bounded.summary}, ${JSON.stringify(bounded.recentMessages)}::jsonb)
      ON CONFLICT (id) DO UPDATE SET
        summary = EXCLUDED.summary,
        recent_messages = EXCLUDED.recent_messages,
        updated_at = NOW()
    `;
  } catch (err) {
    if (!isProductionServerless()) {
      console.warn(
        "Postgres chat write failed locally, falling back to disk session store:",
        err,
      );
      await saveDiskOrLocalMemory(conversationId, bounded);
      return;
    }
    throw err;
  }
}

export async function appendChatTurn(
  conversationId: string | undefined,
  userMessage: ChatHistoryMessage,
  assistantMessage: ChatHistoryMessage,
): Promise<void> {
  if (!conversationId) return;
  try {
    const existing = await getChatMemory(conversationId);
    const cleanedRecent = [...existing.recentMessages];

    // Replace a matching trailing failed `[user, error]` attempt cleanly on retry/re-send
    if (cleanedRecent.length >= 2) {
      const last = cleanedRecent[cleanedRecent.length - 1];
      const prev = cleanedRecent[cleanedRecent.length - 2];
      if (
        last.role === "model" &&
        prev.role === "user" &&
        isFailedOrErrorTurn(last)
      ) {
        const retryNorm = last.retryQuery
          ? normalizeConversationText(last.retryQuery)
          : "";
        const prevNorm = normalizeConversationText(prev.text);
        const currNorm = normalizeConversationText(userMessage.text);
        if (
          prevNorm === currNorm ||
          (retryNorm && retryNorm === currNorm)
        ) {
          cleanedRecent.splice(-2, 2);
        }
      }
    }

    const combined = [...cleanedRecent, userMessage, assistantMessage];
    let nextSummary = existing.summary || "";
    if (combined.length > MAX_RECENT_MESSAGES) {
      const dropped = combined.slice(0, combined.length - MAX_RECENT_MESSAGES);
      const droppedTopics = dropped
        .filter((m) => m.role === "user" && m.text.trim().length > 0)
        .map((m) => `- ${m.text.trim().replace(/\s+/g, " ").slice(0, 120)}`);
      if (droppedTopics.length > 0) {
        const prefix = nextSummary ? `${nextSummary}\n` : "";
        nextSummary = `${prefix}${droppedTopics.join("\n")}`.slice(-1500);
      }
    }

    const nextRecent = combined.slice(-MAX_RECENT_MESSAGES);
    await saveChatMemory(conversationId, {
      summary: nextSummary,
      recentMessages: nextRecent,
    });
  } catch (err) {
    console.warn("Chat turn persistence failed:", err);
  }
}

export async function patchChatActionState(
  conversationId: string,
  actionId: string,
  patch: {
    client?: unknown;
    draft?: unknown;
    formattedText?: unknown;
    needsCompletion?: unknown;
  },
): Promise<boolean> {
  if (!conversationId || !actionId) return false;
  const memory = await getChatMemory(conversationId);
  let modified = false;

  const updatedMessages = memory.recentMessages.map((msg) => {
    if (!Array.isArray(msg.actions)) return msg;
    const nextActions = msg.actions.map((action) => {
      if (action.id !== actionId) return action;
      if (action.type === "email-inquiry") {
        const draftObj =
          patch.draft && typeof patch.draft === "object"
            ? (patch.draft as Record<string, unknown>)
            : {};
        const nextClient: EmailClient =
          typeof patch.client === "string" &&
          ALLOWED_EMAIL_CLIENTS.has(patch.client as EmailClient)
            ? (patch.client as EmailClient)
            : action.client;
        const nextDraft = {
          name:
            typeof draftObj.name === "string"
              ? draftObj.name
              : action.draft.name,
          email:
            typeof draftObj.email === "string"
              ? draftObj.email
              : action.draft.email,
          subject:
            typeof draftObj.subject === "string"
              ? draftObj.subject
              : action.draft.subject,
          message:
            typeof draftObj.message === "string"
              ? draftObj.message
              : action.draft.message,
        };
        const candidate = sanitizeActionDescriptor({
          ...action,
          label: `Open in ${getEmailClientLabel(nextClient)}`,
          client: nextClient,
          draft: nextDraft,
          urls: buildEmailClientUrls(DEFAULT_RECIPIENT_EMAIL, {
            name: nextDraft.name.trim() || "Visitor",
            email: nextDraft.email.trim(),
            subject: nextDraft.subject,
            message: nextDraft.message,
          }),
          needsCompletion:
            typeof patch.needsCompletion === "boolean"
              ? patch.needsCompletion
              : action.needsCompletion,
        });
        if (candidate) {
          modified = true;
          return candidate;
        }
      } else if (action.type === "whatsapp-message") {
        const draftObj =
          patch.draft && typeof patch.draft === "object"
            ? (patch.draft as Record<string, unknown>)
            : {};
        const candidate = sanitizeActionDescriptor({
          ...action,
          draft: {
            name:
              typeof draftObj.name === "string"
                ? draftObj.name
                : action.draft.name,
            message:
              typeof draftObj.message === "string"
                ? draftObj.message
                : action.draft.message,
          },
          formattedText:
            typeof patch.formattedText === "string"
              ? patch.formattedText
              : action.formattedText,
          needsCompletion:
            typeof patch.needsCompletion === "boolean"
              ? patch.needsCompletion
              : action.needsCompletion,
        });
        if (candidate) {
          modified = true;
          return candidate;
        }
      }
      return action;
    });
    return { ...msg, actions: nextActions };
  });

  if (!modified) return false;
  await saveChatMemory(conversationId, {
    summary: memory.summary,
    recentMessages: updatedMessages,
  });
  return true;
}
