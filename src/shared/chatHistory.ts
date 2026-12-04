export interface ConversationTurnItem {
  id?: string;
  role: "user" | "model";
  text: string;
  retryQuery?: string;
  isError?: boolean;
}

export interface CleanHistoryMessage {
  role: "user" | "model";
  text: string;
}

const SYNTHETIC_GREETING_IDS = new Set(["welcome", "welcome-reset"]);

const SYNTHETIC_GREETING_PREFIXES = [
  "hi! i am altaj virani's ai twin",
  "conversation reset. ask any question about altaj virani",
];

const TRANSIENT_ERROR_SUBSTRINGS = [
  "the ai twin is handling high demand right now",
  "the ai twin assistant is momentarily offline",
  "the ai twin is experiencing high traffic right now",
  "the ai twin service is momentarily unavailable",
  "the ai twin is momentarily unavailable",
  "the ai twin is taking longer than expected",
  "the ai twin couldn't reach the server right now",
  "you have reached the temporary chat usage limit",
  "the ai twin has reached its daily showcase budget",
  "quick human verification didn't complete yet",
  "unable to process this request right now",
];

export function normalizeConversationText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isSyntheticGreetingTurn(item: ConversationTurnItem): boolean {
  if (item.id && SYNTHETIC_GREETING_IDS.has(item.id)) {
    return true;
  }
  if (item.role !== "model") return false;
  const lower = item.text.trim().toLowerCase();
  return SYNTHETIC_GREETING_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function isTransientErrorResponseText(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return false;
  return TRANSIENT_ERROR_SUBSTRINGS.some((snippet) => lower.includes(snippet));
}

export function isFailedOrErrorTurn(item: ConversationTurnItem): boolean {
  if (item.isError) return true;
  if (typeof item.retryQuery === "string" && item.retryQuery.trim().length > 0) {
    return true;
  }
  return item.role === "model" && isTransientErrorResponseText(item.text);
}

/**
 * Strips synthetic welcome banners and failed `[user, error]` turns so LLM context
 * only carries real conversational exchanges.
 */
export function sanitizeConversationHistory(
  messages: readonly ConversationTurnItem[],
  options?: {
    maxItems?: number;
    excludeTrailingQuery?: string;
  },
): CleanHistoryMessage[] {
  const maxItems = Math.max(1, options?.maxItems ?? 8);
  const cleaned: CleanHistoryMessage[] = [];

  for (const item of messages) {
    if (!item || (item.role !== "user" && item.role !== "model")) continue;
    const trimmed = typeof item.text === "string" ? item.text.trim() : "";
    if (!trimmed) continue;

    if (isSyntheticGreetingTurn(item)) continue;

    if (isFailedOrErrorTurn(item)) {
      if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === "user") {
        const retryNorm = item.retryQuery
          ? normalizeConversationText(item.retryQuery)
          : "";
        const prevNorm = normalizeConversationText(
          cleaned[cleaned.length - 1].text,
        );
        if (!retryNorm || retryNorm === prevNorm) {
          cleaned.pop();
        }
      }
      continue;
    }

    const cappedText = trimmed.slice(0, 4000);
    const prev = cleaned[cleaned.length - 1];
    if (
      prev &&
      prev.role === item.role &&
      normalizeConversationText(prev.text) === normalizeConversationText(cappedText)
    ) {
      continue;
    }

    cleaned.push({ role: item.role, text: cappedText });
  }

  if (options?.excludeTrailingQuery) {
    const queryNorm = normalizeConversationText(options.excludeTrailingQuery);
    while (
      queryNorm &&
      cleaned.length > 0 &&
      cleaned[cleaned.length - 1].role === "user" &&
      normalizeConversationText(cleaned[cleaned.length - 1].text) === queryNorm
    ) {
      cleaned.pop();
    }
  }

  return cleaned.slice(-maxItems);
}

function turnsEqual(a: CleanHistoryMessage, b: CleanHistoryMessage): boolean {
  return (
    a.role === b.role &&
    normalizeConversationText(a.text) === normalizeConversationText(b.text)
  );
}

function endsWithSequence(
  haystack: readonly CleanHistoryMessage[],
  needle: readonly CleanHistoryMessage[],
): boolean {
  if (needle.length === 0) return true;
  if (needle.length > haystack.length) return false;
  const offset = haystack.length - needle.length;
  for (let i = 0; i < needle.length; i++) {
    if (!turnsEqual(haystack[offset + i], needle[i])) return false;
  }
  return true;
}

/**
 * Merges server-persisted session turns with client-supplied history without duplicating
 * overlapping tail items or leaking error/welcome turns into the LLM prompt.
 */
export function mergeConversationHistory(
  serverMessages: readonly ConversationTurnItem[],
  clientMessages: readonly ConversationTurnItem[],
  currentQuery?: string,
  maxItems = 8,
): CleanHistoryMessage[] {
  const cleanServer = sanitizeConversationHistory(serverMessages, {
    maxItems: 24,
    excludeTrailingQuery: currentQuery,
  });
  const cleanClient = sanitizeConversationHistory(clientMessages, {
    maxItems: 24,
    excludeTrailingQuery: currentQuery,
  });

  if (cleanServer.length === 0) return cleanClient.slice(-maxItems);
  if (cleanClient.length === 0) return cleanServer.slice(-maxItems);

  let merged: CleanHistoryMessage[];
  if (endsWithSequence(cleanServer, cleanClient)) {
    merged = cleanServer;
  } else if (endsWithSequence(cleanClient, cleanServer)) {
    merged = cleanClient;
  } else {
    let overlap = 0;
    const maxOverlap = Math.min(cleanServer.length, cleanClient.length);
    for (let k = maxOverlap; k >= 1; k--) {
      let matches = true;
      for (let i = 0; i < k; i++) {
        if (!turnsEqual(cleanServer[cleanServer.length - k + i], cleanClient[i])) {
          matches = false;
          break;
        }
      }
      if (matches) {
        overlap = k;
        break;
      }
    }
    if (overlap > 0) {
      merged = [...cleanServer, ...cleanClient.slice(overlap)];
    } else {
      merged =
        cleanServer.length >= cleanClient.length ? cleanServer : cleanClient;
    }
  }

  return sanitizeConversationHistory(merged, {
    maxItems,
    excludeTrailingQuery: currentQuery,
  });
}
