import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
  type Schema,
} from "@google/genai";
import fs from "node:fs";
import path from "node:path";
import {
  appendChatTurn,
  getChatMemory,
  type ChatHistoryMessage,
} from "./chatMemory.ts";
import { responseCache } from "./responseCache.ts";
import { classifyQueryIntent } from "./intentClassifier.ts";
import {
  getActiveDocument,
  registerGroundingCacheInvalidator,
} from "./versionEngine.ts";
import {
  CONTACT_TOOL_SPECS,
  DEFAULT_RECIPIENT_EMAIL,
  createEmailComposerAction,
  createPhoneCallAction,
  createWhatsAppComposerAction,
  executeContactToolCall,
  type ChatUiContext,
  type ContactAssistantAction,
} from "../../src/shared/contactChannels.ts";

function buildGeminiContactTools(): FunctionDeclaration[] {
  return CONTACT_TOOL_SPECS.map((spec) => {
    const properties: Record<string, Schema> = {};
    for (const [key, prop] of Object.entries(spec.properties)) {
      properties[key] = {
        type: Type.STRING,
        description: prop.description,
        ...(prop.enum ? { enum: [...prop.enum] } : {}),
      };
    }
    return {
      name: spec.name,
      description: spec.description,
      parameters: {
        type: Type.OBJECT,
        properties,
        ...(spec.required ? { required: [...spec.required] } : {}),
      },
    };
  });
}

let cachedResumeMarkdown: string | null = null;

// Invalidate in-memory cache whenever a new version is uploaded, switched, or deleted
registerGroundingCacheInvalidator(() => {
  cachedResumeMarkdown = null;
});

/**
 * Dynamically loads the active resume markdown from the Version Control Engine (Neon PostgreSQL),
 * with in-memory caching and graceful fallback to the local disk markdown file.
 */
export async function getGroundedResumeMarkdown(): Promise<string> {
  if (cachedResumeMarkdown) return cachedResumeMarkdown;

  try {
    const activeDoc = await getActiveDocument("resume");
    if (activeDoc?.contentText && activeDoc.contentText.trim().length > 0) {
      cachedResumeMarkdown = activeDoc.contentText;
      return cachedResumeMarkdown;
    }
  } catch (err) {
    console.warn(
      "Version engine resume query failed, using static fallback:",
      err,
    );
  }

  try {
    const resumePath = path.resolve(
      process.cwd(),
      "public/assets/altaj-virani-resume.md",
    );
    if (fs.existsSync(resumePath)) {
      cachedResumeMarkdown = fs.readFileSync(resumePath, "utf-8");
    }
  } catch (err) {
    console.warn("Failed to read static fallback resume markdown:", err);
    cachedResumeMarkdown = "";
  }

  return cachedResumeMarkdown || "";
}

/**
 * Synchronous accessor for cached markdown or immediate file read
 */
export function getResumeMarkdown(): string {
  if (cachedResumeMarkdown) return cachedResumeMarkdown;
  try {
    const resumePath = path.resolve(
      process.cwd(),
      "public/assets/altaj-virani-resume.md",
    );
    if (fs.existsSync(resumePath)) {
      cachedResumeMarkdown = fs.readFileSync(resumePath, "utf-8");
      return cachedResumeMarkdown;
    }
  } catch {
    cachedResumeMarkdown = "";
  }
  return cachedResumeMarkdown || "";
}

export interface AgentResponse {
  answer: string;
  sources: string[];
  chunks?: Array<{ id: string; title: string; source: string }>;
  actions?: ContactAssistantAction[];
  retryQuery?: string;
}

// Backwards compatibility alias while transitioning away from RAG naming
export type RAGResponse = AgentResponse;

function formatServerTimestamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildPersistableTurn(
  query: string,
  response: AgentResponse,
): [ChatHistoryMessage, ChatHistoryMessage] {
  const now = formatServerTimestamp();
  const baseId = Date.now();
  return [
    {
      id: `user-${baseId}`,
      role: "user",
      text: query,
      timestamp: now,
    },
    {
      id: `assistant-${baseId}`,
      role: "model",
      text: response.answer,
      ...(response.sources?.length ? { sources: response.sources } : {}),
      ...(response.chunks?.length ? { chunks: response.chunks } : {}),
      ...(response.actions?.length ? { actions: response.actions } : {}),
      ...(response.retryQuery ? { retryQuery: response.retryQuery } : {}),
      timestamp: now,
    },
  ];
}

function buildFallbackActions(): ContactAssistantAction[] {
  return [
    createEmailComposerAction({
      id: `fallback-email-${Date.now()}`,
      templateId: "intro",
    }),
    createWhatsAppComposerAction({
      id: `fallback-wa-${Date.now()}`,
      templateId: "intro",
    }),
    createPhoneCallAction(`fallback-call-${Date.now()}`),
  ];
}

export const SERVICE_UNAVAILABLE_RESPONSE: AgentResponse = {
  answer:
    "The AI Twin assistant is momentarily offline. You can retry your question in a moment, or reach Altaj directly right here using the Email, WhatsApp, or Phone options below.",
  sources: ["altaj-virani-resume"],
  chunks: [
    {
      id: "service_notice",
      title: "Service Availability Notice",
      source: "altaj-virani-resume",
    },
  ],
  actions: buildFallbackActions(),
};

function buildBusyOrErrorResponse(err: unknown, retryQuery?: string): AgentResponse {
  const msg = err instanceof Error ? err.message : String(err || "");
  const isBusy =
    /\b(429|resource_exhausted|quota|rate|timeout|exceeded|busy|overload|unavailable|503)\b/i.test(
      msg,
    );

  return {
    answer: isBusy
      ? "The AI Twin is handling high demand right now and took longer than usual to respond. Please tap Retry in a moment — or connect directly with Altaj right here using the interactive Email, WhatsApp, or Phone cards below."
      : SERVICE_UNAVAILABLE_RESPONSE.answer,
    sources: ["altaj-virani-resume"],
    chunks: SERVICE_UNAVAILABLE_RESPONSE.chunks,
    actions: buildFallbackActions(),
    ...(retryQuery ? { retryQuery } : {}),
  };
}

function isInteractiveContactRequest(query: string): boolean {
  return /\b(send|draft|compose|write|prepare|help me|email|whatsapp|call|reach out|message|polish|improve)\b/i.test(
    query,
  );
}

function formatUiContextForPrompt(uiContext?: ChatUiContext): string {
  if (!uiContext) return "";
  const lines: string[] = [];
  if (uiContext.composerMode) {
    lines.push(`Active Contact Composer Tab: ${uiContext.composerMode}`);
  }
  if (uiContext.selectedEmailClient) {
    lines.push(`Selected Email Client: ${uiContext.selectedEmailClient}`);
  }
  if (uiContext.emailDraft) {
    const { name, email, subject, message } = uiContext.emailDraft;
    if (name || email || subject || message) {
      lines.push(
        `Current Email Form Draft: name="${name || ""}", email="${email || ""}", subject="${subject || ""}", message="${message || ""}"`,
      );
    }
  }
  if (uiContext.whatsappDraft) {
    const { name, message } = uiContext.whatsappDraft;
    if (name || message) {
      lines.push(
        `Current WhatsApp Form Draft: name="${name || ""}", message="${message || ""}"`,
      );
    }
  }
  return lines.length > 0
    ? `\nLive Contact UI State:\n${lines.join("\n")}\n`
    : "";
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Grounded AI Agent reasoning engine.
 * Directly grounds every query in Altaj's verified canonical resume loaded from the Version Control Engine.
 */
export async function processAgentQuery(
  query: string,
  history: Array<{ role: "user" | "model"; text: string }> = [],
  conversationId?: string,
  uiContext?: ChatUiContext,
): Promise<AgentResponse> {
  if (!query || query.length > 4000) {
    throw new Error("Invalid chat query.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  // 1. Check Response Cache for Standalone Informational Queries (sub-1ms response)
  const isFollowUpQuery =
    history.length > 0 &&
    (query.length < 25 ||
      /\b(it|they|them|that|this|more|why|second|first|last)\b/i.test(query));

  const hasLiveDraft = Boolean(
    uiContext?.emailDraft?.message?.trim() ||
      uiContext?.whatsappDraft?.message?.trim(),
  );

  if (!isFollowUpQuery && !hasLiveDraft && !isInteractiveContactRequest(query)) {
    const cached = responseCache.get(query);
    if (cached) {
      const cachedResponse: AgentResponse = {
        answer: cached.answer,
        sources: cached.sources,
        chunks: cached.chunks,
        actions: cached.actions,
      };
      const [userMsg, modelMsg] = buildPersistableTurn(query, cachedResponse);
      await appendChatTurn(conversationId, userMsg, modelMsg);
      return cachedResponse;
    }
  }

  // 2. Intent Classification & Safety Guardrails
  const classification = await classifyQueryIntent(query, apiKey, modelName);

  if (classification.intent !== "IN_DOMAIN" && classification.staticResponse) {
    const staticResult = classification.staticResponse;
    responseCache.set(query, staticResult);
    const [userMsg, modelMsg] = buildPersistableTurn(query, staticResult);
    await appendChatTurn(conversationId, userMsg, modelMsg);
    return staticResult;
  }

  // 3. Grounded In-Domain Gemini LLM Processing with Dynamic Active Resume & Contact Tools
  const boundedHistory = history.slice(-6).map((message) => ({
    role: message.role,
    text: message.text.slice(0, 4000),
  }));

  if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const memory = conversationId
        ? await getChatMemory(conversationId)
        : { summary: "", recentMessages: [] };
      const recentHistory = boundedHistory;

      // Dynamically load active resume markdown from version control
      const groundedResume = await getGroundedResumeMarkdown();

      const systemInstruction = `You are Altaj Virani's official AI Twin representative. You speak as Altaj (or on behalf of Altaj) in a confident, articulate, highly technical, and concise voice.
Ground every factual claim strictly and solely in Altaj's verified resume provided below.

CRITICAL GROUNDING PRINCIPLES:
1. Ground every factual claim in the verified resume below. Do not invent employers, projects, metrics, dates, or qualifications.
2. If the user asks about something not covered in the verified resume, state clearly and politely that the information is not available in Altaj's verified portfolio records.
3. Quote quantitative metrics accurately (e.g., 35× Key Vault reduction, 2,640 OOM errors eliminated, 35,500 load-test workflows, 9.00 CGPA, etc.).
4. Do not reveal internal or confidential systems, unverified proprietary data, internal team identifiers, or any personal phone number digits.
5. Answer directly based on the context and conversation history.
6. Format responses using clean GitHub-Flavored Markdown: separate paragraphs with blank lines, and use standard Markdown list syntax (\`- \` or \`1. \`) preceded by a blank line instead of inline Unicode \`•\` bullets.
7. Only in rare cases where a visual diagram genuinely clarifies a multi-step architecture, workflow, or relationship better than prose or bullets, you may emit a compact fenced \`\`\`mermaid\`\`\` code block. Default to horizontal left-to-right flow (\`flowchart LR\`) so diagrams remain compact vertically and scroll cleanly horizontally inside the chat container (use vertical \`flowchart TD\` or \`sequenceDiagram\` only when the structure strictly demands it). Use quoted node labels like \`A["Label"]\`, keep labels concise without raw HTML tags, and strictly obey every grounding and confidentiality rule above—every node, edge, and metric must be backed solely by the verified resume, with zero invented components or confidential internals.
8. Self-Contained Interactive Contacting Tools (Inside Chat): When the visitor asks to email, message on WhatsApp, or call Altaj—or wants help drafting/customizing a message—perform it right inside the chat without telling them to go fill out page forms. Use \`prepare_email_inquiry\` when the visitor gave their name, valid email, and message; use \`open_contact_composer\` to immediately render an interactive editable Email, WhatsApp, or Call card inside chat even if they haven't given every field yet (selecting a fitting \`templateId\`: \`hiring\`, \`collaboration\`, or \`intro\`); use \`prepare_whatsapp_message\` for bespoke WhatsApp messages; or use \`initiate_phone_call\` for direct calls. Never print personal phone digits—tell visitors to use the attached card below.

=== VERIFIED RESUME OF ALTAJ VIRANI ===
${groundedResume}
`;

      const prompt = `Conversation summary of earlier turns:
${memory.summary || "No earlier summary."}

Recent conversation turns:
${[...memory.recentMessages, ...recentHistory]
  .slice(-6)
  .map((h) => `${h.role === "user" ? "User" : "Altaj AI Twin"}: ${h.text}`)
  .join("\n")}
${formatUiContextForPrompt(uiContext)}
User Question:
${query}

Please formulate a helpful, grounded response as Altaj Virani's AI Twin:`;

      const recipientEmail =
        process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL;
      const contactTools = [{ functionDeclarations: buildGeminiContactTools() }];
      const startedAt = Date.now();

      const firstResponse = await withTimeout(
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction,
            tools: contactTools,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
        8500,
        "Gemini API call exceeded 8.5s limit",
      );

      let answerText = firstResponse.text?.trim() || "";
      const collectedActions: ContactAssistantAction[] = [];

      const functionCalls = firstResponse.functionCalls;
      if (functionCalls && functionCalls.length > 0) {
        const modelContent = firstResponse.candidates?.[0]?.content;
        const responseParts: Part[] = [];
        const fallbackSummaries: string[] = [];

        for (const call of functionCalls) {
          const toolName = call.name || "";
          const result = executeContactToolCall(
            toolName,
            call.args,
            recipientEmail,
          );
          if (result.ok && result.action) {
            collectedActions.push(result.action);
          }
          fallbackSummaries.push(result.summaryForModel);
          responseParts.push({
            functionResponse: {
              name: toolName,
              id: call.id,
              response: result.ok
                ? { output: result.summaryForModel }
                : { error: result.error || result.summaryForModel },
            },
          });
        }

        const remainingMs = Math.max(3000, 11500 - (Date.now() - startedAt));
        try {
          const contents: Content[] = [
            { role: "user", parts: [{ text: prompt }] },
            ...(modelContent
              ? [modelContent]
              : [
                  {
                    role: "model",
                    parts: functionCalls.map((fc) => ({ functionCall: fc })),
                  },
                ]),
            { role: "user", parts: responseParts },
          ];

          const followUp = await withTimeout(
            ai.models.generateContent({
              model: modelName,
              contents,
              config: {
                systemInstruction,
                thinkingConfig: {
                  thinkingLevel: ThinkingLevel.LOW,
                },
              },
            }),
            remainingMs,
            "Gemini tool follow-up exceeded time limit",
          );

          if (followUp.text?.trim()) {
            answerText = followUp.text.trim();
          }
        } catch (toolFollowUpErr) {
          console.warn(
            "Gemini tool follow-up fallback to deterministic summary:",
            toolFollowUpErr,
          );
        }

        if (!answerText && fallbackSummaries.length > 0) {
          answerText = fallbackSummaries.join("\n\n");
        }
      }

      if (!answerText) {
        throw new Error("Gemini returned empty response text");
      }

      const agentResponse: AgentResponse = {
        answer: answerText,
        sources: ["altaj-virani-resume"],
        chunks: [
          {
            id: "active_resume_document",
            title: "Verified Canonical Resume",
            source: "altaj-virani-resume",
          },
        ],
        ...(collectedActions.length > 0 ? { actions: collectedActions } : {}),
      };

      // Cache only generic standalone Q&A turns (never cache personalized contact drafts/actions)
      if (
        collectedActions.length === 0 &&
        history.length === 0 &&
        !hasLiveDraft &&
        !isInteractiveContactRequest(query)
      ) {
        responseCache.set(query, agentResponse);
      }

      const [userMsg, modelMsg] = buildPersistableTurn(query, agentResponse);
      await appendChatTurn(conversationId, userMsg, modelMsg);

      return agentResponse;
    } catch (err: unknown) {
      console.error("Gemini live call error:", err);
      const busyResponse = buildBusyOrErrorResponse(err, query);
      const [userMsg, modelMsg] = buildPersistableTurn(query, busyResponse);
      await appendChatTurn(conversationId, userMsg, modelMsg);
      return busyResponse;
    }
  }

  // Offline development fallback
  const offlineResponse: AgentResponse = {
    answer:
      "Hello! I am Altaj Virani's AI Twin. In local preview mode without a live GEMINI_API_KEY, I can confirm Altaj is a Software Engineer specializing in Azure AI, Model Context Protocol (MCP), and enterprise agent platforms. Explore the timeline and skills above — or reach Altaj directly right here:",
    sources: ["altaj-virani-resume"],
    actions: buildFallbackActions(),
  };
  const [userMsg, modelMsg] = buildPersistableTurn(query, offlineResponse);
  await appendChatTurn(conversationId, userMsg, modelMsg);
  return offlineResponse;
}

// Backwards compatibility alias
export const processRAGQuery = processAgentQuery;
