import React, { useState, useRef, useLayoutEffect, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  computeTooltipPosition,
  type ComputedTooltipPlacement,
} from "../utils/portfolioHelpers.ts";

interface HoverPopupProps {
  content: React.ReactNode;
  children: React.ReactNode;
  align?: "center" | "left" | "right";
  className?: string;
}

const DEFAULT_POPUP_WIDTH = 256;
const DEFAULT_POPUP_HEIGHT = 92;

export const HoverPopup: React.FC<HoverPopupProps> = ({
  content,
  children,
  align = "center",
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<ComputedTooltipPlacement | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    // Only display hover tooltips on md+ pointer viewports
    if (window.innerWidth < 768) {
      setOpen(false);
      return;
    }

    const rect = triggerEl.getBoundingClientRect();

    // Auto-close if trigger scrolled out of visible reading band
    if (rect.bottom < 56 || rect.top > window.innerHeight) {
      setOpen(false);
      return;
    }

    const popupRect = popupRef.current?.getBoundingClientRect();
    const popupSize = {
      width: popupRect?.width || DEFAULT_POPUP_WIDTH,
      height: popupRect?.height || DEFAULT_POPUP_HEIGHT,
    };

    const next = computeTooltipPosition(
      rect,
      popupSize,
      { width: window.innerWidth, height: window.innerHeight },
      align,
    );
    setCoords(next);
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // Second pass after mount so exact measured height refines vertical flip/position
    const rafId = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(rafId);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", updatePosition, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", updatePosition, { passive: true });
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  const handleOpen = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const canPortal = typeof document !== "undefined";

  return (
    <div
      ref={triggerRef}
      className={`relative inline-flex ${className}`}
      onMouseEnter={handleOpen}
      onMouseLeave={handleClose}
      onFocus={handleOpen}
      onBlur={handleClose}
    >
      {children}

      {canPortal &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={popupRef}
                role="tooltip"
                data-placement={coords?.placement ?? "top"}
                initial={{
                  opacity: 0,
                  y: coords?.placement === "bottom" ? -6 : 6,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords?.placement === "bottom" ? -4 : 4,
                  scale: 0.97,
                }}
                transition={{ type: "spring", stiffness: 460, damping: 28 }}
                style={{
                  position: "fixed",
                  top: coords ? `${coords.top}px` : "-9999px",
                  left: coords ? `${coords.left}px` : "-9999px",
                  visibility: coords ? "visible" : "hidden",
                }}
                className="hidden md:block pointer-events-none z-[9990] w-64 max-w-[calc(100vw-24px)] p-3 rounded-xl skeuo-glass shadow-[0_14px_34px_-6px_rgba(24,24,27,0.22),0_4px_12px_rgba(24,24,27,0.1)] text-left"
              >
                {/* Directional Pointer Caret aligned dynamically to trigger center */}
                {coords && (
                  <span
                    aria-hidden="true"
                    style={{ left: `${coords.arrowLeft}px` }}
                    className={`absolute -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FAF8F3] border-[#DCD5C9] ${
                      coords.placement === "bottom"
                        ? "-top-[5px] border-t border-l"
                        : "-bottom-[5px] border-b border-r"
                    }`}
                  />
                )}
                <div className="relative z-10">{content}</div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};
