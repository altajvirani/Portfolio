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
import { classifyIntentHeuristic } from "./intentClassifier.ts";
import {
  mergeConversationHistory,
  type CleanHistoryMessage,
} from "../../src/shared/chatHistory.ts";
import {
  getActiveDocument,
  registerGroundingCacheInvalidator,
} from "./versionEngine.ts";
import {
  CONTACT_TOOL_SPECS,
  DEFAULT_RECIPIENT_EMAIL,
  VERIFIED_SOCIAL_PROFILES,
  buildVerifiedSocialProfiles,
  createEmailComposerAction,
  createPhoneCallAction,
  createWhatsAppComposerAction,
  executeContactToolCall,
  type ChatUiContext,
  type ContactAssistantAction,
  type VerifiedSocialProfile,
} from "../../src/shared/contactChannels.ts";
import defaultApplicationData from "../../src/data/applicationDataStore.json" with { type: "json" };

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

const GROUNDING_CACHE_TTL_MS = 60_000;
let cachedResumeMarkdown: string | null = null;
let cachedResumeLoadedAt = 0;
let cachedSocialProfiles: ReadonlyArray<VerifiedSocialProfile> | null = null;
let cachedSocialsLoadedAt = 0;

// Invalidate in-memory caches whenever a new version is uploaded, switched, or deleted
registerGroundingCacheInvalidator(() => {
  cachedResumeMarkdown = null;
  cachedResumeLoadedAt = 0;
  cachedSocialProfiles = null;
  cachedSocialsLoadedAt = 0;
});

/**
 * Dynamically loads the active resume markdown from the Version Control Engine (Neon PostgreSQL),
 * with short-TTL caching and graceful fallback to the local disk markdown file.
 */
export async function getGroundedResumeMarkdown(): Promise<string> {
  if (
    cachedResumeMarkdown &&
    Date.now() - cachedResumeLoadedAt < GROUNDING_CACHE_TTL_MS
  ) {
    return cachedResumeMarkdown;
  }

  try {
    const activeDoc = await getActiveDocument("resume");
    if (activeDoc?.contentText && activeDoc.contentText.trim().length > 0) {
      cachedResumeMarkdown = activeDoc.contentText;
      cachedResumeLoadedAt = Date.now();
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
      cachedResumeLoadedAt = Date.now();
    }
  } catch (err) {
    console.warn("Failed to read static fallback resume markdown:", err);
    cachedResumeMarkdown = "";
  }

  return cachedResumeMarkdown || "";
}

/**
 * Dynamically loads verified social profiles from the active portfolio datastore,
 * keeping short-TTL parity with versioned Neon/local updates.
 */
export async function getGroundedSocialProfiles(): Promise<
  ReadonlyArray<VerifiedSocialProfile>
> {
  if (
    cachedSocialProfiles &&
    Date.now() - cachedSocialsLoadedAt < GROUNDING_CACHE_TTL_MS
  ) {
    return cachedSocialProfiles;
  }

  try {
    const activePortfolio = await getActiveDocument("portfolio");
    if (activePortfolio?.contentText) {
      const parsed = JSON.parse(activePortfolio.contentText) as {
        portfolio?: { socialLinks?: Record<string, unknown> };
      };
      const built = buildVerifiedSocialProfiles(parsed?.portfolio?.socialLinks);
      if (built.length > 0) {
        cachedSocialProfiles = built;
        cachedSocialsLoadedAt = Date.now();
        return cachedSocialProfiles;
      }
    }
  } catch (err) {
    console.warn("Version engine portfolio query failed for socials:", err);
  }

  const fallbackBuilt = buildVerifiedSocialProfiles(
    defaultApplicationData.portfolio?.socialLinks as
      | Record<string, unknown>
      | undefined,
  );
  cachedSocialProfiles =
    fallbackBuilt.length > 0 ? fallbackBuilt : VERIFIED_SOCIAL_PROFILES;
  cachedSocialsLoadedAt = Date.now();
  return cachedSocialProfiles;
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
    "The AI Twin assistant is momentarily offline. You can retry your question in a moment, or toggle [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) directly inside chat.",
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
      ? "The AI Twin is handling high demand right now and took longer than usual to respond. Please tap Retry in a moment, or click [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here to reach Altaj."
      : SERVICE_UNAVAILABLE_RESPONSE.answer,
    sources: ["altaj-virani-resume"],
    chunks: SERVICE_UNAVAILABLE_RESPONSE.chunks,
    actions: buildFallbackActions(),
    ...(retryQuery ? { retryQuery } : {}),
  };
}

function isPureSocialsQuery(query: string): boolean {
  return /^(?:please\s+)?(?:what\s+are\s+|share\s+|show\s+(?:me\s+)?|give\s+(?:me\s+)?|list\s+|can\s+i\s+(?:get|have|see)\s+)?(?:all\s+(?:of\s+)?)?(?:altaj(?:'s)?|his|your)?\s*(?:all\s+)?(?:socials?|social\s+(?:links?|profiles?|handles?|accounts?|media)|developer\s+profiles?)\s*[?!.]*$/i.test(
    query.trim(),
  );
}

function isInteractiveContactRequest(query: string): boolean {
  return (
    /\b(send|draft|compose|prepare|email|whatsapp|reach out|contact)\b/i.test(
      query,
    ) ||
    /\b(help me\s+(write|message|email|whatsapp|call|contact)|write\s+(a|an|me)\s+(message|email|note|whatsapp)|phone\s+call|call\s+(altaj|him|directly|now)|polish\s+(this|my|the)\s+(message|email|draft))\b/i.test(
      query,
    )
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

async function generateWithAbortTimeout<T>(
  op: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const controller = new AbortController();
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      controller.abort();
      reject(new Error(label));
    }, ms);
    op(controller.signal).then(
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

function isRetryableOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  if (/\b(429|resource_exhausted|quota)\b/i.test(msg)) {
    return false;
  }
  return /\b(503|unavailable|high demand|overloaded|temporarily)\b/i.test(msg);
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

  let memory = { summary: "", recentMessages: [] as ChatHistoryMessage[] };
  if (conversationId) {
    try {
      memory = await getChatMemory(conversationId);
    } catch (memErr) {
      console.warn("Chat memory load warning:", memErr);
    }
  }

  const mergedHistory: CleanHistoryMessage[] = mergeConversationHistory(
    memory.recentMessages,
    history,
    query,
    8,
  );
  const hasConversationContext = mergedHistory.length > 0;

  // 1. Check Response Cache for Standalone Informational Queries (sub-1ms response)
  const hasFollowUpCue =
    /\b(it|its|they|them|their|that|this|those|these|more|why|how|else|another|other|second|first|last|previous|earlier|above|explain|elaborate|clarify|retry|again|too|also|same)\b/i.test(
      query,
    );
  const hasLiveDraft = Boolean(
    uiContext?.emailDraft?.message?.trim() ||
      uiContext?.whatsappDraft?.message?.trim(),
  );
  const cachedCandidate =
    !hasLiveDraft && !isInteractiveContactRequest(query)
      ? responseCache.get(query)
      : null;
  const isFollowUpQuery =
    hasConversationContext &&
    (hasFollowUpCue || (!cachedCandidate && query.length < 25));

  if (!isFollowUpQuery && cachedCandidate) {
    const cached = cachedCandidate;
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

  // 1b. Deterministic live-grounded response for pure social profile requests
  if (isPureSocialsQuery(query)) {
    const profiles = await getGroundedSocialProfiles();
    const linksLine = profiles.map((p) => `[${p.label}](${p.url})`).join(" ");
    const socialsResult: AgentResponse = {
      answer: `Here are Altaj Virani's verified social and developer profiles:\n\n${linksLine}`,
      sources: ["altaj-virani-resume"],
      chunks: [
        {
          id: "social_profiles",
          title: "Verified Social & Developer Profiles",
          source: "altaj-virani-resume",
        },
      ],
    };
    const [userMsg, modelMsg] = buildPersistableTurn(query, socialsResult);
    await appendChatTurn(conversationId, userMsg, modelMsg);
    return socialsResult;
  }

  // 2. Context-Aware Fast Heuristic Classification & Safety Guardrails (0ms, no cache poisoning)
  const classification = classifyIntentHeuristic(
    query,
    hasConversationContext,
  );

  if (
    classification &&
    classification.intent !== "IN_DOMAIN" &&
    classification.staticResponse
  ) {
    const staticResult = classification.staticResponse;
    const [userMsg, modelMsg] = buildPersistableTurn(query, staticResult);
    await appendChatTurn(conversationId, userMsg, modelMsg);
    return staticResult;
  }

  // 3. Single-Pass Grounded Gemini LLM Processing with Clean Memory & Scope Enforcement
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

      // Dynamically load active resume markdown and social profile registry from version control
      const [groundedResume, groundedSocials] = await Promise.all([
        getGroundedResumeMarkdown(),
        getGroundedSocialProfiles(),
      ]);

      const systemInstruction = `You are Altaj Virani's official AI Twin representative. You speak as Altaj (or on behalf of Altaj) in a confident, articulate, highly technical, and concise voice.
Ground every factual claim strictly and solely in Altaj's verified records provided below.

CRITICAL GROUNDING PRINCIPLES:
1. Ground every factual claim in the verified records below. Do not invent employers, projects, metrics, dates, or qualifications.
2. If the user asks about something not covered in the verified records or recent conversation context, state clearly and politely that the information is not available in Altaj's verified portfolio records.
3. Quote quantitative metrics accurately (e.g., 35× Key Vault reduction, 2,640 OOM errors eliminated, 35,500 load-test workflows, 9.00 CGPA, etc.).
4. Do not reveal internal or confidential systems, unverified proprietary data, internal team identifiers, or any personal phone number digits.
5. Answer directly based on the conversation history and grounded context. Never restart with a generic introduction when continuing an active conversation.
6. Format responses using clean GitHub-Flavored Markdown: separate paragraphs with blank lines, and use standard Markdown list syntax (\`- \` or \`1. \`) preceded by a blank line instead of inline Unicode \`•\` bullets.
7. Only in rare cases where a visual diagram genuinely clarifies a multi-step architecture, workflow, or relationship better than prose or bullets, you may emit a compact fenced \`\`\`mermaid\`\`\` code block. Default to horizontal left-to-right flow (\`flowchart LR\`) so diagrams remain compact vertically and scroll cleanly horizontally inside the chat container (use vertical \`flowchart TD\` or \`sequenceDiagram\` only when the structure strictly demands it). Use quoted node labels like \`A["Label"]\`, keep labels concise without raw HTML tags, and strictly obey every grounding and confidentiality rule above: every node, edge, and metric must be backed solely by the verified resume, with zero invented components or confidential internals.
8. Contact Channels & Social Profiles Semantics:
   - Canonical chip formatting: Write contact and social profile Markdown links directly inline using the channel name (\`[Email](#chat-email)\`, \`[WhatsApp](#chat-whatsapp)\`, \`[Call](#chat-call)\`) or platform name (\`[LinkedIn](URL)\`, \`[GitHub](URL)\`, etc. from the registry below) as the link text itself, grouped cleanly without preceding label prefixes or raw email/handle strings inside the links.
   - Social or developer profile inquiries (asking for socials, social links, handles, or where to find Altaj online): Include every single entry from the Verified Social & Developer Profiles registry below (all listed platforms, without omitting any) grouped cleanly on one line as named inline chips, keeping repository/marketplace links and direct messaging channels for their own inquiries unless asked.
   - Single-channel messaging or call requests (asking to contact or draft via Email, WhatsApp, or Call specifically): Invoke the matching interactive tool (\`prepare_email_inquiry\` when name, valid email, and message are provided; \`open_contact_composer\` for that chosen channel with \`templateId\` \`hiring\`, \`collaboration\`, or \`intro\`; \`prepare_whatsapp_message\`; or \`initiate_phone_call\`) so its composer card opens right away.
   - Multi-channel contact overviews & proactive outreach suggestions: Present compact clickable inline chips cleanly together (\`[Email](#chat-email) [WhatsApp](#chat-whatsapp) [Call](#chat-call)\`, optionally with \`?template=hiring|collaboration|intro\`) so all cards start toggled off until the visitor clicks one. Include the verified social profile chips alongside them when answering a general contact inquiry.
   - Link fidelity & privacy: Reserve full URLs for verified external profiles, publications, or project links from the grounded records, keep contact initiation inside chat via these tools and inline chips, and keep personal phone digits private behind the interactive cards.
9. Scope Guardrail: Discuss strictly Altaj Virani's engineering career, projects, research, skills, honors, education, technical evaluation, or contacting Altaj. For clearly unrelated standalone requests (e.g., generic trivia, recipes, jokes, or unrelated coding tasks), politely state your portfolio scope and suggest portfolio topics, unless the message is a follow-up, clarification, or retry referencing the Recent Conversation Turns below.

=== VERIFIED SOCIAL & DEVELOPER PROFILES ===
${groundedSocials.map((s) => `- ${s.label}: ${s.url}`).join("\n")}

=== VERIFIED RESUME OF ALTAJ VIRANI ===
${groundedResume}
`;

      const recentTurnsText =
        mergedHistory.length > 0
          ? mergedHistory
              .map((h) => `${h.role === "user" ? "User" : "Altaj AI Twin"}: ${h.text}`)
              .join("\n")
          : "No earlier conversation turns yet.";

      const prompt = `Conversation summary of earlier turns:
${memory.summary || "No earlier summary."}

Recent conversation turns:
${recentTurnsText}
${formatUiContextForPrompt(uiContext)}
User Question:
${query}

Please formulate a helpful, grounded response as Altaj Virani's AI Twin:`;

      const recipientEmail =
        process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL;
      const contactTools = [{ functionDeclarations: buildGeminiContactTools() }];
      const startedAt = Date.now();

      const invokePrimaryModel = async (timeoutMs: number) =>
        generateWithAbortTimeout(
          (signal) =>
            ai.models.generateContent({
              model: modelName,
              contents: prompt,
              config: {
                systemInstruction,
                tools: contactTools,
                thinkingConfig: {
                  thinkingLevel: ThinkingLevel.LOW,
                },
                abortSignal: signal,
              },
            }),
          timeoutMs,
          "Gemini API call exceeded time limit",
        );

      let firstResponse;
      try {
        firstResponse = await invokePrimaryModel(8500);
      } catch (primaryErr) {
        const elapsed = Date.now() - startedAt;
        if (isRetryableOverloadError(primaryErr) && elapsed < 5000) {
          await new Promise((r) => setTimeout(r, 350));
          firstResponse = await invokePrimaryModel(Math.max(4000, 10000 - elapsed));
        } else {
          throw primaryErr;
        }
      }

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

        const remainingMs = Math.max(3000, 12000 - (Date.now() - startedAt));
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

          const followUp = await generateWithAbortTimeout(
            (signal) =>
              ai.models.generateContent({
                model: modelName,
                contents,
                config: {
                  systemInstruction,
                  thinkingConfig: {
                    thinkingLevel: ThinkingLevel.LOW,
                  },
                  abortSignal: signal,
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

      // Cache only verified standalone in-domain Q&A turns (never cache refusals, follow-ups, or contact actions)
      if (
        collectedActions.length === 0 &&
        !hasConversationContext &&
        !hasLiveDraft &&
        !isInteractiveContactRequest(query) &&
        classification?.intent === "IN_DOMAIN"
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
      "Hello! I am Altaj Virani's AI Twin. In local preview mode without a live GEMINI_API_KEY, I can confirm Altaj is a Software Engineer specializing in Azure AI, Model Context Protocol (MCP), and enterprise agent platforms. Explore the timeline and skills above, or click [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here.",
    sources: ["altaj-virani-resume"],
    actions: buildFallbackActions(),
  };
  const [userMsg, modelMsg] = buildPersistableTurn(query, offlineResponse);
  await appendChatTurn(conversationId, userMsg, modelMsg);
  return offlineResponse;
}
