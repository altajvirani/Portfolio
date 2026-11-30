import React, { useEffect, useId, useRef, useState } from "react";
import { Shield, ShieldCheck, RefreshCw, AlertTriangle } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          appearance?: "always" | "execute" | "interaction-only";
          size?: "normal" | "compact" | "flexible";
          callback?: (token: string) => void;
          "before-interactive-callback"?: () => void;
          "after-interactive-callback"?: () => void;
          "error-callback"?: (error: unknown) => void;
          "expired-callback"?: () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface CloudflareTurnstileProps {
  onTokenChange: (token: string) => void;
  onInteractiveChange?: (required: boolean) => void;
  onStatusChange?: (status: "loading" | "verified" | "error") => void;
  className?: string;
  theme?: "light" | "dark" | "auto";
  invisible?: boolean;
  variant?: "card" | "embedded";
  resetTrigger?: number;
}

const DEFAULT_SITE_KEY = "0x4AAAAAAGNOVlvGtGBe2pRy";

export const CloudflareTurnstile: React.FC<CloudflareTurnstileProps> = ({
  onTokenChange,
  onInteractiveChange,
  onStatusChange,
  className = "",
  theme = "light",
  invisible = false,
  variant = "card",
  resetTrigger = 0,
}) => {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const onInteractiveChangeRef = useRef(onInteractiveChange);
  const onStatusChangeRef = useRef(onStatusChange);
  onTokenChangeRef.current = onTokenChange;
  onInteractiveChangeRef.current = onInteractiveChange;
  onStatusChangeRef.current = onStatusChange;

  const [status, setStatus] = useState<"loading" | "verified" | "error">(
    "loading",
  );
  const [interactiveRequired, setInteractiveRequired] = useState(false);

  const updateStatus = (next: "loading" | "verified" | "error") => {
    setStatus(next);
    onStatusChangeRef.current?.(next);
  };

  const siteKey =
    (import.meta as any).env?.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY ||
    DEFAULT_SITE_KEY;

  useEffect(() => {
    let isMounted = true;

    const renderWidget = () => {
      if (!containerRef.current || !window.turnstile) return;

      try {
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore removal errors
          }
        }

        const id = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          appearance: invisible ? "interaction-only" : "always",
          size: "normal",
          callback: (receivedToken: string) => {
            if (!isMounted) return;
            setInteractiveRequired(false);
            updateStatus("verified");
            onInteractiveChangeRef.current?.(false);
            onTokenChangeRef.current(receivedToken);
          },
          "before-interactive-callback": () => {
            if (!isMounted) return;
            setInteractiveRequired(true);
            onInteractiveChangeRef.current?.(true);
            if (invisible) {
              // Never render an unexpected checkbox over Hero; surface our unified modal on action instead.
              updateStatus("error");
              onTokenChangeRef.current("");
            }
          },
          "after-interactive-callback": () => {
            if (!isMounted) return;
            setInteractiveRequired(false);
            onInteractiveChangeRef.current?.(false);
          },
          "error-callback": () => {
            if (!isMounted) return;
            updateStatus("error");
            onTokenChangeRef.current("");
          },
          "expired-callback": () => {
            if (!isMounted) return;
            updateStatus("loading");
            onTokenChangeRef.current("");
          },
        });

        widgetIdRef.current = id;
      } catch (err) {
        console.warn("Turnstile render warning:", err);
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector(
        'script[src*="challenges.cloudflare.com/turnstile"]',
      );
      if (!existingScript) {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = () => {
          if (isMounted) renderWidget();
        };
        script.onerror = () => {
          if (isMounted) updateStatus("error");
        };
        document.head.appendChild(script);
      } else {
        const interval = setInterval(() => {
          if (window.turnstile) {
            clearInterval(interval);
            if (isMounted) renderWidget();
          }
        }, 100);
        return () => {
          isMounted = false;
          clearInterval(interval);
        };
      }
    }

    return () => {
      isMounted = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, theme, invisible]);

  useEffect(() => {
    if (!resetTrigger) return;
    setInteractiveRequired(false);
    updateStatus("loading");
    onInteractiveChangeRef.current?.(false);
    onTokenChangeRef.current("");
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore widget reset race
      }
    }
  }, [resetTrigger]);

  const handleManualRetry = () => {
    setInteractiveRequired(false);
    updateStatus("loading");
    onInteractiveChangeRef.current?.(false);
    onTokenChangeRef.current("");
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  };

  if (invisible) {
    // Keep non-hidden in normal viewport flow while interaction-only stays collapsed;
    // hide immediately if Cloudflare asks for interactive UI so Hero stays clean.
    return (
      <div
        ref={containerRef}
        id={`cf-turnstile-silent-${reactId}`}
        className={
          interactiveRequired
            ? "hidden"
            : "fixed bottom-0 left-0 z-10 pointer-events-none"
        }
        aria-hidden="true"
      />
    );
  }

  if (variant === "embedded") {
    return (
      <div className={`space-y-3 ${className}`}>
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5DFD5] bg-[#FAF8F4] px-3 py-3.5 min-h-[96px]">
          <div
            ref={containerRef}
            id={`cf-turnstile-widget-${reactId}`}
            className="flex justify-center"
          />
          {status === "loading" && (
            <p className="mt-2 text-[11px] font-mono text-[#64748B] text-center">
              Running quick Cloudflare verification…
            </p>
          )}
        </div>

        {status === "error" && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#B91C1C] font-mono leading-snug">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>Security check couldn&apos;t load. Please retry.</span>
            </div>
            <button
              type="button"
              onClick={handleManualRetry}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D4CBBF] bg-white hover:bg-[#FAF8F5] text-[11px] font-mono font-bold text-[#18181B] shadow-2xs shrink-0 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-[#DCD5C9] bg-[#FFFDF9] p-3.5 shadow-2xs transition-all ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
            {status === "verified" ? (
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
            ) : status === "error" ? (
              <AlertTriangle className="w-4 h-4 text-[#D97706]" />
            ) : (
              <Shield className="w-4 h-4 text-[#2563EB]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold text-[#18181B]">
                Cloudflare Turnstile Defense
              </span>
              {status === "verified" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] border border-[#86EFAC] px-2 py-0.5 text-[10px] font-mono font-bold text-[#166534]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a] animate-pulse" />
                  Verified Human
                </span>
              ) : status === "error" ? (
                <span className="rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-mono font-bold text-[#B91C1C]">
                  Check Required
                </span>
              ) : (
                <span className="rounded-full bg-[#F4F8FF] border border-[#BFDBFE] px-2 py-0.5 text-[10px] font-mono text-[#1E40AF]">
                  Security Handshake
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#64748B] font-mono leading-snug">
              {status === "verified"
                ? "Verified once — protected against automated scraping."
                : status === "error"
                  ? "Verification challenge didn't complete. Please retry."
                  : "Checking browser environment integrity…"}
            </p>
          </div>
        </div>

        {status === "error" && (
          <button
            type="button"
            onClick={handleManualRetry}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CDC5B7] bg-white hover:bg-[#F8FAFC] text-[11px] font-mono font-bold text-[#334155] shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={12} />
            <span>Verify Again</span>
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-center min-h-[65px] overflow-x-auto">
        <div
          ref={containerRef}
          id={`cf-turnstile-widget-${reactId}`}
          className="flex justify-center"
        />
      </div>
    </div>
  );
};
