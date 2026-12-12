import React, { useState, useEffect, useCallback, useRef } from "react";
import { MotionConfig, LayoutGroup, motion, AnimatePresence } from "motion/react";
import { Header } from "./components/Header.tsx";
import { Hero } from "./components/Hero.tsx";
import { MarqueeBanner } from "./components/MarqueeBanner.tsx";
import { Experience } from "./components/Experience.tsx";
import { ProjectsResearch } from "./components/ProjectsResearch.tsx";
import { SkillsSection } from "./components/SkillsSection.tsx";
import { AwardsEducation } from "./components/AwardsEducation.tsx";
import { ContactSection } from "./components/ContactSection.tsx";
import { AgentChatbot } from "./components/AgentChatbot.tsx";
import {
  ShortcutPalette,
  type DirectChannelLaunchResult,
} from "./components/ShortcutPalette.tsx";
import { Footer } from "./components/Footer.tsx";
import { CloudflareTurnstile } from "./components/CloudflareTurnstile.tsx";
import { ArrowUp, Bot, Command, ShieldCheck, X } from "lucide-react";
import { AdminPage } from "./components/AdminPage.tsx";
import { LegalPage } from "./components/LegalPage.tsx";
import { type DirectChannel } from "./shared/contactChannels.ts";
import {
  computeBackToTopMode,
  createWindowSmoothScroller,
  scrollToSectionById,
  type BackToTopMode,
  type SmoothScrollController,
} from "./utils/portfolioHelpers.ts";

function shouldRouteScrollToChat(target: HTMLElement | null): boolean {
  if (typeof document === "undefined") return false;
  const chatPanel = document.querySelector<HTMLElement>(
    '[data-chat-panel="true"]',
  );
  if (!chatPanel) return false;
  if (chatPanel.dataset.chatOverlay === "true") return true;
  if (typeof window !== "undefined" && window.innerWidth < 1024) return true;
  if (target && chatPanel.contains(target)) return true;
  return (
    chatPanel.dataset.chatHovered === "true" || chatPanel.matches(":hover")
  );
}

function dispatchChatSmoothScroll(detail: {
  deltaY?: number;
  top?: number;
}): void {
  window.dispatchEvent(new CustomEvent("ai-chat-smooth-scroll", { detail }));
}

function openResolvedChannelUrl(channel: DirectChannel, url: string) {
  if (channel === "call") {
    window.location.assign(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export default function App() {
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";

  if (pathname === "/admin") {
    return <AdminPage />;
  }
  if (pathname === "/privacy") {
    return <LegalPage mode="privacy" />;
  }
  if (pathname === "/terms") {
    return <LegalPage mode="terms" />;
  }
  if (pathname !== "/" && pathname !== "/index.html") {
    return <LegalPage mode="not-found" />;
  }

  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [isShortcutOpen, setIsShortcutOpen] = useState(false);
  const [chatQuery, setChatQuery] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState<string>("mcp");
  const [skillFilter, setSkillFilter] = useState<string>("all");
  const footerRef = useRef<HTMLElement | null>(null);
  const [topButtonMode, setTopButtonMode] = useState<BackToTopMode>("hidden");

  // Single shared Turnstile token, session verification state & channel controller
  const [turnstileToken, setTurnstileToken] = useState("");
  const latestTokenRef = useRef("");
  const interactiveRequiredRef = useRef(false);
  const turnstileStatusRef = useRef<"loading" | "verified" | "error">(
    "loading",
  );
  const humanVerifiedRef = useRef(false);
  const [turnstileResetTrigger, setTurnstileResetTrigger] = useState(0);
  const [resolvingChannel, setResolvingChannel] =
    useState<DirectChannel | null>(null);
  const resolvingRef = useRef(false);
  const [channelError, setChannelError] = useState<string | null>(null);

  type PendingChallenge =
    | { kind: "channel"; channel: DirectChannel }
    | {
        kind: "chat";
        onVerified: (token: string) => void;
        onCancel: () => void;
      };

  const [pendingChallenge, setPendingChallenge] =
    useState<PendingChallenge | null>(null);
  const pendingChannelTextRef = useRef<string | undefined>(undefined);

  const handleTurnstileTokenChange = useCallback((token: string) => {
    latestTokenRef.current = token;
    setTurnstileToken(token);
  }, []);

  const refreshTurnstile = useCallback(() => {
    latestTokenRef.current = "";
    interactiveRequiredRef.current = false;
    turnstileStatusRef.current = "loading";
    setTurnstileToken("");
    setTurnstileResetTrigger((n) => n + 1);
  }, []);

  const ensureBackgroundToken = useCallback(async (): Promise<string> => {
    const isFailedOrBlocked = () =>
      interactiveRequiredRef.current || turnstileStatusRef.current === "error";

    if (humanVerifiedRef.current) return "";
    if (latestTokenRef.current) return latestTokenRef.current;
    if (isFailedOrBlocked()) return "";
    if (typeof window !== "undefined") {
      const deadline = Date.now() + 2600;
      while (
        !latestTokenRef.current &&
        !isFailedOrBlocked() &&
        Date.now() < deadline
      ) {
        await new Promise((r) => setTimeout(r, 60));
      }
      return latestTokenRef.current;
    }
    return "";
  }, []);

  const launchDirectChannel = useCallback(
    async (
      channel: DirectChannel,
      overrideToken?: string,
      customText?: string,
    ): Promise<DirectChannelLaunchResult> => {
      if (resolvingRef.current) {
        return { ok: false };
      }

      const resolvedText =
        customText !== undefined
          ? customText
          : overrideToken
            ? pendingChannelTextRef.current
            : undefined;

      if (!overrideToken) {
        pendingChannelTextRef.current = customText;
      }

      resolvingRef.current = true;
      setChannelError(null);
      setResolvingChannel(channel);

      try {
        const tokenToUse = overrideToken ?? (await ensureBackgroundToken());

        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "resolve-channel",
            channel,
            turnstileToken: tokenToUse,
            ...(channel === "whatsapp" && resolvedText
              ? { text: resolvedText }
              : {}),
          }),
        });

        // Single-use Turnstile tokens are spent once evaluated server-side
        if (tokenToUse && !overrideToken) {
          refreshTurnstile();
        }

        let data: {
          ok?: boolean;
          url?: string;
          error?: string;
          verificationRequired?: boolean;
        } = {};
        try {
          data = await res.json();
        } catch {
          data = {};
        }

        if (res.status === 403 && data.verificationRequired) {
          humanVerifiedRef.current = false;
          setPendingChallenge({ kind: "channel", channel });
          return {
            ok: false,
            verificationRequired: true,
            error: data.error,
          };
        }

        if (!res.ok || !data.ok || !data.url) {
          const msg =
            data.error ||
            "Unable to open this direct channel right now. Please use the email form instead.";
          setChannelError(msg);
          return { ok: false, error: msg };
        }

        humanVerifiedRef.current = true;
        pendingChannelTextRef.current = undefined;
        setPendingChallenge(null);
        openResolvedChannelUrl(channel, data.url);
        return { ok: true };
      } catch {
        const msg =
          "Could not reach the server to open this channel. Please try again or send an email inquiry.";
        setChannelError(msg);
        return { ok: false, error: msg };
      } finally {
        resolvingRef.current = false;
        setResolvingChannel(null);
      }
    },
    [ensureBackgroundToken, refreshTurnstile],
  );

  const handleSelectSkillFromSection = useCallback((skillId: string) => {
    setSkillFilter("all");
    setSelectedSkillId(skillId);
    scrollToSectionById("skills");
  }, []);

  // Global Keyboard Navigation & Shortcuts (⌘K / Ctrl+K, 1-6 sections, T top, A for AI Twin, smooth rAF scrolling)
  useEffect(() => {
    const pageScroller: SmoothScrollController = createWindowSmoothScroller(14);
    const cancelPageScroll = () => pageScroller.cancel();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsShortcutOpen((prev) => !prev);
        return;
      }

      if (isTyping || isShortcutOpen || pendingChallenge !== null) {
        return;
      }

      const inDialog = Boolean(target?.closest?.('[role="dialog"]'));
      const inInnerScroller = Boolean(
        target?.closest?.("[data-exp-directory-scroll], [data-chat-scroll]"),
      );
      const role = target?.getAttribute?.("role");
      const isInteractiveControl = Boolean(
        target &&
        (target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.tagName === "SUMMARY" ||
          role === "button" ||
          role === "tab" ||
          role === "menuitem"),
      );

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const routeToChat = shouldRouteScrollToChat(target);
        const chatScrollEl = routeToChat
          ? document.querySelector<HTMLElement>('[data-chat-scroll="true"]')
          : null;

        if (
          e.key === "ArrowDown" ||
          e.key === "ArrowUp" ||
          e.key === "PageDown" ||
          e.key === "PageUp"
        ) {
          const isVerticalArrow = e.key === "ArrowDown" || e.key === "ArrowUp";
          const allowArrowHere =
            !isVerticalArrow ||
            (role !== "tab" && !target?.closest?.('[role="tablist"]'));

          if (
            allowArrowHere &&
            (routeToChat || (!inDialog && !inInnerScroller))
          ) {
            e.preventDefault();
            const isDown = e.key === "ArrowDown" || e.key === "PageDown";
            if (routeToChat) {
              pageScroller.cancel();
              const chatHeight =
                chatScrollEl?.clientHeight ||
                Math.round(window.innerHeight * 0.7);
              const magnitude = isVerticalArrow
                ? e.repeat
                  ? 52
                  : 115
                : Math.round(chatHeight * 0.8);
              dispatchChatSmoothScroll({
                deltaY: isDown ? magnitude : -magnitude,
              });
            } else {
              const magnitude = isVerticalArrow
                ? e.repeat
                  ? 52
                  : 120
                : Math.round(window.innerHeight * 0.8);
              pageScroller.nudge(isDown ? magnitude : -magnitude);
            }
            return;
          }
        } else if (e.key === " " && !isInteractiveControl) {
          if (routeToChat) {
            e.preventDefault();
            pageScroller.cancel();
            const chatHeight =
              chatScrollEl?.clientHeight ||
              Math.round(window.innerHeight * 0.65);
            const step = Math.round(chatHeight * 0.78);
            dispatchChatSmoothScroll({ deltaY: e.shiftKey ? -step : step });
            return;
          }
          if (!inDialog && !inInnerScroller) {
            e.preventDefault();
            const step = Math.round(window.innerHeight * 0.78);
            pageScroller.nudge(e.shiftKey ? -step : step);
            return;
          }
        } else if (e.key === "Home" || e.key === "End") {
          if (routeToChat && chatScrollEl) {
            e.preventDefault();
            pageScroller.cancel();
            const maxChat = Math.max(
              0,
              chatScrollEl.scrollHeight - chatScrollEl.clientHeight,
            );
            dispatchChatSmoothScroll({ top: e.key === "Home" ? 0 : maxChat });
            return;
          }
          if (!inDialog && !inInnerScroller) {
            e.preventDefault();
            pageScroller.cancel();
            window.scrollTo({
              top: e.key === "Home" ? 0 : document.documentElement.scrollHeight,
              behavior: "smooth",
            });
            return;
          }
        }
      }

      const hasBlockingOverlay =
        Boolean(
          document.querySelector(
            '[data-chat-panel="true"][data-chat-overlay="true"]',
          ),
        ) ||
        (window.innerWidth < 1024 &&
          Boolean(document.querySelector('[data-chat-panel="true"]')));

      if (
        inDialog ||
        hasBlockingOverlay ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }

      const sectionMap: Record<string, string> = {
        "1": "hero",
        "2": "experience",
        "3": "projects",
        "4": "skills",
        "5": "honors",
        "6": "contact",
      };

      const lowerKey = e.key.toLowerCase();
      if (sectionMap[e.key]) {
        e.preventDefault();
        pageScroller.cancel();
        scrollToSectionById(sectionMap[e.key]);
      } else if (lowerKey === "t") {
        e.preventDefault();
        pageScroller.cancel();
        scrollToSectionById("hero");
      } else if (lowerKey === "a") {
        e.preventDefault();
        setIsChatModalOpen(true);
      } else if (e.key === "?") {
        e.preventDefault();
        setIsShortcutOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wheel", cancelPageScroll, { passive: true });
    window.addEventListener("touchstart", cancelPageScroll, { passive: true });
    window.addEventListener("pointerdown", cancelPageScroll, { passive: true });
    window.addEventListener(
      "portfolio-cancel-page-scroll",
      cancelPageScroll,
    );
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", cancelPageScroll);
      window.removeEventListener("touchstart", cancelPageScroll);
      window.removeEventListener("pointerdown", cancelPageScroll);
      window.removeEventListener(
        "portfolio-cancel-page-scroll",
        cancelPageScroll,
      );
      pageScroller.cancel();
    };
  }, [isShortcutOpen, pendingChallenge]);

  const dismissPendingChallenge = useCallback(() => {
    setPendingChallenge((prev) => {
      if (prev?.kind === "channel") {
        pendingChannelTextRef.current = undefined;
      } else if (prev?.kind === "chat") {
        prev.onCancel();
      }
      return null;
    });
  }, []);

  useEffect(() => {
    if (!pendingChallenge) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismissPendingChallenge();
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [pendingChallenge, dismissPendingChallenge]);

  const handleCloseChatModal = useCallback(() => {
    setIsChatModalOpen(false);
    setChatQuery("");
  }, []);

  const handleLaunchChatChannel = useCallback(
    (ch: DirectChannel, customText?: string) => {
      void launchDirectChannel(ch, undefined, customText);
    },
    [launchDirectChannel],
  );

  const handleChatHumanVerified = useCallback(() => {
    humanVerifiedRef.current = true;
  }, []);

  const handleChatRequestVerification = useCallback(
    (onVerified: (token: string) => void, onCancel: () => void) => {
      humanVerifiedRef.current = false;
      setPendingChallenge({ kind: "chat", onVerified, onCancel });
    },
    [],
  );

  const handleClearChannelError = useCallback(() => {
    setChannelError(null);
  }, []);

  // Track scroll & footer visibility so the Top button floats above Ask AI Twin when scrolled down
  // and hands off cleanly to the Footer's Top button once the footer enters the viewport.
  useEffect(() => {
    let rafId = 0;

    const updateTopButtonMode = () => {
      const footerTop = footerRef.current
        ? footerRef.current.getBoundingClientRect().top
        : null;
      const next = computeBackToTopMode({
        scrollY: window.scrollY || window.pageYOffset || 0,
        footerTop,
        viewportHeight: window.innerHeight,
        topThreshold: 200,
        footerBuffer: 16,
      });
      setTopButtonMode((prev) => (prev === next ? prev : next));
    };

    const scheduleResizeUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updateTopButtonMode();
      });
    };

    updateTopButtonMode();
    window.addEventListener("scroll", updateTopButtonMode, { passive: true });
    window.addEventListener("resize", updateTopButtonMode, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && document.body) {
      resizeObserver = new ResizeObserver(scheduleResizeUpdate);
      resizeObserver.observe(document.body);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateTopButtonMode);
      window.removeEventListener("resize", updateTopButtonMode);
      resizeObserver?.disconnect();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup id="portfolio-top-dock">
      <div className="min-h-screen bg-[#F7F4EE] text-[#18181B] flex flex-col font-sans selection:bg-[#2563EB]/20 selection:text-[#1E3A8A]">
        {/* Single Silent Turnstile Engine (interaction-only; verifies once per browser session) */}
        <CloudflareTurnstile
          invisible
          resetTrigger={turnstileResetTrigger}
          onTokenChange={handleTurnstileTokenChange}
          onInteractiveChange={(req) => {
            interactiveRequiredRef.current = req;
          }}
          onStatusChange={(next) => {
            turnstileStatusRef.current = next;
          }}
        />

        <Header onOpenShortcuts={() => setIsShortcutOpen(true)} />

        <main className="flex-1">
          <Hero onSelectSkill={handleSelectSkillFromSection} />
          <MarqueeBanner />
          <Experience onSelectSkill={handleSelectSkillFromSection} />
          <ProjectsResearch onSelectSkill={handleSelectSkillFromSection} />
          <SkillsSection
            selectedNodeId={selectedSkillId}
            onSelectNodeId={setSelectedSkillId}
            filterCategory={skillFilter}
            onFilterCategoryChange={setSkillFilter}
          />
          <AwardsEducation />
          <ContactSection
            turnstileToken={turnstileToken}
            onRefreshTurnstile={refreshTurnstile}
            onLaunchChannel={(ch, customText) =>
              void launchDirectChannel(ch, undefined, customText)
            }
            resolvingChannel={resolvingChannel}
            channelError={channelError}
            onClearChannelError={() => setChannelError(null)}
          />
        </main>

        <Footer
          footerRef={footerRef}
          topButtonMode={isChatModalOpen ? "footer" : topButtonMode}
          onOpenChat={() => setIsChatModalOpen(true)}
          onOpenShortcuts={() => setIsShortcutOpen(true)}
        />

        {/* Fixed Floating Dock: hidden while AI Twin side panel / modal is open */}
        {!isChatModalOpen && (
          <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-2 pointer-events-none">
            {topButtonMode === "floating" && (
              <motion.button
                key="floating-top-btn"
                layoutId="back-to-top-button"
                type="button"
                initial={{ opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ y: 1, scale: 0.95 }}
                transition={{
                  type: "spring",
                  stiffness: 460,
                  damping: 32,
                  mass: 0.8,
                }}
                onClick={() => scrollToSectionById("hero")}
                data-floating-top-button="true"
                aria-label="Scroll back to top (Shortcut: T or Home)"
                aria-keyshortcuts="T Home"
                title="Back to top (T / Home)"
                className="pointer-events-auto h-10 px-3.5 rounded-full paper-cutout-sm skeuo-btn-ivory cursor-pointer inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#18181B]"
              >
                <ArrowUp className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Top</span>
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded keycap-badge text-[10px] font-bold text-[#52525B]">
                  T
                </kbd>
              </motion.button>
            )}

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.04 }}
                whileTap={{ y: 1, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                onClick={() => setIsShortcutOpen(true)}
                aria-label="Open Quick Shortcuts"
                title="Quick Shortcuts (⌘K / ?)"
                className="pointer-events-auto h-11 px-3.5 rounded-full paper-cutout-sm skeuo-btn-ivory cursor-pointer flex items-center gap-1.5 text-xs font-mono font-bold text-[#18181B]"
              >
                <Command className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="hidden sm:inline">K</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -3, scale: 1.04 }}
                whileTap={{ y: 1, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
                onClick={() => setIsChatModalOpen(true)}
                className="pointer-events-auto h-11 px-[0.6rem] rounded-full paper-cutout-sm skeuo-btn-cobalt cursor-pointer flex items-center gap-2.5"
                aria-label="Open AI Twin Chatbot"
              >
                <span className="p-1.5 rounded-full bg-gradient-to-br from-[#FB923C] to-[#EA580C] shadow-xs flex items-center justify-center">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </span>
                <span className="text-xs font-bold font-mono tracking-tight text-white whitespace-nowrap">
                  Ask AI Twin
                </span>
              </motion.button>
            </div>
          </div>
        )}

        <ShortcutPalette
          isOpen={isShortcutOpen}
          onClose={() => setIsShortcutOpen(false)}
          onOpenChat={() => setIsChatModalOpen(true)}
          onSelectSkill={handleSelectSkillFromSection}
          onLaunchChannel={(ch) => launchDirectChannel(ch)}
          resolvingChannel={resolvingChannel}
        />

        <AgentChatbot
          isModal={true}
          isOpen={isChatModalOpen}
          onCloseModal={handleCloseChatModal}
          initialQuery={chatQuery}
          onLaunchChannel={handleLaunchChatChannel}
          resolvingChannel={resolvingChannel}
          getTurnstileToken={ensureBackgroundToken}
          onTokenUsed={refreshTurnstile}
          onHumanVerified={handleChatHumanVerified}
          onRequestVerification={handleChatRequestVerification}
          isVerificationPending={pendingChallenge !== null}
          channelError={channelError}
          onClearChannelError={handleClearChannelError}
        />

        {/* Unified Single-Card Verification Dialog (Shared by Chat, WhatsApp & Phone Call) */}
        <AnimatePresence>
          {pendingChallenge && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Quick human verification"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={dismissPendingChallenge}
              className="fixed inset-0 z-[60] flex items-center justify-center px-4 py-6 bg-[#18181B]/50 backdrop-blur-sm"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl skeuo-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`p-2 rounded-xl border shrink-0 ${
                        pendingChallenge.kind === "chat"
                          ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#2563EB]"
                          : "bg-[#ECFDF5] border-[#6EE7B7] text-[#059669]"
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold font-display text-[#18181B]">
                        Quick Human Check
                      </h3>
                      <p className="text-xs text-[#52525B] font-sans leading-relaxed">
                        {pendingChallenge.kind === "chat"
                          ? "Complete one quick check to chat with Altaj’s AI Twin; you won’t be prompted again during your visit."
                          : pendingChallenge.channel === "call"
                            ? "Complete one quick check to launch your phone dialer without exposing numbers to bots."
                            : "Complete one quick check to open WhatsApp chat privately with no repeat prompts during your visit."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={dismissPendingChallenge}
                    aria-label="Close verification dialog"
                    className="p-1.5 rounded-lg skeuo-btn-ivory text-[#52525B] hover:text-[#18181B] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <CloudflareTurnstile
                  variant="embedded"
                  onTokenChange={(tok) => {
                    if (!tok || !pendingChallenge) return;
                    const activeChallenge = pendingChallenge;
                    if (activeChallenge.kind === "channel") {
                      void launchDirectChannel(activeChallenge.channel, tok);
                    } else {
                      humanVerifiedRef.current = true;
                      setPendingChallenge(null);
                      activeChallenge.onVerified(tok);
                    }
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </LayoutGroup>
    </MotionConfig>
  );
}
