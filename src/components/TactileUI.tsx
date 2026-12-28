import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Sparkles,
  Shield,
  Clock,
  ArrowRight,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { computeScrollEdgeFades } from "../utils/portfolioHelpers.ts";

/**
 * Tactile Precision Gyroscope Spinner
 * Features dual concentric orbiting rings with a pulsing core,
 * matching the airmail & blueprint neo-skeuomorphic styling.
 */
export const TactileSpinner: React.FC<{
  size?: "sm" | "md" | "lg";
  label?: string;
  sublabel?: string;
  className?: string;
}> = ({ size = "md", label, sublabel, className = "" }) => {
  const dim = size === "sm" ? 28 : size === "lg" ? 56 : 40;
  const stroke = size === "sm" ? 2 : size === "lg" ? 3 : 2.5;

  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
        {/* Outer Orbiting Blueprint Ring */}
        <svg
          className="absolute inset-0 h-full w-full animate-gyro-cw"
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="50"
            cy="50"
            r="44"
            stroke="#BFDBFE"
            strokeWidth={stroke * 2.8}
            strokeDasharray="24 16 38 12"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="50" cy="6" r="3.5" fill="#2563EB" />
        </svg>

        {/* Inner Counter-Orbiting Brass Ring */}
        <svg
          className="absolute inset-0 h-full w-full animate-gyro-ccw"
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle
            cx="50"
            cy="50"
            r="30"
            stroke="#DCD5C9"
            strokeWidth={stroke * 2.2}
            strokeDasharray="18 14 26 10"
            strokeLinecap="round"
          />
          <circle cx="50" cy="20" r="2.5" fill="#D97706" />
        </svg>

        {/* Center Pulsing Orb with Live Ping */}
        <div className="relative flex items-center justify-center">
          <span className="absolute h-3 w-3 rounded-full bg-[#2563EB]/40 animate-ping" />
          <span className="h-2 w-2 rounded-full bg-[#2563EB] shadow-xs shadow-[#2563EB]" />
        </div>
      </div>

      {(label || sublabel) && (
        <div className="text-center space-y-0.5 select-none">
          {label && (
            <p className="text-xs font-mono font-bold text-[#1E3A8A] flex items-center justify-center gap-1.5">
              <span>{label}</span>
            </p>
          )}
          {sublabel && (
            <p className="text-[11px] font-mono text-[#64748B]">{sublabel}</p>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Skeuomorphic Shimmering Skeleton Bone Plate
 */
export const SkeuoSkeleton: React.FC<{
  className?: string;
  variant?: "rect" | "circle";
}> = ({ className = "h-4 w-full", variant = "rect" }) => {
  return (
    <div
      className={`relative overflow-hidden bg-[#ECE8DF] border border-[#DDD6C8] ${
        variant === "circle" ? "rounded-full" : "rounded-lg"
      } ${className}`}
    >
      <div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-skeuo-shimmer pointer-events-none"
        style={{ transform: "translateX(-100%)" }}
      />
    </div>
  );
};

/**
 * Dedicated Version Timeline Skeleton
 * Shows realistic card layouts while versions are reloading/fetching
 */
export const VersionTimelineSkeleton: React.FC = () => {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="p-4 rounded-xl border border-[#DCD5C9] bg-white/70 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SkeuoSkeleton className="h-5 w-12 rounded-md bg-[#E2E8F0]" />
              <SkeuoSkeleton className="h-4 w-20 rounded-full" />
              <SkeuoSkeleton className="h-3.5 w-32 hidden sm:block" />
            </div>
            <div className="flex items-center gap-2">
              <SkeuoSkeleton className="h-7 w-24 rounded-lg" />
              <SkeuoSkeleton className="h-7 w-20 rounded-lg" />
            </div>
          </div>
          <SkeuoSkeleton className="h-4 w-3/4 rounded" />
          <SkeuoSkeleton className="h-3 w-5/6 rounded opacity-80" />
          <div className="flex items-center justify-between pt-1">
            <SkeuoSkeleton className="h-2.5 w-48 rounded" />
            <SkeuoSkeleton className="h-6 w-16 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Code Editor Deck Skeleton
 */
export const EditorDeckSkeleton: React.FC = () => {
  return (
    <div className="rounded-xl border border-[#334155] bg-[#1E1E1E] p-4 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#333333]">
        <div className="flex items-center gap-2">
          <SkeuoSkeleton className="h-6 w-40 rounded bg-[#2D2D2D] border-[#3D3D3D]" />
          <SkeuoSkeleton className="h-5 w-24 rounded bg-[#2D2D2D] border-[#3D3D3D]" />
        </div>
        <div className="flex items-center gap-2">
          <SkeuoSkeleton className="h-7 w-16 rounded bg-[#2D2D2D] border-[#3D3D3D]" />
          <SkeuoSkeleton className="h-7 w-16 rounded bg-[#2D2D2D] border-[#3D3D3D]" />
        </div>
      </div>
      <div className="space-y-2 py-6">
        <SkeuoSkeleton className="h-3.5 w-1/3 rounded bg-[#262626] border-[#333333]" />
        <SkeuoSkeleton className="h-3.5 w-2/3 rounded bg-[#262626] border-[#333333]" />
        <SkeuoSkeleton className="h-3.5 w-1/2 rounded bg-[#262626] border-[#333333]" />
        <SkeuoSkeleton className="h-3.5 w-3/4 rounded bg-[#262626] border-[#333333]" />
        <SkeuoSkeleton className="h-3.5 w-2/5 rounded bg-[#262626] border-[#333333]" />
        <SkeuoSkeleton className="h-3.5 w-5/6 rounded bg-[#262626] border-[#333333]" />
      </div>
    </div>
  );
};

/**
 * Security Audit Log Drawer Modal
 * Renders the persistent audit trail of actions performed by authorized users
 */
export const AuditLogModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  logs: Array<{
    id?: string | number;
    documentType: string;
    action: string;
    fromVersion?: number | null;
    toVersion?: number | null;
    performedBy: string;
    aiSummary?: string;
    createdAt?: string;
  }>;
  isLoading: boolean;
  onRefresh: () => void;
}> = ({ isOpen, onClose, logs, isLoading, onRefresh }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-4xl h-[92vh] sm:h-[88vh] flex flex-col rounded-2xl bg-[#FAF8F3] border-2 border-white shadow-2xl overflow-hidden paper-grain">
        {/* Header */}
        <div className="p-3.5 sm:p-5 bg-white border-b border-[#DCD5C9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-[#2563EB] shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-[#18181B] truncate">
                Security Audit Log &amp; Operations Trail
              </h3>
            </div>
            <p className="text-[11px] sm:text-xs text-[#52525B]">
              Every administrative mutation and MCP tool execution is recorded against the authenticated user email.
            </p>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-lg border border-[#CDC5B7] bg-white text-xs font-mono font-bold text-[#475569] hover:text-[#1D4ED8] cursor-pointer"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[#DCD5C9] bg-white text-xs font-mono font-bold text-[#52525B] hover:bg-[#F4F4F5] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-6 space-y-2.5 sm:space-y-3">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <TactileSpinner size="md" label="Querying security audit store…" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-xs font-mono text-[#71717A]">
              No audit records found.
            </div>
          ) : (
            logs.map((log, idx) => (
              <div
                key={log.id || idx}
                className="p-3 sm:p-3.5 rounded-xl border border-[#DCD5C9] bg-white shadow-2xs space-y-1.5 transition-all hover:border-[#2563EB]/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-mono font-bold text-[10px] uppercase px-2 py-0.5 rounded bg-[#F4F8FF] border border-[#BFDBFE] text-[#1E40AF]">
                      {log.action}
                    </span>
                    <span className="font-mono text-xs text-[#475569] font-semibold">
                      {log.documentType.toUpperCase()}
                    </span>
                    {log.toVersion && (
                      <span className="font-mono text-[11px] text-[#2563EB] flex items-center gap-1 font-bold">
                        {log.fromVersion ? `v${log.fromVersion}` : ""}
                        {log.fromVersion && <ArrowRight size={10} />}
                        v{log.toVersion}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#71717A]">
                    <Clock size={11} className="shrink-0" />
                    <span className="truncate">{log.createdAt ? new Date(log.createdAt).toLocaleString() : "Just now"}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-[#1E3A8A]">
                  <UserCheck size={12} className="text-[#059669] shrink-0" />
                  <span className="font-mono font-semibold break-all">{log.performedBy}</span>
                </div>

                {log.aiSummary && (
                  <div className="text-xs text-[#475569] leading-relaxed pt-0.5 flex items-start gap-1.5 font-sans">
                    <Sparkles size={12} className="text-[#7C3AED] shrink-0 mt-0.5" />
                    <span className="break-words">{log.aiSummary}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export interface MobileDeckPaginationProps {
  items: Array<{ id: string; label: string }>;
  activeIndex: number;
  onSelect: (index: number) => void;
  itemNoun?: string;
  className?: string;
}

/**
 * Shared mobile horizontal deck pagination used across carousel sections
 * (dots for up to 6 items; compact bar + chevrons above 6).
 */
export const MobileDeckPagination: React.FC<MobileDeckPaginationProps> = ({
  items,
  activeIndex,
  onSelect,
  itemNoun = "item",
  className = "",
}) => {
  if (items.length <= 1) return null;

  return (
    <div className={`flex items-center justify-center gap-2.5 pt-1 ${className}`}>
      {items.length <= 6 ? (
        <div className="flex items-center justify-center gap-2">
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(idx)}
                aria-label={`Jump to ${item.label}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  isActive
                    ? "w-7 bg-[#2563EB] shadow-xs"
                    : "w-2 bg-[#D4CEC3]"
                }`}
              />
            );
          })}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onSelect(Math.max(0, activeIndex - 1))}
            disabled={activeIndex === 0}
            aria-label={`Previous ${itemNoun}`}
            className="w-8 h-8 rounded-lg skeuo-btn-ivory flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-32 h-2 rounded-full bg-[#E5DFD5] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
              style={{
                width: `${((activeIndex + 1) / items.length) * 100}%`,
              }}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onSelect(Math.min(items.length - 1, activeIndex + 1))
            }
            disabled={activeIndex >= items.length - 1}
            aria-label={`Next ${itemNoun}`}
            className="w-8 h-8 rounded-lg skeuo-btn-ivory flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  );
};

interface ScrollFadeBoxProps {
  blurRgb: string;
  wrapperClassName?: string;
  scrollClassName: string;
  contentClassName?: string;
  dataAttr: string;
  scrollHint?: boolean;
  resetKey?: string | number;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}

/**
 * Shared dynamic scroll container with soft feathered edge vignettes,
 * unclipped card shadow bleed, ResizeObserver tracking, and an auto-hiding
 * bottom scroll cue when more items extend below the fold.
 */
export const ScrollFadeBox: React.FC<ScrollFadeBoxProps> = ({
  blurRgb,
  wrapperClassName = "",
  scrollClassName,
  contentClassName = "",
  dataAttr,
  scrollHint = true,
  resetKey,
  scrollRef: externalRef,
  children,
}) => {
  const internalRef = useRef<HTMLDivElement>(null);
  const boxRef = externalRef || internalRef;
  const contentRef = useRef<HTMLDivElement>(null);
  const [fades, setFades] = useState({ showTop: false, showBottom: false });

  const sync = useCallback(() => {
    const el = boxRef.current;
    if (!el) return;
    const next = computeScrollEdgeFades(
      el.scrollTop,
      el.clientHeight,
      el.scrollHeight,
    );
    setFades((prev) =>
      prev.showTop === next.showLeft && prev.showBottom === next.showRight
        ? prev
        : { showTop: next.showLeft, showBottom: next.showRight },
    );
  }, []);

  useEffect(() => {
    if (boxRef.current && resetKey !== undefined) {
      boxRef.current.scrollTop = 0;
    }
    sync();
    const raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [resetKey, sync]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    sync();
    const raf = requestAnimationFrame(sync);
    window.addEventListener("resize", sync, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(sync);
      observer.observe(el);
      if (contentRef.current) observer.observe(contentRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [sync]);

  const handleStepScroll = () => {
    const el = boxRef.current;
    if (!el) return;
    el.scrollBy({
      top: Math.max(120, Math.round(el.clientHeight * 0.65)),
      behavior: "smooth",
    });
  };

  return (
    <div className={`relative bg-transparent ${wrapperClassName}`}>
      <div
        aria-hidden="true"
        style={{ "--scroll-blur-rgb": blurRgb } as React.CSSProperties}
        className={`pointer-events-none absolute top-0 -left-1 -right-1 h-5 scroll-blur-top z-20 transition-opacity duration-200 ${
          fades.showTop ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        aria-hidden="true"
        style={{ "--scroll-blur-rgb": blurRgb } as React.CSSProperties}
        className={`pointer-events-none absolute bottom-0 -left-1 -right-1 h-7 scroll-blur-bottom z-20 transition-opacity duration-200 ${
          fades.showBottom ? "opacity-100" : "opacity-0"
        }`}
      />

      {scrollHint && (
        <div
          className={`pointer-events-none absolute bottom-1.5 inset-x-0 flex justify-center z-30 transition-all duration-200 ${
            fades.showBottom
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-1"
          }`}
        >
          <button
            type="button"
            tabIndex={fades.showBottom ? 0 : -1}
            aria-hidden={!fades.showBottom}
            onClick={handleStepScroll}
            data-scroll-hint={dataAttr}
            className={`px-2.5 py-0.5 rounded-full bg-white/92 backdrop-blur-sm border border-[#D8D0C1] shadow-sm text-[10px] font-mono font-bold text-[#3F3F46] hover:text-[#2563EB] hover:border-[#93C5FD] inline-flex items-center gap-1 transition-all ${
              fades.showBottom
                ? "pointer-events-auto cursor-pointer"
                : "pointer-events-none"
            }`}
          >
            <span>More</span>
            <ChevronDown className="w-3 h-3 text-[#2563EB] animate-bounce" />
          </button>
        </div>
      )}

      <div
        ref={boxRef}
        data-scroll-container={dataAttr}
        onScroll={sync}
        className={scrollClassName}
      >
        <div ref={contentRef} className={contentClassName}>
          {children}
        </div>
      </div>
    </div>
  );
};

interface HorizontalScrollFadeBarProps {
  blurRgb?: string;
  wrapperClassName?: string;
  scrollClassName: string;
  dataAttr?: string;
  role?: string;
  ariaLabel?: string;
  scrollHint?: boolean;
  children: React.ReactNode;
}

/**
 * Shared horizontal scroll strip with soft left/right feathered edge fades,
 * ResizeObserver tracking, and an optional auto-hiding right nudge button.
 */
export const HorizontalScrollFadeBar: React.FC<HorizontalScrollFadeBarProps> = ({
  blurRgb = "247, 244, 238",
  wrapperClassName = "",
  scrollClassName,
  dataAttr,
  role,
  ariaLabel,
  scrollHint = true,
  children,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [fades, setFades] = useState({ showLeft: false, showRight: false });

  const sync = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const next = computeScrollEdgeFades(
      el.scrollLeft,
      el.clientWidth,
      el.scrollWidth,
    );
    setFades((prev) =>
      prev.showLeft === next.showLeft && prev.showRight === next.showRight
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    sync();
    const raf = requestAnimationFrame(sync);
    window.addEventListener("resize", sync, { passive: true });
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(sync);
      observer.observe(el);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
      observer?.disconnect();
    };
  }, [sync]);

  const handleStepRight = () => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: Math.max(140, Math.round(el.clientWidth * 0.6)),
      behavior: "smooth",
    });
  };

  return (
    <div className={`relative overflow-hidden ${wrapperClassName}`}>
      <div
        aria-hidden="true"
        style={{ "--scroll-blur-rgb": blurRgb } as React.CSSProperties}
        className={`pointer-events-none absolute left-0 top-0 bottom-0 w-6 scroll-blur-left z-10 transition-opacity duration-200 ${
          fades.showLeft ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        aria-hidden="true"
        style={{ "--scroll-blur-rgb": blurRgb } as React.CSSProperties}
        className={`pointer-events-none absolute right-0 top-0 bottom-0 w-7 scroll-blur-right z-10 transition-opacity duration-200 ${
          fades.showRight ? "opacity-100" : "opacity-0"
        }`}
      />

      {scrollHint && fades.showRight && (
        <button
          type="button"
          onClick={handleStepRight}
          aria-label="Scroll more items right"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-white/92 backdrop-blur-sm border border-[#D8D0C1] shadow-sm flex items-center justify-center text-[#3F3F46] hover:text-[#2563EB] hover:border-[#93C5FD] transition-all cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5 text-[#2563EB]" />
        </button>
      )}

      <div
        ref={trackRef}
        role={role}
        aria-label={ariaLabel}
        data-scroll-strip={dataAttr}
        onScroll={sync}
        className={scrollClassName}
      >
        {children}
      </div>
    </div>
  );
};
