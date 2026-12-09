import React, { Suspense, lazy, memo, useMemo, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowUpRight,
  Check,
  Copy,
  Github,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MessageCircle,
  PhoneCall,
  Sparkles,
} from "lucide-react";
import { normalizeChatMarkdown } from "../utils/portfolioHelpers.ts";
import {
  DEFAULT_RECIPIENT_EMAIL,
  type ChatContactChannel,
  type InlineContactChannelTarget,
  type SocialPlatform,
  getContactChipLabel,
  resolveInlineContactTrigger,
  resolveInlineSocialTrigger,
} from "../shared/contactChannels.ts";

const DEFAULT_SOCIAL_CHIP_STYLE = {
  className:
    "bg-[#FAF8F3] border-[#CBD5E1] text-[#1E293B] hover:bg-[#EFF6FF] hover:border-[#2563EB]",
  renderIcon: () => <Globe className="w-3 h-3 text-[#2563EB] shrink-0" />,
};

const XIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const StackOverflowIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.986 21.865v-6.404h2.134V24H2.88v-8.539h2.13v6.404h13.976zM7.108 17.604h9.545v-2.134H7.108v2.134zm.372-4.52l9.24 2.378.539-2.064-9.24-2.378-.539 2.064zm1.748-4.385l8.47 4.417.973-1.89-8.47-4.417-.973 1.89zm3.32-4.32l7.107 6.444 1.41-1.57-7.107-6.444-1.41 1.57zm5.55-4.379l-1.82 1.096 5.16 8.08 1.82-1.096-5.16-8.08z" />
  </svg>
);

const SOCIAL_CHIP_CONFIG: Record<
  SocialPlatform,
  { className: string; renderIcon: () => React.ReactNode }
> = {
  linkedin: {
    className:
      "bg-[#FAFBFD] border-[#BFDBFE] text-[#1E3A8A] hover:bg-[#EFF6FF] hover:border-[#2563EB]",
    renderIcon: () => <Linkedin className="w-3 h-3 text-[#2563EB] shrink-0" />,
  },
  github: {
    className:
      "bg-[#F8FAFC] border-[#CBD5E1] text-[#1E293B] hover:bg-[#EFF2F6] hover:border-[#334155]",
    renderIcon: () => <Github className="w-3 h-3 text-[#18181B] shrink-0" />,
  },
  x: {
    className:
      "bg-[#FAFAFB] border-[#D4D4D8] text-[#18181B] hover:bg-[#F4F4F5] hover:border-[#18181B]",
    renderIcon: () => <XIcon className="w-3 h-3 text-[#18181B] shrink-0" />,
  },
  instagram: {
    className:
      "bg-[#FFFAFC] border-[#FBCFE8] text-[#831843] hover:bg-[#FDF2F8] hover:border-[#DB2777]",
    renderIcon: () => <Instagram className="w-3 h-3 text-[#DB2777] shrink-0" />,
  },
  stackoverflow: {
    className:
      "bg-[#FFFCF8] border-[#FED7AA] text-[#9A3412] hover:bg-[#FFF7ED] hover:border-[#EA580C]",
    renderIcon: () => (
      <StackOverflowIcon className="w-3 h-3 text-[#EA580C] shrink-0" />
    ),
  },
};

const MermaidDiagram = lazy(() =>
  import("./MermaidDiagram").then((mod) => ({ default: mod.MermaidDiagram }))
);

function extractReactNodeText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractReactNodeText).join("");
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractReactNodeText(props.children);
  }
  return "";
}

function isInlineTriggerActive(
  channel: InlineContactChannelTarget,
  activeChannels?: ReadonlySet<ChatContactChannel>,
): boolean {
  if (!activeChannels || activeChannels.size === 0) return false;
  if (channel === "all") return activeChannels.size > 0;
  return activeChannels.has(channel);
}

interface MarkdownRendererProps {
  content: string;
  className?: string;
  activeChannels?: ReadonlySet<ChatContactChannel>;
  onToggleChannel?: (
    channel: InlineContactChannelTarget,
    templateId?: string,
  ) => void;
}

const CodeBlock: React.FC<{
  codeString: string;
  language?: string;
}> = memo(({ codeString, language }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codeString);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = codeString;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore copy error
    }
  };

  return (
    <div className="my-3 rounded-xl bg-[#1E1E2E] text-[#E2E8F0] border border-[#2D3142] overflow-hidden text-xs font-mono shadow-sm">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#181825] border-b border-[#2D3142] text-[10px] text-[#A6ADC8]">
        <span className="font-semibold uppercase tracking-wider">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-[#A6ADC8] hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#A6E3A1]" />
              <span className="text-[#A6E3A1]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto custom-scrollbar leading-relaxed">
        <code>{codeString}</code>
      </pre>
    </div>
  );
});

function renderAnchorElement(params: {
  href?: string;
  children: React.ReactNode;
  activeChannels?: ReadonlySet<ChatContactChannel>;
  onToggleChannel?: (
    channel: InlineContactChannelTarget,
    templateId?: string,
  ) => void;
  currentOrigin: string | null;
  props: React.AnchorHTMLAttributes<HTMLAnchorElement>;
}) {
  const { href, children, activeChannels, onToggleChannel, currentOrigin, props } =
    params;

  if (onToggleChannel) {
    const linkText = extractReactNodeText(children);
    const contactTrigger = resolveInlineContactTrigger(
      href,
      linkText,
      currentOrigin,
    );

    if (contactTrigger) {
      const active = isInlineTriggerActive(
        contactTrigger.channel,
        activeChannels,
      );
      const channelStyle =
        contactTrigger.channel === "whatsapp"
          ? active
            ? "bg-[#ECFDF5] border-[#059669] text-[#065F46] shadow-2xs"
            : "bg-[#ECFDF5]/60 border-[#A7F3D0] text-[#047857] hover:bg-[#ECFDF5]"
          : contactTrigger.channel === "call"
            ? active
              ? "bg-[#FEF3C7] border-[#D97706] text-[#92400E] shadow-2xs"
              : "bg-[#FEF3C7]/60 border-[#FDE68A] text-[#92400E] hover:bg-[#FEF3C7]"
            : active
              ? "bg-[#E2E8F0] border-[#475569] text-[#0F172A] shadow-2xs"
              : "bg-[#F1F5F9] border-[#CBD5E1] text-[#1E293B] hover:bg-[#E2E8F0]/75";

      const IconComponent =
        contactTrigger.channel === "whatsapp"
          ? MessageCircle
          : contactTrigger.channel === "call"
            ? PhoneCall
            : contactTrigger.channel === "email"
              ? Mail
              : Sparkles;

      const chipLabel = getContactChipLabel(contactTrigger.channel);
      const emailDetail =
        contactTrigger.channel === "email" && DEFAULT_RECIPIENT_EMAIL
          ? ` (${DEFAULT_RECIPIENT_EMAIL})`
          : "";

      return (
        <button
          type="button"
          onClick={() =>
            onToggleChannel(contactTrigger.channel, contactTrigger.templateId)
          }
          aria-pressed={active}
          title={
            active
              ? `Click to hide ${chipLabel}${emailDetail} preview below`
              : `Click to open ${chipLabel}${emailDetail} right here in chat`
          }
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 my-0.5 rounded-md border font-mono text-[11px] font-bold transition-colors align-baseline cursor-pointer ${channelStyle}`}
        >
          <IconComponent className="w-3 h-3 shrink-0" />
          <span>{chipLabel}</span>
        </button>
      );
    }
  }

  const socialTrigger = resolveInlineSocialTrigger(href);
  if (socialTrigger) {
    const config =
      SOCIAL_CHIP_CONFIG[socialTrigger.platform] || DEFAULT_SOCIAL_CHIP_STYLE;
    return (
      <a
        href={socialTrigger.url}
        target="_blank"
        rel="noopener noreferrer"
        data-social-chip={socialTrigger.platform}
        aria-label={`Open ${socialTrigger.label} profile in a new tab`}
        title={`Open Altaj Virani's ${socialTrigger.label} profile (${socialTrigger.handle}) in a new tab`}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 my-0.5 rounded-md border font-mono text-[11px] font-bold transition-colors align-baseline cursor-pointer no-underline hover:no-underline ${config.className}`}
        {...props}
      >
        {config.renderIcon()}
        <span>{socialTrigger.label}</span>
        <ArrowUpRight className="w-2.5 h-2.5 opacity-65 shrink-0" />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#2563EB] hover:underline font-semibold inline-flex items-center gap-0.5"
      {...props}
    >
      {children}
    </a>
  );
}

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ node, ...props }) => (
    <h1
      className="text-base font-bold font-display text-[#18181B] mt-3 mb-1.5 border-b border-[#DCD5C9]/60 pb-1"
      {...props}
    />
  ),
  h2: ({ node, ...props }) => (
    <h2
      className="text-sm font-bold font-display text-[#18181B] mt-2.5 mb-1"
      {...props}
    />
  ),
  h3: ({ node, ...props }) => (
    <h3
      className="text-xs sm:text-sm font-bold font-display text-[#18181B] mt-2 mb-1"
      {...props}
    />
  ),
  h4: ({ node, ...props }) => (
    <h4
      className="text-xs font-bold text-[#18181B] mt-1.5 mb-0.5"
      {...props}
    />
  ),
  p: ({ node, ...props }) => (
    <p className="my-1.5 leading-relaxed text-xs sm:text-sm text-[#27272A]" {...props} />
  ),
  ul: ({ node, ...props }) => (
    <ul
      className="list-disc pl-5 my-2 space-y-1 text-xs sm:text-sm text-[#27272A] [&>li::marker]:text-[#2563EB] [&_ul]:list-[circle] [&_ul]:pl-5 [&_ul]:my-1 [&_ul_ul]:list-[square]"
      {...props}
    />
  ),
  ol: ({ node, ...props }) => (
    <ol
      className="list-decimal pl-5 my-2 space-y-1 text-xs sm:text-sm text-[#27272A] [&>li::marker]:text-[#2563EB] [&>li::marker]:font-semibold [&_ol]:pl-5 [&_ol]:my-1"
      {...props}
    />
  ),
  li: ({ node, ...props }) => (
    <li className="leading-relaxed pl-0.5 [&>p]:my-0.5" {...props} />
  ),
  blockquote: ({ node, ...props }) => (
    <blockquote
      className="border-l-2 border-[#2563EB] pl-3 my-2 text-[#52525B] italic bg-[#F4EFE6]/60 py-1 rounded-r text-xs sm:text-sm"
      {...props}
    />
  ),
  a: ({ node, href, children, ...props }) =>
    renderAnchorElement({
      href,
      children,
      currentOrigin: null,
      props,
    }),
  pre: ({ children }) => {
    const codeElement = React.Children.toArray(children)[0];
    if (React.isValidElement(codeElement)) {
      const codeProps = codeElement.props as {
        className?: string;
        children?: React.ReactNode;
      };
      const cls = codeProps.className || "";
      const match = /language-([\w-]+)/i.exec(cls);
      const language = match ? match[1] : "";
      const codeString = String(codeProps.children || "").replace(/\n$/, "");
      if (language.toLowerCase() === "mermaid") {
        return (
          <Suspense
            fallback={
              <div className="my-2.5 rounded-xl border border-[#DCD5C9] bg-[#FAF8F3] px-4 py-6 text-center text-xs text-[#52525B]">
                Loading diagram viewer…
              </div>
            }
          >
            <MermaidDiagram code={codeString} />
          </Suspense>
        );
      }
      return <CodeBlock codeString={codeString} language={language} />;
    }
    return (
      <pre className="p-3 overflow-x-auto custom-scrollbar bg-[#1E1E2E] text-[#E2E8F0] rounded-xl my-2 text-xs font-mono">
        {children}
      </pre>
    );
  },
  code: ({ node, className, children, ...rest }) => (
    <code
      className="px-1.5 py-0.5 rounded bg-[#E4DCCE] text-[#1E3A8A] font-mono text-[11px] font-semibold border border-[#DCD5C9]"
      {...rest}
    >
      {children}
    </code>
  ),
  table: ({ node, ...props }) => (
    <div className="my-2.5 overflow-x-auto custom-scrollbar rounded-xl border border-[#DCD5C9] bg-white/70 shadow-sm">
      <table className="min-w-full divide-y divide-[#DCD5C9] text-xs font-mono" {...props} />
    </div>
  ),
  thead: ({ node, ...props }) => <thead className="bg-[#FAF8F3]" {...props} />,
  th: ({ node, ...props }) => (
    <th
      className="px-3 py-1.5 text-left font-bold text-[#18181B] text-[11px] uppercase tracking-wider"
      {...props}
    />
  ),
  td: ({ node, ...props }) => (
    <td className="px-3 py-1.5 text-[#27272A] border-t border-[#E4DCCE]" {...props} />
  ),
  hr: ({ node, ...props }) => <hr className="my-3 border-t border-[#DCD5C9]" {...props} />,
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = memo(({
  content,
  className = "",
  activeChannels,
  onToggleChannel,
}) => {
  const normalizedContent = useMemo(
    () => normalizeChatMarkdown(content),
    [content],
  );

  const components = useMemo<Components>(() => {
    const currentOrigin =
      typeof window !== "undefined" ? window.location.origin : null;

    return {
      ...MARKDOWN_COMPONENTS,
      a: ({ node, href, children, ...props }) =>
        renderAnchorElement({
          href,
          children,
          activeChannels,
          onToggleChannel,
          currentOrigin,
          props,
        }),
    };
  }, [activeChannels, onToggleChannel]);

  return (
    <div className={`markdown-body text-[#27272A] leading-relaxed ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
});
