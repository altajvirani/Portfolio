import React, { useState, useEffect, useCallback, useRef } from "react";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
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
import { Bot, Command, ShieldCheck, X } from "lucide-react";
import { AdminPage } from "./components/AdminPage.tsx";
import { LegalPage } from "./components/LegalPage.tsx";
import {
  type ChatUiContext,
  type ComposerMode,
  type ContactAssistantAction,
  type DirectChannel,
  type EmailClient,
  type EmailDraft,
  type WhatsAppDraft,
} from "./shared/contactChannels.ts";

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

  // Single shared Turnstile token, session verification state & channel controller
  const [turnstileToken, setTurnstileToken] = useState("");
  const latestTokenRef = useRef("");
  const interactiveRequiredRef = useRef(false);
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

  // Shared bidirectional contact composer state (synced between UI form & AI Twin tools)
  const [composerMode, setComposerMode] = useState<ComposerMode>("email");
  const [emailDraft, setEmailDraft] = useState<EmailDraft>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [selectedEmailClient, setSelectedEmailClient] =
    useState<EmailClient>("gmail");
  const [whatsappDraft, setWhatsappDraft] = useState<WhatsAppDraft>({
    name: "",
    message: "",
  });

  const handleTurnstileTokenChange = useCallback((token: string) => {
    latestTokenRef.current = token;
    setTurnstileToken(token);
  }, []);

  const refreshTurnstile = useCallback(() => {
    latestTokenRef.current = "";
    interactiveRequiredRef.current = false;
    setTurnstileToken("");
    setTurnstileResetTrigger((n) => n + 1);
  }, []);

  const ensureBackgroundToken = useCallback(async (): Promise<string> => {
    if (humanVerifiedRef.current) return "";
    if (latestTokenRef.current) return latestTokenRef.current;
    if (interactiveRequiredRef.current) return "";
    if (typeof window !== "undefined" && window.turnstile) {
      const deadline = Date.now() + 900;
      while (
        !latestTokenRef.current &&
        !interactiveRequiredRef.current &&
        Date.now() < deadline
      ) {
        await new Promise((r) => setTimeout(r, 80));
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

  const handleSyncContactAction = useCallback(
    (
      action: ContactAssistantAction,
      opts: { focusSection?: boolean } = {},
    ) => {
      const focusSection = Boolean(opts.focusSection);
      const isCacheSuggestion = action.id.startsWith("cached-");

      if (action.type === "email-inquiry") {
        if (!isCacheSuggestion || focusSection || !emailDraft.message.trim()) {
          setEmailDraft(action.draft);
          setSelectedEmailClient(action.client);
          if (!isCacheSuggestion || focusSection) {
            setComposerMode("email");
          }
        }
      } else if (action.type === "whatsapp-message") {
        if (
          !isCacheSuggestion ||
          focusSection ||
          !whatsappDraft.message.trim()
        ) {
          setWhatsappDraft(action.draft);
          setComposerMode("whatsapp");
        }
      }

      if (focusSection) {
        setIsChatModalOpen(false);
        setTimeout(() => {
          document
            .getElementById("contact")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      }
    },
    [emailDraft.message, whatsappDraft.message],
  );

  const chatUiContext: ChatUiContext = {
    composerMode,
    selectedEmailClient,
    ...(emailDraft.name ||
    emailDraft.email ||
    emailDraft.subject ||
    emailDraft.message
      ? { emailDraft }
      : {}),
    ...(whatsappDraft.name || whatsappDraft.message
      ? { whatsappDraft }
      : {}),
  };

  const handleSelectSkillFromSection = useCallback((skillId: string) => {
    setSkillFilter("all");
    setSelectedSkillId(skillId);
    const skillsSection = document.getElementById("skills");
    if (skillsSection) {
      skillsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Global Keyboard Shortcuts (⌘K / Ctrl+K for Command Palette, 1-6 for sections, A for AI Twin)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsShortcutOpen((prev) => !prev);
        return;
      }

      if (
        isTyping ||
        isChatModalOpen ||
        isShortcutOpen ||
        pendingChallenge !== null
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

      if (sectionMap[e.key]) {
        e.preventDefault();
        document
          .getElementById(sectionMap[e.key])
          ?.scrollIntoView({ behavior: "smooth" });
      } else if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        setIsChatModalOpen(true);
      } else if (e.key === "?") {
        e.preventDefault();
        setIsShortcutOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isChatModalOpen, isShortcutOpen, pendingChallenge]);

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

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F4EE] text-[#18181B] flex flex-col font-sans selection:bg-[#2563EB]/20 selection:text-[#1E3A8A]">
        {/* Single Silent Turnstile Engine (interaction-only; verifies once per browser session) */}
        <CloudflareTurnstile
          invisible
          resetTrigger={turnstileResetTrigger}
          onTokenChange={handleTurnstileTokenChange}
          onInteractiveChange={(req) => {
            interactiveRequiredRef.current = req;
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
            composerMode={composerMode}
            onComposerModeChange={setComposerMode}
            emailDraft={emailDraft}
            onEmailDraftChange={setEmailDraft}
            selectedClient={selectedEmailClient}
            onSelectedClientChange={setSelectedEmailClient}
            whatsappDraft={whatsappDraft}
            onWhatsappDraftChange={setWhatsappDraft}
          />
        </main>

        <Footer
          onOpenChat={() => setIsChatModalOpen(true)}
          onOpenShortcuts={() => setIsShortcutOpen(true)}
        />

        {/* Fixed Floating Dock — isolated container ensures position:fixed works reliably */}
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2 pointer-events-none">
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.04 }}
            whileTap={{ y: 1, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            onClick={() => setIsShortcutOpen(true)}
            aria-label="Open Quick Shortcuts"
            title="Quick Shortcuts (⌘K / ?)"
            className="pointer-events-auto h-11 px-3 rounded-full paper-cutout-sm skeuo-btn-ivory cursor-pointer flex items-center gap-1.5 text-xs font-mono font-bold text-[#18181B]"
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

        <ShortcutPalette
          isOpen={isShortcutOpen}
          onClose={() => setIsShortcutOpen(false)}
          onOpenChat={() => setIsChatModalOpen(true)}
          onSelectSkill={handleSelectSkillFromSection}
          onLaunchChannel={(ch) => launchDirectChannel(ch)}
          resolvingChannel={resolvingChannel}
        />

        <AnimatePresence>
          {isChatModalOpen && (
            <AgentChatbot
              isModal={true}
              onCloseModal={() => {
                setIsChatModalOpen(false);
                setChatQuery("");
              }}
              initialQuery={chatQuery}
              uiContext={chatUiContext}
              onSyncContactAction={handleSyncContactAction}
              onLaunchChannel={(ch, customText) =>
                void launchDirectChannel(ch, undefined, customText)
              }
              resolvingChannel={resolvingChannel}
              getTurnstileToken={ensureBackgroundToken}
              onTokenUsed={refreshTurnstile}
              onHumanVerified={() => {
                humanVerifiedRef.current = true;
              }}
              onRequestVerification={(onVerified, onCancel) => {
                humanVerifiedRef.current = false;
                setPendingChallenge({ kind: "chat", onVerified, onCancel });
              }}
              isVerificationPending={pendingChallenge !== null}
              channelError={channelError}
              onClearChannelError={() => setChannelError(null)}
            />
          )}
        </AnimatePresence>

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
                          ? "Complete one quick check to chat with Altaj’s AI Twin — you won’t be prompted again during your visit."
                          : pendingChallenge.channel === "call"
                            ? "Complete one quick check to launch your phone dialer without exposing numbers to bots."
                            : "Complete one quick check to open WhatsApp chat privately — no repeat prompts during your visit."}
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
    </MotionConfig>
  );
}
