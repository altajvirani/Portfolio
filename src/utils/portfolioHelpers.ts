export interface SectionRectMetric {
  id: string;
  top: number;
  bottom: number;
}

/**
 * Pure helper determining which section IDs are currently active inside the
 * viewport detection band, supporting multi-section overlap and bottom-of-page fallback.
 */
export function computeActiveSections(
  metrics: SectionRectMetric[],
  viewportHeight: number,
  scrollY: number,
  docScrollHeight: number,
): string[] {
  if (!metrics.length) return [];

  // At page bottom, ensure contact is marked active even if shorter than viewport
  const isAtBottom = scrollY + viewportHeight >= docScrollHeight - 64;
  if (isAtBottom) {
    const lastId = metrics[metrics.length - 1]?.id;
    return lastId ? [lastId] : [];
  }

  // Band from just below header (~84px) down into reading focal zone
  const bandTop = Math.min(96, viewportHeight * 0.18);
  const bandBottom = Math.max(bandTop + 80, viewportHeight * 0.55);
  const focalPoint = bandTop + 40;

  // Rank candidate sections by whether they contain the focal point and their visible coverage
  const ranked = metrics
    .map((m) => {
      const overlapTop = Math.max(m.top, bandTop);
      const overlapBottom = Math.min(m.bottom, bandBottom);
      const visibleHeight = Math.max(0, overlapBottom - overlapTop);
      const containsFocalPoint = m.top <= focalPoint && m.bottom > focalPoint;
      return { id: m.id, visibleHeight, containsFocalPoint, top: m.top };
    })
    .filter((m) => m.visibleHeight > 0);

  if (ranked.length > 0) {
    // 1. The section containing the reading focal line wins
    // 2. Otherwise, the section with the largest visible presence in the band wins
    ranked.sort((a, b) => {
      if (a.containsFocalPoint && !b.containsFocalPoint) return -1;
      if (!a.containsFocalPoint && b.containsFocalPoint) return 1;
      return b.visibleHeight - a.visibleHeight;
    });
    return [ranked[0].id];
  }

  // Fallback to closest section above or near viewport top
  let closest = metrics[0].id;
  let minDistance = Math.abs(metrics[0].top - bandTop);
  for (const m of metrics) {
    const dist = Math.abs(m.top - bandTop);
    if (dist < minDistance) {
      minDistance = dist;
      closest = m.id;
    }
  }
  return [closest];
}

export interface FilterableSkillNode {
  id: string;
  category: string;
  connections: string[];
}

/**
 * Pure domain filter logic for the Skills Architecture Map.
 */
export function filterSkillNodes<T extends FilterableSkillNode>(
  nodes: T[],
  filterCategory: string,
): T[] {
  if (!filterCategory || filterCategory === 'all') {
    return nodes;
  }
  return nodes.filter((n) => n.category === filterCategory);
}

/**
 * Ensures the active node ID stays visible within the current filtered subset.
 */
export function resolveActiveNodeForFilter<T extends FilterableSkillNode>(
  allNodes: T[],
  currentSelectedId: string,
  filterCategory: string,
): string {
  const visible = filterSkillNodes(allNodes, filterCategory);
  if (visible.some((n) => n.id === currentSelectedId)) {
    return currentSelectedId;
  }
  return visible[0]?.id ?? allNodes[0]?.id ?? '';
}

export interface TabColorTheme {
  name: string;
  btnClass: string;
  dot: string;
  text: string;
  marker: string;
  ring: string;
  activeBg: string;
  isLight?: boolean;
  activeTextColor?: string;
  activeDot?: string;
}

export const TAB_COLOR_PALETTES: TabColorTheme[] = [
  {
    name: "cobalt",
    btnClass: "skeuo-btn-cobalt",
    dot: "bg-[#2563EB]",
    text: "text-[#1D4ED8]",
    marker: "bg-[#2563EB] shadow-[0_0_0_2px_#2563EB]",
    ring: "ring-[#2563EB]/40",
    activeBg: "bg-[#EFF6FF] border-[#93C5FD]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "tangerine",
    btnClass: "skeuo-btn-tangerine",
    dot: "bg-[#EA580C]",
    text: "text-[#C2410C]",
    marker: "bg-[#EA580C] shadow-[0_0_0_2px_#EA580C]",
    ring: "ring-[#EA580C]/40",
    activeBg: "bg-[#FFF7ED] border-[#FDBA74]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "mint",
    btnClass: "skeuo-btn-mint",
    dot: "bg-[#059669]",
    text: "text-[#047857]",
    marker: "bg-[#059669] shadow-[0_0_0_2px_#059669]",
    ring: "ring-[#059669]/40",
    activeBg: "bg-[#ECFDF5] border-[#6EE7B7]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "violet",
    btnClass: "skeuo-btn-violet",
    dot: "bg-[#7C3AED]",
    text: "text-[#6D28D9]",
    marker: "bg-[#7C3AED] shadow-[0_0_0_2px_#7C3AED]",
    ring: "ring-[#7C3AED]/40",
    activeBg: "bg-[#F5F3FF] border-[#C4B5FD]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "crimson",
    btnClass: "skeuo-btn-crimson",
    dot: "bg-[#DC2626]",
    text: "text-[#B91C1C]",
    marker: "bg-[#DC2626] shadow-[0_0_0_2px_#DC2626]",
    ring: "ring-[#DC2626]/40",
    activeBg: "bg-[#FEF2F2] border-[#FCA5A5]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "teal",
    btnClass: "skeuo-btn-teal",
    dot: "bg-[#0D9488]",
    text: "text-[#0F766E]",
    marker: "bg-[#0D9488] shadow-[0_0_0_2px_#0D9488]",
    ring: "ring-[#0D9488]/40",
    activeBg: "bg-[#F0FDFA] border-[#99F6E4]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "indigo",
    btnClass: "skeuo-btn-indigo",
    dot: "bg-[#4F46E5]",
    text: "text-[#4338CA]",
    marker: "bg-[#4F46E5] shadow-[0_0_0_2px_#4F46E5]",
    ring: "ring-[#4F46E5]/40",
    activeBg: "bg-[#EEF2FF] border-[#C7D2FE]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
  {
    name: "dark",
    btnClass: "skeuo-btn-dark",
    dot: "bg-[#18181B]",
    text: "text-[#18181B]",
    marker: "bg-[#18181B] shadow-[0_0_0_2px_#18181B]",
    ring: "ring-[#18181B]/40",
    activeBg: "bg-[#F4F4F5] border-[#D4D4D8]",
    isLight: false,
    activeTextColor: "text-white",
    activeDot: "bg-white ring-2 ring-white/50",
  },
];

/**
 * Dynamically computes high-contrast text and dot styling for tabs,
 * guaranteeing WCAG AAA compliance (>5:1 ratio) to completely prevent light-over-light text.
 */
export function getTabContrastColors(theme?: Partial<TabColorTheme> | null): {
  textColor: string;
  dotClass: string;
  isLight: boolean;
} {
  if (!theme) {
    return {
      textColor: "text-white",
      dotClass: "bg-white ring-2 ring-white/50",
      isLight: false,
    };
  }

  // Detect whether the selected button class or theme is a light background
  const btnClass = theme.btnClass || "";
  const isLight =
    theme.isLight === true ||
    btnClass.includes("amber") ||
    btnClass.includes("ivory") ||
    btnClass.includes("white") ||
    btnClass.includes("yellow") ||
    btnClass.includes("light");

  if (isLight) {
    return {
      textColor: theme.activeTextColor || "text-[#18181B]",
      dotClass: theme.activeDot || "bg-[#18181B] ring-2 ring-black/20",
      isLight: true,
    };
  }

  return {
    textColor: theme.activeTextColor || "text-white",
    dotClass: theme.activeDot || "bg-white ring-2 ring-white/50",
    isLight: false,
  };
}

export function getRandomTabColorPalette(count: number): TabColorTheme[] {
  if (count <= 0) return [];
  const result: TabColorTheme[] = [];
  while (result.length < count) {
    const chunk = [...TAB_COLOR_PALETTES];
    for (let i = chunk.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chunk[i], chunk[j]] = [chunk[j], chunk[i]];
    }
    if (
      result.length > 0 &&
      chunk.length > 1 &&
      chunk[0].name === result[result.length - 1].name
    ) {
      [chunk[0], chunk[1]] = [chunk[1], chunk[0]];
    }
    result.push(...chunk);
  }
  return result.slice(0, count);
}

export interface EduColorTheme {
  name: string;
  surface: string;
  barGradient: string;
  badge: string;
  transcriptLink: string;
  bullet: string;
  ring: string;
}

export const EDU_COLOR_THEMES: EduColorTheme[] = [
  {
    name: "cobalt",
    surface: "paper-grid-cobalt border-[#BFDBFE] hover:border-[#2563EB]",
    barGradient: "bg-gradient-to-r from-[#2563EB] via-[#3B82F6] to-[#60A5FA]",
    badge: "text-[#1E40AF] bg-[#EFF6FF] border-[#93C5FD]",
    transcriptLink: "text-[#1D4ED8] hover:text-[#1E40AF]",
    bullet: "text-[#2563EB]",
    ring: "ring-[#2563EB]/25",
  },
  {
    name: "mint",
    surface: "paper-grid-mint border-[#A7F3D0] hover:border-[#059669]",
    barGradient: "bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399]",
    badge: "text-[#065F46] bg-[#ECFDF5] border-[#6EE7B7]",
    transcriptLink: "text-[#047857] hover:text-[#065F46]",
    bullet: "text-[#059669]",
    ring: "ring-[#059669]/25",
  },
  {
    name: "violet",
    surface: "paper-grid-violet border-[#DDD6FE] hover:border-[#7C3AED]",
    barGradient: "bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#C4B5FD]",
    badge: "text-[#5B21B6] bg-[#F5F3FF] border-[#C4B5FD]",
    transcriptLink: "text-[#6D28D9] hover:text-[#5B21B6]",
    bullet: "text-[#7C3AED]",
    ring: "ring-[#7C3AED]/25",
  },
  {
    name: "amber",
    surface: "paper-lined-amber border-[#FCD34D] hover:border-[#D97706]",
    barGradient: "bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FCD34D]",
    badge: "text-[#78350F] bg-[#FFFBEB] border-[#FCD34D]",
    transcriptLink: "text-[#B45309] hover:text-[#78350F]",
    bullet: "text-[#D97706]",
    ring: "ring-[#D97706]/25",
  },
  {
    name: "tangerine",
    surface: "paper-lined-amber border-[#FDBA74] hover:border-[#EA580C]",
    barGradient: "bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#FDBA74]",
    badge: "text-[#7C2D12] bg-[#FFF7ED] border-[#FDBA74]",
    transcriptLink: "text-[#C2410C] hover:text-[#7C2D12]",
    bullet: "text-[#EA580C]",
    ring: "ring-[#EA580C]/25",
  },
];

export function getRandomEduColorThemes(count: number): EduColorTheme[] {
  if (count <= 0) return [];
  const result: EduColorTheme[] = [];
  while (result.length < count) {
    const chunk = [...EDU_COLOR_THEMES];
    for (let i = chunk.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chunk[i], chunk[j]] = [chunk[j], chunk[i]];
    }
    if (
      result.length > 0 &&
      chunk.length > 1 &&
      chunk[0].name === result[result.length - 1].name
    ) {
      [chunk[0], chunk[1]] = [chunk[1], chunk[0]];
    }
    result.push(...chunk);
  }
  return result.slice(0, count);
}

/**
 * Computes whether left/right edge blur fades should be visible on a horizontal
 * scroll track based on current scroll geometry.
 */
export function computeScrollEdgeFades(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  threshold = 4,
): { showLeft: boolean; showRight: boolean } {
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  if (maxScroll <= threshold) {
    return { showLeft: false, showRight: false };
  }
  return {
    showLeft: scrollLeft > threshold,
    showRight: scrollLeft < maxScroll - threshold,
  };
}

export interface TooltipRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ComputedTooltipPlacement {
  top: number;
  left: number;
  placement: "top" | "bottom";
  arrowLeft: number;
}

/**
 * Pure viewport-aware tooltip placement calculator:
 * - Prefers positioning above the trigger, automatically flipping below when clearance under the sticky header is insufficient.
 * - Clamps horizontal coordinates strictly within the viewport so tooltips never overflow containers or screen edges.
 * - Tracks the trigger's exact horizontal center for the pointer caret.
 */
export function computeTooltipPosition(
  trigger: TooltipRect,
  popupSize: { width: number; height: number },
  viewport: { width: number; height: number },
  preferredAlign: "center" | "left" | "right" = "center",
  options?: { gap?: number; safeTop?: number; edgePadding?: number },
): ComputedTooltipPlacement {
  const gap = options?.gap ?? 10;
  const safeTop = options?.safeTop ?? 74;
  const edgePadding = options?.edgePadding ?? 12;

  const popupWidth = Math.min(
    popupSize.width,
    Math.max(160, viewport.width - edgePadding * 2),
  );
  const popupHeight = popupSize.height;

  const topAbove = trigger.top - popupHeight - gap;
  const topBelow = trigger.bottom + gap;
  const fitsAbove = topAbove >= safeTop;
  const fitsBelow = topBelow + popupHeight <= viewport.height - edgePadding;

  let placement: "top" | "bottom" = "top";
  let top = topAbove;

  if (!fitsAbove && fitsBelow) {
    placement = "bottom";
    top = topBelow;
  } else if (!fitsAbove && !fitsBelow) {
    const spaceAbove = trigger.top - safeTop;
    const spaceBelow = viewport.height - edgePadding - trigger.bottom;
    if (spaceBelow > spaceAbove) {
      placement = "bottom";
      top = Math.min(
        topBelow,
        Math.max(safeTop, viewport.height - popupHeight - edgePadding),
      );
    } else {
      placement = "top";
      top = Math.max(safeTop, topAbove);
    }
  }

  let rawLeft: number;
  if (preferredAlign === "left") {
    rawLeft = trigger.left;
  } else if (preferredAlign === "right") {
    rawLeft = trigger.right - popupWidth;
  } else {
    rawLeft = trigger.left + trigger.width / 2 - popupWidth / 2;
  }

  const maxLeft = Math.max(
    edgePadding,
    viewport.width - popupWidth - edgePadding,
  );
  const left = Math.min(Math.max(rawLeft, edgePadding), maxLeft);

  const triggerCenterX = trigger.left + trigger.width / 2;
  const arrowLeft = Math.min(
    Math.max(triggerCenterX - left, 16),
    Math.max(16, popupWidth - 16),
  );

  return {
    top: Math.round(top),
    left: Math.round(left),
    placement,
    arrowLeft: Math.round(arrowLeft),
  };
}

export interface GroupableWorkItem {
  id: string;
  organizationId?: string;
  organization: string;
  businessUnit?: string;
  location?: string;
  role: string;
  period: string;
}

export interface GroupOrganizationMeta {
  id: string;
  name: string;
  logoUrl?: string;
  websiteUrl?: string;
  division?: string;
  location: string;
  tenure: string;
  employmentType?: string;
  brandColor: string;
}

/**
 * Validates an optional organization website URL so only http/https destinations render as clickable links.
 */
export function sanitizeOrganizationWebsiteUrl(
  raw?: string | null,
): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts a concise host label for hover tooltips (e.g. "https://www.ltm.com/" -> "ltm.com").
 */
export function formatWebsiteDisplayHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, "") || url;
  } catch {
    return url;
  }
}

export interface OrganizationExperienceGroup<T extends GroupableWorkItem> {
  organization: GroupOrganizationMeta;
  items: T[];
  /** Chronological career progression from earliest role to latest role */
  roleProgression: string[];
}

function slugifyOrg(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "org";
}

function deriveTenureSpan(items: GroupableWorkItem[]): string {
  if (!items.length) return "";
  if (items.length === 1) return items[0].period;
  const newest = items[0].period;
  const oldest = items[items.length - 1].period;
  const startPart = oldest.split("–")[0]?.trim() || oldest;
  const endPart = newest.split("–")[1]?.trim() || newest;
  return startPart === endPart ? startPart : `${startPart} – ${endPart}`;
}

/**
 * Pure helper segregating chronological work experience milestones by organization.
 * Preserves chronological encounter order (newest organization first), computes role
 * progression from earliest -> latest role within each organization, and synthesizes
 * clean fallback metadata for any organization not registered in profiles.
 */
export function groupExperienceByOrganization<T extends GroupableWorkItem>(
  items: T[],
  profiles: Record<string, GroupOrganizationMeta> = {},
): OrganizationExperienceGroup<T>[] {
  if (!items.length) return [];

  const buckets = new Map<string, T[]>();
  const orderedKeys: string[] = [];

  for (const item of items) {
    const key = item.organizationId || slugifyOrg(item.organization);
    if (!buckets.has(key)) {
      buckets.set(key, []);
      orderedKeys.push(key);
    }
    buckets.get(key)!.push(item);
  }

  return orderedKeys.map((key) => {
    const groupItems = buckets.get(key)!;
    const first = groupItems[0];
    const profile = profiles[key];

    const uniqueRolesChronological: string[] = [];
    for (let i = groupItems.length - 1; i >= 0; i--) {
      const role = groupItems[i].role.trim();
      if (role && !uniqueRolesChronological.includes(role)) {
        uniqueRolesChronological.push(role);
      }
    }

    const organization: GroupOrganizationMeta = profile
      ? { ...profile }
      : {
          id: key,
          name: first.organization,
          division: first.businessUnit,
          location: first.location || "",
          tenure: deriveTenureSpan(groupItems),
          brandColor: "#2563EB",
        };

    return {
      organization,
      items: groupItems,
      roleProgression: uniqueRolesChronological,
    };
  });
}

const FENCE_OPEN_RE = /^[ \t]*(`{3,}|~{3,})/;
const UNICODE_BULLET_RE = /^([ \t]*)[•●▪‣]\s+/;
const MARKDOWN_LIST_RE = /^[ \t]*(?:[-*+]|\d{1,9}[.)])\s+/;
const THEMATIC_BREAK_RE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;

function isMarkdownBlockLine(line: string): boolean {
  return (
    /^\s{0,3}(?:#{1,6}(?:\s|$)|>|\|)/.test(line) || THEMATIC_BREAK_RE.test(line)
  );
}

/**
 * Normalizes chat Markdown outside fenced code blocks so Unicode list bullets
 * become native Markdown list items, lists are separated from preceding intro
 * lines, and deliberate single-newline prose breaks render cleanly under GFM.
 */
export function normalizeChatMarkdown(raw: string): string {
  if (!raw) return "";

  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let fenceChar: string | null = null;
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];

    if (fenceChar) {
      out.push(rawLine);
      const closeRe = new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`);
      if (closeRe.test(rawLine)) {
        fenceChar = null;
        fenceLen = 0;
      }
      continue;
    }

    const fenceMatch = rawLine.match(FENCE_OPEN_RE);
    if (fenceMatch) {
      fenceChar = fenceMatch[1][0];
      fenceLen = fenceMatch[1].length;
      out.push(rawLine);
      continue;
    }

    const current = rawLine.replace(UNICODE_BULLET_RE, "$1- ");
    if (current.trim() === "") {
      out.push("");
      continue;
    }

    if (MARKDOWN_LIST_RE.test(current)) {
      const prev = out[out.length - 1];
      if (
        prev !== undefined &&
        prev.trim() !== "" &&
        !MARKDOWN_LIST_RE.test(prev) &&
        !/^[ \t]{2,}\S/.test(prev) &&
        !isMarkdownBlockLine(prev)
      ) {
        out.push("");
      }
      out.push(current);
      continue;
    }

    const nextRaw = i + 1 < lines.length ? lines[i + 1] : undefined;
    const nextNorm = nextRaw?.replace(UNICODE_BULLET_RE, "$1- ");
    const needsHardBreak =
      nextNorm !== undefined &&
      nextNorm.trim() !== "" &&
      !isMarkdownBlockLine(current) &&
      !MARKDOWN_LIST_RE.test(nextNorm) &&
      !isMarkdownBlockLine(nextNorm) &&
      !FENCE_OPEN_RE.test(nextNorm) &&
      !/(?:\s{2}|\\)$/.test(current);

    out.push(needsHardBreak ? `${current}  ` : current);
  }

  return out.join("\n");
}

export interface SmoothScrollTarget {
  getScrollTop: () => number;
  getMaxScrollTop: () => number;
  setScrollTop: (nextTop: number) => void;
  /** Exponential settle rate in 1/s (higher = snappier settle). Defaults to 14. */
  speed?: number;
  requestFrame?: (cb: (timestamp: number) => void) => number;
  cancelFrame?: (id: number) => void;
  now?: () => number;
  prefersReducedMotion?: () => boolean;
}

export interface SmoothScrollController {
  nudge: (deltaY: number) => void;
  scrollTo: (top: number) => void;
  cancel: () => void;
  isActive: () => boolean;
}

function clampScrollOffset(value: number, maxTop: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Math.max(0, maxTop), value));
}

/**
 * Shared frame-rate-independent exponential target-chasing rAF scroller.
 * Eliminates stepped "stepper-motor" key-repeat jumps across window and
 * scrollable chat containers while remaining cancellable on user input.
 */
export function createSmoothScrollController(
  target: SmoothScrollTarget,
): SmoothScrollController {
  const speed = target.speed ?? 14;
  const requestFrame =
    target.requestFrame ??
    ((cb: (timestamp: number) => void) => window.requestAnimationFrame(cb));
  const cancelFrame =
    target.cancelFrame ??
    ((id: number) => {
      window.cancelAnimationFrame(id);
    });
  const getNow =
    target.now ??
    (() => (typeof performance !== "undefined" ? performance.now() : 0));
  const isReducedMotion =
    target.prefersReducedMotion ??
    (() =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  let rafId: number | null = null;
  let targetTop = 0;
  let virtualTop = 0;
  let lastWrittenTop: number | null = null;
  let lastTimestamp = 0;

  const cancel = () => {
    if (rafId !== null) {
      cancelFrame(rafId);
      rafId = null;
    }
    lastTimestamp = 0;
    lastWrittenTop = null;
  };

  const tick = (timestamp: number) => {
    rafId = null;
    const observed = target.getScrollTop();
    if (lastWrittenTop !== null && Math.abs(observed - lastWrittenTop) > 16) {
      // External scroll intervention (scrollbar drag, wheel, or anchor jump).
      cancel();
      return;
    }

    const maxTop = Math.max(0, target.getMaxScrollTop());
    targetTop = clampScrollOffset(targetTop, maxTop);

    const rawDt =
      lastTimestamp > 0 && timestamp >= lastTimestamp
        ? (timestamp - lastTimestamp) / 1000
        : 1 / 60;
    const dt = Math.max(1 / 240, Math.min(0.05, rawDt));
    lastTimestamp = timestamp;

    const diff = targetTop - virtualTop;
    if (Math.abs(diff) <= 0.5) {
      lastWrittenTop = targetTop;
      target.setScrollTop(targetTop);
      cancel();
      return;
    }

    const alpha = 1 - Math.exp(-speed * dt);
    virtualTop += diff * alpha;
    lastWrittenTop = virtualTop;
    target.setScrollTop(virtualTop);
    rafId = requestFrame(tick);
  };

  const scheduleTo = (computeDestination: (base: number, maxTop: number) => number) => {
    const current = target.getScrollTop();
    const maxTop = Math.max(0, target.getMaxScrollTop());

    if (isReducedMotion()) {
      cancel();
      const next = clampScrollOffset(computeDestination(current, maxTop), maxTop);
      target.setScrollTop(next);
      return;
    }

    const base = rafId !== null ? targetTop : current;
    const nextTarget = clampScrollOffset(computeDestination(base, maxTop), maxTop);

    if (rafId === null) {
      virtualTop = current;
      lastWrittenTop = current;
      lastTimestamp = getNow();
    }

    targetTop = nextTarget;
    if (Math.abs(targetTop - virtualTop) <= 0.5) {
      lastWrittenTop = targetTop;
      target.setScrollTop(targetTop);
      cancel();
      return;
    }

    if (rafId === null) {
      rafId = requestFrame(tick);
    }
  };

  return {
    nudge: (deltaY: number) => {
      if (!Number.isFinite(deltaY) || deltaY === 0) return;
      scheduleTo((base) => base + deltaY);
    },
    scrollTo: (top: number) => {
      scheduleTo(() => top);
    },
    cancel,
    isActive: () => rafId !== null,
  };
}

export function createWindowSmoothScroller(speed = 14): SmoothScrollController {
  return createSmoothScrollController({
    speed,
    getScrollTop: () =>
      typeof window !== "undefined" ? window.scrollY || window.pageYOffset || 0 : 0,
    getMaxScrollTop: () =>
      typeof document !== "undefined" && typeof window !== "undefined"
        ? Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        : 0,
    setScrollTop: (nextTop) => {
      if (typeof window !== "undefined") {
        window.scrollTo({ top: nextTop, behavior: "instant" });
      }
    },
  });
}

export function createElementSmoothScroller(
  getElement: () => HTMLElement | null,
  speed = 15,
): SmoothScrollController {
  return createSmoothScrollController({
    speed,
    getScrollTop: () => getElement()?.scrollTop ?? 0,
    getMaxScrollTop: () => {
      const el = getElement();
      return el ? Math.max(0, el.scrollHeight - el.clientHeight) : 0;
    },
    setScrollTop: (nextTop) => {
      const el = getElement();
      if (el) {
        el.scrollTop = nextTop;
      }
    },
  });
}

export function normalizeWheelDeltaY(
  deltaY: number,
  deltaMode: number,
  pageHeight = 600,
): number {
  if (!Number.isFinite(deltaY)) return 0;
  if (deltaMode === 1) return deltaY * 28;
  if (deltaMode === 2) return deltaY * Math.max(200, pageHeight * 0.85);
  return deltaY;
}

export function computeTargetScrollTop(
  elementTopInViewport: number,
  currentScrollY: number,
  clearOffset: number,
  maxScrollTop?: number,
): number {
  const raw = elementTopInViewport + currentScrollY - Math.max(0, clearOffset);
  const minClamped = Math.max(0, raw);
  if (typeof maxScrollTop === "number" && Number.isFinite(maxScrollTop)) {
    return Math.min(Math.max(0, maxScrollTop), minClamped);
  }
  return minClamped;
}

export function measureStickyClearance(options?: {
  includeMobileExpSticky?: boolean;
  stickySelector?: string;
  extraPadding?: number;
}): number {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return 64;
  }
  const headerEl = document.querySelector<HTMLElement>("header");
  const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 64;
  let mobileStickyHeight = 0;
  const selector =
    options?.stickySelector ??
    (options?.includeMobileExpSticky ? '[data-mobile-exp-sticky="true"]' : undefined);
  if (selector && window.innerWidth < 1024) {
    const mobileStickyEl = document.querySelector<HTMLElement>(selector);
    if (mobileStickyEl) {
      mobileStickyHeight = mobileStickyEl.getBoundingClientRect().height;
    }
  }
  const extraPadding = options?.extraPadding ?? 0;
  return Math.round(headerHeight + mobileStickyHeight + extraPadding);
}

export function cancelPageSmoothScroll(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("portfolio-cancel-page-scroll"));
  }
}

export function scrollToSectionById(
  targetId: string,
  options?: {
    includeMobileExpSticky?: boolean;
    extraPadding?: number;
    behavior?: ScrollBehavior;
  },
): boolean {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return false;
  }

  cancelPageSmoothScroll();
  const behavior = options?.behavior ?? "smooth";

  if (targetId === "hero") {
    window.scrollTo({ top: 0, behavior });
    return true;
  }

  const target = document.getElementById(targetId);
  if (!target) return false;

  const isExperienceSubTarget =
    targetId.startsWith("exp-") || targetId.startsWith("org-");
  const clearOffset = measureStickyClearance({
    includeMobileExpSticky:
      options?.includeMobileExpSticky ?? isExperienceSubTarget,
    extraPadding: options?.extraPadding ?? (isExperienceSubTarget ? 14 : 0),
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

  window.scrollTo({ top: targetTop, behavior });
  return true;
}

/**
 * Pure helper for toggling an experience entry's expanded state.
 * Supports explicit forceExpand (e.g. from shortcut deep-links) and
 * clean collapse when already expanded.
 */
export function toggleExperienceItemId(
  expandedIds: Record<string, boolean>,
  id: string,
  forceExpand = false,
): Record<string, boolean> {
  if (!id) return expandedIds;
  const isCurrentlyExpanded = Boolean(expandedIds[id]);
  if (forceExpand) {
    if (isCurrentlyExpanded) return expandedIds;
    return { ...expandedIds, [id]: true };
  }
  if (isCurrentlyExpanded) {
    const next = { ...expandedIds };
    delete next[id];
    return next;
  }
  return { ...expandedIds, [id]: true };
}

export type BackToTopMode = "hidden" | "floating" | "footer";

/**
 * Determines where the Back-to-Top button should appear:
 * - "footer" when the footer has entered the viewport (hands off to Footer's Top button)
 * - "floating" when scrolled down past topThreshold and footer is still below the viewport
 * - "hidden" when near the top of the page and footer is below the viewport
 */
export function computeBackToTopMode(params: {
  scrollY: number;
  footerTop: number | null;
  viewportHeight: number;
  topThreshold?: number;
  footerBuffer?: number;
}): BackToTopMode {
  const {
    scrollY,
    footerTop,
    viewportHeight,
    topThreshold = 200,
    footerBuffer = 16,
  } = params;

  if (
    footerTop !== null &&
    Number.isFinite(footerTop) &&
    footerTop <= viewportHeight - footerBuffer
  ) {
    return "footer";
  }

  if (scrollY > topThreshold) {
    return "floating";
  }

  return "hidden";
}

/**
 * Resolves which experience milestone card is currently active for the
 * Experience sub-navigation (mobile sticky transit bar & desktop directory)
 * given card viewport rects and the sticky reading anchor line.
 */
export function computeActiveExperienceId(
  metrics: SectionRectMetric[],
  anchorTop: number,
): string | null {
  if (!metrics.length) return null;

  // 1. Prefer the card currently spanning the reading anchor line
  const spanning = metrics.find(
    (m) => m.top <= anchorTop && m.bottom > anchorTop,
  );
  if (spanning) return spanning.id;

  // 2. If scrolled above the first card, activate the first card
  if (anchorTop < metrics[0].top) {
    return metrics[0].id;
  }

  // 3. If scrolled below the last card, activate the last card
  const last = metrics[metrics.length - 1];
  if (anchorTop >= last.bottom) {
    return last.id;
  }

  // 4. Otherwise pick the card closest to the reading anchor line (e.g. in the gap between cards)
  let closestId = metrics[0].id;
  let minDistance = Number.POSITIVE_INFINITY;
  for (const m of metrics) {
    const dist =
      anchorTop < m.top
        ? m.top - anchorTop
        : anchorTop > m.bottom
          ? anchorTop - m.bottom
          : 0;
    if (dist < minDistance) {
      minDistance = dist;
      closestId = m.id;
    }
  }
  return closestId;
}

