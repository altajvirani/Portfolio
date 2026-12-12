import React, { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { Briefcase, Calendar, ChevronDown, ExternalLink, MapPin } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { WORK_EXPERIENCE, ORGANIZATION_PROFILES } from "../data/portfolioData.ts";
import { TECH_NODES } from "../data/skillsData.tsx";
import { WorkProject } from "../types.ts";
import { HoverPopup } from "./HoverPopup.tsx";
import { SkillChip } from "./SkillChip.tsx";
import { InteractiveEmphasis, MagneticTitle } from "./InteractiveText.tsx";
import {
  cancelPageSmoothScroll,
  computeActiveExperienceId,
  computeScrollEdgeFades,
  computeTargetScrollTop,
  formatWebsiteDisplayHost,
  getRandomTabColorPalette,
  getTabContrastColors,
  groupExperienceByOrganization,
  measureStickyClearance,
  sanitizeOrganizationWebsiteUrl,
  toggleExperienceItemId,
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
        topRail: "from-[#10B981] to-[#059669]",
        tapeClass: "washi-tape-mint",
        dateText: "text-[#065F46]",
        well: "bg-white/88 border border-[#A7F3D0]/80 shadow-[inset_0_1px_2px_rgba(5,150,105,0.06),0_2px_6px_rgba(5,150,105,0.05)]",
        titleText: "text-[#047857]",
        bulletText: "text-[#059669]",
        marker: "bg-[#059669] shadow-[0_0_0_2px_#059669]",
        pinCore: "bg-gradient-to-br from-[#34D399] to-[#059669]",
        pinHalo: "ring-[#10B981]/28 border-[#059669]/70",
        bridgeActive: "bg-[#059669]/65",
        dot: "bg-[#059669]",
      };
    case "sky":
      return {
        cardSurface:
          "paper-lined-amber border-[#FDE68A] shadow-[0_8px_22px_-8px_rgba(217,119,6,0.16)]",
        activeRing:
          "border-[#D97706]/70 ring-2 ring-[#F59E0B]/25 shadow-[0_14px_30px_-8px_rgba(217,119,6,0.24)]",
        topRail: "from-[#F59E0B] to-[#D97706]",
        tapeClass: "washi-tape-amber",
        dateText: "text-[#92400E]",
        well: "bg-white/90 border border-[#FDE68A] shadow-[inset_0_1px_2px_rgba(180,83,9,0.06),0_2px_6px_rgba(180,83,9,0.05)]",
        titleText: "text-[#B45309]",
        bulletText: "text-[#D97706]",
        marker: "bg-[#D97706] shadow-[0_0_0_2px_#D97706]",
        pinCore: "bg-gradient-to-br from-[#FBBF24] to-[#D97706]",
        pinHalo: "ring-[#F59E0B]/28 border-[#D97706]/70",
        bridgeActive: "bg-[#D97706]/65",
        dot: "bg-[#D97706]",
      };
    case "purple":
      return {
        cardSurface:
          "paper-grid-violet border-[#DDD6FE] shadow-[0_8px_22px_-8px_rgba(124,58,237,0.16)]",
        activeRing:
          "border-[#7C3AED]/70 ring-2 ring-[#8B5CF6]/25 shadow-[0_14px_30px_-8px_rgba(124,58,237,0.24)]",
        topRail: "from-[#8B5CF6] to-[#6D28D9]",
        tapeClass: "washi-tape-blue",
        dateText: "text-[#5B21B6]",
        well: "bg-white/88 border border-[#DDD6FE]/85 shadow-[inset_0_1px_2px_rgba(124,58,237,0.06),0_2px_6px_rgba(124,58,237,0.05)]",
        titleText: "text-[#6D28D9]",
        bulletText: "text-[#7C3AED]",
        marker: "bg-[#7C3AED] shadow-[0_0_0_2px_#7C3AED]",
        pinCore: "bg-gradient-to-br from-[#A78BFA] to-[#6D28D9]",
        pinHalo: "ring-[#8B5CF6]/28 border-[#7C3AED]/70",
        bridgeActive: "bg-[#7C3AED]/65",
        dot: "bg-[#7C3AED]",
      };
    default:
      return {
        cardSurface:
          "paper-grid-cobalt border-[#BFDBFE] shadow-[0_8px_22px_-8px_rgba(37,99,235,0.16)]",
        activeRing:
          "border-[#2563EB]/75 ring-2 ring-[#3B82F6]/25 shadow-[0_14px_30px_-8px_rgba(37,99,235,0.24)]",
        topRail: "from-[#3B82F6] to-[#2563EB]",
        tapeClass: "washi-tape-blue",
        dateText: "text-[#1E40AF]",
        well: "bg-white/88 border border-[#BFDBFE]/85 shadow-[inset_0_1px_2px_rgba(37,99,235,0.06),0_2px_6px_rgba(37,99,235,0.05)]",
        titleText: "text-[#1D4ED8]",
        bulletText: "text-[#2563EB]",
        marker: "bg-[#2563EB] shadow-[0_0_0_2px_#2563EB]",
        pinCore: "bg-gradient-to-br from-[#60A5FA] to-[#2563EB]",
        pinHalo: "ring-[#3B82F6]/28 border-[#2563EB]/75",
        bridgeActive: "bg-[#2563EB]/65",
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

  const containerClasses = {
    sm: "w-8 h-8 p-1 rounded-lg",
    md: "w-10 h-10 p-1.5 rounded-xl",
    lg: "w-12 h-12 p-1.5 rounded-xl",
  }[size];

  const fallbackTextClasses = {
    sm: "text-[10px]",
    md: "text-[11px]",
    lg: "text-xs",
  }[size];

  const initials = organization.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  return (
    <div
      className={`aspect-square bg-white border border-[#E2DAD0] shadow-[0_2px_6px_rgba(24,24,27,0.06),inset_0_1px_0_#FFFFFF] inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${containerClasses} ${className}`}
    >
      {organization.logoUrl && !imgFailed ? (
        <img
          src={organization.logoUrl}
          alt={`${organization.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain object-center block"
        />
      ) : (
        <span
          className={`font-display font-extrabold tracking-tight leading-none truncate max-w-full ${fallbackTextClasses}`}
          style={{ color: organization.brandColor }}
        >
          {initials}
        </span>
      )}
    </div>
  );
};

interface OrgIdentityHeaderProps {
  organization: GroupOrganizationMeta;
  logoSize: "md" | "lg";
  nameClassName: string;
  metaClassName: string;
  metaRowClassName?: string;
  divisionClassName: string;
  wrapperClassName?: string;
}

const OrgIdentityHeader: React.FC<OrgIdentityHeaderProps> = ({
  organization,
  logoSize,
  nameClassName,
  metaClassName,
  metaRowClassName = "flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline gap-x-2.5 gap-y-0.5",
  divisionClassName,
  wrapperClassName = "min-w-0 flex flex-col justify-center space-y-0.5",
}) => {
  const websiteHref = sanitizeOrganizationWebsiteUrl(organization.websiteUrl);
  const websiteHost = websiteHref ? formatWebsiteDisplayHost(websiteHref) : null;

  const websiteTooltip =
    websiteHref && websiteHost ? (
      <div className="space-y-1 text-xs font-mono">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5DFD5] pb-1">
          <span className="font-bold text-[#18181B] truncate">
            {organization.name}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#2563EB] shrink-0">
            <span>{websiteHost}</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </span>
        </div>
        <p className="text-[11px] text-[#52525B] font-sans leading-snug">
          Open {organization.name}&apos;s official website in a new tab.
        </p>
      </div>
    ) : null;

  const logoElement = (
    <OrgLogoPlate organization={organization} size={logoSize} />
  );
  const nameHeading = <h3 className={nameClassName}>{organization.name}</h3>;

  return (
    <div className="flex items-center gap-3 min-w-0 flex-1">
      {websiteHref && websiteTooltip ? (
        <HoverPopup content={websiteTooltip} align="left" className="shrink-0">
          <a
            href={websiteHref}
            target="_blank"
            rel="noopener noreferrer"
            data-org-website-link="logo"
            aria-label={`Visit ${organization.name} official website`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-xl cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40"
          >
            {logoElement}
          </a>
        </HoverPopup>
      ) : (
        logoElement
      )}

      <div className={wrapperClassName}>
        <div className={metaRowClassName}>
          {nameHeading}

          {(organization.employmentType || organization.location) && (
            <div className={metaClassName}>
              {organization.employmentType && (
                <span className="whitespace-nowrap">
                  {organization.employmentType}
                </span>
              )}
              {organization.employmentType && organization.location && (
                <span aria-hidden="true" className="text-[#A1A1AA]">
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
          <div className={divisionClassName}>{organization.division}</div>
        )}
      </div>
    </div>
  );
};

function shouldIgnoreCardSurfaceClick(
  event: React.MouseEvent<HTMLElement>,
): boolean {
  if (typeof window !== "undefined") {
    const selected = window.getSelection()?.toString().trim();
    if (selected) return true;
  }
  const target = event.target as HTMLElement | null;
  return Boolean(
    target?.closest(
      'button, a, input, textarea, select, [role="button"], [role="link"], [role="tooltip"], [data-linked-skill-chip], [data-org-website-link], [data-org-toggle], [data-org-collapsed-preview]',
    ),
  );
}

export const Experience: React.FC<ExperienceProps> = ({ onSelectSkill }) => {
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const orgRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const desktopDirContainerRef = useRef<HTMLDivElement>(null);
  const desktopDirItemRefs = useRef<Record<string, HTMLButtonElement | null>>(
    {},
  );
  const hasMountedDesktopDirRef = useRef(false);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);
  const scrollRunTimerRef = useRef<number | null>(null);
  const scrollSettleTimerRef = useRef<number | null>(null);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const expandedIdsRef = useRef<Record<string, boolean>>(expandedIds);
  expandedIdsRef.current = expandedIds;
  const [activeId, setActiveId] = useState<string | null>(
    WORK_EXPERIENCE[0]?.id ?? null,
  );
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("all");
  const [collapsedOrgs, setCollapsedOrgs] = useState<Record<string, boolean>>(
    {},
  );
  const [mobileTrackFades, setMobileTrackFades] = useState({
    showLeft: false,
    showRight: false,
  });
  const [desktopDirFades, setDesktopDirFades] = useState({
    showTop: false,
    showBottom: false,
  });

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

  // Single-entry layout mode when only 1 experience milestone is visible overall
  const isSingleEntryTotal = visibleItems.length === 1;

  const activeOrgGroup = useMemo(() => {
    if (activeId) {
      const matched = visibleOrgGroups.find((g) =>
        g.items.some((item) => item.id === activeId),
      );
      if (matched) return matched;
    }
    return (
      visibleOrgGroups.find((g) =>
        g.items.some((item) => Boolean(expandedIds[item.id])),
      ) || visibleOrgGroups[0]
    );
  }, [visibleOrgGroups, activeId, expandedIds]);

  // Keep activeId within currently filtered visibleItems (never auto-expand any card)
  useEffect(() => {
    if (!visibleItems.length) {
      setActiveId(null);
      return;
    }
    if (!activeId || !visibleItems.some((item) => item.id === activeId)) {
      setActiveId(visibleItems[0].id);
    }
  }, [visibleItems, activeId]);

  // Scroll-spy: continuously activate the relevant sub-nav tab for the milestone in view
  useEffect(() => {
    const updateActiveFromScroll = () => {
      if (isProgrammaticScrollRef.current) return;
      const anchorTop = measureStickyClearance({
        includeMobileExpSticky: true,
        extraPadding: 44,
      });
      const metrics: { id: string; top: number; bottom: number }[] = [];
      for (const item of visibleItems) {
        const el =
          cardRefs.current[item.id] ||
          document.getElementById(`exp-${item.id}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) continue;
        metrics.push({ id: item.id, top: rect.top, bottom: rect.bottom });
      }
      if (!metrics.length) return;
      const nextId = computeActiveExperienceId(metrics, anchorTop);
      if (nextId && nextId !== activeIdRef.current) {
        setActiveId(nextId);
      }
    };

    updateActiveFromScroll();
    window.addEventListener("scroll", updateActiveFromScroll, {
      passive: true,
    });
    window.addEventListener("resize", updateActiveFromScroll, {
      passive: true,
    });
    return () => {
      window.removeEventListener("scroll", updateActiveFromScroll);
      window.removeEventListener("resize", updateActiveFromScroll);
    };
  }, [visibleItems, collapsedOrgs, expandedIds]);

  // Generate random non-repeating colors for timeline tabs on mount
  const tabThemes = useMemo(() => {
    const palette = getRandomTabColorPalette(WORK_EXPERIENCE.length);
    const map: Record<string, TabColorTheme> = {};
    WORK_EXPERIENCE.forEach((item, idx) => {
      map[item.id] = palette[idx % palette.length];
    });
    return map;
  }, []);

  // Dynamically measure mobile horizontal marquee edges for progressive Gaussian blur fades
  const updateMobileTrackFades = useCallback(() => {
    const el = mobileTrackRef.current;
    if (!el) return;
    const next = computeScrollEdgeFades(
      el.scrollLeft,
      el.clientWidth,
      el.scrollWidth,
    );
    setMobileTrackFades((prev) =>
      prev.showLeft === next.showLeft && prev.showRight === next.showRight
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    const el = mobileTrackRef.current;
    if (!el) return;
    updateMobileTrackFades();
    el.addEventListener("scroll", updateMobileTrackFades, { passive: true });
    window.addEventListener("resize", updateMobileTrackFades, {
      passive: true,
    });
    const rafId = requestAnimationFrame(updateMobileTrackFades);
    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateMobileTrackFades);
      window.removeEventListener("resize", updateMobileTrackFades);
    };
  }, [visibleItems, updateMobileTrackFades]);

  const updateDesktopDirFades = useCallback(() => {
    const el = desktopDirContainerRef.current;
    if (!el) return;
    const next = computeScrollEdgeFades(
      el.scrollTop,
      el.clientHeight,
      el.scrollHeight,
    );
    setDesktopDirFades((prev) =>
      prev.showTop === next.showLeft && prev.showBottom === next.showRight
        ? prev
        : { showTop: next.showLeft, showBottom: next.showRight },
    );
  }, []);

  useEffect(() => {
    const el = desktopDirContainerRef.current;
    if (!el) return;
    updateDesktopDirFades();
    el.addEventListener("scroll", updateDesktopDirFades, { passive: true });
    window.addEventListener("resize", updateDesktopDirFades, { passive: true });
    const rafId = requestAnimationFrame(updateDesktopDirFades);
    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateDesktopDirFades);
      window.removeEventListener("resize", updateDesktopDirFades);
    };
  }, [visibleItems, updateDesktopDirFades]);

  // Keep active desktop directory item scrolled into view inside the directory box only (never scrolls window)
  useEffect(() => {
    if (!activeId) return;
    const container = desktopDirContainerRef.current;
    const activeDirItem = desktopDirItemRefs.current[activeId];
    if (!container || !activeDirItem) return;
    if (!hasMountedDesktopDirRef.current) {
      hasMountedDesktopDirRef.current = true;
      return;
    }
    if (container.scrollHeight <= container.clientHeight + 1) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeDirItem.getBoundingClientRect();
    const pad = 12;

    if (itemRect.top < containerRect.top + pad) {
      const delta = itemRect.top - (containerRect.top + pad);
      container.scrollTo({
        top: Math.max(0, container.scrollTop + delta),
        behavior: "smooth",
      });
    } else if (itemRect.bottom > containerRect.bottom - pad) {
      const delta = itemRect.bottom - (containerRect.bottom - pad);
      container.scrollTo({
        top: Math.max(0, container.scrollTop + delta),
        behavior: "smooth",
      });
    }
  }, [activeId]);

  // Center the active tab inside the mobile horizontal track
  useEffect(() => {
    if (!activeId) return;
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

  const scrollToElementCleanly = useCallback((target: HTMLElement) => {
    cancelPageSmoothScroll();
    const clearOffset = measureStickyClearance({
      includeMobileExpSticky: true,
      extraPadding: 14,
    });
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    const targetTop = computeTargetScrollTop(
      target.getBoundingClientRect().top,
      window.scrollY || window.pageYOffset || 0,
      clearOffset,
      maxScroll,
    );
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  }, []);

  const scrollToOrganization = useCallback(
    (orgId: string) => {
      const wasCollapsed = Boolean(collapsedOrgs[orgId]);
      if (wasCollapsed) {
        setCollapsedOrgs((prev) => ({ ...prev, [orgId]: false }));
      }
      const runOrgScroll = () => {
        const target =
          document.getElementById(`org-${orgId}`) || orgRefs.current[orgId];
        if (target) {
          scrollToElementCleanly(target);
        }
      };
      if (wasCollapsed) {
        window.setTimeout(runOrgScroll, 140);
      } else {
        runOrgScroll();
      }
    },
    [collapsedOrgs, scrollToElementCleanly],
  );

  const toggleMilestone = useCallback(
    (
      id: string,
      orgId?: string,
      options?: {
        scrollOnExpand?: boolean;
        forceExpand?: boolean;
        fromSubNav?: boolean;
      },
    ) => {
      const isCurrentlyExpanded = Boolean(expandedIdsRef.current[id]);
      const isCurrentlyActive = activeIdRef.current === id;
      const wasCollapsed = Boolean(orgId && collapsedOrgs[orgId]);

      // Always activate the relevant tab in the sub-nav immediately
      setActiveId(id);

      // Un-collapse the parent company chapter first if it was collapsed
      if (orgId && wasCollapsed) {
        setCollapsedOrgs((prev) => ({ ...prev, [orgId]: false }));
      }

      // If clicking an off-screen already-expanded tab in the sub-nav, jump to it first without collapsing
      const shouldForceExpand =
        Boolean(options?.forceExpand) ||
        wasCollapsed ||
        (Boolean(options?.fromSubNav) &&
          isCurrentlyExpanded &&
          !isCurrentlyActive);

      const willExpand = shouldForceExpand || !isCurrentlyExpanded;

      setExpandedIds((prev) =>
        toggleExperienceItemId(prev, id, shouldForceExpand),
      );

      if (!willExpand || !options?.scrollOnExpand) {
        return;
      }

      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      if (scrollRunTimerRef.current) clearTimeout(scrollRunTimerRef.current);
      if (scrollSettleTimerRef.current) clearTimeout(scrollSettleTimerRef.current);

      isProgrammaticScrollRef.current = true;
      scrollTimeoutRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 950);

      const getMilestoneTarget = () =>
        document.getElementById(`exp-${id}`) ||
        cardRefs.current[id] ||
        (document.querySelector(
          `[data-timeline-id="${id}"]`,
        ) as HTMLElement | null);

      const runScroll = () => {
        const target = getMilestoneTarget();
        if (!target) return;
        scrollToElementCleanly(target);
      };

      const settleAfterAccordion = () => {
        const target = getMilestoneTarget();
        if (!target) return;
        const settledOffset = measureStickyClearance({
          includeMobileExpSticky: true,
          extraPadding: 14,
        });
        const delta = target.getBoundingClientRect().top - settledOffset;
        if (Math.abs(delta) > 3) {
          const maxScroll = Math.max(
            0,
            document.documentElement.scrollHeight - window.innerHeight,
          );
          const nextTop = Math.max(
            0,
            Math.min(
              maxScroll,
              (window.scrollY || window.pageYOffset || 0) + delta,
            ),
          );
          window.scrollTo({ top: nextTop, behavior: "smooth" });
        }
      };

      scrollRunTimerRef.current = window.setTimeout(
        runScroll,
        wasCollapsed ? 140 : 32,
      );
      scrollSettleTimerRef.current = window.setTimeout(
        settleAfterAccordion,
        wasCollapsed ? 380 : 270,
      );
    },
    [collapsedOrgs, scrollToElementCleanly],
  );

  const toggleMilestoneRef = useRef(toggleMilestone);
  toggleMilestoneRef.current = toggleMilestone;

  const handleEngagementCardClick = useCallback(
    (e: React.MouseEvent<HTMLElement>, itemId: string, orgId: string) => {
      if (shouldIgnoreCardSurfaceClick(e)) return;
      toggleMilestone(itemId, orgId, { scrollOnExpand: false });
    },
    [toggleMilestone],
  );

  const handleOrganizationCardClick = useCallback(
    (e: React.MouseEvent<HTMLElement>, orgId: string) => {
      if (shouldIgnoreCardSurfaceClick(e)) return;
      toggleOrgCollapsed(orgId);
    },
    [],
  );

  useEffect(() => {
    const onFocusMilestone = (event: Event) => {
      const detail = (
        event as CustomEvent<{ id?: string; orgId?: string }>
      ).detail;
      if (detail?.id) {
        toggleMilestoneRef.current(detail.id, detail.orgId, {
          scrollOnExpand: true,
          forceExpand: true,
        });
      }
    };
    window.addEventListener("portfolio-focus-milestone", onFocusMilestone);
    return () => {
      window.removeEventListener("portfolio-focus-milestone", onFocusMilestone);
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      if (scrollRunTimerRef.current) clearTimeout(scrollRunTimerRef.current);
      if (scrollSettleTimerRef.current) clearTimeout(scrollSettleTimerRef.current);
    };
  }, []);

  // Shared Engagement Card Renderer (supports both nested multi-entry & unified single-entry modes)
  const renderEngagementCard = (
    item: WorkProject,
    organization: GroupOrganizationMeta,
    idx: number,
    options: {
      isUnifiedSingleOrg: boolean;
    },
  ) => {
    const isExpanded = Boolean(expandedIds[item.id]);
    const theme = getExperienceTheme(item.accentColor);
    const linkedNodes = item.skillIds
      .map((id) => TECH_NODES.find((n) => n.id === id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));

    return (
      <motion.article
        key={item.id}
        id={`exp-${item.id}`}
        data-timeline-id={item.id}
        data-org-id={organization.id}
        data-expanded={isExpanded ? "true" : "false"}
        data-unified-single={options.isUnifiedSingleOrg ? "true" : "false"}
        ref={(el) => {
          cardRefs.current[item.id] = el;
        }}
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        whileHover={{ y: -3 }}
        transition={{
          duration: 0.32,
          delay: Math.min(idx, 4) * 0.04,
          ease: [0.16, 1, 0.3, 1],
        }}
        onClick={(e) => handleEngagementCardClick(e, item.id, organization.id)}
        className={`scroll-mt-36 lg:scroll-mt-24 flex-1 min-w-0 relative rounded-2xl paper-cutout ${theme.cardSurface} transition-all duration-300 cursor-pointer ${
          isExpanded ? theme.activeRing : ""
        }`}
      >
        {/* Top Accent Foil Rail: signature mobile timeline strip & unified masthead bar */}
        <div
          aria-hidden="true"
          className={`h-1.5 w-full rounded-t-[13px] ${
            options.isUnifiedSingleOrg
              ? ""
              : `sm:hidden bg-gradient-to-r ${theme.topRail}`
          }`}
          style={
            options.isUnifiedSingleOrg
              ? {
                  background: `linear-gradient(90deg, ${organization.brandColor} 0%, ${organization.brandColor}CC 55%, transparent 100%)`,
                }
              : undefined
          }
        />

        {/* Decorative Translucent Masking Washi Tape Corner Strip (Desktop) */}
        <span
          aria-hidden="true"
          className={`hidden sm:block absolute -top-2 right-10 w-16 h-3.5 rounded-[2px] rotate-2 pointer-events-none ${theme.tapeClass}`}
        />

        {/* Integrated Organization Identity Header when an organization has a single entry */}
        {options.isUnifiedSingleOrg && (
          <div className="px-5 sm:px-7 py-4 bg-white/80 border-b border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <OrgIdentityHeader
              organization={organization}
              logoSize="md"
              nameClassName="text-base sm:text-lg font-extrabold font-display text-[#18181B] tracking-tight leading-snug"
              metaClassName="inline-flex flex-wrap items-center gap-x-1.5 text-[11px] font-mono text-[#71717A]"
              metaRowClassName="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
              divisionClassName="text-xs font-medium text-[#52525B] font-sans truncate"
              wrapperClassName="min-w-0 flex flex-col justify-center"
            />

            <div
              className={`self-start sm:self-center inline-flex items-center gap-1.5 text-xs font-mono font-bold whitespace-nowrap shrink-0 tabular-nums ${theme.dateText}`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>{item.period}</span>
            </div>
          </div>
        )}

        <div className="p-5 sm:p-7 space-y-4 sm:space-y-5">
          {/* Engagement Card Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4 border-b border-black/10 pb-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#52525B]">
                {/* Inline mobile enamel marker dot (replaces the cramped left vertical line on < sm) */}
                {!options.isUnifiedSingleOrg && (
                  <span
                    aria-hidden="true"
                    className={`sm:hidden w-2 h-2 rounded-full shrink-0 ${theme.dot}`}
                  />
                )}
                <span className={`${theme.titleText} font-bold`}>
                  {item.role}
                </span>
                {item.businessUnit && (
                  <>
                    <span
                      aria-hidden="true"
                      className="text-[#A1A1AA]"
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

            <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
              {!options.isUnifiedSingleOrg && (
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold whitespace-nowrap shrink-0 tabular-nums ${theme.dateText}`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>{item.period}</span>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMilestone(item.id, organization.id, {
                    scrollOnExpand: false,
                  });
                }}
                aria-expanded={isExpanded}
                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.projectName} details`}
                title={isExpanded ? "Collapse details" : "Expand details"}
                data-exp-card-toggle={item.id}
                className="w-8 h-8 rounded-xl skeuo-btn-ivory text-[#3F3F46] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <ChevronDown
                  className={`w-4 h-4 ${theme.bulletText} transition-transform duration-200 ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Concise Summary */}
          <p className="text-sm text-[#27272A] leading-relaxed font-sans font-medium">
            {item.summary}
          </p>

          {/* Unified Expandable Delivery Highlights & Skills (consistent across all screen sizes) */}
          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                key={`${item.id}-details`}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="space-y-4 sm:space-y-5 pt-1">
                  {/* Delivery Highlights */}
                  <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                    {item.keyContributions.map((contrib, cIdx) => (
                      <motion.div
                        key={cIdx}
                        whileHover={{ x: 3 }}
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 28,
                        }}
                        className={`p-3.5 sm:p-4 rounded-xl ${theme.well} space-y-1.5 sm:space-y-2`}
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
                              className="text-xs sm:text-sm text-[#27272A] flex items-start gap-2 sm:gap-2.5 leading-relaxed font-sans"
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
                    ))}
                  </div>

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
                          stopPropagation={true}
                          onSelect={onSelectSkill}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.article>
    );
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
            className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap no-scrollbar"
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
              All Organizations
            </button>
            {allOrgGroups.map((group) => {
              const isSelected = selectedOrgFilter === group.organization.id;
              return (
                <button
                  key={group.organization.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedOrgFilter(group.organization.id)}
                  className={`min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-mono font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-all cursor-pointer ${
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

        {/* Mobile Sticky Transit Bar (hidden when only 1 total entry exists) */}
        {!isSingleEntryTotal && visibleItems.length > 1 && (
          <div
            data-mobile-exp-sticky="true"
            className="lg:hidden sticky top-16 z-30 isolate -mx-4 px-4 py-2 bg-[#F7F4EE]/95 backdrop-blur-xl backdrop-saturate-150 border-y border-[#DCD5C9] shadow-[0_6px_16px_rgba(24,24,27,0.08)] flex items-center gap-2.5"
          >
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

            <div className="flex-1 min-w-0 relative overflow-hidden">
              {/* Subtle Narrow Progressive Feathered Gaussian Blur Vignettes */}
              <div
                aria-hidden="true"
                data-mobile-blur-left={mobileTrackFades.showLeft ? "true" : "false"}
                className={`absolute left-0 top-0 bottom-0 w-6 scroll-blur-left z-10 pointer-events-none transition-opacity duration-200 ${
                  mobileTrackFades.showLeft ? "opacity-100" : "opacity-0"
                }`}
              />
              <div
                aria-hidden="true"
                data-mobile-blur-right={mobileTrackFades.showRight ? "true" : "false"}
                className={`absolute right-0 top-0 bottom-0 w-6 scroll-blur-right z-10 pointer-events-none transition-opacity duration-200 ${
                  mobileTrackFades.showRight ? "opacity-100" : "opacity-0"
                }`}
              />

              <div
                ref={mobileTrackRef}
                data-mobile-exp-track="true"
                className="flex items-center gap-2 overflow-x-auto overflow-y-hidden horizontal-scroll-track no-scrollbar px-0.5"
              >
                {visibleItems.map((item) => {
                  const isActive = activeId === item.id;
                  const isExpanded = Boolean(expandedIds[item.id]);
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
                      data-expanded={isExpanded ? "true" : "false"}
                      aria-current={isActive ? "true" : undefined}
                      aria-expanded={isExpanded}
                      onClick={(e) => {
                        e.preventDefault();
                        toggleMilestone(item.id, item.organizationId, {
                          scrollOnExpand: true,
                          fromSubNav: true,
                        });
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
                      <span className="max-w-[124px] truncate">
                        {item.projectName}
                      </span>
                      <ChevronDown
                        className={`w-3 h-3 shrink-0 opacity-75 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SINGLE-ENTRY EDITORIAL LAYOUT (when only 1 experience entry exists overall: zero empty sidebar or collapsible void) */}
        {isSingleEntryTotal ? (
          <div className="max-w-4xl mx-auto">
            {visibleOrgGroups.map((group) => (
              <div
                key={group.organization.id}
                id={`org-${group.organization.id}`}
                data-org-chapter={group.organization.id}
                ref={(el) => {
                  orgRefs.current[group.organization.id] = el;
                }}
                className="scroll-mt-36 lg:scroll-mt-24"
              >
                {renderEngagementCard(group.items[0], group.organization, 0, {
                  isUnifiedSingleOrg: true,
                })}
              </div>
            ))}
          </div>
        ) : (
          /* MULTI-ENTRY CHRONOLOGICAL ORGANIZATION-SEGREGATED TIMELINE LAYOUT */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start relative z-0 isolate">
            {/* Desktop Left Column: Sticky Company-Grouped Route Index */}
            <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <div className="p-5 rounded-2xl paper-kraft space-y-4 relative">
                <div className="flex items-center justify-between border-b border-[#C9A673]/50 pb-3">
                  <span className="text-xs font-mono font-bold text-[#4A2E12] uppercase tracking-wider">
                    Career Directory
                  </span>
                </div>

                <div className="relative">
                  <div
                    aria-hidden="true"
                    style={
                      {
                        "--scroll-blur-rgb": "238, 224, 200",
                      } as React.CSSProperties
                    }
                    className={`pointer-events-none absolute top-0 left-0 right-0 h-7 scroll-blur-top z-20 transition-opacity duration-200 ${
                      desktopDirFades.showTop ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    style={
                      {
                        "--scroll-blur-rgb": "238, 224, 200",
                      } as React.CSSProperties
                    }
                    className={`pointer-events-none absolute bottom-0 left-0 right-0 h-8 scroll-blur-bottom z-20 transition-opacity duration-200 ${
                      desktopDirFades.showBottom ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  <div
                    ref={desktopDirContainerRef}
                    data-exp-directory-scroll="true"
                    className="space-y-5 max-h-[calc(100vh-13rem)] overflow-y-auto no-scrollbar pr-0.5"
                  >
                  {visibleOrgGroups.map((group) => {
                    const orgHasActive = group.items.some(
                      (i) => activeId === i.id || Boolean(expandedIds[i.id]),
                    );
                    const isSingleInOrg = group.items.length === 1;
                    return (
                      <div key={group.organization.id} className="space-y-3">
                        {/* Organization Header in Directory */}
                        <button
                          type="button"
                          onClick={() =>
                            isSingleInOrg
                              ? toggleMilestone(
                                  group.items[0].id,
                                  group.organization.id,
                                  { scrollOnExpand: true, fromSubNav: true },
                                )
                              : scrollToOrganization(group.organization.id)
                          }
                          className={`w-full text-left p-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2.5 ${
                            orgHasActive
                              ? "bg-white/95 border border-[#C9A673] shadow-xs"
                              : "bg-white/60 hover:bg-white/90 border border-[#C9A673]/50"
                          }`}
                        >
                          <OrgLogoPlate
                            organization={group.organization}
                            size="sm"
                          />
                          <div className="min-w-0 flex flex-col justify-center">
                            <div className="text-xs font-display font-extrabold text-[#18181B] truncate">
                              {group.organization.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#5C3A1B] tabular-nums truncate">
                              {group.organization.tenure}
                            </div>
                          </div>
                        </button>

                        {/* Indented Chronological Stops (mathematically centered groove + pins) */}
                        <div className="relative pl-6 space-y-2.5 ml-1">
                          {group.items.length > 1 && (
                            <div
                              aria-hidden="true"
                              className="absolute left-[11px] top-4 bottom-4 w-[2px] rounded-full transition-colors duration-300"
                              style={{
                                background: orgHasActive
                                  ? `linear-gradient(180deg, ${group.organization.brandColor} 0%, #2563EB 55%, #10B981 100%)`
                                  : "#D6B88C",
                              }}
                            />
                          )}

                          {group.items.map((item) => {
                            const isActive = activeId === item.id;
                            const isExpanded = Boolean(expandedIds[item.id]);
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
                                  className={`absolute -left-[18px] top-4 w-3 h-3 rounded-full border-2 pointer-events-none z-10 transition-all duration-150 ${
                                    isActive
                                      ? `${tabTheme.marker} border-white ring-2 ${tabTheme.ring} scale-110`
                                      : "bg-[#FAF8F3] border-[#A1A1AA]"
                                  }`}
                                />

                                <button
                                  ref={(el) => {
                                    desktopDirItemRefs.current[item.id] = el;
                                  }}
                                  type="button"
                                  data-desktop-exp-tab={item.id}
                                  data-active={isActive ? "true" : "false"}
                                  data-expanded={isExpanded ? "true" : "false"}
                                  aria-current={isActive ? "true" : undefined}
                                  aria-expanded={isExpanded}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    toggleMilestone(
                                      item.id,
                                      group.organization.id,
                                      {
                                        scrollOnExpand: true,
                                        fromSubNav: true,
                                      },
                                    );
                                  }}
                                  className={`w-full text-left p-3 rounded-xl transition-colors duration-150 cursor-pointer relative ${
                                    isActive
                                      ? `paper-cutout-sm bg-white text-[#18181B] ring-2 ${tabTheme.ring}`
                                      : "bg-white/65 hover:bg-white/95 border border-[#C9A673]/55 hover:border-[#C9A673] text-[#52525B] hover:text-[#18181B]"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                                    <span
                                      className={
                                        isActive
                                          ? `${tabTheme.text} font-bold`
                                          : "text-[#52525B] font-medium"
                                      }
                                    >
                                      {item.period}
                                    </span>
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                                        isActive
                                          ? tabTheme.text
                                          : "text-[#71717A]"
                                      } ${isExpanded ? "rotate-180" : ""}`}
                                    />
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
              </div>
            </aside>

            {/* Right Column: Organization-Segregated Dossier Chapters & Nested Engagements */}
            <div className="lg:col-span-8 space-y-10 sm:space-y-12">
              {visibleOrgGroups.map((group) => {
                const { organization, items } = group;
                const isSingleInOrg = items.length === 1;
                const isCollapsed =
                  !isSingleInOrg && Boolean(collapsedOrgs[organization.id]);

                // Organizations with a single engagement render as a unified cohesive card (never a lonely branch or empty collapsible space)
                if (isSingleInOrg) {
                  return (
                    <div
                      key={organization.id}
                      id={`org-${organization.id}`}
                      data-org-chapter={organization.id}
                      ref={(el) => {
                        orgRefs.current[organization.id] = el;
                      }}
                      className="scroll-mt-36 lg:scroll-mt-24"
                    >
                      {renderEngagementCard(items[0], organization, 0, {
                        isUnifiedSingleOrg: true,
                      })}
                    </div>
                  );
                }

                return (
                  <div
                    key={organization.id}
                    id={`org-${organization.id}`}
                    data-org-chapter={organization.id}
                    ref={(el) => {
                      orgRefs.current[organization.id] = el;
                    }}
                    className="scroll-mt-36 lg:scroll-mt-24"
                  >
                    {/* Organization Masthead Dossier Card */}
                    <motion.div
                      data-org-card={organization.id}
                      data-collapsed={isCollapsed ? "true" : "false"}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      onClick={(e) =>
                        handleOrganizationCardClick(e, organization.id)
                      }
                      className="skeuo-card rounded-2xl relative z-10 cursor-pointer"
                    >
                      <div className="overflow-hidden rounded-2xl relative">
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

                        <div className="p-4 sm:p-5 space-y-3 relative">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                            {/* Left: Compact Enamel Logo Plate + Organization Identity */}
                            <OrgIdentityHeader
                              organization={organization}
                              logoSize="lg"
                              nameClassName="text-lg sm:text-xl font-extrabold font-display text-[#18181B] tracking-tight leading-none"
                              metaClassName="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-mono text-[#71717A]"
                              divisionClassName="text-xs font-medium text-[#3F3F46] font-sans"
                            />

                            {/* Right: Tenure Readout & Compact Arrow-Only Fold Control */}
                            <div className="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-[#E7E1D6] shrink-0">
                              <div className="text-left sm:text-right">
                                <div className="text-xs sm:text-sm font-mono font-bold text-[#18181B] tabular-nums whitespace-nowrap">
                                  {organization.tenure}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleOrgCollapsed(organization.id);
                                }}
                                aria-expanded={!isCollapsed}
                                aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${organization.name} engagements`}
                                title={
                                  isCollapsed
                                    ? `Expand ${organization.name}`
                                    : `Collapse ${organization.name}`
                                }
                                data-org-toggle={organization.id}
                                className="w-9 h-9 rounded-xl skeuo-btn-ivory text-[#3F3F46] inline-flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <ChevronDown
                                  className={`w-4 h-4 text-[#52525B] transition-transform duration-200 ${
                                    isCollapsed ? "" : "rotate-180"
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          {/* Collapsed Chapter Preview Tray: ensures collapsing never leaves an empty dead zone */}
                          <AnimatePresence initial={false}>
                            {isCollapsed && (
                              <motion.div
                                key={`${organization.id}-collapsed-preview`}
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{
                                  duration: 0.2,
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                className="overflow-hidden"
                              >
                                <div
                                  data-org-collapsed-preview={organization.id}
                                  className="pt-3 border-t border-[#E8E2D7] space-y-2"
                                >
                                  {items.map((item) => {
                                    const itemTheme = getExperienceTheme(
                                      item.accentColor,
                                    );
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleMilestone(
                                            item.id,
                                            organization.id,
                                            {
                                              scrollOnExpand: true,
                                              forceExpand: true,
                                            },
                                          );
                                        }}
                                        className="w-full text-left px-3 py-2 rounded-xl bg-white/85 hover:bg-white border border-[#E2DAD0] hover:border-[#2563EB]/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 cursor-pointer group"
                                      >
                                        <span className="flex items-center gap-2 min-w-0">
                                          <span
                                            aria-hidden="true"
                                            className={`w-2 h-2 rounded-full shrink-0 ${itemTheme.dot}`}
                                          />
                                          <span className="text-xs font-display font-bold text-[#18181B] group-hover:text-[#2563EB] transition-colors truncate">
                                            {item.projectName}
                                          </span>
                                          <span className="hidden sm:inline text-[11px] font-mono text-[#71717A] shrink-0">
                                            · {item.role}
                                          </span>
                                        </span>
                                        <span className="text-[11px] font-mono text-[#52525B] tabular-nums whitespace-nowrap pl-4 sm:pl-0 shrink-0">
                                          {item.period}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      {/* Desktop Timeline Anchor Socket (coaxial with the 40px rail center at x = 20px) */}
                      {!isCollapsed && (
                        <span
                          aria-hidden="true"
                          className="hidden sm:flex items-center justify-center absolute -bottom-[7px] left-[20px] -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border border-[#CFC6B7] shadow-[0_1px_3px_rgba(24,24,27,0.14)] z-20 pointer-events-none"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: organization.brandColor }}
                          />
                        </span>
                      )}
                    </motion.div>

                    {/* Nested Engagements Branch under this Organization */}
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <motion.div
                          key={`${organization.id}-engagements`}
                          initial={{ opacity: 0, height: 0, overflow: "hidden" }}
                          animate={{
                            opacity: 1,
                            height: "auto",
                            transitionEnd: { overflow: "visible" },
                          }}
                          exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                          transition={{
                            duration: 0.24,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        >
                          <div className="pt-4 sm:pt-7 pb-2">
                            {items.map((item, idx) => {
                              const isActive =
                                activeId === item.id ||
                                Boolean(expandedIds[item.id]);
                              const isLast = idx === items.length - 1;
                              const theme = getExperienceTheme(
                                item.accentColor,
                              );

                              return (
                                <div key={item.id} className="relative">
                                  {/* Mobile-only Subtle Centered Step Connector between consecutive roles (zero horizontal width lost) */}
                                  {idx > 0 && (
                                    <div
                                      aria-hidden="true"
                                      className="sm:hidden flex flex-col items-center justify-center py-1.5"
                                    >
                                      <span className="w-px h-2.5 bg-[#D4CCC0]" />
                                      <span
                                        className={`w-2 h-2 rounded-full border border-white shadow-xs ${theme.dot}`}
                                      />
                                      <span className="w-px h-2.5 bg-[#D4CCC0]" />
                                    </div>
                                  )}

                                  {/* Row Container: Desktop Left Tactile Rail + Engagement Card (Full Width on Mobile) */}
                                  <div
                                    className={`flex items-stretch ${
                                      !isLast ? "sm:pb-8" : ""
                                    }`}
                                  >
                                    {/* Desktop Tactile Transit Spine + Precision Enamel Station Pin (hidden on < sm) */}
                                    <div
                                      aria-hidden="true"
                                      data-timeline-rail={item.id}
                                      className="hidden sm:flex w-10 shrink-0 relative justify-center select-none pointer-events-none"
                                    >
                                      {/* Top Vertical Rail Segment (connects from Masthead socket or previous pin into this pin's exact center) */}
                                      <div
                                        className={`absolute left-1/2 -translate-x-1/2 ${
                                          idx === 0 ? "-top-7 rounded-t-full" : "top-0"
                                        } w-[3px] bg-[#DED6C8] shadow-[inset_0_1px_1px_rgba(24,24,27,0.16)] overflow-hidden`}
                                        style={
                                          idx === 0
                                            ? { height: "calc(33px + 1.75rem)" }
                                            : { height: "33px" }
                                        }
                                      >
                                        <div
                                          className="w-full h-full transition-opacity duration-300"
                                          style={{
                                            opacity: isActive || idx === 0 ? 0.9 : 0.35,
                                            background:
                                              idx === 0
                                                ? `linear-gradient(180deg, ${organization.brandColor} 0%, #94A3B8 100%)`
                                                : "linear-gradient(180deg, #C7BEB0 0%, #94A3B8 100%)",
                                          }}
                                        />
                                      </div>

                                      {/* Bottom Vertical Rail Segment (only rendered when another milestone follows; overlaps cleanly into next row with no seam) */}
                                      {!isLast && (
                                        <div className="absolute left-1/2 -translate-x-1/2 top-[33px] -bottom-9 w-[3px] bg-[#DED6C8] shadow-[inset_0_1px_1px_rgba(24,24,27,0.16)]" />
                                      )}

                                      {/* Horizontal Precision Bridge from Pin Rim to Card Left Edge */}
                                      <div
                                        className={`absolute top-[32px] left-[30px] right-0 h-[2px] transition-colors duration-200 flex items-center justify-end ${
                                          isActive
                                            ? theme.bridgeActive
                                            : "bg-[#D4CCC0]"
                                        }`}
                                      >
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full -mr-[3px] border border-white transition-colors ${
                                            isActive
                                              ? theme.dot
                                              : "bg-[#B8AFA0]"
                                          }`}
                                        />
                                      </div>

                                      {/* Skeuomorphic Raised Ivory Bezel + Enamel Station Pin */}
                                      <div
                                        data-timeline-pin={item.id}
                                        className={`absolute left-1/2 -translate-x-1/2 top-[22px] w-[22px] h-[22px] rounded-full bg-gradient-to-b from-white to-[#EFEAE0] border shadow-[0_2px_6px_rgba(24,24,27,0.14),inset_0_1px_0_#FFFFFF] flex items-center justify-center z-10 transition-all duration-200 ${
                                          isActive
                                            ? `scale-110 ring-4 ${theme.pinHalo}`
                                            : "border-[#CFC6B7]"
                                        }`}
                                      >
                                        <span
                                          className={`w-2.5 h-2.5 rounded-full relative transition-all duration-200 ${
                                            isActive
                                              ? `${theme.pinCore} shadow-[inset_0_1px_1px_rgba(255,255,255,0.55)]`
                                              : "bg-[#C7BFB1] shadow-[inset_0_1px_2px_rgba(24,24,27,0.2)]"
                                          }`}
                                        >
                                          {isActive && (
                                            <span className="absolute top-[1.5px] left-[2px] w-1 h-1 rounded-full bg-white/80" />
                                          )}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Engagement Card */}
                                    {renderEngagementCard(
                                      item,
                                      organization,
                                      idx,
                                      {
                                        isUnifiedSingleOrg: false,
                                      },
                                    )}
                                  </div>
                                </div>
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
        )}
      </div>
    </section>
  );
};
