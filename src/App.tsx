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

type DirectChannel = "call" | "whatsapp";

function openResolvedChannelUrl(channel: DirectChannel, url: string) {
  if (channel === "call") {
    window.location.assign(url);
    return;
  }
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  if (!popup || popup.closed) {
    window.location.assign(url);
  }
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

  // Single shared Turnstile token & direct-channel controller
  const [turnstileToken, setTurnstileToken] = useState("");
  const latestTokenRef = useRef("");
  const [turnstileResetTrigger, setTurnstileResetTrigger] = useState(0);
  const [resolvingChannel, setResolvingChannel] =
    useState<DirectChannel | null>(null);
  const resolvingRef = useRef(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [challengeChannel, setChallengeChannel] =
    useState<DirectChannel | null>(null);

  const handleTurnstileTokenChange = useCallback((token: string) => {
    latestTokenRef.current = token;
    setTurnstileToken(token);
  }, []);

  const refreshTurnstile = useCallback(() => {
    latestTokenRef.current = "";
    setTurnstileToken("");
    setTurnstileResetTrigger((n) => n + 1);
  }, []);

  const launchDirectChannel = useCallback(
    async (
      channel: DirectChannel,
      overrideToken?: string,
    ): Promise<DirectChannelLaunchResult> => {
      if (resolvingRef.current) {
        return { ok: false };
      }

      resolvingRef.current = true;
      setChannelError(null);
      setResolvingChannel(channel);

      try {
        let tokenToUse = overrideToken ?? latestTokenRef.current;

        // If the invisible widget is still mid-handshake, wait briefly before sending
        if (!tokenToUse && typeof window !== "undefined" && window.turnstile) {
          const deadline = Date.now() + 900;
          while (!latestTokenRef.current && Date.now() < deadline) {
            await new Promise((r) => setTimeout(r, 100));
          }
          tokenToUse = latestTokenRef.current;
        }

        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "resolve-channel",
            channel,
            turnstileToken: tokenToUse,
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
          setChallengeChannel(channel);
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

        setChallengeChannel(null);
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
    [refreshTurnstile],
  );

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
        challengeChannel !== null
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
  }, [isChatModalOpen, isShortcutOpen, challengeChannel]);

  useEffect(() => {
    if (!challengeChannel) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChallengeChannel(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [challengeChannel]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F7F4EE] text-[#18181B] flex flex-col font-sans selection:bg-[#2563EB]/20 selection:text-[#1E3A8A]">
        {/* Single Invisible Turnstile Widget Shared by Inquiry Form & Direct Channels */}
        <CloudflareTurnstile
          invisible
          resetTrigger={turnstileResetTrigger}
          onTokenChange={handleTurnstileTokenChange}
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
            onLaunchChannel={(ch) => void launchDirectChannel(ch)}
            resolvingChannel={resolvingChannel}
            channelError={channelError}
            onClearChannelError={() => setChannelError(null)}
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
            />
          )}
        </AnimatePresence>

        {/* Interactive Turnstile Fallback Modal if Invisible Verification Needs a Manual Challenge */}
        <AnimatePresence>
          {challengeChannel && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Human verification for direct channel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setChallengeChannel(null)}
              className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6 bg-[#18181B]/45 backdrop-blur-sm"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-2xl skeuo-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#059669]">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-display text-[#18181B]">
                        Quick Human Check
                      </h3>
                      <p className="text-[11px] text-[#52525B] font-sans">
                        Complete verification to launch{" "}
                        {challengeChannel === "call"
                          ? "your phone dialer"
                          : "WhatsApp chat"}{" "}
                        without exposing numbers to bots.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChallengeChannel(null)}
                    aria-label="Close verification dialog"
                    className="p-1.5 rounded-lg skeuo-btn-ivory text-[#52525B] hover:text-[#18181B] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <CloudflareTurnstile
                  onTokenChange={(tok) => {
                    if (tok && challengeChannel) {
                      void launchDirectChannel(challengeChannel, tok);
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
