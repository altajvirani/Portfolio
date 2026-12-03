import React, { useState, useMemo, useRef } from "react";
import {
  Trophy,
  Award,
  Medal,
  Sparkles,
  Zap,
  ShieldCheck,
  GraduationCap,
  ExternalLink,
  CheckCircle2,
  FileText,
  Mail,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  AWARDS_DATA,
  EDUCATION_ITEMS,
  CERTIFICATION_ITEMS,
} from "../data/portfolioData.ts";
import { HoverPopup } from "./HoverPopup.tsx";
import { InteractiveEmphasis, MagneticTitle } from "./InteractiveText.tsx";
import {
  getRandomEduColorThemes,
  EDU_COLOR_THEMES,
} from "../utils/portfolioHelpers.ts";

const INITIAL_DESKTOP_AWARDS = 6;
const INITIAL_EDUCATION_ITEMS = 4;
const INITIAL_CERTIFICATION_ITEMS = 5;

export const AwardsEducation: React.FC = () => {
  const [expandedEduKey, setExpandedEduKey] = useState<string | null>(
    "batch-topper",
  );
  const [mobileCredTab, setMobileCredTab] = useState<
    "academic" | "certifications"
  >("academic");
  const [showAllAwards, setShowAllAwards] = useState(false);
  const [showAllEducation, setShowAllEducation] = useState(false);
  const [showAllCertifications, setShowAllCertifications] = useState(false);
  const [mobileAwardIdx, setMobileAwardIdx] = useState(0);
  const awardsDeckRef = useRef<HTMLDivElement>(null);

  // Random non-repeating color themes for education cards on mount
  const eduThemes = useMemo(
    () => getRandomEduColorThemes(EDUCATION_ITEMS.length),
    [],
  );

  const hasMoreAwards = AWARDS_DATA.length > INITIAL_DESKTOP_AWARDS;
  const visibleDesktopAwards =
    showAllAwards || !hasMoreAwards
      ? AWARDS_DATA
      : AWARDS_DATA.slice(0, INITIAL_DESKTOP_AWARDS);

  const hasMoreEducation = EDUCATION_ITEMS.length > INITIAL_EDUCATION_ITEMS;
  const visibleEducation =
    showAllEducation || !hasMoreEducation
      ? EDUCATION_ITEMS
      : EDUCATION_ITEMS.slice(0, INITIAL_EDUCATION_ITEMS);

  const hasMoreCertifications =
    CERTIFICATION_ITEMS.length > INITIAL_CERTIFICATION_ITEMS;
  const visibleCertifications =
    showAllCertifications || !hasMoreCertifications
      ? CERTIFICATION_ITEMS
      : CERTIFICATION_ITEMS.slice(0, INITIAL_CERTIFICATION_ITEMS);

  const handleAwardsDeckScroll = () => {
    const deck = awardsDeckRef.current;
    if (!deck) return;
    const cardWidth = deck.firstElementChild?.clientWidth || 320;
    const idx = Math.min(
      AWARDS_DATA.length - 1,
      Math.max(0, Math.round(deck.scrollLeft / (cardWidth + 16))),
    );
    setMobileAwardIdx(idx);
  };

  const scrollAwardsDeckTo = (idx: number) => {
    const deck = awardsDeckRef.current;
    if (!deck) return;
    const target = deck.children[idx] as HTMLElement | undefined;
    if (!target) return;
    deck.scrollTo({
      left: Math.max(0, target.offsetLeft - 16),
      behavior: "smooth",
    });
    setMobileAwardIdx(idx);
  };

  const getAwardStyles = (
    accent: "emerald" | "purple" | "cyan" | "amber" | "rose",
  ) => {
    switch (accent) {
      case "amber":
        return {
          cardSurface:
            "paper-lined-amber border-[#FCD34D] hover:border-[#D97706]",
          topRail: "from-[#F59E0B] to-[#D97706]",
          tapeClass: "washi-tape-amber",
          ctaBtn: "skeuo-btn-tangerine",
          accentText: "text-[#B45309]",
          iconBox:
            "bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] border-[#F59E0B] text-[#92400E]",
          badge: "bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]",
        };
      case "emerald":
        return {
          cardSurface:
            "paper-grid-mint border-[#A7F3D0] hover:border-[#059669]",
          topRail: "from-[#10B981] to-[#059669]",
          tapeClass: "washi-tape-mint",
          ctaBtn: "skeuo-btn-mint",
          accentText: "text-[#047857]",
          iconBox:
            "bg-gradient-to-br from-[#D1FAE5] to-[#A7F3D0] border-[#10B981] text-[#065F46]",
          badge: "bg-[#ECFDF5] border-[#34D399] text-[#065F46]",
        };
      case "purple":
        return {
          cardSurface:
            "paper-grid-violet border-[#DDD6FE] hover:border-[#7C3AED]",
          topRail: "from-[#8B5CF6] to-[#6D28D9]",
          tapeClass: "washi-tape-blue",
          ctaBtn: "skeuo-btn-violet",
          accentText: "text-[#6D28D9]",
          iconBox:
            "bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] border-[#8B5CF6] text-[#5B21B6]",
          badge: "bg-[#F5F3FF] border-[#A78BFA] text-[#5B21B6]",
        };
      case "rose":
        return {
          cardSurface:
            "paper-grid-rose border-[#FECDD3] hover:border-[#E11D48]",
          topRail: "from-[#FB7185] to-[#E11D48]",
          tapeClass: "washi-tape-rose",
          ctaBtn: "skeuo-btn-crimson",
          accentText: "text-[#BE123C]",
          iconBox:
            "bg-gradient-to-br from-[#FFE4E6] to-[#FECDD3] border-[#F43F5E] text-[#881337]",
          badge: "bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]",
        };
      case "cyan":
      default:
        return {
          cardSurface:
            "paper-grid-cobalt border-[#BFDBFE] hover:border-[#2563EB]",
          topRail: "from-[#3B82F6] to-[#2563EB]",
          tapeClass: "washi-tape-blue",
          ctaBtn: "skeuo-btn-cobalt",
          accentText: "text-[#1D4ED8]",
          iconBox:
            "bg-gradient-to-br from-[#DBEAFE] to-[#BFDBFE] border-[#3B82F6] text-[#1E3A8A]",
          badge: "bg-[#EFF6FF] border-[#60A5FA] text-[#1E40AF]",
        };
    }
  };

  // Guarantee each rendered award card receives a distinct accent color
  const awardsWithUniqueAccents = useMemo(() => {
    const palette: Array<"cyan" | "amber" | "emerald" | "purple" | "rose"> = [
      "cyan",
      "amber",
      "emerald",
      "purple",
      "rose",
    ];
    const used = new Set<"emerald" | "purple" | "cyan" | "amber" | "rose">();
    return AWARDS_DATA.map((award) => {
      const chosen = !used.has(award.accentColor)
        ? award.accentColor
        : palette.find((c) => !used.has(c)) || award.accentColor;
      used.add(chosen);
      return { ...award, resolvedAccent: chosen };
    });
  }, []);

  const getAwardIcon = (id: string) => {
    switch (id) {
      case "coach-badge-2026":
        return <Medal className="w-5 h-5" />;
      case "problem-solver-2026":
        return <Award className="w-5 h-5" />;
      case "spot-nov-2025":
        return <Trophy className="w-5 h-5" />;
      case "spot-aug-2025":
        return <Sparkles className="w-5 h-5" />;
      case "spot-jul-2025":
      default:
        return <Zap className="w-5 h-5" />;
    }
  };

  const toggleEdu = (key: string) => {
    setExpandedEduKey((prev) => (prev === key ? null : key));
  };

  const academicColumn = (
    <div className="flex flex-col justify-between gap-3.5">
      {/* Interactive Batch Topper Distinction (Kraft Card Stock) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        whileHover={{ y: -2 }}
        transition={{ duration: 0.24 }}
        className={`rounded-2xl paper-cutout paper-kraft transition-all ${
          expandedEduKey === "batch-topper"
            ? "ring-2 ring-[#D97706]/30"
            : "hover:border-[#B8945D]"
        }`}
      >
        <button
          type="button"
          onClick={() => toggleEdu("batch-topper")}
          aria-expanded={expandedEduKey === "batch-topper"}
          className="w-full p-4 sm:p-5 text-left flex flex-col gap-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#FEF3C7] to-[#FCD34D] border border-[#D97706] text-[#78350F] shadow-xs shrink-0">
                <Medal className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#92400E] font-bold uppercase tracking-wider">
                  Technical Training Distinction
                </div>
                <h4 className="text-sm sm:text-base font-bold font-display text-[#18181B] leading-snug">
                  #1 Batch Topper · Graduate Training Program
                </h4>
                <p className="text-xs text-[#4A2E12] truncate">
                  Full-Stack .NET &amp; Cloud Microservices · LTM
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex flex-col items-center sm:items-end gap-2 sm:gap-0.5 text-right tabular-nums">
                <span className="block text-sm font-mono font-bold text-[#92400E]">
                  94.67%
                </span>
                <span className="text-[10px] font-mono text-[#5C3A1B] uppercase font-semibold">
                  Aggregate
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#92400E] transition-transform duration-200 ${
                  expandedEduKey === "batch-topper" ? "rotate-180" : ""
                }`}
              />
            </div>
          </div>

          {/* Recessed Aggregate Well Bar */}
          <div className="h-2.5 w-full rounded-full bg-white/80 border border-[#C9A673] overflow-hidden p-0.5 shadow-inner">
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 0.9467 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              style={{ originX: 0 }}
              className="h-full w-full rounded-full bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#10B981]"
            />
          </div>
        </button>

        <AnimatePresence initial={false}>
          {expandedEduKey === "batch-topper" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-[#C9A673]/50 text-xs text-[#27272A] space-y-2 font-sans">
                <p className="flex items-start gap-2 pt-2 leading-relaxed">
                  <span className="text-[#B45309] font-bold shrink-0">▸</span>
                  <span>
                    Ranked #1 across cohort evaluations covering C#, ASP.NET
                    Core, Entity Framework, SQL Server, JWT/OAuth, and
                    cloud-ready REST APIs.
                  </span>
                </p>
                <div className="pt-1.5 flex items-center justify-between gap-3 border-t border-[#C9A673]/30">
                  <span className="text-[11px] font-mono text-[#78350F] font-semibold truncate">
                    Congratulatory Email
                  </span>
                  <a
                    href="https://drive.google.com/file/d/1fBUoabJzQtXQoDfhCcA8b1ktTN29CEN3/view?usp=sharing"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#C9A673] hover:border-[#92400E] text-[#92400E] hover:text-[#78350F] text-xs font-mono font-bold shadow-xs hover:shadow transition-all shrink-0 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>View Email</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Interactive Academic Degree Cards */}
      {visibleEducation.map((item, idx) => {
        const rowKey = `edu-${idx}`;
        const isOpen = expandedEduKey === rowKey;
        const progressRatio = (item.percentageValue ?? 85) / 100;
        const theme =
          eduThemes[idx] || EDU_COLOR_THEMES[idx % EDU_COLOR_THEMES.length];

        return (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.24, delay: idx * 0.04 }}
            className={`rounded-2xl paper-cutout ${theme.surface} transition-all ${
              isOpen ? `ring-2 ${theme.ring}` : "hover:shadow-xs"
            }`}
          >
            <div
              onClick={() => toggleEdu(rowKey)}
              className="p-4 sm:p-5 space-y-3 cursor-pointer"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <h4 className="font-bold text-[#18181B] font-display text-sm sm:text-base">
                    {item.degree}
                  </h4>
                  <p className="text-xs text-[#3F3F46] leading-relaxed">
                    {item.institution} <span className="text-[#A1A1AA]">·</span>{" "}
                    <span className="font-mono text-[#52525B] tabular-nums whitespace-nowrap">
                      {item.duration}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-md shadow-xs ${theme.badge}`}
                    >
                      {item.grade}
                    </span>
                    {item.documentUrl && (
                      <HoverPopup
                        align="right"
                        content={
                          <div className="text-xs font-mono text-[#18181B] font-semibold">
                            Open verified academic transcript
                          </div>
                        }
                      >
                        <a
                          href={item.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={`inline-flex items-center gap-1 text-xs font-mono font-bold hover:underline whitespace-nowrap ${theme.transcriptLink}`}
                        >
                          <span>Transcript</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </HoverPopup>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleEdu(rowKey);
                    }}
                    aria-label={`Toggle details for ${item.degree}`}
                    aria-expanded={isOpen}
                    className="p-1.5 rounded-lg skeuo-btn-ivory text-[#3F3F46] cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#2563EB]" : ""
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Recessed Performance Gauge */}
              <div className="h-2.5 w-full rounded-full bg-white/85 border border-[#D4CEC3] overflow-hidden p-0.5 shadow-inner">
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: progressRatio }}
                  viewport={{ once: true }}
                  transition={{
                    duration: 0.7,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ originX: 0 }}
                  className={`h-full w-full rounded-full ${theme.barGradient}`}
                />
              </div>
            </div>

            <AnimatePresence initial={false}>
              {isOpen && item.highlights && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <ul className="px-4 sm:px-5 pb-4 pt-2.5 border-t border-black/10 space-y-1.5">
                    {item.highlights.map((hl, hIdx) => (
                      <li
                        key={hIdx}
                        className="text-xs text-[#27272A] flex items-start gap-2 font-sans leading-relaxed"
                      >
                        <span
                          aria-hidden="true"
                          className={`${theme.bullet} font-bold shrink-0 mt-0.5`}
                        >
                          ▸
                        </span>
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
      {hasMoreEducation && (
        <div className="flex justify-center w-full pt-2">
          <button
            type="button"
            onClick={() => setShowAllEducation((prev) => !prev)}
            aria-expanded={showAllEducation}
            className="min-h-[40px] px-4 py-2 rounded-xl skeuo-btn-ivory text-xs font-mono font-bold text-[#18181B] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>
              {showAllEducation
                ? "Show Fewer Credentials"
                : "Show More Credentials"}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#2563EB] transition-transform duration-200 ${
                showAllEducation ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      )}
    </div>
  );

  const certificationsColumn = (
    <div className="p-5 sm:p-6 rounded-2xl paper-cutout paper-grid-violet border-[#DDD6FE] flex flex-col justify-between gap-5 h-full">
      <div className="flex items-center justify-between border-b border-[#DDD6FE] pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#6D28D9]" />
          <span className="text-xs font-mono uppercase tracking-wider text-[#4C1D95] font-bold">
            Certifications
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[11px] font-mono text-[#166534] font-bold shadow-xs">
          Verified
        </span>
      </div>

      <div className="space-y-3 grow flex flex-col justify-start">
        {visibleCertifications.map((cert, idx) => (
          <HoverPopup
            key={idx}
            align="center"
            className="w-full"
            content={
              <div className="space-y-1 text-xs font-mono">
                <div className="font-bold text-[#2563EB]">
                  {cert.issuer} Credential
                </div>
                <p className="text-[11px] text-[#52525B] font-sans">
                  {cert.focus || "Verified credential record"}
                </p>
              </div>
            }
          >
            <a
              href={cert.url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-start justify-between gap-3 p-4 rounded-xl bg-white paper-cutout-sm hover:-translate-y-0.5 transition-all text-xs font-mono group"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                <div className="space-y-1 min-w-0">
                  <span className="block font-bold text-[#18181B] group-hover:text-[#2563EB] transition-colors leading-snug">
                    {cert.name}
                  </span>
                  <span className="block text-[11px] text-[#6D28D9] font-semibold">
                    {cert.issuer}
                  </span>
                  {cert.focus && (
                    <span className="block text-[11px] text-[#52525B] font-sans leading-snug pt-0.5">
                      {cert.focus}
                    </span>
                  )}
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#2563EB] shrink-0 mt-0.5 transition-colors" />
            </a>
          </HoverPopup>
        ))}

        {hasMoreCertifications && (
          <div className="flex justify-center w-full pt-1">
            <button
              type="button"
              onClick={() => setShowAllCertifications((prev) => !prev)}
              aria-expanded={showAllCertifications}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl skeuo-btn-ivory text-xs font-mono font-bold text-[#4C1D95] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>
                {showAllCertifications
                  ? "Show Fewer Certifications"
                  : "Show More Certifications"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#6D28D9] transition-transform duration-200 ${
                  showAllCertifications ? "rotate-180" : ""
                }`}
              />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section
      id="honors"
      className="scroll-mt-16 py-16 sm:py-24 border-b border-[#DFD9CE] relative bg-[#FAF7F0] paper-grain"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12 sm:space-y-14 relative z-10">
        {/* SUBSECTION 1: HONORS & AWARDS */}
        <div className="space-y-6 sm:space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-[#2563EB] font-bold mb-2 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#D97706]" />
                <span>Recognition</span>
              </div>
              <MagneticTitle>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-display text-[#18181B] tracking-tight">
                  Honors &amp;{" "}
                  <InteractiveEmphasis tone="amber" className="text-[#B45309]">
                    Awards
                  </InteractiveEmphasis>
                </h2>
              </MagneticTitle>
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[#52525B] max-w-sm font-sans leading-relaxed">
                Verified professional awards, academic distinctions, and
                industry certifications.
              </p>
              {AWARDS_DATA.length > 1 && (
                <span className="md:hidden text-[11px] font-mono font-bold text-[#1E3A8A] bg-[#EFF6FF] border border-[#93C5FD] px-2.5 py-1 rounded-full shrink-0 shadow-xs">
                  Swipe
                </span>
              )}
            </div>
          </div>

          {/* Mobile Horizontal Snap Deck / Desktop 2-Col Grid */}
          <div
            ref={awardsDeckRef}
            onScroll={handleAwardsDeckScroll}
            className="flex overflow-x-auto overflow-y-hidden horizontal-scroll-track snap-x snap-proximity gap-4 pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible no-scrollbar"
          >
            {awardsWithUniqueAccents.map((award, idx) => {
              const hiddenOnDesktop =
                hasMoreAwards &&
                !showAllAwards &&
                idx >= visibleDesktopAwards.length;
              const styles = getAwardStyles(award.resolvedAccent);
              return (
                <motion.article
                  key={award.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  whileHover={{ y: -4 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(idx, 5) * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`${
                    hiddenOnDesktop ? "md:hidden " : ""
                  }w-[84vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none md:overflow-visible overflow-hidden hover:z-30 focus-within:z-30 p-5 sm:p-6 pt-6 sm:pt-7 rounded-2xl paper-cutout ${styles.cardSurface} transition-all flex flex-col justify-between gap-5 group relative`}
                >
                  {/* Top Foil Accent Rail */}
                  <div
                    aria-hidden="true"
                    className={`absolute top-0 inset-x-0 h-1.5 rounded-t-2xl bg-gradient-to-r ${styles.topRail}`}
                  />

                  {/* Decorative Corner Washi Tab */}
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block absolute top-2 right-6 w-12 h-3 rounded-[2px] rotate-2 pointer-events-none ${styles.tapeClass}`}
                  />

                  <div className="space-y-3.5 relative">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2.5 rounded-xl border-2 shadow-sm transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 shrink-0 ${styles.iconBox}`}
                      >
                        {getAwardIcon(award.id)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#52525B] tabular-nums">
                          <span className={`font-bold ${styles.accentText}`}>
                            {award.date}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{award.category}</span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold font-display text-[#18181B] mt-0.5">
                          {award.title}
                        </h3>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#27272A] leading-relaxed font-sans font-medium">
                      {award.reason}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-black/10 flex items-center justify-between gap-3 relative">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[11px] font-mono text-[#52525B] flex items-center gap-1.5 font-medium">
                        <Building2 className="w-3 h-3 text-[#71717A] shrink-0" />
                        <span>{award.organization}</span>
                      </div>
                      <div className="text-xs font-mono font-semibold text-[#18181B] leading-snug">
                        {award.impactHighlight}
                      </div>
                    </div>

                    {award.documentUrl ? (
                      <HoverPopup
                        align="right"
                        className="shrink-0"
                        content={
                          <div className="space-y-1 text-xs font-mono">
                            <div className="font-bold text-[#18181B]">
                              Verified Certificate
                            </div>
                            <p className="text-[11px] text-[#52525B] font-sans">
                              {award.subtitle} ({award.date}) — opens official
                              award record.
                            </p>
                          </div>
                        }
                      >
                        <a
                          href={award.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl ${styles.ctaBtn} skeuo-sheen text-xs font-mono font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Certificate</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </HoverPopup>
                    ) : (
                      <HoverPopup
                        align="right"
                        className="ml-auto shrink-0"
                        content={
                          <div className="space-y-1 text-xs font-mono">
                            <div className={`font-bold ${styles.accentText}`}>
                              Internal Peer Nomination
                            </div>
                            <p className="text-[11px] text-[#52525B] font-sans">
                              Recognized for{" "}
                              {award.impactHighlight.toLowerCase()}.
                            </p>
                          </div>
                        }
                      >
                        <span
                          className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border shadow-xs ${styles.badge} cursor-default`}
                        >
                          Nominated Distinction
                        </span>
                      </HoverPopup>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Mobile Awards Deck Navigation (auto-surfaces when > 4 awards) */}
          {AWARDS_DATA.length > 4 && (
            <div className="md:hidden flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  scrollAwardsDeckTo(Math.max(0, mobileAwardIdx - 1))
                }
                disabled={mobileAwardIdx === 0}
                aria-label="Previous award"
                className="w-8 h-8 rounded-lg skeuo-btn-ivory flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="w-32 h-2 rounded-full bg-[#E5DFD5] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D97706] transition-all duration-300"
                  style={{
                    width: `${((mobileAwardIdx + 1) / AWARDS_DATA.length) * 100}%`,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  scrollAwardsDeckTo(
                    Math.min(AWARDS_DATA.length - 1, mobileAwardIdx + 1),
                  )
                }
                disabled={mobileAwardIdx >= AWARDS_DATA.length - 1}
                aria-label="Next award"
                className="w-8 h-8 rounded-lg skeuo-btn-ivory flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Desktop Progressive Disclosure for Awards (auto-surfaces when > 6 awards) */}
          {hasMoreAwards && (
            <div className="hidden md:flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllAwards((prev) => !prev)}
                aria-expanded={showAllAwards}
                className="min-h-[42px] px-5 py-2.5 rounded-xl skeuo-btn-ivory text-xs font-mono font-bold text-[#18181B] inline-flex items-center gap-2 cursor-pointer"
              >
                <span>
                  {showAllAwards ? "Show Fewer Awards" : "Show More Awards"}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#D97706] transition-transform duration-200 ${
                    showAllAwards ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {/* SUBSECTION 2: EDUCATION & CERTIFICATIONS */}
        <div className="pt-10 border-t border-[#DFD9CE] space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-[#2563EB] font-bold mb-1.5 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#2563EB]" />
                <span>Credentials</span>
              </div>
              <MagneticTitle>
                <h3 className="text-2xl sm:text-3xl font-extrabold font-display text-[#18181B] tracking-tight">
                  Education &amp;{" "}
                  <InteractiveEmphasis tone="violet" className="text-[#6D28D9]">
                    Certifications
                  </InteractiveEmphasis>
                </h3>
              </MagneticTitle>
            </div>
            <p className="text-xs sm:text-sm text-[#52525B] font-sans">
              Select any credential row to inspect coursework focus and
              performance metrics.
            </p>
          </div>

          {/* Mobile Segmented Switcher (< lg) */}
          <div className="lg:hidden p-1 rounded-2xl skeuo-well grid grid-cols-2 gap-1 relative">
            <button
              type="button"
              onClick={() => setMobileCredTab("academic")}
              className={`relative min-h-[42px] py-2 px-3 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer ${
                mobileCredTab === "academic" ? "text-white" : "text-[#52525B]"
              }`}
            >
              {mobileCredTab === "academic" && (
                <motion.span
                  layoutId="cred-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="absolute inset-0 rounded-xl skeuo-btn-cobalt"
                />
              )}
              <span className="relative z-10">Academic</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileCredTab("certifications")}
              className={`relative min-h-[42px] py-2 px-3 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer ${
                mobileCredTab === "certifications"
                  ? "text-white"
                  : "text-[#52525B]"
              }`}
            >
              {mobileCredTab === "certifications" && (
                <motion.span
                  layoutId="cred-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  className="absolute inset-0 rounded-xl skeuo-btn-violet"
                />
              )}
              <span className="relative z-10">Certifications</span>
            </button>
          </div>

          {/* Mobile Single Active Panel (< lg) */}
          <div className="lg:hidden">
            {mobileCredTab === "academic"
              ? academicColumn
              : certificationsColumn}
          </div>

          {/* Desktop 7/5 Side-by-Side Layout (lg+) */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7">{academicColumn}</div>
            <div className="lg:col-span-5">{certificationsColumn}</div>
          </div>
        </div>
      </div>
    </section>
  );
};
