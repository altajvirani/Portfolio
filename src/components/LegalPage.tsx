import React, { useEffect } from "react";
import { ArrowLeft, ShieldCheck, FileText, AlertTriangle } from "lucide-react";

export type RouteViewMode = "privacy" | "terms" | "not-found";

interface RouteSection {
  heading: string;
  body: string;
}

const LEGAL_COPY: Record<
  "privacy" | "terms",
  {
    badge: string;
    title: string;
    subtitle: string;
    sections: RouteSection[];
  }
> = {
  privacy: {
    badge: "Privacy Policy",
    title: "Data & Privacy Notice",
    subtitle:
      "How this portfolio, Grounded AI Twin, and security controls handle visitor requests.",
    sections: [
      {
        heading: "1. Public Portfolio Browsing",
        body: "Public browsing does not require user accounts, tracking pixels, or advertising cookies. Essential font and security verification assets are loaded only as needed to render the interface.",
      },
      {
        heading: "2. Grounded AI Twin & Contact Requests",
        body: "Questions submitted to the AI Twin are sent to the Gemini API solely to answer questions grounded in verified resume and portfolio records. Rate-limiting metadata is tracked transiently via server infrastructure to prevent abuse. Contact messages open in your own email client rather than being stored in a marketing database.",
      },
      {
        heading: "3. Bot Protection & Administrative Access",
        body: "Public interactive endpoints are protected by Cloudflare Turnstile verification. Administrative routes under /admin and MCP management endpoints are restricted exclusively to allowlisted administrator accounts authenticated via Google OAuth 2.0 with HTTP-only session cookies.",
      },
      {
        heading: "4. Contact",
        body: "For questions about privacy or data removal, reach out to altajatwork@gmail.com.",
      },
    ],
  },
  terms: {
    badge: "Terms of Service",
    title: "Portfolio & AI Twin Terms",
    subtitle:
      "Guidelines covering acceptable use, informational accuracy, and intellectual property.",
    sections: [
      {
        heading: "1. Informational Purpose",
        body: "Content on this site presents verified engineering history, project case studies, and interactive demonstrations for informational and recruitment evaluation.",
      },
      {
        heading: "2. Grounded AI Twin Responses",
        body: "The AI Twin operates with anti-hallucination grounding rules tied to canonical resume records. Automated summaries are provided as-is and should be cross-checked against the linked primary credentials when exact verification is required.",
      },
      {
        heading: "3. Acceptable Use",
        body: "Automated scraping, abuse of rate limits, probing administrative endpoints, or attempting to bypass Cloudflare Turnstile protections is prohibited.",
      },
      {
        heading: "4. Intellectual Property",
        body: "Unless otherwise noted under individual open-source repositories, site presentation, writing, and visual assets belong to Altaj Virani.",
      },
    ],
  },
};

interface LegalPageProps {
  mode: RouteViewMode;
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode }) => {
  useEffect(() => {
    const prevTitle = document.title;
    if (mode === "privacy") {
      document.title = "Privacy Policy | Altaj Virani";
    } else if (mode === "terms") {
      document.title = "Terms of Service | Altaj Virani";
    } else {
      document.title = "404 — Page Not Found | Altaj Virani";
    }
    return () => {
      document.title = prevTitle;
    };
  }, [mode]);

  if (mode === "not-found") {
    return (
      <main className="min-h-screen bg-[#F7F4EE] text-[#18181B] paper-grain flex items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-md w-full rounded-2xl skeuo-card p-6 sm:p-8 text-center space-y-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-mono font-bold">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>HTTP 404 · Route Not Found</span>
          </div>
          <h1 className="text-2xl font-extrabold font-display tracking-tight">
            Page Not Found
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed">
            The route you requested does not exist or has moved. Return to the
            main portfolio to explore projects, experience, and the Grounded AI
            Twin.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <a
              href="/"
              className="min-h-[40px] px-4 py-2 rounded-xl skeuo-btn-cobalt text-white text-xs font-mono font-bold inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return Home</span>
            </a>
            <a
              href="/privacy"
              className="min-h-[40px] px-3.5 py-2 rounded-xl skeuo-btn-ivory text-[#18181B] text-xs font-mono font-bold inline-flex items-center"
            >
              Privacy
            </a>
            <a
              href="/terms"
              className="min-h-[40px] px-3.5 py-2 rounded-xl skeuo-btn-ivory text-[#18181B] text-xs font-mono font-bold inline-flex items-center"
            >
              Terms
            </a>
          </div>
        </div>
      </main>
    );
  }

  const content = LEGAL_COPY[mode];
  const Icon = mode === "privacy" ? ShieldCheck : FileText;

  return (
    <main className="min-h-screen bg-[#F7F4EE] text-[#18181B] paper-grain py-12 sm:py-16 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="/"
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl skeuo-btn-ivory text-xs font-mono font-bold text-[#18181B] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Back to Portfolio</span>
          </a>
          <div className="flex items-center gap-3 text-xs font-mono">
            <a
              href="/privacy"
              className={
                mode === "privacy"
                  ? "font-bold text-[#2563EB] underline underline-offset-4"
                  : "text-[#52525B] hover:text-[#18181B]"
              }
            >
              Privacy Policy
            </a>
            <span aria-hidden="true" className="text-[#A1A1AA]">
              ·
            </span>
            <a
              href="/terms"
              className={
                mode === "terms"
                  ? "font-bold text-[#2563EB] underline underline-offset-4"
                  : "text-[#52525B] hover:text-[#18181B]"
              }
            >
              Terms of Service
            </a>
          </div>
        </div>

        <article className="rounded-2xl bg-white border border-[#D8D0C1] p-6 sm:p-10 shadow-sm space-y-6">
          <header className="space-y-2 border-b border-[#E5DFD5] pb-5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-mono font-bold text-[#1D4ED8]">
              <Icon className="w-3.5 h-3.5" />
              <span>{content.badge}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[#18181B]">
              {content.title}
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed">
              {content.subtitle}
            </p>
          </header>

          <div className="space-y-5">
            {content.sections.map((section) => (
              <section key={section.heading} className="space-y-1.5">
                <h2 className="text-base font-bold font-display text-[#18181B]">
                  {section.heading}
                </h2>
                <p className="text-sm text-[#3F3F46] leading-relaxed">
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </main>
  );
};
