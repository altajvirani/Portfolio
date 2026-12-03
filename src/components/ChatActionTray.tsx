import React, { memo, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  Eye,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  PhoneCall,
  RotateCcw,
} from "lucide-react";
import {
  type ContactAssistantAction,
  type DirectChannel,
  type EmailClient,
  type EmailDraft,
  type WhatsAppDraft,
  DEFAULT_RECIPIENT_EMAIL,
  EMAIL_CLIENTS,
  EMAIL_PRESETS,
  WHATSAPP_PRESETS,
  backupEmailInquiry,
  buildEmailClientUrls,
  copyTextToClipboard,
  formatWhatsAppMessage,
  getEmailClientLabel,
  openEmailClientWindow,
  validateEmailInquiry,
  validateWhatsAppInquiry,
} from "../shared/contactChannels.ts";

export interface ActionDraftPatch {
  client?: EmailClient;
  draft?: EmailDraft | WhatsAppDraft;
  formattedText?: string;
  needsCompletion?: boolean;
}

interface ChatActionTrayProps {
  actions: ContactAssistantAction[];
  onLaunchChannel?: (channel: DirectChannel, customText?: string) => void;
  resolvingChannel?: DirectChannel | null;
  onActionDraftChange?: (actionId: string, patch: ActionDraftPatch) => void;
}

const InChatEmailCard: React.FC<{
  action: Extract<ContactAssistantAction, { type: "email-inquiry" }>;
  onDraftChange?: (actionId: string, patch: ActionDraftPatch) => void;
}> = memo(({ action, onDraftChange }) => {
  const [draft, setDraft] = useState<EmailDraft>(action.draft);
  const [client, setClient] = useState<EmailClient>(action.client);
  const [isEditing, setIsEditing] = useState<boolean>(
    Boolean(action.needsCompletion),
  );
  const [error, setError] = useState<string | null>(null);
  const [launchedClient, setLaunchedClient] = useState<EmailClient | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const scheduleSync = (
    nextDraft: EmailDraft,
    nextClient: EmailClient,
    immediate = false,
  ) => {
    if (!onDraftChange) return;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const emit = () => {
      onDraftChange(action.id, {
        client: nextClient,
        draft: nextDraft,
        needsCompletion: !(
          nextDraft.name.trim() &&
          nextDraft.email.trim() &&
          nextDraft.message.trim()
        ),
      });
    };
    if (immediate) {
      emit();
    } else {
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        emit();
      }, 400);
    }
  };

  const currentUrls = buildEmailClientUrls(DEFAULT_RECIPIENT_EMAIL, {
    name: draft.name.trim() || "Visitor",
    email: draft.email.trim() || "",
    subject: draft.subject,
    message: draft.message,
  });
  const clientLabel = getEmailClientLabel(client);

  const handleLaunchEmail = () => {
    setError(null);
    const validation = validateEmailInquiry({ ...draft, client });
    if (!validation.valid || !validation.sanitized) {
      setIsEditing(true);
      setError(
        validation.error ||
          "Please provide your name, email address, and message.",
      );
      return;
    }

    const urls = buildEmailClientUrls(
      DEFAULT_RECIPIENT_EMAIL,
      validation.sanitized,
    );
    openEmailClientWindow(client, urls);
    setLaunchedClient(client);
    void backupEmailInquiry(validation.sanitized);
  };

  const handleCopyDraft = async () => {
    const ok = await copyTextToClipboard(currentUrls.formattedText);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  };

  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]/75 p-3 text-xs shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono font-bold text-[#1E293B]">
          <Mail className="w-3.5 h-3.5 text-[#475569] shrink-0" />
          <span>In-Chat Email Composer</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] font-mono text-[10px] font-bold text-[#1E293B]">
            {clientLabel}
          </span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsEditing((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md skeuo-btn-ivory font-mono text-[10px] font-bold text-[#18181B] cursor-pointer"
          >
            {isEditing ? (
              <>
                <Eye className="w-3 h-3 text-[#475569]" />
                <span>Preview</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3 h-3 text-[#475569]" />
                <span>Edit / Templates</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-mono text-[#B91C1C] flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {launchedClient && (
        <div className="p-2 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-mono text-[#065F46] flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          <span>
            Opened in {getEmailClientLabel(launchedClient)} for{" "}
            {DEFAULT_RECIPIENT_EMAIL} — review &amp; press Send.
          </span>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-2.5 pt-0.5">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#334155] block">
              Quick Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EMAIL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDraft((prev) => {
                      const next = {
                        ...prev,
                        subject: preset.subject,
                        message: preset.buildMessage(prev.name.trim() || undefined),
                      };
                      scheduleSync(next, client, true);
                      return next;
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg skeuo-btn-ivory font-mono text-[10px] font-bold text-[#334155] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#475569]" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={draft.name}
              onChange={(e) => {
                if (error) setError(null);
                const val = e.target.value;
                setDraft((prev) => {
                  const next = { ...prev, name: val };
                  scheduleSync(next, client);
                  return next;
                });
              }}
              placeholder="Your Name *"
              aria-label="Your name for email"
              className="w-full px-2.5 py-2 rounded-lg bg-[#FBF8F1] border border-[#D8D0C1] shadow-[inset_0_1px_3px_rgba(24,24,27,0.06)] focus:bg-white focus:border-[#475569] focus:outline-none text-[11px] font-mono text-[#18181B]"
            />
            <input
              type="email"
              value={draft.email}
              onChange={(e) => {
                if (error) setError(null);
                const val = e.target.value;
                setDraft((prev) => {
                  const next = { ...prev, email: val };
                  scheduleSync(next, client);
                  return next;
                });
              }}
              placeholder="Your Email *"
              aria-label="Your email address"
              className="w-full px-2.5 py-2 rounded-lg bg-[#FBF8F1] border border-[#D8D0C1] shadow-[inset_0_1px_3px_rgba(24,24,27,0.06)] focus:bg-white focus:border-[#475569] focus:outline-none text-[11px] font-mono text-[#18181B]"
            />
          </div>

          <input
            type="text"
            value={draft.subject}
            onChange={(e) => {
              const val = e.target.value;
              setDraft((prev) => {
                const next = { ...prev, subject: val };
                scheduleSync(next, client);
                return next;
              });
            }}
            placeholder="Subject"
            aria-label="Email subject"
            className="w-full px-2.5 py-2 rounded-lg bg-[#FBF8F1] border border-[#D8D0C1] shadow-[inset_0_1px_3px_rgba(24,24,27,0.06)] focus:bg-white focus:border-[#475569] focus:outline-none text-[11px] font-mono text-[#18181B]"
          />

          <textarea
            rows={3}
            value={draft.message}
            onChange={(e) => {
              if (error) setError(null);
              const val = e.target.value;
              setDraft((prev) => {
                const next = { ...prev, message: val };
                scheduleSync(next, client);
                return next;
              });
            }}
            placeholder="Write or refine your message *"
            aria-label="Email message body"
            className="w-full px-2.5 py-2 rounded-lg bg-[#FBF8F1] border border-[#D8D0C1] shadow-[inset_0_1px_3px_rgba(24,24,27,0.06)] focus:bg-white focus:border-[#475569] focus:outline-none text-[11px] font-mono text-[#18181B] resize-y"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {EMAIL_CLIENTS.map((c) => {
              const selected = client === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setClient(c.id);
                    scheduleSync(draft, c.id, true);
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-left font-mono text-[10px] transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#F1F5F9] border-[#475569] text-[#1E293B] font-bold shadow-2xs"
                      : "bg-[#FBF8F1] border-[#D8D0C1] text-[#3F3F46] hover:bg-white"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-[#CBD5E1] bg-white p-2.5 space-y-1 text-[11px] text-[#334155]">
          <div className="font-mono text-[#18181B] truncate">
            <span className="text-[#64748B]">Subject: </span>
            {draft.subject || "Portfolio Inquiry"}
          </div>
          <div className="font-mono text-[#475569] truncate">
            <span className="text-[#64748B]">From: </span>
            {draft.name || "Not set yet"}{" "}
            {draft.email ? `(${draft.email})` : ""}
          </div>
          <p className="text-[#334155] whitespace-pre-wrap line-clamp-4 pt-1 border-t border-[#E2E8F0]">
            {draft.message}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleLaunchEmail}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl skeuo-btn-slate skeuo-sheen font-mono font-bold text-[11px] cursor-pointer"
        >
          <span>Open in {clientLabel}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleCopyDraft}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl skeuo-btn-ivory font-mono font-semibold text-[11px] text-[#18181B] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#059669]" />
              <span className="text-[#059669] font-bold">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-[#52525B]" />
              <span>Copy Draft</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={
            !draft.name.trim() &&
            !draft.email.trim() &&
            !draft.subject.trim() &&
            !draft.message.trim()
          }
          onClick={() => {
            setError(null);
            setLaunchedClient(null);
            setIsEditing(true);
            const cleared = { name: "", email: "", subject: "", message: "" };
            setDraft(cleared);
            scheduleSync(cleared, client, true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl skeuo-btn-ivory disabled:opacity-50 font-mono font-semibold text-[11px] text-[#18181B] cursor-pointer"
          aria-label="Clear in-chat email draft"
        >
          <RotateCcw className="w-3 h-3 text-[#52525B]" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
});

const InChatWhatsAppCard: React.FC<{
  action: Extract<ContactAssistantAction, { type: "whatsapp-message" }>;
  onLaunchChannel?: (channel: DirectChannel, customText?: string) => void;
  resolvingChannel: DirectChannel | null;
  onDraftChange?: (actionId: string, patch: ActionDraftPatch) => void;
}> = memo(({ action, onLaunchChannel, resolvingChannel, onDraftChange }) => {
  const [draft, setDraft] = useState<WhatsAppDraft>(action.draft);
  const [isEditing, setIsEditing] = useState<boolean>(
    Boolean(action.needsCompletion),
  );
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const scheduleSync = (nextDraft: WhatsAppDraft, immediate = false) => {
    if (!onDraftChange) return;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const emit = () => {
      const hasMsg = nextDraft.message.trim().length > 0;
      onDraftChange(action.id, {
        draft: nextDraft,
        formattedText: hasMsg ? formatWhatsAppMessage(nextDraft) : "",
        needsCompletion: !hasMsg,
      });
    };
    if (immediate) {
      emit();
    } else {
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        emit();
      }, 400);
    }
  };

  const liveFormatted =
    draft.message.trim().length > 0 ? formatWhatsAppMessage(draft) : "";

  const handleLaunchWhatsApp = () => {
    setError(null);
    const validation = validateWhatsAppInquiry(draft);
    if (!validation.valid || !validation.sanitized) {
      setIsEditing(true);
      setError(
        validation.error || "Please write a brief WhatsApp message first.",
      );
      return;
    }
    const text = formatWhatsAppMessage(validation.sanitized);
    onLaunchChannel?.("whatsapp", text);
  };

  const handleCopyText = async () => {
    if (!liveFormatted) return;
    const ok = await copyTextToClipboard(liveFormatted);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  };

  const isResolving = resolvingChannel === "whatsapp";

  return (
    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3 text-xs shadow-2xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono font-bold text-[#065F46]">
          <MessageCircle className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          <span>In-Chat WhatsApp Composer</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md border border-[#A7F3D0] bg-white font-mono text-[10px] font-bold text-[#047857]">
            Prefilled
          </span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsEditing((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md skeuo-btn-ivory font-mono text-[10px] font-bold text-[#065F46] cursor-pointer"
          >
            {isEditing ? (
              <>
                <Eye className="w-3 h-3 text-[#059669]" />
                <span>Preview</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3 h-3 text-[#059669]" />
                <span>Edit / Templates</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-mono text-[#B91C1C] flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-2 pt-0.5">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#065F46] block">
              Quick Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WHATSAPP_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDraft((prev) => {
                      const next = {
                        ...prev,
                        message: preset.buildMessage(prev.name.trim() || undefined),
                      };
                      scheduleSync(next, true);
                      return next;
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg skeuo-btn-ivory font-mono text-[10px] font-bold text-[#065F46] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={draft.name}
            onChange={(e) => {
              const val = e.target.value;
              setDraft((prev) => {
                const next = { ...prev, name: val };
                scheduleSync(next);
                return next;
              });
            }}
            placeholder="Your Name (optional)"
            aria-label="Your name for WhatsApp signature"
            className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#A7F3D0] shadow-[inset_0_1px_3px_rgba(6,78,59,0.06)] focus:border-[#059669] focus:outline-none text-[11px] font-mono text-[#18181B]"
          />

          <textarea
            rows={3}
            maxLength={1700}
            value={draft.message}
            onChange={(e) => {
              if (error) setError(null);
              const val = e.target.value;
              setDraft((prev) => {
                const next = { ...prev, message: val };
                scheduleSync(next);
                return next;
              });
            }}
            placeholder="Write your custom WhatsApp message *"
            aria-label="WhatsApp message body"
            className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#A7F3D0] shadow-[inset_0_1px_3px_rgba(6,78,59,0.06)] focus:border-[#059669] focus:outline-none text-[11px] font-mono text-[#18181B] resize-y"
          />
        </div>
      ) : (
        <div className="rounded-lg border border-[#A7F3D0] bg-white p-2.5 text-[11px] font-mono text-[#18181B] whitespace-pre-wrap max-h-28 overflow-y-auto custom-scrollbar">
          {liveFormatted}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {onLaunchChannel && (
          <button
            type="button"
            disabled={resolvingChannel !== null}
            onClick={handleLaunchWhatsApp}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl skeuo-btn-mint skeuo-sheen disabled:opacity-60 font-mono font-bold text-[11px] cursor-pointer"
          >
            {isResolving ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Verifying &amp; Opening…</span>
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
          disabled={!liveFormatted}
          onClick={handleCopyText}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl skeuo-btn-ivory disabled:opacity-50 font-mono font-semibold text-[11px] text-[#18181B] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#059669]" />
              <span className="text-[#059669] font-bold">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-[#52525B]" />
              <span>Copy Message</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!draft.name.trim() && !draft.message.trim()}
          onClick={() => {
            setError(null);
            setIsEditing(true);
            const cleared = { name: "", message: "" };
            setDraft(cleared);
            scheduleSync(cleared, true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl skeuo-btn-ivory disabled:opacity-50 font-mono font-semibold text-[11px] text-[#18181B] cursor-pointer"
          aria-label="Clear in-chat WhatsApp message"
        >
          <RotateCcw className="w-3 h-3 text-[#52525B]" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
});

export const ChatActionTray: React.FC<ChatActionTrayProps> = memo(({
  actions,
  onLaunchChannel,
  resolvingChannel = null,
  onActionDraftChange,
}) => {
  if (!actions || actions.length === 0) return null;

  return (
    <div className="mt-3 space-y-2.5">
      {actions.map((action) => {
        if (action.type === "email-inquiry") {
          return (
            <InChatEmailCard
              key={action.id}
              action={action}
              onDraftChange={onActionDraftChange}
            />
          );
        }

        if (action.type === "whatsapp-message") {
          return (
            <InChatWhatsAppCard
              key={action.id}
              action={action}
              onLaunchChannel={onLaunchChannel}
              resolvingChannel={resolvingChannel}
              onDraftChange={onActionDraftChange}
            />
          );
        }

        const isResolvingCall = resolvingChannel === "call";

        return (
          <div
            key={action.id}
            className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/45 p-3 text-xs shadow-2xs flex flex-wrap items-center justify-between gap-2.5"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl skeuo-btn-dark skeuo-sheen disabled:opacity-60 font-mono font-bold text-[11px] transition-colors cursor-pointer shrink-0"
              >
                {isResolvingCall ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Verifying…</span>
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
});
