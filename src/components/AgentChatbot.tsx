import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  Bot,
  User,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  FileText,
  X,
  Shield,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ChatMessage } from "../types.ts";
import { MarkdownRenderer } from "./MarkdownRenderer.tsx";
import { TactileSpinner, SkeuoSkeleton, HorizontalScrollFadeBar } from "./TactileUI.tsx";
import { ChatActionTray } from "./ChatActionTray.tsx";
import {
  type ActionDraftPatch,
  type ChatContactChannel,
  type ContactAssistantAction,
  type DirectChannel,
  type InlineContactChannelTarget,
  applyActionDraftPatch,
  computeDefaultCollapsedActionIds,
  copyTextToClipboard,
  createEmailComposerAction,
  createPhoneCallAction,
  createWhatsAppComposerAction,
  getActionChannel,
  toggleMessageContactChannel,
} from "../shared/contactChannels.ts";
import {
  computeScrollEdgeFades,
  createElementSmoothScroller,
  normalizeWheelDeltaY,
  type SmoothScrollController,
} from "../utils/portfolioHelpers.ts";
import {
  sanitizeConversationHistory,
  type ConversationTurnItem,
} from "../shared/chatHistory.ts";

function toHistoryItems(msgs: readonly ChatMessage[]): ConversationTurnItem[] {
  return msgs.map((m) => ({
    id: m.id,
    role: m.role === "user" ? "user" : "model",
    text: m.content,
    retryQuery: m.retryQuery,
    isError: m.isError,
  }));
}

function clampScroll(value: number, max: number): number {
  return Math.max(0, Math.min(Math.max(0, max), value));
}

function findHorizontalScrollTarget(
  start: HTMLElement | null,
  boundary: HTMLElement,
  deltaX: number,
): HTMLElement | null {
  let node: HTMLElement | null = start;
  while (node && node !== boundary) {
    const maxX = node.scrollWidth - node.clientWidth;
    if (maxX > 1) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (
        overflowX === "auto" ||
        overflowX === "scroll" ||
        node.tagName === "PRE" ||
        node.tagName === "TEXTAREA"
      ) {
        const canMove = deltaX < 0 ? node.scrollLeft > 0.5 : node.scrollLeft < maxX - 0.5;
        if (canMove) return node;
      }
    }
    node = node.parentElement;
  }
  return null;
}

function hasAnyOverflowingScroller(
  start: HTMLElement | null,
  boundary: HTMLElement,
): boolean {
  let node: HTMLElement | null = start;
  while (node && node !== boundary) {
    if (node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1) {
      const style = window.getComputedStyle(node);
      if (
        node.tagName === "TEXTAREA" ||
        style.overflowY === "auto" ||
        style.overflowY === "scroll" ||
        style.overflowX === "auto" ||
        style.overflowX === "scroll"
      ) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function routeVerticalWheelInsideChat(
  start: HTMLElement | null,
  cardEl: HTMLElement,
  messagesEl: HTMLElement | null,
  deltaY: number,
): void {
  let node: HTMLElement | null = start;
  while (node && node !== cardEl) {
    const maxY = node.scrollHeight - node.clientHeight;
    if (maxY > 1) {
      if (node.tagName === "TEXTAREA") {
        node.scrollTop = clampScroll(node.scrollTop + deltaY, maxY);
        return;
      }
      if (node !== messagesEl) {
        const overflowY = window.getComputedStyle(node).overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
          const canMove = deltaY < 0 ? node.scrollTop > 0.5 : node.scrollTop < maxY - 0.5;
          if (canMove) {
            node.scrollTop = clampScroll(node.scrollTop + deltaY, maxY);
            return;
          }
        }
      }
    }
    node = node.parentElement;
  }

  if (messagesEl) {
    const maxMsgY = messagesEl.scrollHeight - messagesEl.clientHeight;
    if (maxMsgY > 1) {
      messagesEl.scrollTop = clampScroll(messagesEl.scrollTop + deltaY, maxMsgY);
    }
  }
}

const CHAT_SESSION_STORAGE_KEY = "portfolio_chat_session_id";
const CHAT_SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

function generateChatSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateStoredSessionId(): { id: string; wasRestored: boolean } {
  if (typeof window === "undefined") {
    return { id: generateChatSessionId(), wasRestored: false };
  }
  try {
    const existing = window.localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
    if (existing && CHAT_SESSION_ID_REGEX.test(existing)) {
      return { id: existing, wasRestored: true };
    }
    const fresh = generateChatSessionId();
    window.localStorage.setItem(CHAT_SESSION_STORAGE_KEY, fresh);
    return { id: fresh, wasRestored: false };
  } catch {
    try {
      const existing = window.sessionStorage.getItem(CHAT_SESSION_STORAGE_KEY);
      if (existing && CHAT_SESSION_ID_REGEX.test(existing)) {
        return { id: existing, wasRestored: true };
      }
      const fresh = generateChatSessionId();
      window.sessionStorage.setItem(CHAT_SESSION_STORAGE_KEY, fresh);
      return { id: fresh, wasRestored: false };
    } catch {
      return { id: generateChatSessionId(), wasRestored: false };
    }
  }
}

function rotateStoredSessionId(): string {
  const fresh = generateChatSessionId();
  if (typeof window === "undefined") return fresh;
  try {
    window.localStorage.setItem(CHAT_SESSION_STORAGE_KEY, fresh);
  } catch {
    try {
      window.sessionStorage.setItem(CHAT_SESSION_STORAGE_KEY, fresh);
    } catch {
      // Ignore restricted storage
    }
  }
  return fresh;
}

function buildFallbackContactActions(): ContactAssistantAction[] {
  return [
    createEmailComposerAction({ templateId: "intro" }),
    createWhatsAppComposerAction({ templateId: "intro" }),
    createPhoneCallAction(),
  ];
}

interface AgentChatbotProps {
  isModal?: boolean;
  isOpen?: boolean;
  onCloseModal?: () => void;
  initialQuery?: string;
  onLaunchChannel?: (channel: DirectChannel, customText?: string) => void;
  resolvingChannel?: DirectChannel | null;
  getTurnstileToken?: () => Promise<string>;
  onTokenUsed?: () => void;
  onHumanVerified?: () => void;
  onRequestVerification?: (
    onVerified: (token: string) => void,
    onCancel: () => void,
  ) => void;
  isVerificationPending?: boolean;
  channelError?: string | null;
  onClearChannelError?: () => void;
}

const SUGGESTED_QUERIES = [
  "How did Altaj cut Key Vault calls 35x?",
  "What is Altaj’s role with agentic AI and MCP?",
  "What awards has Altaj won?",
  "Tell me about SnapWright VS Code extension",
  "Summarize his IEEE research and AutoQA AI",
  "What is his education & Azure certification stack?",
  "Help me email or WhatsApp Altaj right here",
];

const ChatInputBar: React.FC<{
  initialValue?: string;
  isLoading: boolean;
  onSubmitQuery: (query: string) => void;
}> = memo(({ initialValue = "", isLoading, onSubmitQuery }) => {
  const [input, setInput] = useState(initialValue);

  useEffect(() => {
    if (initialValue) {
      setInput(initialValue);
    }
  }, [initialValue]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = input.trim();
        if (!trimmed || isLoading) return;
        setInput("");
        onSubmitQuery(trimmed);
      }}
      className="shrink-0 p-3 bg-[#FAF8F3] border-t border-[#DCD5C9] flex items-center gap-2"
    >
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Ask about Altaj's experience, agentic AI, MCP, awards..."
        disabled={isLoading}
        className="flex-1 min-w-0 skeuo-well rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[#18181B] placeholder-[#71717A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-colors"
      />
      <button
        type="submit"
        disabled={isLoading || !input.trim()}
        className="min-h-[42px] px-4 py-2.5 rounded-xl skeuo-btn-cobalt skeuo-sheen font-mono font-bold text-xs flex items-center gap-1.5 transition-opacity disabled:opacity-45 cursor-pointer shrink-0"
      >
        <span>Ask</span>
        <Send className="w-3.5 h-3.5" />
      </button>
    </form>
  );
});

const ChatMessageRow: React.FC<{
  msg: ChatMessage;
  isLoading: boolean;
  isCopied: boolean;
  resolvingChannel: DirectChannel | null;
  onLaunchChannel?: (channel: DirectChannel, customText?: string) => void;
  collapsedActionIds: Readonly<Record<string, boolean>>;
  onToggleChannel: (
    messageId: string,
    channel: InlineContactChannelTarget,
    templateId?: string,
  ) => void;
  onActionDraftChange: (actionId: string, patch: ActionDraftPatch) => void;
  onRetryQuery: (retryText: string, failedMsgId: string) => void;
  onCopy: (id: string, text: string) => void;
}> = memo(
  ({
    msg,
    isLoading,
    isCopied,
    resolvingChannel,
    onLaunchChannel,
    collapsedActionIds,
    onToggleChannel,
    onActionDraftChange,
    onRetryQuery,
    onCopy,
  }) => {
    const isUser = msg.role === "user";
    const visibleActions = useMemo(
      () =>
        (msg.actions || []).filter((action) => !collapsedActionIds[action.id]),
      [msg.actions, collapsedActionIds],
    );
    const activeChannels = useMemo(() => {
      const channels = new Set<ChatContactChannel>();
      for (const action of visibleActions) {
        channels.add(getActionChannel(action));
      }
      return channels;
    }, [visibleActions]);
    const handleInlineToggle = useCallback(
      (channel: InlineContactChannelTarget, templateId?: string) => {
        onToggleChannel(msg.id, channel, templateId);
      },
      [msg.id, onToggleChannel],
    );

    return (
      <div
        className={`flex items-start gap-2.5 sm:gap-3 ${isUser ? "flex-row-reverse" : ""}`}
      >
        <div
          className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs ${
            isUser
              ? "skeuo-btn-tangerine text-white"
              : "skeuo-btn-cobalt text-white"
          }`}
        >
          {isUser ? (
            <User className="w-3.5 h-3.5" />
          ) : (
            <Bot className="w-3.5 h-3.5" />
          )}
        </div>

        <div
          className={`min-w-0 break-words rounded-xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed ${
            isUser
              ? "max-w-[85%] sm:max-w-[78%] bg-gradient-to-b from-[#EFF6FF] to-[#DBEAFE] text-[#1E3A8A] border border-[#93C5FD] shadow-sm"
              : "max-w-[92%] sm:max-w-[88%] skeuo-card text-[#27272A]"
          }`}
        >
          {isUser ? (
            <div className="whitespace-pre-wrap">{msg.content}</div>
          ) : (
            <>
              <MarkdownRenderer
                content={msg.content}
                activeChannels={activeChannels}
                onToggleChannel={handleInlineToggle}
              />
              {visibleActions.length > 0 && (
                <ChatActionTray
                  actions={visibleActions}
                  onLaunchChannel={onLaunchChannel}
                  resolvingChannel={resolvingChannel}
                  onActionDraftChange={onActionDraftChange}
                />
              )}
            </>
          )}

          {!isUser && (
            <div className="mt-3 pt-2.5 border-t border-[#E5DFD5] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#52525B]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <FileText className="w-3 h-3 text-[#2563EB] shrink-0" />
                <span>Sources:</span>
                {msg.sources?.map((s, idx) => (
                  <span
                    key={idx}
                    className="text-[#2563EB] font-semibold underline underline-offset-2"
                  >
                    {s}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-3">
                {msg.retryQuery && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onRetryQuery(msg.retryQuery!, msg.id)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md skeuo-btn-ivory text-[#2563EB] font-bold disabled:opacity-50 cursor-pointer"
                    title="Retry request"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onCopy(msg.id, msg.content)}
                  className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer"
                  title="Copy response"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3 text-[#16A34A]" />
                      <span className="text-[#16A34A] font-semibold">
                        Copied
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  },
);

export const AgentChatbot: React.FC<AgentChatbotProps> = ({
  isModal = false,
  isOpen = true,
  onCloseModal,
  initialQuery = "",
  onLaunchChannel,
  resolvingChannel = null,
  getTurnstileToken,
  onTokenUsed,
  onHumanVerified,
  onRequestVerification,
  isVerificationPending = false,
  channelError = null,
  onClearChannelError,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hi! I am Altaj Virani's AI Twin, grounded directly in his canonical profile and resume documents.\n\nAsk me anything about enterprise agentic AI, Model Context Protocol (MCP), Azure Container Apps optimization, SnapWright, Nivesh, IEEE research, awards, or engineering experience, or click [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here to reach Altaj.`,
      sources: ["altaj-virani-resume"],
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExpandedOverlay, setIsExpandedOverlay] = useState(false);
  const [chatScrollFades, setChatScrollFades] = useState({
    showTop: false,
    showBottom: false,
  });
  const chatDialogRef = useRef<HTMLDivElement>(null);
  const chatCardRef = useRef<HTMLDivElement>(null);
  const isChatHoveredRef = useRef(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const chatScrollerRef = useRef<SmoothScrollController | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  messagesRef.current = messages;
  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;
  const prevMessageCountRef = useRef(messages.length);
  const prevLoadingRef = useRef(isLoading);
  const [collapsedActionIds, setCollapsedActionIds] = useState<
    Record<string, boolean>
  >({});
  const collapsedActionIdsRef = useRef<Record<string, boolean>>(
    collapsedActionIds,
  );
  collapsedActionIdsRef.current = collapsedActionIds;
  const draftSyncTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const controller = createElementSmoothScroller(
      () => messagesContainerRef.current,
      15,
    );
    chatScrollerRef.current = controller;

    const onExternalSmoothScroll = (event: Event) => {
      const customEvent = event as CustomEvent<{ deltaY?: number; top?: number }>;
      if (typeof customEvent.detail?.top === "number") {
        controller.scrollTo(customEvent.detail.top);
        return;
      }
      if (typeof customEvent.detail?.deltaY === "number") {
        controller.nudge(customEvent.detail.deltaY);
      }
    };

    window.addEventListener("ai-chat-smooth-scroll", onExternalSmoothScroll);
    return () => {
      window.removeEventListener("ai-chat-smooth-scroll", onExternalSmoothScroll);
      controller.cancel();
      chatScrollerRef.current = null;
      for (const timerId of Object.values(draftSyncTimersRef.current)) {
        window.clearTimeout(timerId);
      }
      draftSyncTimersRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (isModal && !isOpen) {
      isChatHoveredRef.current = false;
      chatScrollerRef.current?.cancel();
      return;
    }

    const dialogEl = chatDialogRef.current;
    if (!isModal || !isOpen || !dialogEl) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        return;
      }

      const isOverlayCovering = isExpandedOverlay || window.innerWidth < 1024;
      const cardEl = chatCardRef.current;
      const targetEl = e.target as HTMLElement | null;
      const insideCard = Boolean(cardEl && targetEl && cardEl.contains(targetEl));

      if (!insideCard) {
        if (isOverlayCovering) {
          e.preventDefault();
        }
        return;
      }

      if (!cardEl) return;

      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > absY) {
        const horizEl = findHorizontalScrollTarget(targetEl, cardEl, e.deltaX);
        if (horizEl) {
          horizEl.scrollLeft += normalizeWheelDeltaY(
            e.deltaX,
            e.deltaMode,
            cardEl.clientWidth,
          );
          e.preventDefault();
          return;
        }
      }

      e.preventDefault();
      chatScrollerRef.current?.cancel();

      const deltaY = normalizeWheelDeltaY(
        e.deltaY,
        e.deltaMode,
        messagesContainerRef.current?.clientHeight || 500,
      );
      if (deltaY === 0) return;

      routeVerticalWheelInsideChat(
        targetEl,
        cardEl,
        messagesContainerRef.current,
        deltaY,
      );
    };

    const onTouchMove = (e: TouchEvent) => {
      const isOverlayCovering = isExpandedOverlay || window.innerWidth < 1024;
      if (!isOverlayCovering) return;

      const cardEl = chatCardRef.current;
      const targetEl = e.target as HTMLElement | null;
      if (!cardEl || !targetEl || !cardEl.contains(targetEl)) {
        e.preventDefault();
        return;
      }

      if (!hasAnyOverflowingScroller(targetEl, cardEl)) {
        e.preventDefault();
      }
    };

    dialogEl.addEventListener("wheel", onWheel, { passive: false });
    dialogEl.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      dialogEl.removeEventListener("wheel", onWheel);
      dialogEl.removeEventListener("touchmove", onTouchMove);
    };
  }, [isModal, isOpen, isExpandedOverlay]);
  const initialSessionRef = useRef<{ id: string; wasRestored: boolean } | null>(
    null,
  );
  if (initialSessionRef.current === null) {
    initialSessionRef.current = getOrCreateStoredSessionId();
  }
  const conversationIdRef = useRef<string>(initialSessionRef.current.id);
  const hydratedSessionRef = useRef(false);
  const [isHydratingSession, setIsHydratingSession] = useState<boolean>(
    initialSessionRef.current.wasRestored,
  );

  // Restore saved session turns (including rich components/actions & Mermaid markdown) using only the persisted session ID
  useEffect(() => {
    if (!initialSessionRef.current?.wasRestored || hydratedSessionRef.current) {
      setIsHydratingSession(false);
      return;
    }
    if (isModal && !isOpen && messagesRef.current.length > 1) {
      return;
    }
    let active = true;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(
          `/api/chat?conversationId=${encodeURIComponent(conversationIdRef.current)}`,
          {
            signal: controller.signal,
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        if (!res.ok || !active) return;
        hydratedSessionRef.current = true;
        const data = (await res.json()) as {
          messages?: Array<{
            id?: string;
            role?: string;
            text?: string;
            sources?: string[];
            actions?: ContactAssistantAction[];
            retryQuery?: string;
            timestamp?: string;
          }>;
        };
        if (
          !active ||
          !Array.isArray(data.messages) ||
          data.messages.length === 0
        ) {
          return;
        }
        const restored: ChatMessage[] = data.messages
          .filter(
            (
              m,
            ): m is {
              id?: string;
              role: "user" | "model";
              text: string;
              sources?: string[];
              actions?: ContactAssistantAction[];
              retryQuery?: string;
              timestamp?: string;
            } =>
              Boolean(m) &&
              (m.role === "user" || m.role === "model") &&
              typeof m.text === "string" &&
              m.text.trim().length > 0,
          )
          .map((m, idx) => ({
            id: `restored-${idx}-${m.id || conversationIdRef.current.slice(0, 8)}`,
            role: m.role === "user" ? "user" : "assistant",
            content: m.text,
            ...(m.role === "model"
              ? {
                  sources:
                    Array.isArray(m.sources) && m.sources.length > 0
                      ? m.sources
                      : ["altaj-virani-resume"],
                }
              : {}),
            ...(Array.isArray(m.actions) && m.actions.length > 0
              ? { actions: m.actions }
              : {}),
            ...(typeof m.retryQuery === "string" && m.retryQuery.trim()
              ? { retryQuery: m.retryQuery, isError: true }
              : {}),
            timestamp: m.timestamp || "Previous session",
          }));

        if (restored.length > 0 && active) {
          const validRestoredSources = data.messages.filter(
            (m) =>
              Boolean(m) &&
              (m.role === "user" || m.role === "model") &&
              typeof m.text === "string" &&
              m.text.trim().length > 0,
          );
          const restoredCollapseEntries = restored.map((rm, rIdx) => {
            const prevTurn = validRestoredSources[rIdx - 1];
            const prevUserText =
              prevTurn?.role === "user" ? prevTurn.text : undefined;
            return { actions: rm.actions, query: prevUserText };
          });
          mergeCollapsedActionDefaults(restoredCollapseEntries);
          setMessages((prev) => {
            if (prev.some((m) => m.id.startsWith("restored-"))) {
              return prev;
            }
            const welcomeMsg = prev[0];
            const liveAfterMount = prev.slice(1);
            return welcomeMsg
              ? [welcomeMsg, ...restored, ...liveAfterMount]
              : [...restored, ...liveAfterMount];
          });
        }
      } catch {
        // Silent fallback to clean welcome view; retries if reopened before hydration completes
      } finally {
        if (active && !controller.signal.aborted) {
          setIsHydratingSession(false);
        }
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [isModal, isOpen]);

  useEffect(() => {
    if (!isModal || !isOpen || !onCloseModal || isVerificationPending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onCloseModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModal, isOpen, onCloseModal, isVerificationPending]);

  useEffect(() => {
    const addedMessages = messages.length > prevMessageCountRef.current;
    const startedLoading = isLoading && !prevLoadingRef.current;
    prevMessageCountRef.current = messages.length;
    prevLoadingRef.current = isLoading;

    if ((!addedMessages && !startedLoading) || (isModal && !isOpen)) {
      return;
    }

    const container = messagesContainerRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: addedMessages && prevMessageCountRef.current <= 2 ? "auto" : "smooth",
      });
    });
  }, [messages.length, isLoading, isModal, isOpen]);

  const handleSendMessageRef = useRef<(textToSend?: string) => Promise<void>>(
    async () => {},
  );

  useEffect(() => {
    if ((!isModal || isOpen) && initialQuery && initialQuery.trim()) {
      void handleSendMessageRef.current(initialQuery);
    }
  }, [initialQuery, isModal, isOpen]);

  const mergeCollapsedActionDefaults = useCallback(
    (
      entries: ReadonlyArray<{
        actions?: readonly ContactAssistantAction[];
        query?: string;
      }>,
    ) => {
      const updates: Record<string, boolean> = {};
      for (const entry of entries) {
        if (!entry.actions?.length) continue;
        Object.assign(
          updates,
          computeDefaultCollapsedActionIds(entry.actions, entry.query),
        );
      }
      if (Object.keys(updates).length === 0) return;
      const nextCollapsed = { ...collapsedActionIdsRef.current, ...updates };
      collapsedActionIdsRef.current = nextCollapsed;
      setCollapsedActionIds(nextCollapsed);
    },
    [],
  );

  const executeChatFetch = async (
    query: string,
    historyPayload: Array<{ role: "user" | "model"; text: string }>,
    overrideToken?: string,
  ): Promise<void> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);
    let handedOffToVerification = false;

    try {
      const turnstileToken =
        overrideToken ?? (getTurnstileToken ? await getTurnstileToken() : "");

      const res = await fetch("/api/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: query,
          history: historyPayload,
          conversationId: conversationIdRef.current,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      if (turnstileToken && !overrideToken) {
        onTokenUsed?.();
      }

      if (!res.ok) {
        let errMessage = "";
        let verificationRequired = false;
        try {
          const errData = await res.json();
          if (errData?.error) {
            errMessage = errData.error;
          }
          verificationRequired = Boolean(errData?.verificationRequired);
        } catch {
          // ignore
        }

        if (
          res.status === 403 &&
          verificationRequired &&
          onRequestVerification
        ) {
          handedOffToVerification = true;
          clearTimeout(timeoutId);
          setIsLoading(false);
          onRequestVerification(
            (solvedToken) => {
              setIsLoading(true);
              void executeChatFetch(query, historyPayload, solvedToken);
            },
            () => {
              setIsLoading(false);
              const fallbackActions = buildFallbackContactActions();
              mergeCollapsedActionDefaults([{ actions: fallbackActions, query }]);
              setMessages((prev) => [
                ...prev,
                {
                  id: `assistant-${Date.now()}`,
                  role: "assistant",
                  content:
                    "Quick human verification didn't complete yet. Tap **Retry** below to verify and send your question, or toggle [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here.",
                  sources: ["altaj-virani-resume"],
                  actions: fallbackActions,
                  retryQuery: query,
                  isError: true,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                },
              ]);
              return;
            },
          );
          return;
        }

        const friendlyStatusMsg =
          res.status === 429
            ? errMessage ||
              "The AI Twin is experiencing high traffic right now. Please wait a moment and tap Retry, or reach Altaj directly via [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call)."
            : res.status >= 500
              ? "The AI Twin service is momentarily unavailable. Tap Retry in a moment, or reach Altaj directly via [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call)."
              : errMessage ||
                "Unable to process this request right now. Tap Retry below or reach Altaj via [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call).";

        const fallbackActions = buildFallbackContactActions();
        mergeCollapsedActionDefaults([{ actions: fallbackActions, query }]);
        setMessages((prev) => [
          ...prev,
          {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: friendlyStatusMsg,
            sources: ["altaj-virani-resume"],
            actions: fallbackActions,
            retryQuery: query,
            isError: true,
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
        return;
      }

      onHumanVerified?.();

      const data = await res.json();
      const actions: ContactAssistantAction[] = Array.isArray(data.actions)
        ? data.actions
        : [];
      const hasRetryQuery =
        typeof data.retryQuery === "string" && data.retryQuery.trim().length > 0;

      mergeCollapsedActionDefaults([{ actions, query }]);

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content:
          data.answer ||
          "The AI Twin is momentarily unavailable. You can retry below or reach Altaj directly via [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call).",
        sources: data.sources || ["altaj-virani-resume"],
        ...(actions.length > 0 ? { actions } : {}),
        ...(hasRetryQuery
          ? { retryQuery: data.retryQuery.trim(), isError: true }
          : {}),
        ...(!data.answer ? { isError: true, retryQuery: query } : {}),
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      const errorMessage = isTimeout
        ? "The AI Twin is taking longer than expected due to high demand. Tap **Retry** below, or toggle [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here."
        : "The AI Twin couldn't reach the server right now. Check your connection and tap **Retry**, or toggle [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here.";
      const fallbackActions = buildFallbackContactActions();
      mergeCollapsedActionDefaults([{ actions: fallbackActions, query }]);
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: errorMessage,
        sources: ["altaj-virani-resume"],
        actions: fallbackActions,
        retryQuery: query,
        isError: true,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } finally {
      clearTimeout(timeoutId);
      if (!handedOffToVerification) {
        setIsLoading(false);
      }
    }
  };
  const executeChatFetchRef = useRef(executeChatFetch);
  executeChatFetchRef.current = executeChatFetch;

  const handleSendMessage = useCallback(
    async (textToSend?: string) => {
      const query = (textToSend || "").trim();
      if (!query || isLoadingRef.current) return;

      onClearChannelError?.();

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: query,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      const historyPayload = sanitizeConversationHistory(
        toHistoryItems(messagesRef.current),
        { maxItems: 8, excludeTrailingQuery: query },
      );

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      await executeChatFetchRef.current(query, historyPayload);
    },
    [onClearChannelError],
  );
  handleSendMessageRef.current = handleSendMessage;

  const handleCopy = useCallback(async (id: string, text: string) => {
    await copyTextToClipboard(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const handleActionDraftChange = useCallback(
    (actionId: string, patch: ActionDraftPatch) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (!m.actions?.some((a) => a.id === actionId)) return m;
          return {
            ...m,
            actions: m.actions.map((a) =>
              a.id === actionId ? applyActionDraftPatch(a, patch) : a,
            ),
          };
        }),
      );

      if (actionId.startsWith("inline-")) {
        return;
      }

      const existingTimer = draftSyncTimersRef.current[actionId];
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      draftSyncTimersRef.current[actionId] = window.setTimeout(() => {
        delete draftSyncTimersRef.current[actionId];
        void fetch("/api/chat", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: conversationIdRef.current,
            actionId,
            patch,
          }),
        }).catch(() => {
          // Best-effort draft sync
        });
      }, 400);
    },
    [],
  );

  const handleToggleMessageChannel = useCallback(
    (
      messageId: string,
      channel: InlineContactChannelTarget,
      templateId?: string,
    ) => {
      const targetMsg = messagesRef.current.find((m) => m.id === messageId);
      if (!targetMsg) return;

      const next = toggleMessageContactChannel({
        messageId,
        actions: targetMsg.actions,
        collapsedActionIds: collapsedActionIdsRef.current,
        channel,
        templateId,
      });

      collapsedActionIdsRef.current = next.collapsedActionIds;
      setCollapsedActionIds(next.collapsedActionIds);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, actions: next.actions } : m,
        ),
      );
    },
    [],
  );

  const handleClear = () => {
    for (const timerId of Object.values(draftSyncTimersRef.current)) {
      window.clearTimeout(timerId);
    }
    draftSyncTimersRef.current = {};
    collapsedActionIdsRef.current = {};
    setCollapsedActionIds({});
    conversationIdRef.current = rotateStoredSessionId();
    setMessages([
      {
        id: "welcome-reset",
        role: "assistant",
        content: `Conversation reset. Ask any question about Altaj Virani's enterprise AI engineering, MCP toolkits, projects, awards, or Azure cloud systems, or click [Email](#chat-email), [WhatsApp](#chat-whatsapp), or [Call](#chat-call) right here to reach Altaj.`,
        sources: ["altaj-virani-resume"],
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  const handleRetryQuery = useCallback(
    async (retryText: string, failedMsgId: string) => {
      if (isLoadingRef.current || !retryText.trim()) return;
      onClearChannelError?.();
      const filtered = messagesRef.current.filter((m) => m.id !== failedMsgId);
      setMessages(filtered);
      const historyPayload = sanitizeConversationHistory(
        toHistoryItems(filtered),
        { maxItems: 8, excludeTrailingQuery: retryText },
      );
      setIsLoading(true);
      await executeChatFetchRef.current(retryText, historyPayload);
    },
    [onClearChannelError],
  );

  const containerContent = (
    <div className="flex flex-col h-full skeuo-card rounded-2xl overflow-hidden border-2 border-white shadow-[0_24px_60px_rgba(24,24,27,0.28)]">
      {/* Top Studio Header Bar */}
      <div className="shrink-0 p-3.5 sm:p-4 bg-gradient-to-r from-[#EFF6FF] via-[#FAF8F3] to-[#ECFDF5] border-b border-[#DCD5C9] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl skeuo-btn-cobalt flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#18181B] font-display flex items-center gap-2 flex-wrap">
              <span>Altaj AI Twin</span>
              <span className="text-[10px] font-mono text-[#047857] px-2 py-0.5 rounded-md bg-[#D1FAE5] border border-[#6EE7B7] font-bold">
                Profile-Grounded
              </span>
            </div>
            <div className="text-[11px] text-[#52525B] font-mono truncate">
              Sources:{" "}
              <span className="text-[#2563EB] font-semibold">
                altaj-virani-resume
              </span>{" "}
              (
              <span className="text-[#047857] font-semibold">
                Markdown / PDF
              </span>
              )
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClear}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center skeuo-btn-ivory rounded-xl text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer"
            title="Reset conversation"
            aria-label="Reset conversation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          {isModal && (
            <button
              type="button"
              onClick={() => setIsExpandedOverlay((prev) => !prev)}
              className="hidden lg:flex min-w-[38px] min-h-[38px] items-center justify-center skeuo-btn-ivory rounded-xl text-[#52525B] hover:text-[#2563EB] transition-colors cursor-pointer"
              title={
                isExpandedOverlay
                  ? "Dock to side panel"
                  : "Expand to centered overlay"
              }
              aria-label={
                isExpandedOverlay
                  ? "Dock chat to side panel"
                  : "Expand chat to centered overlay"
              }
            >
              {isExpandedOverlay ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          {isModal && onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center skeuo-btn-ivory rounded-xl text-[#52525B] hover:text-[#DC2626] transition-colors cursor-pointer"
              aria-label="Close chat panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Suggested Prompt Keycaps */}
      <HorizontalScrollFadeBar
        blurRgb="239, 233, 220"
        wrapperClassName="shrink-0 bg-[#EFE9DC] border-b border-[#DCD5C9]"
        dataAttr="chat-prompts"
        scrollClassName="px-3.5 sm:px-4 py-2.5 overflow-x-auto overflow-y-hidden horizontal-scroll-track flex items-center gap-2 no-scrollbar pr-8"
      >
        <span className="text-[11px] font-mono text-[#EA580C] whitespace-nowrap shrink-0 flex items-center gap-1 font-bold">
          <Sparkles className="w-3 h-3" />
          Prompts:
        </span>
        {SUGGESTED_QUERIES.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSendMessage(q)}
            disabled={isLoading}
            className="px-2.5 py-1.5 text-xs font-mono skeuo-btn-ivory text-[#27272A] hover:border-[#2563EB]/60 rounded-lg whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </HorizontalScrollFadeBar>

      {/* Message List */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          aria-hidden="true"
          style={{ "--scroll-blur-rgb": "247, 243, 234" } as React.CSSProperties}
          className={`pointer-events-none absolute top-0 left-0 right-2 h-6 scroll-blur-top z-10 transition-opacity duration-200 ${
            chatScrollFades.showTop ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden="true"
          style={{ "--scroll-blur-rgb": "247, 243, 234" } as React.CSSProperties}
          className={`pointer-events-none absolute bottom-0 left-0 right-2 h-7 scroll-blur-bottom z-10 transition-opacity duration-200 ${
            chatScrollFades.showBottom ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          ref={messagesContainerRef}
          data-chat-scroll="true"
          tabIndex={-1}
          onScroll={(e) => {
            const el = e.currentTarget;
            const next = computeScrollEdgeFades(
              el.scrollTop,
              el.clientHeight,
              el.scrollHeight,
            );
            setChatScrollFades((prev) =>
              prev.showTop === next.showLeft && prev.showBottom === next.showRight
                ? prev
                : { showTop: next.showLeft, showBottom: next.showRight },
            );
          }}
        onKeyDown={(e) => {
          const target = e.target as HTMLElement | null;
          if (
            target &&
            (target.tagName === "INPUT" ||
              target.tagName === "TEXTAREA" ||
              target.isContentEditable)
          ) {
            return;
          }
          const container = messagesContainerRef.current;
          if (!container) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            const step = e.repeat ? 52 : 115;
            chatScrollerRef.current?.nudge(e.key === "ArrowDown" ? step : -step);
          } else if (e.key === "PageDown" || e.key === "PageUp") {
            e.preventDefault();
            e.stopPropagation();
            const pageStep = Math.round(container.clientHeight * 0.8);
            chatScrollerRef.current?.nudge(
              e.key === "PageDown" ? pageStep : -pageStep,
            );
          } else if (e.key === "Home") {
            e.preventDefault();
            e.stopPropagation();
            chatScrollerRef.current?.scrollTo(0);
          } else if (e.key === "End") {
            e.preventDefault();
            e.stopPropagation();
            chatScrollerRef.current?.scrollTo(
              Math.max(0, container.scrollHeight - container.clientHeight),
            );
          }
        }}
        className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain touch-pan-y [overflow-anchor:none] p-3.5 sm:p-5 space-y-4 bg-[#F7F3EA] paper-grain focus:outline-none"
      >
        {isHydratingSession && (
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-[#DCD5C9] text-[11px] font-mono text-[#52525B] shadow-2xs">
              <TactileSpinner size="sm" />
              <span>Restoring saved session…</span>
            </div>
          </div>
        )}
        {messages.map((msg) => (
          <ChatMessageRow
            key={msg.id}
            msg={msg}
            isLoading={isLoading}
            isCopied={copiedId === msg.id}
            resolvingChannel={resolvingChannel}
            onLaunchChannel={onLaunchChannel}
            collapsedActionIds={collapsedActionIds}
            onToggleChannel={handleToggleMessageChannel}
            onActionDraftChange={handleActionDraftChange}
            onRetryQuery={handleRetryQuery}
            onCopy={handleCopy}
          />
        ))}

        {isLoading && (
          <div className="flex items-start gap-2.5 sm:gap-3">
            <div className="w-7 h-7 rounded-lg skeuo-btn-cobalt text-white shrink-0 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <div className="max-w-[88%] sm:max-w-[78%] rounded-xl p-3.5 sm:p-4 skeuo-card space-y-3">
              <div className="flex items-center gap-2.5">
                <TactileSpinner size="sm" />
                <div className="space-y-0.5">
                  <div className="text-xs font-mono font-bold text-[#1E3A8A]">
                    Reasoning over canonical grounding documents…
                  </div>
                  <div className="text-[10px] font-mono text-[#64748B]">
                    Grounded in canonical profile data via Agent Grounding
                    Engine
                  </div>
                </div>
              </div>

              {/* Shimmering Response Skeletons */}
              <div className="space-y-2 pt-2 border-t border-[#E5DFD5]">
                <SkeuoSkeleton className="h-3.5 w-11/12 rounded" />
                <SkeuoSkeleton className="h-3.5 w-4/5 rounded" />
                <SkeuoSkeleton className="h-3.5 w-3/4 rounded opacity-75" />
                <SkeuoSkeleton className="h-3 w-1/2 rounded opacity-50" />
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {channelError && (
        <div
          role="alert"
          className="shrink-0 px-3.5 py-2 bg-[#FFFBEB] border-t border-[#FDE68A] text-[11px] font-mono text-[#92400E] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Shield className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span className="truncate">{channelError}</span>
          </span>
          {onClearChannelError && (
            <button
              type="button"
              onClick={onClearChannelError}
              className="text-[#92400E] hover:text-[#451A03] font-bold px-1 cursor-pointer shrink-0"
              aria-label="Dismiss alert"
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* Input Bar (isolated state so typing never re-renders chat messages) */}
      <ChatInputBar
        initialValue={initialQuery}
        isLoading={isLoading}
        onSubmitQuery={handleSendMessage}
      />
    </div>
  );

  if (isModal) {
    return (
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={chatDialogRef}
            key="ai-twin-chat-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Altaj AI Twin Assistant"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={
              isExpandedOverlay
                ? "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#18181B]/45 backdrop-blur-sm overflow-hidden"
                : "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#18181B]/45 backdrop-blur-sm overflow-hidden lg:overflow-visible lg:inset-auto lg:top-20 lg:right-5 lg:bottom-5 lg:w-[460px] xl:w-[500px] lg:p-0 lg:bg-transparent lg:backdrop-blur-none lg:block"
            }
            onClick={() => {
              if (
                isExpandedOverlay ||
                (typeof window !== "undefined" && window.innerWidth < 1024)
              ) {
                onCloseModal?.();
              }
            }}
          >
            <motion.div
              ref={chatCardRef}
              data-chat-panel="true"
              data-chat-overlay={isExpandedOverlay ? "true" : "false"}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className={
                isExpandedOverlay
                  ? "relative w-full max-w-4xl h-[calc(100dvh-1.5rem)] sm:h-[min(86dvh,calc(100dvh-3rem))] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]"
                  : "relative w-full max-w-2xl h-[calc(100dvh-1.5rem)] sm:h-[min(86dvh,calc(100dvh-3rem))] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] lg:max-w-none lg:h-full lg:max-h-none"
              }
              onMouseEnter={(e) => {
                isChatHoveredRef.current = true;
                e.currentTarget.dataset.chatHovered = "true";
              }}
              onMouseLeave={(e) => {
                isChatHoveredRef.current = false;
                e.currentTarget.dataset.chatHovered = "false";
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {containerContent}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <section
      id="agent-console"
      className="py-20 border-b border-[#DFD9CE] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-[600px] w-full">{containerContent}</div>
      </div>
    </section>
  );
};
