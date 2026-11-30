import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  PhoneCall,
} from "lucide-react";
import {
  type ContactAssistantAction,
  type DirectChannel,
  copyTextToClipboard,
  getEmailClientLabel,
  openEmailClientWindow,
} from "../shared/contactChannels.ts";

interface ChatActionTrayProps {
  actions: ContactAssistantAction[];
  onSyncToForm?: (
    action: ContactAssistantAction,
    opts?: { focusSection?: boolean },
  ) => void;
  onLaunchChannel?: (channel: DirectChannel, customText?: string) => void;
  resolvingChannel?: DirectChannel | null;
}

export const ChatActionTray: React.FC<ChatActionTrayProps> = ({
  actions,
  onSyncToForm,
  onLaunchChannel,
  resolvingChannel = null,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!actions || actions.length === 0) return null;

  const handleCopyText = async (actionId: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedId(actionId);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId(null);
      copyTimerRef.current = null;
    }, 2000);
  };

  return (
    <div className="mt-3 space-y-2.5">
      {actions.map((action) => {
        if (action.type === "email-inquiry") {
          const clientLabel = getEmailClientLabel(action.client);
          const isCopied = copiedId === action.id;

          return (
            <div
              key={action.id}
              className="rounded-xl border border-[#D4CBBF] bg-[#FFFDF9] p-3 text-xs shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-mono font-bold text-[#18181B]">
                  <Mail className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                  <span>Email Draft Ready</span>
                </div>
                <span className="px-2 py-0.5 rounded border border-[#E5DFD5] bg-[#F5F2EB] font-mono text-[10px] font-semibold text-[#52525B]">
                  {clientLabel}
                </span>
              </div>

              <div className="rounded-lg border border-[#E5DFD5] bg-[#FAF8F5] p-2.5 space-y-1 text-[11px] text-[#3F3F46] mb-2.5">
                <div className="font-mono text-[#18181B] truncate">
                  <span className="text-[#71717A]">Subject: </span>
                  {action.draft.subject}
                </div>
                <div className="font-mono text-[#52525B] truncate">
                  <span className="text-[#71717A]">From: </span>
                  {action.draft.name} ({action.draft.email})
                </div>
                <p className="text-[#3F3F46] whitespace-pre-wrap line-clamp-4 pt-1 border-t border-[#E5DFD5]/70">
                  {action.draft.message}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    openEmailClientWindow(action.client, action.urls);
                    onSyncToForm?.(action, { focusSection: false });
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#18181B] hover:bg-[#4F46E5] text-white font-semibold text-[11px] transition-colors cursor-pointer"
                >
                  <span>Open in {clientLabel}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(action.id, action.urls.formattedText)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBBF] bg-white hover:bg-[#FAF8F5] text-[#18181B] font-medium text-[11px] transition-colors cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3 text-[#059669]" />
                      <span className="text-[#059669] font-semibold">
                        Copied
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#52525B]" />
                      <span>Copy Draft</span>
                    </>
                  )}
                </button>

                {onSyncToForm && (
                  <button
                    type="button"
                    onClick={() => onSyncToForm(action, { focusSection: true })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBBF] bg-white hover:bg-[#FAF8F5] text-[#18181B] font-medium text-[11px] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3 text-[#4F46E5]" />
                    <span>Edit in Form</span>
                  </button>
                )}
              </div>
            </div>
          );
        }

        if (action.type === "whatsapp-message") {
          const isCopied = copiedId === action.id;
          const isResolving = resolvingChannel === "whatsapp";

          return (
            <div
              key={action.id}
              className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3 text-xs shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 font-mono font-bold text-[#065F46]">
                  <MessageCircle className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  <span>WhatsApp Draft Ready</span>
                </div>
                <span className="px-2 py-0.5 rounded border border-[#A7F3D0] bg-white font-mono text-[10px] font-semibold text-[#047857]">
                  Prefilled
                </span>
              </div>

              <div className="rounded-lg border border-[#A7F3D0] bg-white p-2.5 text-[11px] text-[#18181B] whitespace-pre-wrap max-h-28 overflow-y-auto mb-2.5">
                {action.formattedText}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {onLaunchChannel && (
                  <button
                    type="button"
                    disabled={resolvingChannel !== null}
                    onClick={() =>
                      onLaunchChannel("whatsapp", action.formattedText)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    {isResolving ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Opening...</span>
                      </>
                    ) : (
                      <>
                        <MessageCircle className="w-3 h-3 shrink-0" />
                        <span>Send via WhatsApp</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleCopyText(action.id, action.formattedText)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBBF] bg-white hover:bg-[#FAF8F5] text-[#18181B] font-medium text-[11px] transition-colors cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3 text-[#059669]" />
                      <span className="text-[#059669] font-semibold">
                        Copied
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#52525B]" />
                      <span>Copy Message</span>
                    </>
                  )}
                </button>

                {onSyncToForm && (
                  <button
                    type="button"
                    onClick={() => onSyncToForm(action, { focusSection: true })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBBF] bg-white hover:bg-[#FAF8F5] text-[#18181B] font-medium text-[11px] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3 text-[#059669]" />
                    <span>Edit in Form</span>
                  </button>
                )}
              </div>
            </div>
          );
        }

        // action.type === "phone-call"
        const isResolvingCall = resolvingChannel === "call";

        return (
          <div
            key={action.id}
            className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/45 p-3 text-xs shadow-xs flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-mono font-bold text-[#92400E]">
                <PhoneCall className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                <span>{action.label}</span>
              </div>
              <p className="text-[11px] text-[#78350F]">
                Verified one-tap dialer launch — direct number remains private.
              </p>
            </div>

            {onLaunchChannel && (
              <button
                type="button"
                disabled={resolvingChannel !== null}
                onClick={() => onLaunchChannel("call")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181B] hover:bg-[#D97706] disabled:opacity-60 text-white font-semibold text-[11px] transition-colors cursor-pointer shrink-0"
              >
                {isResolvingCall ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <PhoneCall className="w-3 h-3 shrink-0" />
                    <span>Call Direct Line</span>
                  </>
                )}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
