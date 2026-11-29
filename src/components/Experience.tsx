import React, { useRef, useState, useEffect, useMemo } from "react";
import {
  Briefcase,
  Calendar,
  ChevronDown,
  MapPin,
  ArrowRight,
  Layers,
} from "lucide-react";
import { motion, useScroll, useSpring, AnimatePresence } from "motion/react";
import { WORK_EXPERIENCE, ORGANIZATION_PROFILES } from "../data/portfolioData.ts";
import { TECH_NODES } from "../data/skillsData.tsx";
import { SkillChip } from "./SkillChip.tsx";
import { InteractiveEmphasis, MagneticTitle } from "./InteractiveText.tsx";
import {
  getRandomTabColorPalette,
  getTabContrastColors,
  groupExperienceByOrganization,
  type GroupOrganizationMeta,
  type TabColorTheme,
} from "../utils/portfolioHelpers.ts";

interface ExperienceProps {
  onSelectSkill: (skillId: string) => void;
}

function getExperienceTheme(accent: string) {
  switch (accent) {
    case "emerald":
      return {
        cardSurface:
          "paper-grid-mint border-[#A7F3D0] shadow-[0_8px_22px_-8px_rgba(5,150,105,0.16)]",
        activeRing:
          "border-[#059669]/70 ring-2 ring-[#10B981]/25 shadow-[0_14px_30px_-8px_rgba(5,150,105,0.24)]",
        tapeClass: "washi-tape-mint",
        dateText: "text-[#065F46]",
        well: "bg-white/88 border border-[#A7F3D0]/80 shadow-[inset_0_1px_2px_rgba(5,150,105,0.06),0_2px_6px_rgba(5,150,105,0.05)]",
        titleText: "text-[#047857]",
        bulletText: "text-[#059669]",
        marker: "bg-[#059669] shadow-[0_0_0_2px_#059669]",
        dot: "bg-[#059669]",
      };
    case "sky":
      return {
        cardSurface:
          "paper-lined-amber border-[#FDE68A] shadow-[0_8px_22px_-8px_rgba(217,119,6,0.16)]",
        activeRing:
          "border-[#D97706]/70 ring-2 ring-[#F59E0B]/25 shadow-[0_14px_30px_-8px_rgba(217,119,6,0.24)]",
        tapeClass: "washi-tape-amber",
        dateText: "text-[#92400E]",
        well: "bg-white/90 border border-[#FDE68A] shadow-[inset_0_1px_2px_rgba(180,83,9,0.06),0_2px_6px_rgba(180,83,9,0.05)]",
        titleText: "text-[#B45309]",
        bulletText: "text-[#D97706]",
        marker: "bg-[#D97706] shadow-[0_0_0_2px_#D97706]",
        dot: "bg-[#D97706]",
      };
    case "purple":
      return {
        cardSurface:
          "paper-grid-violet border-[#DDD6FE] shadow-[0_8px_22px_-8px_rgba(124,58,237,0.16)]",
        activeRing:
          "border-[#7C3AED]/70 ring-2 ring-[#8B5CF6]/25 shadow-[0_14px_30px_-8px_rgba(124,58,237,0.24)]",
        tapeClass: "washi-tape-blue",
        dateText: "text-[#5B21B6]",
        well: "bg-white/88 border border-[#DDD6FE]/85 shadow-[inset_0_1px_2px_rgba(124,58,237,0.06),0_2px_6px_rgba(124,58,237,0.05)]",
        titleText: "text-[#6D28D9]",
        bulletText: "text-[#7C3AED]",
        marker: "bg-[#7C3AED] shadow-[0_0_0_2px_#7C3AED]",
        dot: "bg-[#7C3AED]",
      };
    default:
      return {
        cardSurface:
          "paper-grid-cobalt border-[#BFDBFE] shadow-[0_8px_22px_-8px_rgba(37,99,235,0.16)]",
        activeRing:
          "border-[#2563EB]/75 ring-2 ring-[#3B82F6]/25 shadow-[0_14px_30px_-8px_rgba(37,99,235,0.24)]",
        tapeClass: "washi-tape-blue",
        dateText: "text-[#1E40AF]",
        well: "bg-white/88 border border-[#BFDBFE]/85 shadow-[inset_0_1px_2px_rgba(37,99,235,0.06),0_2px_6px_rgba(37,99,235,0.05)]",
        titleText: "text-[#1D4ED8]",
        bulletText: "text-[#2563EB]",
        marker: "bg-[#2563EB] shadow-[0_0_0_2px_#2563EB]",
        dot: "bg-[#2563EB]",
      };
  }
}

interface OrgLogoPlateProps {
  organization: GroupOrganizationMeta;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const OrgLogoPlate: React.FC<OrgLogoPlateProps> = ({
  organization,
  size = "lg",
  className = "",
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClasses = {
    sm: "w-8.5 h-8.5 rounded-lg p-1.5",
    md: "w-9.5 h-9.5 rounded-lg p-1.5",
    lg: "w-13 h-13 sm:w-14 sm:h-14 rounded-xl p-2",
  }[size];

  const initials = organization.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  return (
    <div
      className={`aspect-square bg-white border border-[#E2DAD0] shadow-[0_2px_6px_rgba(24,24,27,0.06),inset_0_1px_0_#FFFFFF] inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${sizeClasses} ${className}`}
    >
      {organization.logoUrl && !imgFailed ? (
        <img
          src={organization.logoUrl}
          alt={`${organization.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="max-h-full max-w-full object-contain block"
        />
      ) : (
        <span
          className="font-display font-extrabold tracking-tight text-xs sm:text-sm leading-none"
          style={{ color: organization.brandColor }}
        >
          {initials}
        </span>
      )}
    </div>
  );
};

export const Experience: React.FC<ExperienceProps> = ({ onSelectSkill }) => {
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const orgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const [activeId, setActiveId] = useState<string>(WORK_EXPERIENCE[0].id);
  const [expandedCardId, setExpandedCardId] = useState<string>(
    WORK_EXPERIENCE[0].id,
  );
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("all");
  const [collapsedOrgs, setCollapsedOrgs] = useState<Record<string, boolean>>(
    {},
  );

  // Segregate work experience by organization in chronological encounter order
  const allOrgGroups = useMemo(
    () => groupExperienceByOrganization(WORK_EXPERIENCE, ORGANIZATION_PROFILES),
    [],
  );

  const visibleOrgGroups = useMemo(() => {
    if (selectedOrgFilter === "all") return allOrgGroups;
    return allOrgGroups.filter(
      (g) => g.organization.id === selectedOrgFilter,
    );
  }, [allOrgGroups, selectedOrgFilter]);

  const visibleItems = useMemo(
    () => visibleOrgGroups.flatMap((g) => g.items),
    [visibleOrgGroups],
  );

  const activeOrgGroup = useMemo(() => {
    return (
      allOrgGroups.find((g) => g.items.some((item) => item.id === activeId)) ||
      allOrgGroups[0]
    );
  }, [allOrgGroups, activeId]);

  // Generate random non-repeating colors for timeline tabs on mount
  const tabThemes = useMemo(() => {
    const palette = getRandomTabColorPalette(WORK_EXPERIENCE.length);
    const map: Record<string, TabColorTheme> = {};
    WORK_EXPERIENCE.forEach((item, idx) => {
      map[item.id] = palette[idx % palette.length];
    });
    return map;
  }, []);

  const { scrollYProgress } = useScroll({
    target: timelineContainerRef,
    offset: ["start 65%", "end 70%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  // Keep activeId synchronized with scroll position across all visible engagements
  useEffect(() => {
    let rafId = 0;

    const updateActiveMilestone = () => {
      if (isProgrammaticScrollRef.current) return;

      const milestones = visibleItems
        .map((item) => ({
          id: item.id,
          el: cardRefs.current[item.id] || document.getElementById(`exp-${item.id}`),
        }))
        .filter((m): m is { id: string; el: HTMLElement } => Boolean(m.el));

      if (!milestones.length) return;

      const focalLine = Math.min(220, Math.max(130, window.innerHeight * 0.28));

      for (const m of milestones) {
        const rect = m.el.getBoundingClientRect();
        if (rect.top <= focalLine && rect.bottom > focalLine) {
          setActiveId((prev) => (prev === m.id ? prev : m.id));
          return;
        }
      }

      const firstRect = milestones[0].el.getBoundingClientRect();
      if (firstRect.top > focalLine) {
        setActiveId((prev) =>
          prev === milestones[0].id ? prev : milestones[0].id,
        );
        return;
      }

      const lastRect =
        milestones[milestones.length - 1].el.getBoundingClientRect();
      if (lastRect.bottom <= focalLine) {
        setActiveId((prev) =>
          prev === milestones[milestones.length - 1].id
            ? prev
            : milestones[milestones.length - 1].id,
        );
        return;
      }

      let closestId = milestones[0].id;
      let minDistance = Infinity;
      for (const m of milestones) {
        const rect = m.el.getBoundingClientRect();
        const dist = Math.abs(rect.top - focalLine);
        if (dist < minDistance) {
          minDistance = dist;
          closestId = m.id;
        }
      }
      setActiveId((prev) => (prev === closestId ? prev : closestId));
    };

    const handleScrollOrResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateActiveMilestone);
    };

    updateActiveMilestone();
    window.addEventListener("scroll", handleScrollOrResize, { passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScrollOrResize);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [visibleItems]);

  // Automatically slide the mobile horizontal tab track so activeId stays centered
  useEffect(() => {
    const container = mobileTrackRef.current;
    const activeTab = mobileTabRefs.current[activeId];
    if (!container || !activeTab) return;
    const containerRect = container.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (tabRect.left - containerRect.left) -
      container.clientWidth / 2 +
      tabRect.width / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  }, [activeId]);

  const toggleOrgCollapsed = (orgId: string) => {
    setCollapsedOrgs((prev) => ({
      ...prev,
      [orgId]: !prev[orgId],
    }));
  };

  const scrollToOrganization = (orgId: string) => {
    if (collapsedOrgs[orgId]) {
      setCollapsedOrgs((prev) => ({ ...prev, [orgId]: false }));
    }
    const target =
      document.getElementById(`org-${orgId}`) || orgRefs.current[orgId];
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToMilestone = (id: string, orgId?: string) => {
    if (orgId && collapsedOrgs[orgId]) {
      setCollapsedOrgs((prev) => ({ ...prev, [orgId]: false }));
    }
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    isProgrammaticScrollRef.current = true;
    setActiveId(id);
    setExpandedCardId(id);

    scrollTimeoutRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 850);

    const runScroll = () => {
      const target =
        document.getElementById(`exp-${id}`) ||
        cardRefs.current[id] ||
        (document.querySelector(
          `[data-timeline-id="${id}"]`,
        ) as HTMLElement | null);

      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });

        const headerOffset = window.innerWidth >= 1024 ? 96 : 124;
        const rect = target.getBoundingClientRect();
        const currentScrollTop =
          window.scrollY ??
          document.documentElement.scrollTop ??
          document.body.scrollTop ??
          0;
        const targetTop = rect.top + currentScrollTop - headerOffset;

        setTimeout(() => {
          const newRect = target.getBoundingClientRect();
          if (Math.abs(newRect.top - headerOffset) > 30) {
            window.scrollTo({
              top: Math.max(0, targetTop),
              behavior: "smooth",
            });
            document.documentElement.scrollTo({
              top: Math.max(0, targetTop),
              behavior: "smooth",
            });
          }
        }, 60);
      }
    };

    if (orgId && collapsedOrgs[orgId]) {
      setTimeout(runScroll, 120);
    } else {
      runScroll();
    }
  };

  return (
    <section
      id="experience"
      className="scroll-mt-16 py-16 sm:py-24 border-b border-[#DFD9CE] relative bg-[#F7F4EE] paper-grain"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8 sm:space-y-11">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[#2563EB] font-bold mb-2 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Career Timeline</span>
            </div>
            <MagneticTitle>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-display text-[#18181B] tracking-tight">
                Work{" "}
                <InteractiveEmphasis tone="cobalt" className="text-[#1D4ED8]">
                  Experience
                </InteractiveEmphasis>
              </h2>
            </MagneticTitle>
          </div>
          <p className="text-sm text-[#52525B] max-w-sm leading-relaxed">
            Organized by company and chronological role progression across
            delivered platforms and engineering tracks.
          </p>
        </div>

        {/* Multi-Organization Segmented Filter (auto-surfaces when 2+ organizations exist) */}
        {allOrgGroups.length > 1 && (
          <div
            role="group"
            aria-label="Filter experience by organization"
            className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap no-scrollbar"
          >
            <button
              type="button"
              aria-pressed={selectedOrgFilter === "all"}
              onClick={() => setSelectedOrgFilter("all")}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                selectedOrgFilter === "all"
                  ? "skeuo-btn-dark text-white"
                  : "skeuo-btn-ivory text-[#3F3F46]"
              }`}
            >
              All Organizations ({allOrgGroups.length})
            </button>
            {allOrgGroups.map((group) => {
              const isSelected = selectedOrgFilter === group.organization.id;
              return (
                <button
                  key={group.organization.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedOrgFilter(group.organization.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-all cursor-pointer ${
                    isSelected
                      ? "skeuo-btn-cobalt text-white"
                      : "skeuo-btn-ivory text-[#18181B]"
                  }`}
                >
                  <OrgLogoPlate organization={group.organization} size="sm" />
                  <span>{group.organization.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile Sticky Transit Bar — pinned active company logo + auto-sliding milestone stops */}
        <div className="lg:hidden sticky top-16 z-20 -mx-4 px-4 py-2 bg-[#F7F4EE]/90 backdrop-blur-xl backdrop-saturate-150 border-y border-[#DCD5C9] shadow-[0_6px_16px_rgba(24,24,27,0.06)] flex items-center gap-2.5">
          {activeOrgGroup && (
            <button
              type="button"
              onClick={() =>
                scrollToOrganization(activeOrgGroup.organization.id)
              }
              aria-label={`Jump to ${activeOrgGroup.organization.name} overview`}
              className="shrink-0 flex items-center gap-1.5 pr-2.5 border-r border-[#D6CEC0] cursor-pointer"
            >
              <OrgLogoPlate
                organization={activeOrgGroup.organization}
                size="sm"
              />
            </button>
          )}

          <div className="flex-1 min-w-0 relative">
            {/* Left & Right Glassmorphic Gaussian Blur & Fade Vignettes */}
            <div
              aria-hidden="true"
              className="absolute left-0 top-0 bottom-0 w-5 bg-gradient-to-r from-[#F7F4EE] via-[#F7F4EE]/85 to-transparent backdrop-blur-[2px] z-10 pointer-events-none rounded-l-xl"
            />
            <div
              aria-hidden="true"
              className="absolute right-0 top-0 bottom-0 w-7 bg-gradient-to-l from-[#F7F4EE] via-[#F7F4EE]/85 to-transparent backdrop-blur-[2px] z-10 pointer-events-none rounded-r-xl"
            />

            <div
              ref={mobileTrackRef}
              data-mobile-exp-track="true"
              className="flex items-center gap-2 overflow-x-auto overflow-y-hidden horizontal-scroll-track no-scrollbar px-1"
            >
              {visibleItems.map((item) => {
              const isActive = item.id === activeId;
              const tabTheme = tabThemes[item.id] || {
                btnClass: "skeuo-btn-cobalt",
                dot: "bg-[#2563EB]",
                text: "text-[#1D4ED8]",
                marker: "bg-[#2563EB] shadow-[0_0_0_2px_#2563EB]",
                ring: "ring-[#2563EB]/40",
              };
              const contrast = getTabContrastColors(tabTheme);
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    mobileTabRefs.current[item.id] = el;
                  }}
                  type="button"
                  data-mobile-exp-tab={item.id}
                  data-active={isActive ? "true" : "false"}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToMilestone(item.id, item.organizationId);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-mono whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                    isActive
                      ? `${tabTheme.btnClass} skeuo-sheen ${contrast.textColor} font-bold`
                      : "skeuo-btn-ivory text-[#3F3F46]"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                      isActive ? contrast.dotClass : tabTheme.dot
                    }`}
                  />
                  <span>{item.period.split("–")[0].trim()}</span>
                  <span className="opacity-70">·</span>
                  <span className="max-w-[132px] truncate">
                    {item.projectName}
                  </span>
                </button>
              );
            })}
            </div>
          </div>
        </div>

        {/* Chronological Organization-Segregated Timeline Layout */}
        <div
          ref={timelineContainerRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start relative"
        >
          {/* Desktop Left Column: Sticky Company-Grouped Route Index */}
          <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="p-5 rounded-2xl paper-kraft space-y-4 relative">
              <div className="flex items-center justify-between border-b border-[#C9A673]/50 pb-3">
                <span className="text-xs font-mono font-bold text-[#4A2E12] uppercase tracking-wider">
                  Career Directory
                </span>
                <span className="text-[11px] font-mono font-semibold text-[#5C3A1B] tabular-nums">
                  {visibleOrgGroups.length}{" "}
                  {visibleOrgGroups.length === 1 ? "Company" : "Companies"}
                </span>
              </div>

              <div className="space-y-5">
                {visibleOrgGroups.map((group) => {
                  const orgHasActive = group.items.some(
                    (i) => i.id === activeId,
                  );
                  return (
                    <div key={group.organization.id} className="space-y-3">
                      {/* Organization Header in Directory */}
                      <button
                        type="button"
                        onClick={() =>
                          scrollToOrganization(group.organization.id)
                        }
                        className={`w-full text-left p-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          orgHasActive
                            ? "bg-white/95 border border-[#C9A673] shadow-xs"
                            : "bg-white/60 hover:bg-white/90 border border-[#C9A673]/50"
                        }`}
                      >
                        <div className="flex items-stretch gap-2.5 min-w-0">
                          <OrgLogoPlate
                            organization={group.organization}
                            size="sm"
                            className="self-stretch aspect-square h-auto min-h-[34px] min-w-[34px]"
                          />
                          <div className="min-w-0 flex flex-col justify-center">
                            <div className="text-xs font-display font-extrabold text-[#18181B] truncate">
                              {group.organization.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#5C3A1B] tabular-nums truncate">
                              {group.organization.tenure}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-[#78350F]/80 tabular-nums shrink-0">
                          {group.items.length}
                        </span>
                      </button>

                      {/* Indented Chronological Stops for this Organization */}
                      <div className="relative pl-5 space-y-2.5 ml-2">
                        {/* Base Recessed Route Groove */}
                        <div
                          aria-hidden="true"
                          className="absolute left-1.5 top-2 bottom-2 w-1 bg-[#D6B88C] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.16)]"
                        />
                        {/* Scroll-driven tricolor progress fill */}
                        <motion.div
                          aria-hidden="true"
                          style={{ scaleY: smoothProgress, originY: 0 }}
                          className="absolute left-1.5 top-2 bottom-2 w-1 bg-gradient-to-b from-[#FF5E4F] via-[#2563EB] to-[#10B981] rounded-full"
                        />

                        {group.items.map((item) => {
                          const isActive = item.id === activeId;
                          const tabTheme = tabThemes[item.id] || {
                            btnClass: "skeuo-btn-cobalt",
                            dot: "bg-[#2563EB]",
                            text: "text-[#1D4ED8]",
                            marker:
                              "bg-[#2563EB] shadow-[0_0_0_2px_#2563EB]",
                            ring: "ring-[#2563EB]/40",
                          };
                          return (
                            <div key={item.id} className="relative">
                              <span
                                aria-hidden="true"
                                className={`absolute -left-[18px] top-4 w-3 h-3 rounded-full border-2 pointer-events-none z-10 transition-colors duration-150 ${
                                  isActive
                                    ? `${tabTheme.marker} border-white ring-2 ${tabTheme.ring}`
                                    : "bg-[#FAF8F3] border-[#A1A1AA]"
                                }`}
                              />

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  scrollToMilestone(
                                    item.id,
                                    group.organization.id,
                                  );
                                }}
                                className={`w-full text-left p-3 rounded-xl transition-colors duration-150 cursor-pointer relative ${
                                  isActive
                                    ? `paper-cutout-sm bg-white text-[#18181B] ring-2 ${tabTheme.ring}`
                                    : "bg-white/65 hover:bg-white/95 border border-[#C9A673]/55 hover:border-[#C9A673] text-[#52525B] hover:text-[#18181B]"
                                }`}
                              >
                                <div className="text-[11px] font-mono tabular-nums">
                                  <span
                                    className={
                                      isActive
                                        ? `${tabTheme.text} font-bold`
                                        : "text-[#52525B] font-medium"
                                    }
                                  >
                                    {item.period}
                                  </span>
                                </div>
                                <div className="text-xs font-display font-bold mt-1 text-[#18181B] leading-snug">
                                  {item.projectName}
                                </div>
                                <div className="text-[11px] text-[#52525B] mt-0.5 truncate">
                                  {item.role}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Column: Organization-Segregated Dossier Chapters & Nested Engagements */}
          <div className="lg:col-span-8 space-y-10 sm:space-y-12">
            {visibleOrgGroups.map((group) => {
              const { organization, items, roleProgression } = group;
              const isCollapsed = Boolean(collapsedOrgs[organization.id]);

              return (
                <div
                  key={organization.id}
                  id={`org-${organization.id}`}
                  data-org-chapter={organization.id}
                  ref={(el) => {
                    orgRefs.current[organization.id] = el;
                  }}
                  className="scroll-mt-24 sm:scroll-mt-28"
                >
                  {/* Organization Masthead Dossier Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="skeuo-card rounded-2xl relative overflow-hidden z-10"
                  >
                    {/* Crisp Signature Brand Hairline Rail (Top) */}
                    <div
                      aria-hidden="true"
                      className="h-1 w-full"
                      style={{
                        background: `linear-gradient(90deg, ${organization.brandColor} 0%, ${organization.brandColor}CC 55%, transparent 100%)`,
                      }}
                    />

                    {/* Subtle Halftone Corner Accent */}
                    <div
                      aria-hidden="true"
                      className="hidden sm:block absolute top-0 right-0 w-36 h-24 halftone-dots-warm opacity-45 pointer-events-none [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_75%)]"
                    />

                    <div className="p-5 sm:p-6 space-y-4 relative">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        {/* Left: Crisp Logo Enamel Plate + Organization Identity */}
                        <div className="flex items-stretch gap-3.5 sm:gap-4 min-w-0 flex-1">
                          <OrgLogoPlate
                            organization={organization}
                            size="lg"
                            className="self-stretch aspect-square h-auto min-h-[48px] sm:min-h-[56px] min-w-[48px] sm:min-w-[56px]"
                          />

                          <div className="min-w-0 flex flex-col justify-center space-y-1">
                            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline gap-x-2.5 gap-y-0.5">
                              <h3 className="text-xl sm:text-2xl font-extrabold font-display text-[#18181B] tracking-tight leading-none">
                                {organization.name}
                              </h3>
                              {(organization.employmentType ||
                                organization.location) && (
                                <div className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-mono text-[#71717A]">
                                  {organization.employmentType && (
                                    <span className="whitespace-nowrap">
                                      {organization.employmentType}
                                    </span>
                                  )}
                                  {organization.employmentType &&
                                    organization.location && (
                                      <span
                                        aria-hidden="true"
                                        className="text-[#A1A1AA]"
                                      >
                                        ·
                                      </span>
                                    )}
                                  {organization.location && (
                                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                      <MapPin className="w-3 h-3 shrink-0" />
                                      <span>{organization.location}</span>
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {organization.division && (
                              <div className="text-xs font-medium text-[#3F3F46] font-sans">
                                {organization.division}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right: Tenure Readout & Chapter Fold Control */}
                        <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#E7E1D6] shrink-0">
                          <div className="text-left sm:text-right">
                            <div className="text-xs sm:text-sm font-mono font-bold text-[#18181B] tabular-nums whitespace-nowrap">
                              {organization.tenure}
                            </div>
                            <div className="text-[11px] font-mono text-[#71717A] tabular-nums whitespace-nowrap">
                              {roleProgression.length}{" "}
                              {roleProgression.length === 1 ? "Role" : "Roles"} ·{" "}
                              {items.length}{" "}
                              {items.length === 1
                                ? "Engagement"
                                : "Engagements"}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleOrgCollapsed(organization.id)}
                            aria-expanded={!isCollapsed}
                            aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${organization.name} engagements`}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl skeuo-btn-ivory text-[11px] font-mono font-bold text-[#3F3F46] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>{isCollapsed ? "Expand" : "Hide"}</span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#52525B] transition-transform duration-200 ${
                                isCollapsed ? "" : "rotate-180"
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Career Growth Trajectory Strip (inside the Company Masthead) */}
                      {roleProgression.length > 0 && (
                        <div className="pt-3.5 border-t border-[#E8E2D7] flex flex-col sm:flex-row sm:items-center gap-x-2.5 gap-y-1.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#71717A] shrink-0">
                            <Layers className="w-3.5 h-3.5 text-[#FF5E4F]" />
                            <span>Progression</span>
                          </span>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            {roleProgression.map((roleLabel, rIdx) => {
                              const isLatest =
                                rIdx === roleProgression.length - 1;
                              return (
                                <React.Fragment key={roleLabel}>
                                  {rIdx > 0 && (
                                    <ArrowRight
                                      aria-hidden="true"
                                      className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0"
                                    />
                                  )}
                                  <span
                                    className={`font-sans ${
                                      isLatest
                                        ? "font-bold text-[#18181B]"
                                        : "font-medium text-[#52525B]"
                                    }`}
                                  >
                                    {roleLabel}
                                  </span>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>

                  {/* Nested Engagements Branch under this Organization */}
                  <AnimatePresence initial={false}>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{
                          duration: 0.28,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <div className="relative pl-8 sm:pl-9 lg:pl-10 space-y-6 sm:space-y-8 pt-6 sm:pt-7 pb-2">
                          {/* Continuous Organization Branch Spine emerging directly from Masthead base */}
                          <div
                            aria-hidden="true"
                            className="absolute left-3.5 sm:left-4 lg:left-4 top-0 bottom-6 w-0.5 rounded-full"
                            style={{
                              background: `linear-gradient(180deg, ${organization.brandColor} 0%, #D9D2C5 22%, #D9D2C5 100%)`,
                            }}
                          />

                          {items.map((item, idx) => {
                            const isActive = item.id === activeId;
                            const isMobileExpanded =
                              expandedCardId === item.id;
                            const theme = getExperienceTheme(item.accentColor);
                            const linkedNodes = item.skillIds
                              .map((id) => TECH_NODES.find((n) => n.id === id))
                              .filter(
                                (n): n is NonNullable<typeof n> => Boolean(n),
                              );

                            return (
                              <motion.article
                                key={item.id}
                                id={`exp-${item.id}`}
                                data-timeline-id={item.id}
                                data-org-id={organization.id}
                                ref={(el) => {
                                  cardRefs.current[item.id] = el;
                                }}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.12 }}
                                whileHover={{ y: -3 }}
                                transition={{
                                  duration: 0.32,
                                  delay: idx * 0.04,
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                className={`scroll-mt-28 sm:scroll-mt-28 relative p-5 sm:p-7 rounded-2xl paper-cutout ${theme.cardSurface} transition-all duration-300 space-y-4 sm:space-y-5 ${
                                  isActive ? theme.activeRing : ""
                                }`}
                              >
                                {/* Decorative Translucent Masking Washi Tape Corner Strip */}
                                <span
                                  aria-hidden="true"
                                  className={`hidden sm:block absolute -top-2.5 right-10 w-16 h-4 rounded-[2px] rotate-2 pointer-events-none ${theme.tapeClass}`}
                                />

                                {/* Branch Connector Station Pin (visible on mobile & desktop!) */}
                                <div
                                  aria-hidden="true"
                                  className={`flex absolute -left-[24px] sm:-left-[27px] lg:-left-[31px] top-7 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 border-white items-center justify-center transition-all ${
                                    isActive
                                      ? `${theme.marker} scale-110`
                                      : "bg-[#FAF8F3] border-[#A1A1AA]"
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                </div>

                                {/* Horizontal Hairline Branch Tick from Spine to Card */}
                                <div
                                  aria-hidden="true"
                                  className="hidden sm:block absolute -left-[19px] top-[35px] w-[18px] h-px bg-[#D4CCC0]"
                                />

                                {/* Engagement Card Header — cleanly scoped inside parent company */}
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4 border-b border-black/10 pb-4">
                                  <div className="space-y-1.5 min-w-0">
                                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#52525B]">
                                      <span
                                        className={`${theme.titleText} font-bold`}
                                      >
                                        {item.role}
                                      </span>
                                      {item.businessUnit && (
                                        <>
                                          <span
                                            aria-hidden="true"
                                            className="hidden sm:inline text-[#A1A1AA]"
                                          >
                                            ·
                                          </span>
                                          <span>{item.businessUnit}</span>
                                        </>
                                      )}
                                    </div>

                                    <h4 className="text-xl sm:text-2xl font-bold font-display text-[#18181B] tracking-tight leading-snug">
                                      {item.projectName}
                                    </h4>
                                  </div>

                                  <div
                                    className={`self-start inline-flex items-center gap-1.5 text-xs font-mono font-bold whitespace-nowrap shrink-0 tabular-nums pt-0.5 ${theme.dateText}`}
                                  >
                                    <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                    <span>{item.period}</span>
                                  </div>
                                </div>

                                {/* Concise Summary */}
                                <p className="text-sm text-[#27272A] leading-relaxed font-sans font-medium">
                                  {item.summary}
                                </p>

                                {/* Mobile Toggle for Detailed Contributions — Clean label without numbers */}
                                <div className="sm:hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCardId(
                                        isMobileExpanded ? "" : item.id,
                                      )
                                    }
                                    aria-expanded={isMobileExpanded}
                                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl skeuo-btn-ivory text-xs font-mono font-bold text-[#18181B] flex items-center justify-between cursor-pointer"
                                  >
                                    <span>
                                      {isMobileExpanded
                                        ? "Hide Delivery Highlights"
                                        : "View Delivery Highlights"}
                                    </span>
                                    <ChevronDown
                                      className={`w-4 h-4 ${theme.bulletText} transition-transform duration-200 ${
                                        isMobileExpanded ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                </div>

                                {/* Desktop Contribution Layers (Always visible sm+) */}
                                <div className="hidden sm:grid sm:grid-cols-1 gap-3">
                                  {item.keyContributions.map(
                                    (contrib, cIdx) => (
                                      <motion.div
                                        key={cIdx}
                                        whileHover={{ x: 3 }}
                                        transition={{
                                          type: "spring",
                                          stiffness: 420,
                                          damping: 28,
                                        }}
                                        className={`p-4 rounded-xl ${theme.well} space-y-2`}
                                      >
                                        <h5
                                          className={`text-xs font-mono ${theme.titleText} font-bold tracking-wide`}
                                        >
                                          {contrib.area}
                                        </h5>
                                        <ul className="space-y-1.5">
                                          {contrib.points.map((pt, pIdx) => (
                                            <li
                                              key={pIdx}
                                              className="text-xs sm:text-sm text-[#27272A] flex items-start gap-2.5 leading-relaxed font-sans"
                                            >
                                              <span
                                                aria-hidden="true"
                                                className={`${theme.bulletText} font-mono mt-0.5 shrink-0 font-bold`}
                                              >
                                                ▸
                                              </span>
                                              <span>{pt}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </motion.div>
                                    ),
                                  )}
                                </div>

                                {/* Mobile Collapsible Contribution Layers */}
                                <AnimatePresence initial={false}>
                                  {isMobileExpanded && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{ duration: 0.22 }}
                                      className="sm:hidden overflow-hidden space-y-2.5"
                                    >
                                      {item.keyContributions.map(
                                        (contrib, cIdx) => (
                                          <div
                                            key={cIdx}
                                            className={`p-3.5 rounded-xl ${theme.well} space-y-1.5`}
                                          >
                                            <h5
                                              className={`text-xs font-mono ${theme.titleText} font-bold tracking-wide`}
                                            >
                                              {contrib.area}
                                            </h5>
                                            <ul className="space-y-1.5">
                                              {contrib.points.map(
                                                (pt, pIdx) => (
                                                  <li
                                                    key={pIdx}
                                                    className="text-xs text-[#27272A] flex items-start gap-2 leading-relaxed font-sans"
                                                  >
                                                    <span
                                                      aria-hidden="true"
                                                      className={`${theme.bulletText} font-mono mt-0.5 shrink-0 font-bold`}
                                                    >
                                                      ▸
                                                    </span>
                                                    <span>{pt}</span>
                                                  </li>
                                                ),
                                              )}
                                            </ul>
                                          </div>
                                        ),
                                      )}
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {/* Shared Skills Chips */}
                                <div className="pt-4 border-t border-black/10 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#52525B]">
                                    <span className="font-bold text-[#18181B]">
                                      Technologies &amp; Concepts
                                    </span>
                                    <span className="hidden sm:inline">
                                      Click any skill to inspect in Skills map
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-2">
                                    {linkedNodes.map((node) => (
                                      <SkillChip
                                        key={node.id}
                                        node={node}
                                        onSelect={onSelectSkill}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </motion.article>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
