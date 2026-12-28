import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Command,
  Search,
  Bot,
  FileText,
  Mail,
  Copy,
  Check,
  ExternalLink,
  X,
  CornerDownLeft,
  Code2,
  Award,
  ShieldCheck,
  Sparkles,
  Zap,
  Cpu,
  Phone,
  Loader2,
  Home,
  Briefcase,
  BookOpen,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SOCIAL_LINKS } from "../data/portfolioData.ts";
import { copyTextToClipboard } from "../shared/contactChannels.ts";
import { scrollToSectionById } from "../utils/portfolioHelpers.ts";

export interface DirectChannelLaunchResult {
  ok: boolean;
  verificationRequired?: boolean;
  error?: string;
}

export interface ShortcutPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChat: () => void;
  onSelectSkill: (skillId: string) => void;
  onLaunchChannel?: (
    channel: "call" | "whatsapp",
  ) => Promise<DirectChannelLaunchResult>;
  resolvingChannel?: "call" | "whatsapp" | null;
}

interface ShortcutAction {
  id: string;
  label: string;
  hint: string;
  group:
    | "Primary Actions"
    | "Sections"
    | "Featured Work & IP"
    | "Engineering Deep Dives"
    | "Direct Channels";
  shortcutKeys: string[];
  icon: React.ReactNode;
  run: () => void;
}

export const ShortcutPalette: React.FC<ShortcutPaletteProps> = ({
  isOpen,
  onClose,
  onOpenChat,
  onSelectSkill,
  onLaunchChannel,
  resolvingChannel = null,
}) => {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [channelFeedback, setChannelFeedback] = useState<string | null>(null);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const resultsListRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleDirectChannel = async (channel: "call" | "whatsapp") => {
    if (!onLaunchChannel || resolvingChannel) return;
    setChannelFeedback(null);
    const result = await onLaunchChannel(channel);
    if (result.ok || result.verificationRequired) {
      onClose();
    } else if (result.error) {
      setChannelFeedback(result.error);
    }
  };

  const scrollToSection = (id: string) => {
    onClose();
    window.setTimeout(() => {
      scrollToSectionById(id);
    }, 60);
  };

  const jumpToMilestone = (id: string, orgId?: string) => {
    onClose();
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("portfolio-focus-milestone", {
          detail: { id, orgId },
        }),
      );
    }, 60);
  };

  const handleCopyEmail = async () => {
    await copyTextToClipboard(SOCIAL_LINKS.email);
    setCopiedEmail(true);
    setTimeout(() => {
      setCopiedEmail(false);
      onClose();
    }, 650);
  };

  const actions: ShortcutAction[] = useMemo(
    () => [
      // 1. Primary Actions
      {
        id: "focus-search",
        label: "Search & Filter Shortcuts",
        hint: "Focus the search bar to type & filter commands (Esc exits search)",
        group: "Primary Actions",
        shortcutKeys: ["/"],
        icon: <Search className="w-4 h-4 text-[#2563EB]" />,
        run: () => {
          inputRef.current?.focus();
          inputRef.current?.select();
        },
      },
      {
        id: "ask-twin",
        label: "Ask AI Twin (Resume Grounded Assistant)",
        hint: "Instant answers on Altaj's architecture, tools & metrics",
        group: "Primary Actions",
        shortcutKeys: ["A"],
        icon: <Bot className="w-4 h-4 text-[#2563EB]" />,
        run: () => {
          onClose();
          setTimeout(onOpenChat, 80);
        },
      },
      {
        id: "view-resume",
        label: "View / Download Official Resume (PDF)",
        hint: "FlowCV verified resume with live credentials",
        group: "Primary Actions",
        shortcutKeys: ["R"],
        icon: <FileText className="w-4 h-4 text-[#EA580C]" />,
        run: () => {
          onClose();
          window.open(
            "https://flowcv.com/resume/gg0rtbkh7jul",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "send-inquiry",
        label: "Send Direct Inquiry / Message Altaj",
        hint: "Jump directly to the interactive inquiry dispatch form",
        group: "Primary Actions",
        shortcutKeys: ["I"],
        icon: <Mail className="w-4 h-4 text-[#059669]" />,
        run: () => {
          scrollToSection("contact");
          window.setTimeout(() => {
            document
              .getElementById("contact-message")
              ?.focus({ preventScroll: true });
          }, 550);
        },
      },
      {
        id: "copy-email",
        label: copiedEmail
          ? "Email Copied to Clipboard!"
          : "Copy Direct Email Address",
        hint: SOCIAL_LINKS.email,
        group: "Primary Actions",
        shortcutKeys: ["C"],
        icon: copiedEmail ? (
          <Check className="w-4 h-4 text-[#059669]" />
        ) : (
          <Copy className="w-4 h-4 text-[#7C3AED]" />
        ),
        run: () => void handleCopyEmail(),
      },
      // 2. Section Navigation
      {
        id: "nav-hero",
        label: "Go to Top / Hero Overview",
        hint: "Scroll smoothly back to top Hero summary, key metrics & paper canvas",
        group: "Sections",
        shortcutKeys: ["1", "T"],
        icon: <Home className="w-4 h-4 text-[#2563EB]" />,
        run: () => scrollToSection("hero"),
      },
      {
        id: "nav-experience",
        label: "Go to Work Experience",
        hint: "LTIMindtree & Mindtree career timeline & production impact",
        group: "Sections",
        shortcutKeys: ["2"],
        icon: <Briefcase className="w-4 h-4 text-[#059669]" />,
        run: () => scrollToSection("experience"),
      },
      {
        id: "nav-projects",
        label: "Go to Projects & Research",
        hint: "SnapWright, IEEE ICSCSS NLP, AutoQA AI copyright & Nivesh",
        group: "Sections",
        shortcutKeys: ["3"],
        icon: <BookOpen className="w-4 h-4 text-[#EA580C]" />,
        run: () => scrollToSection("projects"),
      },
      {
        id: "nav-skills",
        label: "Go to Skills & Systems Ecosystem",
        hint: "Interactive capabilities graph across AI, Azure & Full-Stack",
        group: "Sections",
        shortcutKeys: ["4"],
        icon: <Cpu className="w-4 h-4 text-[#7C3AED]" />,
        run: () => scrollToSection("skills"),
      },
      {
        id: "nav-honors",
        label: "Go to Honors & Education",
        hint: "Spot awards, recognitions, Microsoft Azure AB-100 / AI-103 / AI-900 & degrees",
        group: "Sections",
        shortcutKeys: ["5"],
        icon: <Award className="w-4 h-4 text-[#D97706]" />,
        run: () => scrollToSection("honors"),
      },
      {
        id: "nav-contact",
        label: "Go to Contact & Direct Channels",
        hint: "Send direct email, WhatsApp inquiry, or open social links",
        group: "Sections",
        shortcutKeys: ["6"],
        icon: <Mail className="w-4 h-4 text-[#059669]" />,
        run: () => scrollToSection("contact"),
      },

      // 2. Featured Work & Intellectual Property
      {
        id: "project-snapwright",
        label: "SnapWright VS Code Extension",
        hint: "Visual Studio Marketplace: PageFactory POM generator for Playwright",
        group: "Featured Work & IP",
        shortcutKeys: ["S"],
        icon: <Code2 className="w-4 h-4 text-[#2563EB]" />,
        run: () => {
          onClose();
          window.open(
            "https://marketplace.visualstudio.com/items?itemName=altajvirani.snapwright",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "project-ieee",
        label: "IEEE NLP Research Publication",
        hint: "Automatic Question Answer Generation using T5 & NER (IEEE ICSCSS 2023)",
        group: "Featured Work & IP",
        shortcutKeys: ["P"],
        icon: <Award className="w-4 h-4 text-[#D97706]" />,
        run: () => {
          onClose();
          window.open(
            "https://drive.google.com/file/d/1lef8moQmUvzgtEttF1r9qbtEL74lxP0r/view?usp=sharing",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "project-autoqa",
        label: "AutoQA AI (Govt of India Copyright)",
        hint: "Privacy-first offline document QA tool with TF-IDF & cosine ranking",
        group: "Featured Work & IP",
        shortcutKeys: ["Q"],
        icon: <ShieldCheck className="w-4 h-4 text-[#059669]" />,
        run: () => {
          onClose();
          window.open(
            "https://drive.google.com/file/d/1ae07j8Z6j2pZGD-Qdy74iskDIWAOfpcJ/view",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "project-nivesh",
        label: "Nivesh Venture Seed & Crowdfunding",
        hint: "Open-source Android mobile app with transparent milestone tracking",
        group: "Featured Work & IP",
        shortcutKeys: ["N"],
        icon: <Sparkles className="w-4 h-4 text-[#EA580C]" />,
        run: () => {
          onClose();
          window.open(
            "https://github.com/altajvirani/Nivesh",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },

      // 3. Engineering Deep Dives & Milestones
      {
        id: "eng-keyvault",
        label: "Azure Key Vault 35× Call Reduction",
        hint: "Production incident: 2,807 down to 79 calls/day via shared caching",
        group: "Engineering Deep Dives",
        shortcutKeys: ["K"],
        icon: <Zap className="w-4 h-4 text-[#2563EB]" />,
        run: () => jumpToMilestone("ltm-software-engineer-network-ai", "ltm"),
      },
      {
        id: "eng-oom",
        label: "Production Memory RCA (2,640 OOMs Eliminated)",
        hint: "Traced KQL telemetry, resolved runtime limits, dedicated auto-scaling compute",
        group: "Engineering Deep Dives",
        shortcutKeys: ["O"],
        icon: <Cpu className="w-4 h-4 text-[#059669]" />,
        run: () => jumpToMilestone("ltm-software-engineer-network-ai", "ltm"),
      },
      {
        id: "eng-cred-azure-ab-100",
        label: "Microsoft Certified: Agentic AI Architect Expert (AB-100)",
        hint: "Official Expert credential record on Microsoft Learn",
        group: "Engineering Deep Dives",
        shortcutKeys: ["B"],
        icon: <Award className="w-4 h-4 text-[#D97706]" />,
        run: () => {
          onClose();
          window.open(
            "https://learn.microsoft.com/api/credentials/share/en-us/AltajVirani/7D10DC82BCA29275?sharingId=48999C5125E08B64",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "eng-cred-azure-ai-103",
        label: "Microsoft Certified: Azure AI Apps & Agents (AI-103)",
        hint: "Official Associate credential record on Microsoft Learn",
        group: "Engineering Deep Dives",
        shortcutKeys: ["M"],
        icon: <Award className="w-4 h-4 text-[#7C3AED]" />,
        run: () => {
          onClose();
          window.open(
            "https://learn.microsoft.com/api/credentials/share/en-in/AltajVirani/4AADEB1F604F024?sharingId=48999C5125E08B64",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },
      {
        id: "eng-cred-azure",
        label: "Microsoft Certified: Azure AI Fundamentals (AI-900)",
        hint: "Official verified credential record on Microsoft Learn",
        group: "Engineering Deep Dives",
        shortcutKeys: ["F"],
        icon: <Award className="w-4 h-4 text-[#2563EB]" />,
        run: () => {
          onClose();
          window.open(
            "https://learn.microsoft.com/api/credentials/share/en-in/altajvirani/C0872E8742B2D90?sharingId=48999C5125E08B64",
            "_blank",
            "noopener,noreferrer",
          );
        },
      },

      // 4. Direct Channels
      {
        id: "social-linkedin",
        label: "Connect on LinkedIn",
        hint: "linkedin.com/in/altajvirani (endorsements & network)",
        group: "Direct Channels",
        shortcutKeys: ["L"],
        icon: <ExternalLink className="w-4 h-4 text-[#2563EB]" />,
        run: () => {
          onClose();
          window.open(SOCIAL_LINKS.linkedin, "_blank", "noopener,noreferrer");
        },
      },
      {
        id: "social-github",
        label: "Explore GitHub Profile",
        hint: "github.com/altajvirani (repositories & open source)",
        group: "Direct Channels",
        shortcutKeys: ["G"],
        icon: <ExternalLink className="w-4 h-4 text-[#18181B]" />,
        run: () => {
          onClose();
          window.open(SOCIAL_LINKS.github, "_blank", "noopener,noreferrer");
        },
      },
      {
        id: "social-whatsapp",
        label:
          resolvingChannel === "whatsapp"
            ? "Connecting to WhatsApp…"
            : "Message Directly on WhatsApp",
        hint: "Start a direct WhatsApp conversation with Altaj",
        group: "Direct Channels",
        shortcutKeys: ["W"],
        icon:
          resolvingChannel === "whatsapp" ? (
            <Loader2 className="w-4 h-4 text-[#16A34A] animate-spin" />
          ) : (
            <ExternalLink className="w-4 h-4 text-[#16A34A]" />
          ),
        run: () => void handleDirectChannel("whatsapp"),
      },
      {
        id: "social-call",
        label:
          resolvingChannel === "call"
            ? "Preparing Direct Call…"
            : "Call Altaj Directly",
        hint: "Open your phone dialer for a direct voice call",
        group: "Direct Channels",
        shortcutKeys: ["D"],
        icon:
          resolvingChannel === "call" ? (
            <Loader2 className="w-4 h-4 text-[#059669] animate-spin" />
          ) : (
            <Phone className="w-4 h-4 text-[#059669]" />
          ),
        run: () => void handleDirectChannel("call"),
      },
    ],
    [copiedEmail, onClose, onOpenChat, onLaunchChannel, resolvingChannel],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.hint.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q),
    );
  }, [actions, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setChannelFeedback(null);
      setIsSearchFocused(false);
      // Do NOT auto-focus search input on open; focus dialog so letter shortcuts work immediately
      setTimeout(() => dialogRef.current?.focus({ preventScroll: true }), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const listEl = resultsListRef.current;
    const el = itemRefs.current[activeIndex];
    if (!listEl || !el) return;
    const listRect = listEl.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    const pad = 8;
    if (itemRect.top < listRect.top + pad) {
      listEl.scrollTop = Math.max(
        0,
        listEl.scrollTop + (itemRect.top - (listRect.top + pad)),
      );
    } else if (itemRect.bottom > listRect.bottom - pad) {
      listEl.scrollTop = Math.max(
        0,
        listEl.scrollTop + (itemRect.bottom - (listRect.bottom - pad)),
      );
    }
  }, [activeIndex, isOpen, filtered.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const searchIsActive = document.activeElement === inputRef.current;

      if (e.key === "Escape") {
        e.preventDefault();
        if (searchIsActive) {
          inputRef.current?.blur();
          dialogRef.current?.focus({ preventScroll: true });
          return;
        }
        onClose();
        return;
      }

      if (e.key === "Tab") {
        const dialogEl = dialogRef.current;
        if (!dialogEl) return;
        const focusable = Array.from(
          dialogEl.querySelectorAll<HTMLElement>(
            'input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const currentIdx = focusable.indexOf(
          document.activeElement as HTMLElement,
        );
        e.preventDefault();
        const nextIdx = e.shiftKey
          ? currentIdx <= 0
            ? focusable.length - 1
            : currentIdx - 1
          : currentIdx === -1 || currentIdx >= focusable.length - 1
            ? 0
            : currentIdx + 1;
        focusable[nextIdx]?.focus();
        return;
      }

      const moveSelection = (nextIndex: number) => {
        if (!filtered.length) return;
        const clamped =
          ((nextIndex % filtered.length) + filtered.length) % filtered.length;
        setActiveIndex(clamped);
        if (
          document.activeElement !== inputRef.current &&
          document.activeElement !== dialogRef.current
        ) {
          itemRefs.current[clamped]?.focus();
        }
      };

      if (e.key === "ArrowDown") {
        e.preventDefault();
        moveSelection(activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveSelection(activeIndex - 1);
      } else if (e.key === "PageDown") {
        e.preventDefault();
        moveSelection(Math.min(filtered.length - 1, activeIndex + 5));
      } else if (e.key === "PageUp") {
        e.preventDefault();
        moveSelection(Math.max(0, activeIndex - 5));
      } else if (e.key === "Home" && !searchIsActive) {
        e.preventDefault();
        moveSelection(0);
      } else if (e.key === "End" && !searchIsActive) {
        e.preventDefault();
        moveSelection(Math.max(0, filtered.length - 1));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        if (
          document.activeElement instanceof HTMLButtonElement &&
          document.activeElement !== closeBtnRef.current
        ) {
          return;
        }
        if (document.activeElement === closeBtnRef.current) return;
        e.preventDefault();
        filtered[activeIndex].run();
      } else if (e.key === " " && !searchIsActive) {
        if (document.activeElement instanceof HTMLButtonElement) {
          return;
        }
        if (filtered[activeIndex]) {
          e.preventDefault();
          filtered[activeIndex].run();
        }
      } else if (!e.metaKey && !e.ctrlKey && (!searchIsActive || e.altKey)) {
        if (e.key === "/") {
          e.preventDefault();
          inputRef.current?.focus();
          return;
        }
        const matched = actions.find((item) =>
          item.shortcutKeys.some((k) => {
            if (k === "/") return false;
            if (/^\d$/.test(k)) {
              return e.code === `Digit${k}` || e.key === k;
            }
            return (
              e.code === `Key${k.toUpperCase()}` ||
              e.key.toUpperCase() === k.toUpperCase()
            );
          }),
        );
        if (matched) {
          e.preventDefault();
          matched.run();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, filtered, actions, activeIndex, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Quick Actions & Shortcuts"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#18181B]/45 backdrop-blur-sm overflow-hidden"
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(680px,calc(100dvh-3rem))] flex flex-col rounded-2xl paper-cutout bg-[#FAF7F0] overflow-hidden shadow-[0_24px_60px_rgba(24,24,27,0.28)] focus:outline-none"
          >
            {/* Header & Search Input */}
            <div
              className={`shrink-0 p-3.5 sm:p-4 border-b border-[#E5DFD5] flex items-center gap-3 transition-colors ${
                isSearchFocused ? "bg-[#F8FAFF]" : "bg-white"
              }`}
            >
              <div className="p-2 rounded-xl skeuo-btn-cobalt text-white shrink-0">
                <Command className="w-4 h-4" />
              </div>
              <div className="flex-1 flex items-center gap-2 min-w-0">
                <Search
                  className={`w-4 h-4 shrink-0 ${
                    isSearchFocused ? "text-[#2563EB]" : "text-[#71717A]"
                  }`}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Click or press / to search actions, projects, credentials..."
                  aria-label="Search shortcuts"
                  className="w-full bg-transparent text-xs sm:text-sm font-mono text-[#18181B] placeholder-[#71717A] focus:outline-none"
                />
              </div>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md border border-[#E5DFD5] bg-[#FAF8F3] text-[10px] font-mono text-[#52525B] shrink-0">
                {isSearchFocused ? "Esc to exit" : "Press /"}
              </span>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close shortcuts palette"
                className="p-2 rounded-xl skeuo-btn-ivory text-[#52525B] hover:text-[#18181B] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results List */}
            <div
              ref={resultsListRef}
              className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-2.5 sm:p-3 space-y-1.5 paper-grain"
            >
              {channelFeedback && (
                <div
                  role="alert"
                  className="mb-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-mono"
                >
                  {channelFeedback}
                </div>
              )}
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs font-mono text-[#52525B]">
                  No matching shortcuts found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      onClick={item.run}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        isActive
                          ? "bg-white border border-[#2563EB]/60 ring-2 ring-[#2563EB]/15 shadow-xs"
                          : "hover:bg-white/75 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-[#F7F4EE] border border-[#DCD5C9] shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-display font-bold text-[#18181B] truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] font-mono text-[#52525B] truncate">
                            {item.hint}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-[#71717A] mr-1">
                          {item.group}
                        </span>
                        {item.shortcutKeys.map((k) => (
                          <kbd
                            key={k}
                            title={`Shortcut key: ${k}`}
                            className="px-2 py-0.5 rounded-md keycap-badge text-[10px] font-mono font-bold text-[#18181B]"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Key Hints */}
            <div className="shrink-0 px-4 py-2.5 bg-[#EFEAE0] border-t border-[#DCD5C9] flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-[#52525B]">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B]">
                    ↑↓
                  </kbd>
                  <span>Scroll</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B]">
                    Tab
                  </kbd>
                  <span>Cycle</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B] inline-flex items-center">
                    <CornerDownLeft className="w-2.5 h-2.5" />
                  </kbd>
                  <span>/ Space</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B]">
                    /
                  </kbd>
                  <span>Search</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B]">
                    Key
                  </kbd>
                  <span>Run</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded keycap-badge font-bold text-[#18181B]">
                    Esc
                  </kbd>
                  <span>Close</span>
                </span>
              </div>
              <span>
                Global: <strong className="text-[#2563EB]">⌘K / Ctrl+K</strong>
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

