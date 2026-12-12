import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeActiveSections,
  filterSkillNodes,
  resolveActiveNodeForFilter,
  groupExperienceByOrganization,
  getTabContrastColors,
  getRandomTabColorPalette,
  getRandomEduColorThemes,
  computeScrollEdgeFades,
  computeTooltipPosition,
  normalizeChatMarkdown,
  createSmoothScrollController,
  normalizeWheelDeltaY,
  computeTargetScrollTop,
  sanitizeOrganizationWebsiteUrl,
  formatWebsiteDisplayHost,
  toggleExperienceItemId,
  computeBackToTopMode,
  computeActiveExperienceId,
} from "./portfolioHelpers";
import applicationDataStore from "../data/applicationDataStore.json" with { type: "json" };
import { WORK_EXPERIENCE, ORGANIZATION_PROFILES } from "../data/portfolioData";
import {
  resolveDirectChannelDestination,
  resolveDirectChannelUrl,
  handleContactRequest,
} from "../../api/_lib/contactHandler";
import { handleChatRequest } from "../../api/_lib/chatApi";
import {
  HUMAN_SESSION_COOKIE_NAME,
  hasValidHumanSessionCookie,
  issueHumanSessionCookie,
} from "../../api/_lib/botProtection";
import {
  CONTACT_MESSAGE_TEMPLATES,
  DEFAULT_RECIPIENT_EMAIL,
  EMAIL_PRESETS,
  VERIFIED_SOCIAL_PROFILES,
  WHATSAPP_PRESETS,
  type ContactAssistantAction,
  appendWhatsAppMessageParam,
  applyActionDraftPatch,
  buildEmailClientUrls,
  buildVerifiedSocialProfiles,
  createEmailComposerAction,
  executeContactToolCall,
  formatWhatsAppMessage,
  resolveInlineContactTrigger,
  resolveInlineSocialTrigger,
  inferRequestedContactChannel,
  computeDefaultCollapsedActionIds,
  getContactChipLabel,
  toggleMessageContactChannel,
  validateEmailInquiry,
  validateWhatsAppInquiry,
} from "../shared/contactChannels";
import {
  getGroundedSocialProfiles,
  processAgentQuery,
  SERVICE_UNAVAILABLE_RESPONSE,
} from "../../api/_lib/groundingEngine";
import { appendChatTurn, getChatMemory } from "../../api/_lib/chatMemory";
import { classifyIntentHeuristic } from "../../api/_lib/intentClassifier";
import { checkChatRateLimit } from "../../api/_lib/chatRateLimit";
import { responseCache } from "../../api/_lib/responseCache";
import {
  mergeConversationHistory,
  sanitizeConversationHistory,
} from "../shared/chatHistory";

test("computeActiveSections highlights section containing focal line", () => {
  const active = computeActiveSections(
    [
      { id: "hero", top: -500, bottom: 50 },
      { id: "experience", top: 50, bottom: 900 },
      { id: "projects", top: 900, bottom: 1800 },
    ],
    900,
    550,
    3000,
  );
  assert.deepEqual(active, ["experience"]);
});

test("computeActiveSections highlights last section at bottom of page", () => {
  const active = computeActiveSections(
    [
      { id: "experience", top: -1800, bottom: -900 },
      { id: "contact", top: 400, bottom: 880 },
    ],
    900,
    2100,
    3000,
  );
  assert.deepEqual(active, ["contact"]);
});

test("filterSkillNodes and resolveActiveNodeForFilter keep active node valid", () => {
  const nodes = [
    { id: "mcp", category: "agentic", connections: ["aca"] },
    { id: "aca", category: "cloud", connections: ["mcp"] },
  ];
  assert.equal(filterSkillNodes(nodes, "cloud").length, 1);
  assert.equal(resolveActiveNodeForFilter(nodes, "mcp", "cloud"), "aca");
  assert.equal(resolveActiveNodeForFilter(nodes, "mcp", "all"), "mcp");
});

test("groupExperienceByOrganization groups WORK_EXPERIENCE under LTM with logo and progression", () => {
  const groups = groupExperienceByOrganization(WORK_EXPERIENCE, ORGANIZATION_PROFILES);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].organization.id, "ltm");
  assert.equal(groups[0].organization.name, "LTM");
  assert.equal(groups[0].organization.logoUrl, "/assets/ltm-logo.svg");
  assert.equal(groups[0].organization.websiteUrl, "https://www.ltm.com/");
  assert.equal(groups[0].items.length, 3);
  assert.deepEqual(groups[0].roleProgression, [
    "Graduate Engineer Trainee",
    "Software Engineer",
  ]);
  assert.equal(
    (applicationDataStore as { portfolio?: { organizations?: { ltm?: { websiteUrl?: string } } } })
      .portfolio?.organizations?.ltm?.websiteUrl,
    "https://www.ltm.com/",
  );
});

test("sanitizeOrganizationWebsiteUrl and formatWebsiteDisplayHost validate optional org URLs safely", () => {
  assert.equal(
    sanitizeOrganizationWebsiteUrl(" https://www.ltm.com/ "),
    "https://www.ltm.com/",
  );
  assert.equal(
    sanitizeOrganizationWebsiteUrl("http://example.org/careers"),
    "http://example.org/careers",
  );
  assert.equal(sanitizeOrganizationWebsiteUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeOrganizationWebsiteUrl("   "), null);
  assert.equal(sanitizeOrganizationWebsiteUrl(undefined), null);
  assert.equal(formatWebsiteDisplayHost("https://www.ltm.com/"), "ltm.com");
  assert.equal(formatWebsiteDisplayHost("https://engineering.example.io/"), "engineering.example.io");
});

test("groupExperienceByOrganization segregates multiple companies and synthesizes fallback metadata", () => {
  const sample = [
    {
      id: "r1",
      organizationId: "acme",
      organization: "Acme Cloud",
      businessUnit: "Core AI",
      location: "Bengaluru, IN",
      role: "Senior Engineer",
      period: "Jan 2027 – Present",
    },
    {
      id: "r2",
      organizationId: "ltm",
      organization: "LTM",
      location: "Mumbai, IN",
      role: "Software Engineer",
      period: "Sep 2024 – Dec 2026",
    },
    {
      id: "r3",
      organizationId: "ltm",
      organization: "LTM",
      location: "Mumbai, IN",
      role: "Graduate Engineer Trainee",
      period: "Jun 2024 – Sep 2024",
    },
  ];

  const groups = groupExperienceByOrganization(sample, ORGANIZATION_PROFILES);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].organization.id, "acme");
  assert.equal(groups[0].organization.name, "Acme Cloud");
  assert.equal(groups[0].organization.websiteUrl, undefined);
  assert.equal(groups[0].organization.tenure, "Jan 2027 – Present");
  assert.equal(groups[0].items.length, 1);

  assert.equal(groups[1].organization.id, "ltm");
  assert.equal(groups[1].items.length, 2);
  assert.deepEqual(groups[1].roleProgression, [
    "Graduate Engineer Trainee",
    "Software Engineer",
  ]);
});

test("getTabContrastColors enforces dark text on light themes and white on dark themes", () => {
  assert.equal(getTabContrastColors({ btnClass: "skeuo-btn-amber" }).textColor, "text-[#18181B]");
  assert.equal(getTabContrastColors({ btnClass: "skeuo-btn-cobalt" }).textColor, "text-white");
});

test("palette generators scale cleanly past base palette sizes without adjacent repeats", () => {
  const tabs = getRandomTabColorPalette(18);
  assert.equal(tabs.length, 18);
  for (let i = 1; i < tabs.length; i++) {
    assert.notEqual(tabs[i].name, tabs[i - 1].name);
  }

  const edus = getRandomEduColorThemes(12);
  assert.equal(edus.length, 12);
  for (let i = 1; i < edus.length; i++) {
    assert.notEqual(edus[i].name, edus[i - 1].name);
  }
});

test("computeScrollEdgeFades toggles left and right edge blurs accurately", () => {
  assert.deepEqual(computeScrollEdgeFades(0, 320, 300), {
    showLeft: false,
    showRight: false,
  });
  assert.deepEqual(computeScrollEdgeFades(0, 320, 700), {
    showLeft: false,
    showRight: true,
  });
  assert.deepEqual(computeScrollEdgeFades(120, 320, 700), {
    showLeft: true,
    showRight: true,
  });
  assert.deepEqual(computeScrollEdgeFades(380, 320, 700), {
    showLeft: true,
    showRight: false,
  });
});

test("computeTooltipPosition flips below header when top space is tight and clamps horizontal overflow", () => {
  // Trigger right below sticky header -> must flip below trigger
  const flipped = computeTooltipPosition(
    { top: 82, bottom: 112, left: 600, right: 700, width: 100, height: 30 },
    { width: 256, height: 100 },
    { width: 1440, height: 900 },
    "center",
  );
  assert.equal(flipped.placement, "bottom");
  assert.equal(flipped.top, 122);

  // Trigger near right edge with align="left" -> must clamp strictly inside viewport
  const rightClamped = computeTooltipPosition(
    { top: 400, bottom: 430, left: 1320, right: 1420, width: 100, height: 30 },
    { width: 256, height: 90 },
    { width: 1440, height: 900 },
    "left",
  );
  assert.equal(rightClamped.placement, "top");
  assert.equal(rightClamped.left, 1440 - 256 - 12);
  assert.ok(rightClamped.arrowLeft >= 16 && rightClamped.arrowLeft <= 240);

  // Trigger near left edge with align="right" -> must clamp strictly inside viewport
  const leftClamped = computeTooltipPosition(
    { top: 400, bottom: 430, left: 16, right: 90, width: 74, height: 30 },
    { width: 256, height: 90 },
    { width: 1440, height: 900 },
    "right",
  );
  assert.equal(leftClamped.left, 12);
});

test("normalizeChatMarkdown converts Unicode bullets, isolates lists, and preserves breaks and code fences", () => {
  const unicodeInput = [
    "Intro line:",
    "• **First** item",
    "  • Nested detail",
    "• Second item",
  ].join("\n");
  assert.equal(
    normalizeChatMarkdown(unicodeInput),
    [
      "Intro line:",
      "",
      "- **First** item",
      "  - Nested detail",
      "- Second item",
    ].join("\n"),
  );

  const proseInput = "Line one\nLine two\n\nNext paragraph";
  assert.equal(
    normalizeChatMarkdown(proseInput),
    "Line one  \nLine two\n\nNext paragraph",
  );

  const codeAndTableInput = [
    "```txt",
    "• keep unicode bullet",
    "line a",
    "line b",
    "```",
    "",
    "| Key | Val |",
    "| --- | --- |",
    "| A | 1 |",
  ].join("\n");
  assert.equal(normalizeChatMarkdown(codeAndTableInput), codeAndTableInput);

  const mermaidInput = [
    "Architecture overview:",
    "",
    "```mermaid",
    "flowchart LR",
    '  A["User Query"] --> B["Intent Classifier"]',
    '  B -->|"Resume Query"| C["Grounding Engine"]',
    "```",
  ].join("\n");
  assert.equal(normalizeChatMarkdown(mermaidInput), mermaidInput);
});

test("resolveDirectChannelUrl reads call and whatsapp destinations strictly from env", () => {
  assert.equal(resolveDirectChannelUrl("call", {}), null);
  assert.equal(resolveDirectChannelUrl("whatsapp", {}), null);

  assert.equal(
    resolveDirectChannelUrl("call", { CONTACT_PHONE: "+1 (555) 010-2030" }),
    "tel:+15550102030",
  );
  assert.equal(
    resolveDirectChannelUrl("whatsapp", { CONTACT_PHONE: "+1 (555) 010-2030" }),
    "https://wa.me/15550102030",
  );
  assert.equal(
    resolveDirectChannelUrl("whatsapp", {
      CONTACT_PHONE: "+15550102030",
      CONTACT_WHATSAPP_URL: "https://wa.me/message/TESTSHORTCODE",
    }),
    "https://wa.me/message/TESTSHORTCODE",
  );
  assert.equal(
    resolveDirectChannelUrl("call", { CONTACT_PHONE: "123" }),
    null,
  );
});

test("handleContactRequest blocks cross-origin and unverified channel resolution when Turnstile is active", async () => {
  const getRes = await handleContactRequest(
    new Request("https://portfolio.example/api/contact", { method: "GET" }),
  );
  assert.equal(getRes.status, 405);

  const crossOriginRes = await handleContactRequest(
    new Request("https://portfolio.example/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ action: "resolve-channel", channel: "call" }),
    }),
  );
  assert.equal(crossOriginRes.status, 403);

  const prevSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  const prevPhone = process.env.CONTACT_PHONE;
  try {
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "test-secret-key";
    process.env.CONTACT_PHONE = "+15550102030";

    const missingTokenRes = await handleContactRequest(
      new Request("https://portfolio.example/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
        },
        body: JSON.stringify({
          action: "resolve-channel",
          channel: "call",
          turnstileToken: "",
        }),
      }),
    );
    assert.equal(missingTokenRes.status, 403);
    const missingBody = (await missingTokenRes.json()) as {
      verificationRequired?: boolean;
    };
    assert.equal(missingBody.verificationRequired, true);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    } else {
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
    }
    if (prevPhone === undefined) {
      delete process.env.CONTACT_PHONE;
    } else {
      process.env.CONTACT_PHONE = prevPhone;
    }
  }
});

test("centralized email and WhatsApp validation, formatting, and URL builders work consistently", () => {
  const invalidEmail = validateEmailInquiry({
    name: "Alex",
    email: "not-an-email",
    message: "Hello Altaj!",
  });
  assert.equal(invalidEmail.valid, false);
  assert.ok(invalidEmail.error);

  const validEmail = validateEmailInquiry({
    name: "Alex Rivera",
    email: "alex@example.com",
    subject: "AI Systems Architecture",
    message: "Would love to discuss MCP orchestration.",
    client: "gmail",
  });
  assert.equal(validEmail.valid, true);
  assert.equal(validEmail.sanitized?.client, "gmail");

  const urls = buildEmailClientUrls(
    DEFAULT_RECIPIENT_EMAIL,
    validEmail.sanitized!,
  );
  assert.ok(urls.mailtoUrl.startsWith(`mailto:${DEFAULT_RECIPIENT_EMAIL}?`));
  assert.ok(urls.gmailUrl.startsWith("https://mail.google.com/mail/"));
  assert.ok(urls.outlookUrl.startsWith("https://outlook.live.com/mail/"));
  assert.ok(urls.yahooUrl.startsWith("https://compose.mail.yahoo.com/"));
  assert.ok(urls.formattedText.includes("AI Systems Architecture"));

  const invalidWa = validateWhatsAppInquiry({ name: "Alex", message: "" });
  assert.equal(invalidWa.valid, false);

  const formattedAnon = formatWhatsAppMessage({
    message: "Are you available for a quick role discussion?",
  });
  assert.ok(formattedAnon.startsWith("Hi Altaj,"));
  assert.ok(formattedAnon.includes("quick role discussion"));

  const formattedNamed = formatWhatsAppMessage({
    name: "Priya",
    topic: "Principal AI Role",
    message: "Would love to connect this week.",
  });
  assert.ok(formattedNamed.includes("Hi Altaj (Principal AI Role),"));
  assert.ok(formattedNamed.includes("Priya"));
});

test("appendWhatsAppMessageParam and resolveDirectChannelDestination preserve ?text= for numeric links and skip short links", () => {
  const numericResult = appendWhatsAppMessageParam(
    "https://wa.me/15550102030",
    "Hi Altaj, quick intro!",
  );
  assert.equal(numericResult.prefillSupported, true);
  const parsedNumeric = new URL(numericResult.url);
  assert.equal(parsedNumeric.pathname, "/15550102030");
  assert.equal(parsedNumeric.searchParams.get("text"), "Hi Altaj, quick intro!");

  const shortLinkResult = appendWhatsAppMessageParam(
    "https://wa.me/message/TESTSHORTCODE",
    "Hi Altaj, quick intro!",
  );
  assert.equal(shortLinkResult.prefillSupported, false);
  assert.equal(shortLinkResult.url, "https://wa.me/message/TESTSHORTCODE");

  const destWithText = resolveDirectChannelDestination(
    "whatsapp",
    { CONTACT_PHONE: "+1 (555) 010-2030" },
    "Let's discuss SnapWright.",
  );
  assert.equal(destWithText?.prefillSupported, true);
  assert.equal(
    new URL(destWithText!.url).searchParams.get("text"),
    "Let's discuss SnapWright.",
  );

  const destShortLink = resolveDirectChannelDestination(
    "whatsapp",
    {
      CONTACT_PHONE: "+1 (555) 010-2030",
      CONTACT_WHATSAPP_URL: "https://wa.me/message/TESTSHORTCODE",
    },
    "Let's discuss SnapWright.",
  );
  assert.equal(destShortLink?.prefillSupported, false);
  assert.equal(destShortLink?.url, "https://wa.me/message/TESTSHORTCODE");
});

test("executeContactToolCall enforces validation and never leaks phone numbers", () => {
  const missingEmail = executeContactToolCall("prepare_email_inquiry", {
    name: "Sam",
    message: "Interested in hiring",
  });
  assert.equal(missingEmail.ok, false);
  assert.equal(missingEmail.action, undefined);
  assert.ok(missingEmail.summaryForModel.length > 0);

  const preparedEmail = executeContactToolCall("prepare_email_inquiry", {
    name: "Sam",
    email: "sam@acme.dev",
    subject: "Staff AI Engineer",
    message: "Let's connect next week.",
    client: "outlook",
  });
  assert.equal(preparedEmail.ok, true);
  assert.equal(preparedEmail.action?.type, "email-inquiry");
  if (preparedEmail.action?.type === "email-inquiry") {
    assert.equal(preparedEmail.action.client, "outlook");
    assert.ok(
      preparedEmail.action.urls.outlookUrl.includes("Staff%20AI%20Engineer"),
    );
  }

  const prevPhone = process.env.CONTACT_PHONE;
  process.env.CONTACT_PHONE = "+1 (555) 987-6543";
  try {
    const preparedWa = executeContactToolCall("prepare_whatsapp_message", {
      name: "Sam",
      topic: "Consulting",
      message: "Can we speak tomorrow?",
    });
    assert.equal(preparedWa.ok, true);
    assert.equal(preparedWa.action?.type, "whatsapp-message");
    assert.equal(preparedWa.summaryForModel.includes("987"), false);
    if (preparedWa.action?.type === "whatsapp-message") {
      assert.equal(preparedWa.action.formattedText.includes("987"), false);
      assert.equal(preparedWa.action.formattedText.includes("Consulting"), true);
    }

    const preparedCall = executeContactToolCall("initiate_phone_call", {
      context: "Urgent role discussion",
    });
    assert.equal(preparedCall.ok, true);
    assert.equal(preparedCall.action?.type, "phone-call");
    assert.equal(preparedCall.summaryForModel.includes("987"), false);
    assert.equal(JSON.stringify(preparedCall.action).includes("987"), false);
  } finally {
    if (prevPhone === undefined) {
      delete process.env.CONTACT_PHONE;
    } else {
      process.env.CONTACT_PHONE = prevPhone;
    }
  }
});

test("signed human verification cookie unifies Turnstile across chat and direct contact channels", async () => {
  const prevSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  const prevPhone = process.env.CONTACT_PHONE;
  const prevWaUrl = process.env.CONTACT_WHATSAPP_URL;
  const prevAppUrl = process.env.APP_URL;
  const prevMemoryMode = process.env.CHAT_MEMORY_MODE;
  try {
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "test-secret-key";
    process.env.CONTACT_PHONE = "+15550102030";
    process.env.CHAT_MEMORY_MODE = "memory";
    delete process.env.CONTACT_WHATSAPP_URL;
    delete process.env.APP_URL;

    const browserUa = "Mozilla/5.0 PortfolioTestBrowser/1.0";
    const baseReq = new Request("https://portfolio.example/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://portfolio.example",
        "User-Agent": browserUa,
      },
    });

    const cookieHeader = issueHumanSessionCookie(baseReq, 600);
    assert.ok(cookieHeader);
    assert.ok(cookieHeader.includes(`${HUMAN_SESSION_COOKIE_NAME}=`));
    assert.ok(cookieHeader.includes("HttpOnly"));
    assert.ok(cookieHeader.includes("Secure"));

    const cookiePair = cookieHeader.split(";")[0];

    assert.equal(
      hasValidHumanSessionCookie(
        new Request("https://portfolio.example/api/chat", {
          headers: { "User-Agent": browserUa, Cookie: cookiePair },
        }),
      ),
      true,
    );
    assert.equal(
      hasValidHumanSessionCookie(
        new Request("https://portfolio.example/api/chat", {
          headers: { "User-Agent": "OtherAgent/2.0", Cookie: cookiePair },
        }),
      ),
      false,
    );
    assert.equal(
      hasValidHumanSessionCookie(
        new Request("https://portfolio.example/api/chat", {
          headers: { "User-Agent": browserUa, Cookie: `${cookiePair}tampered` },
        }),
      ),
      false,
    );

    const unverifiedChat = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
          "User-Agent": browserUa,
        },
        body: JSON.stringify({ message: "Who is Altaj Virani?" }),
      }),
    );
    assert.equal(unverifiedChat.status, 403);
    const unverifiedChatBody = (await unverifiedChat.json()) as {
      verificationRequired?: boolean;
    };
    assert.equal(unverifiedChatBody.verificationRequired, true);

    const verifiedContact = await handleContactRequest(
      new Request("https://portfolio.example/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
          "User-Agent": browserUa,
          Cookie: cookiePair,
        },
        body: JSON.stringify({
          action: "resolve-channel",
          channel: "whatsapp",
          text: "Hi Altaj!",
          turnstileToken: "",
        }),
      }),
    );
    assert.equal(verifiedContact.status, 200);
    const verifiedContactBody = (await verifiedContact.json()) as {
      ok?: boolean;
      url?: string;
    };
    assert.equal(verifiedContactBody.ok, true);
    assert.ok(verifiedContactBody.url?.startsWith("https://wa.me/15550102030"));

    const verifiedChat = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
          "User-Agent": browserUa,
          Cookie: cookiePair,
        },
        body: JSON.stringify({ message: "Who is Altaj Virani?" }),
      }),
    );
    assert.equal(verifiedChat.status, 200);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    } else {
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
    }
    if (prevPhone === undefined) {
      delete process.env.CONTACT_PHONE;
    } else {
      process.env.CONTACT_PHONE = prevPhone;
    }
    if (prevWaUrl === undefined) {
      delete process.env.CONTACT_WHATSAPP_URL;
    } else {
      process.env.CONTACT_WHATSAPP_URL = prevWaUrl;
    }
    if (prevAppUrl === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = prevAppUrl;
    }
    if (prevMemoryMode === undefined) {
      delete process.env.CHAT_MEMORY_MODE;
    } else {
      process.env.CHAT_MEMORY_MODE = prevMemoryMode;
    }
  }
});

test("unified email/WhatsApp templates, open_contact_composer, and AI fallback actions stay self-contained", () => {
  assert.equal(EMAIL_PRESETS.length, CONTACT_MESSAGE_TEMPLATES.length);
  assert.equal(WHATSAPP_PRESETS.length, CONTACT_MESSAGE_TEMPLATES.length);
  assert.equal(EMAIL_PRESETS[0].id, WHATSAPP_PRESETS[0].id);
  assert.ok(EMAIL_PRESETS[0].subject.length > 0);
  assert.equal(
    EMAIL_PRESETS[0].buildMessage("Taylor"),
    WHATSAPP_PRESETS[0].buildMessage("Taylor"),
  );

  const inChatEmail = executeContactToolCall("open_contact_composer", {
    channel: "email",
    templateId: "collaboration",
    client: "outlook",
  });
  assert.equal(inChatEmail.ok, true);
  assert.equal(inChatEmail.action?.type, "email-inquiry");
  if (inChatEmail.action?.type === "email-inquiry") {
    assert.equal(inChatEmail.action.client, "outlook");
    assert.equal(inChatEmail.action.needsCompletion, true);
    assert.ok(inChatEmail.action.draft.subject.includes("Collaboration"));
    assert.ok(inChatEmail.action.draft.message.length > 10);
  }

  const inChatWa = executeContactToolCall("open_contact_composer", {
    channel: "whatsapp",
    templateId: "hiring",
    name: "Taylor",
  });
  assert.equal(inChatWa.ok, true);
  assert.equal(inChatWa.action?.type, "whatsapp-message");
  if (inChatWa.action?.type === "whatsapp-message") {
    assert.ok(inChatWa.action.formattedText.includes("Taylor"));
    assert.ok(inChatWa.action.formattedText.includes("Role / Opportunity"));
  }

  assert.ok(Array.isArray(SERVICE_UNAVAILABLE_RESPONSE.actions));
  const fallbackTypes = SERVICE_UNAVAILABLE_RESPONSE.actions!.map((a) => a.type);
  assert.ok(fallbackTypes.includes("email-inquiry"));
  assert.ok(fallbackTypes.includes("whatsapp-message"));
  assert.ok(fallbackTypes.includes("phone-call"));
});

test("GET and PATCH /api/chat reload messages, Mermaid markdown, and interactive component drafts by session ID", async () => {
  const prevSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  const prevAppUrl = process.env.APP_URL;
  const prevMemoryMode = process.env.CHAT_MEMORY_MODE;
  const prevGemini = process.env.GEMINI_API_KEY;
  try {
    delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    delete process.env.APP_URL;
    process.env.CHAT_MEMORY_MODE = "memory";

    const sessionId = "sess_reload_test_123456";
    const postRes = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
        },
        body: JSON.stringify({
          message: "Who is Altaj Virani?",
          conversationId: sessionId,
        }),
      }),
    );
    assert.equal(postRes.status, 200);

    // Offline fallback response should also persist fallback contact action components
    delete process.env.GEMINI_API_KEY;
    const offlineRes = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
        },
        body: JSON.stringify({
          message: "Tell me about Altaj and Azure MCP offline fallback test",
          conversationId: sessionId,
        }),
      }),
    );
    assert.equal(offlineRes.status, 200);

    // Persist a Mermaid diagram + structured email composer component cleanly
    await appendChatTurn(
      sessionId,
      { role: "user", text: "Show MCP flow and prepare email" },
      {
        role: "model",
        text: "Here is the architecture:\n\n```mermaid\nflowchart LR\n  A[\"Agent\"] --> B[\"MCP\"]\n```",
        sources: ["altaj-virani-resume"],
        actions: [
          createEmailComposerAction({
            id: "action-email-1",
            client: "gmail",
            name: "Jordan",
            email: "jordan@example.com",
            subject: "Architecture Review",
            message: "Let's connect on Azure MCP.",
          }),
        ],
      },
    );

    // Update interactive component draft via PATCH /api/chat
    const patchRes = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
        },
        body: JSON.stringify({
          conversationId: sessionId,
          actionId: "action-email-1",
          patch: {
            client: "outlook",
            draft: { subject: "Updated Outlook Subject" },
          },
        }),
      }),
    );
    assert.equal(patchRes.status, 200);
    const patchBody = (await patchRes.json()) as { updated?: boolean };
    assert.equal(patchBody.updated, true);

    // Real browser GET sends Referer or Sec-Fetch-Site without an Origin header
    const getRes = await handleChatRequest(
      new Request(
        `https://portfolio.example/api/chat?conversationId=${encodeURIComponent(sessionId)}`,
        {
          method: "GET",
          headers: {
            "Sec-Fetch-Site": "same-origin",
          },
        },
      ),
    );
    assert.equal(getRes.status, 200);
    const body = (await getRes.json()) as {
      conversationId?: string;
      messages?: Array<{
        role?: string;
        text?: string;
        sources?: string[];
        actions?: Array<{
          type?: string;
          id?: string;
          client?: string;
          draft?: { subject?: string };
        }>;
      }>;
    };
    assert.equal(body.conversationId, sessionId);
    assert.ok(Array.isArray(body.messages) && body.messages.length >= 6);
    assert.equal(body.messages[0].role, "user");
    assert.equal(body.messages[0].text, "Who is Altaj Virani?");

    // Offline fallback message retained its contact action tray
    const offlineModelMsg = body.messages[3];
    assert.equal(offlineModelMsg.role, "model");
    assert.ok(
      Array.isArray(offlineModelMsg.actions) && offlineModelMsg.actions.length >= 3,
    );

    // Mermaid diagram + patched interactive card state restored from session ID alone
    const mermaidAndActionMsg = body.messages[5];
    assert.ok(mermaidAndActionMsg.text?.includes("```mermaid"));
    assert.equal(mermaidAndActionMsg.actions?.[0]?.client, "outlook");
    assert.equal(
      mermaidAndActionMsg.actions?.[0]?.draft?.subject,
      "Updated Outlook Subject",
    );
  } finally {
    if (prevSecret === undefined) {
      delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    } else {
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
    }
    if (prevAppUrl === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = prevAppUrl;
    }
    if (prevMemoryMode === undefined) {
      delete process.env.CHAT_MEMORY_MODE;
    } else {
      process.env.CHAT_MEMORY_MODE = prevMemoryMode;
    }
    if (prevGemini !== undefined) {
      process.env.GEMINI_API_KEY = prevGemini;
    }
  }
});

test("createSmoothScrollController interpolates smoothly, clamps bounds, and cancels on external intervention", () => {
  let scrollTop = 0;
  const maxTop = 500;
  let nextFrameId = 1;
  let clock = 1000;
  const queue = new Map<number, (ts: number) => void>();

  const controller = createSmoothScrollController({
    speed: 14,
    getScrollTop: () => scrollTop,
    getMaxScrollTop: () => maxTop,
    setScrollTop: (val) => {
      scrollTop = val;
    },
    requestFrame: (cb) => {
      const id = nextFrameId++;
      queue.set(id, cb);
      return id;
    },
    cancelFrame: (id) => {
      queue.delete(id);
    },
    now: () => clock,
    prefersReducedMotion: () => false,
  });

  controller.nudge(120);
  controller.nudge(80); // accumulates target to 200 smoothly
  assert.equal(controller.isActive(), true);

  // Step 1 frame (16.6ms): moves smoothly partway toward 200 (not an instant 200px jump)
  const firstEntry = queue.entries().next().value as [number, (ts: number) => void];
  queue.delete(firstEntry[0]);
  clock += 16.6;
  firstEntry[1](clock);
  assert.ok(scrollTop > 10 && scrollTop < 120);
  assert.equal(controller.isActive(), true);

  // Run remaining frames until settled
  for (let i = 0; i < 120 && controller.isActive(); i++) {
    const next = queue.entries().next().value as
      | [number, (ts: number) => void]
      | undefined;
    if (!next) break;
    queue.delete(next[0]);
    clock += 16.6;
    next[1](clock);
  }
  assert.equal(scrollTop, 200);
  assert.equal(controller.isActive(), false);

  // Overshoot clamping + external jump cancellation
  controller.nudge(1000);
  assert.equal(controller.isActive(), true);
  scrollTop = 50; // simulate external scrollbar drag > 16px away
  const interrupted = queue.entries().next().value as [number, (ts: number) => void];
  queue.delete(interrupted[0]);
  clock += 16.6;
  interrupted[1](clock);
  assert.equal(controller.isActive(), false);
  assert.equal(scrollTop, 50);

  // Reduced motion snaps directly within bounds
  const reduced = createSmoothScrollController({
    getScrollTop: () => scrollTop,
    getMaxScrollTop: () => maxTop,
    setScrollTop: (val) => {
      scrollTop = val;
    },
    prefersReducedMotion: () => true,
  });
  reduced.nudge(900);
  assert.equal(scrollTop, 500);
  assert.equal(reduced.isActive(), false);
});

test("normalizeWheelDeltaY normalizes pixel, line, and page wheel modes", () => {
  assert.equal(normalizeWheelDeltaY(42, 0, 800), 42);
  assert.equal(normalizeWheelDeltaY(3, 1, 800), 84);
  assert.equal(normalizeWheelDeltaY(-1, 2, 600), -510);
  assert.equal(normalizeWheelDeltaY(Number.NaN, 0, 600), 0);
});

test("computeTargetScrollTop subtracts sticky header clearance and clamps cleanly", () => {
  assert.equal(computeTargetScrollTop(600, 1000, 64, 4000), 1536);
  assert.equal(computeTargetScrollTop(200, 1000, 132, 4000), 1068);
  assert.equal(computeTargetScrollTop(30, 0, 120, 4000), 0);
  assert.equal(computeTargetScrollTop(4200, 1000, 64, 3800), 3800);
});

test("sanitizeConversationHistory and mergeConversationHistory preserve context and strip error/welcome noise", () => {
  const dirtyHistory = [
    {
      id: "welcome",
      role: "model" as const,
      text: "Hi! I am Altaj Virani's AI Twin, grounded directly in his canonical profile.",
    },
    { role: "user" as const, text: "Tell me about his projects" },
    { role: "model" as const, text: "Altaj built SnapWright and AutoQA AI." },
    { role: "user" as const, text: "How does it work?" },
    {
      role: "model" as const,
      text: "The AI Twin is handling high demand right now and took longer than usual to respond.",
      retryQuery: "How does it work?",
      isError: true,
    },
    { role: "user" as const, text: "How does it work?" },
  ];

  // Excludes welcome, failed [user, error] pair, and trailing duplicate retried query
  const sanitized = sanitizeConversationHistory(dirtyHistory, {
    maxItems: 8,
    excludeTrailingQuery: "How does it work?",
  });
  assert.deepEqual(sanitized, [
    { role: "user", text: "Tell me about his projects" },
    { role: "model", text: "Altaj built SnapWright and AutoQA AI." },
  ]);

  // Merging overlapping server memory + client history never duplicates turns
  const mergedSteady = mergeConversationHistory(
    [
      { role: "user", text: "Q1" },
      { role: "model", text: "A1" },
      { role: "user", text: "Q2" },
      { role: "model", text: "A2" },
      { role: "user", text: "Q3" },
      { role: "model", text: "A3" },
    ],
    [
      { id: "welcome", role: "model", text: "Hi! I am Altaj Virani's AI Twin..." },
      { role: "user", text: "Q2" },
      { role: "model", text: "A2" },
      { role: "user", text: "Q3" },
      { role: "model", text: "A3" },
    ],
    "Q4",
  );
  assert.equal(mergedSteady.length, 6);
  assert.equal(mergedSteady[0].text, "Q1");
  assert.equal(mergedSteady[5].text, "A3");

  // Serverless cold-start where client retains longer context than server still keeps client context
  const mergedColdStart = mergeConversationHistory(
    [
      { role: "user", text: "Q3" },
      { role: "model", text: "A3" },
    ],
    [
      { role: "user", text: "Q2" },
      { role: "model", text: "A2" },
      { role: "user", text: "Q3" },
      { role: "model", text: "A3" },
    ],
  );
  assert.equal(mergedColdStart.length, 4);
  assert.equal(mergedColdStart[0].text, "Q2");
});

test("short Turn-1 cached query hits cache despite welcome history, and follow-up retry replaces failed tail turn", async () => {
  const prevSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  const prevAppUrl = process.env.APP_URL;
  const prevMemoryMode = process.env.CHAT_MEMORY_MODE;
  const prevGemini = process.env.GEMINI_API_KEY;
  try {
    delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    delete process.env.APP_URL;
    process.env.CHAT_MEMORY_MODE = "memory";
    // Set non-empty key temporarily only to ensure Turn-1 cache hits BEFORE hitting LLM
    process.env.GEMINI_API_KEY = "test-placeholder-must-hit-cache";

    const sessionId = "sess_retry_cache_fix_1234";

    // Simulate a previously failed error turn persisted in session memory
    await appendChatTurn(
      sessionId,
      { role: "user", text: "Who is Altaj?" },
      {
        role: "model",
        text: "The AI Twin is handling high demand right now.",
        retryQuery: "Who is Altaj?",
      },
    );

    // Retry with synthetic welcome + failed pair in history (previously broke Turn-1 cache & polluted context)
    const retryRes = await handleChatRequest(
      new Request("https://portfolio.example/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://portfolio.example",
        },
        body: JSON.stringify({
          message: "Who is Altaj?",
          conversationId: sessionId,
          history: [
            {
              role: "model",
              text: "Hi! I am Altaj Virani's AI Twin, grounded directly in his canonical profile and resume documents.",
            },
            { role: "user", text: "Who is Altaj?" },
          ],
        }),
      }),
    );
    assert.equal(retryRes.status, 200);
    const retryData = (await retryRes.json()) as { answer?: string };
    assert.ok(retryData.answer?.includes("Azure AI Engineer"));

    // Previous failed [user, error] tail turn in chatMemory was replaced cleanly instead of duplicated
    const mem = await getChatMemory(sessionId);
    assert.equal(mem.recentMessages.length, 2);
    assert.equal(mem.recentMessages[0].text, "Who is Altaj?");
    assert.ok(mem.recentMessages[1].text.includes("Azure AI Engineer"));
    assert.equal(mem.recentMessages[1].retryQuery, undefined);

    // Context-aware heuristics treat architecture/cloud follow-ups as in-domain and never poison responseCache
    assert.equal(
      classifyIntentHeuristic("How does his cloud architecture work?", true)?.intent,
      "IN_DOMAIN",
    );
    assert.equal(responseCache.get("How does it work?"), null);
  } finally {
    if (prevSecret === undefined) delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    else process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevSecret;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    if (prevMemoryMode === undefined) delete process.env.CHAT_MEMORY_MODE;
    else process.env.CHAT_MEMORY_MODE = prevMemoryMode;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  }
});

test("checkChatRateLimit stops before incrementing daily/global quotas when per-minute limit triggers", async () => {
  const prevVercel = process.env.VERCEL;
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    delete process.env.VERCEL;
    process.env.NODE_ENV = "test";
    const key1 = `ratelimit-test-${Date.now()}-a`;
    const key2 = `ratelimit-test-${Date.now()}-b`;

    const minuteLimit = Number(process.env.CHAT_LIMIT_PER_MINUTE || 15);
    const globalLimit = Number(process.env.CHAT_GLOBAL_DAILY_LIMIT || 250);

    // Exhaust key1's configured minute limit
    for (let i = 0; i < minuteLimit; i++) {
      const ok = await checkChatRateLimit(key1);
      assert.equal(ok.allowed, true);
    }

    // Hammer blocked retries beyond globalLimit within the same minute
    for (let i = 0; i < globalLimit + 20; i++) {
      const blocked = await checkChatRateLimit(key1);
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.reason, "minute_limit");
    }

    // key2 (a different visitor) must NOT be blocked by global_budget from key1's rejected retries
    const otherVisitor = await checkChatRateLimit(key2);
    assert.equal(otherVisitor.allowed, true);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test("resolveInlineContactTrigger intercepts #chat-* channels, recipient mailto, and self-links while preserving external URLs", () => {
  assert.deepEqual(
    resolveInlineContactTrigger("#chat-email?template=hiring", "Email"),
    { channel: "email", templateId: "hiring" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger("#chat-whatsapp?template=collaboration", "WhatsApp"),
    { channel: "whatsapp", templateId: "collaboration" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger("#chat-call", "Call"),
    { channel: "call" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger("#chat-contact?template=intro", "Reach Out"),
    { channel: "all", templateId: "intro" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger(`mailto:${DEFAULT_RECIPIENT_EMAIL}`, DEFAULT_RECIPIENT_EMAIL),
    { channel: "email" },
  );
  assert.equal(
    resolveInlineContactTrigger("mailto:someoneelse@example.com", "Other"),
    null,
  );
  assert.deepEqual(
    resolveInlineContactTrigger("https://altajvirani.vercel.app/", "Contact Altaj"),
    { channel: "all" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger("https://altajvirani.vercel.app/#contact", "Email Altaj"),
    { channel: "email" },
  );
  assert.deepEqual(
    resolveInlineContactTrigger("https://altajvirani.vercel.app/contact", "Message on WhatsApp"),
    { channel: "whatsapp" },
  );
  assert.equal(
    resolveInlineContactTrigger("https://altajvirani.vercel.app/", "SnapWright"),
    null,
  );
  assert.deepEqual(
    resolveInlineContactTrigger("#contact", "Direct Call"),
    { channel: "call" },
  );
  assert.equal(
    resolveInlineContactTrigger("https://github.com/altajvirani", "GitHub"),
    null,
  );
  assert.equal(
    resolveInlineContactTrigger("https://www.linkedin.com/in/altajvirani/", "LinkedIn"),
    null,
  );
});

test("toggleMessageContactChannel and applyActionDraftPatch toggle inline composers while preserving edited drafts", () => {
  const firstOpen = toggleMessageContactChannel({
    messageId: "msg-1",
    actions: undefined,
    collapsedActionIds: {},
    channel: "email",
    templateId: "hiring",
  });
  assert.equal(firstOpen.actions.length, 1);
  assert.equal(firstOpen.actions[0].id, "inline-msg-1-email");
  assert.equal(firstOpen.actions[0].type, "email-inquiry");
  if (firstOpen.actions[0].type === "email-inquiry") {
    assert.ok(firstOpen.actions[0].draft.subject.includes("Opportunity"));
  }
  assert.equal(firstOpen.collapsedActionIds["inline-msg-1-email"], undefined);

  const editedActions: ContactAssistantAction[] = firstOpen.actions.map((action) =>
    applyActionDraftPatch(action, {
      client: "gmail",
      draft: {
        name: "Jane Doe",
        email: "jane@acme.com",
        subject: "Principal AI Architect Role",
        message: "Would love to discuss our agentic platform role.",
      },
    }),
  );
  if (editedActions[0].type === "email-inquiry") {
    assert.equal(editedActions[0].client, "gmail");
    assert.equal(editedActions[0].label, "Open in Gmail");
    assert.equal(editedActions[0].needsCompletion, false);
    assert.ok(editedActions[0].urls.gmailUrl.includes("Principal%20AI%20Architect%20Role"));
  }

  const collapsed = toggleMessageContactChannel({
    messageId: "msg-1",
    actions: editedActions,
    collapsedActionIds: firstOpen.collapsedActionIds,
    channel: "email",
  });
  assert.equal(collapsed.collapsedActionIds["inline-msg-1-email"], true);
  assert.equal(collapsed.actions.length, 1);
  if (collapsed.actions[0].type === "email-inquiry") {
    assert.equal(collapsed.actions[0].draft.name, "Jane Doe");
    assert.equal(collapsed.actions[0].draft.subject, "Principal AI Architect Role");
  }

  const reopened = toggleMessageContactChannel({
    messageId: "msg-1",
    actions: collapsed.actions,
    collapsedActionIds: collapsed.collapsedActionIds,
    channel: "email",
  });
  assert.equal(reopened.collapsedActionIds["inline-msg-1-email"], undefined);
  if (reopened.actions[0].type === "email-inquiry") {
    assert.equal(reopened.actions[0].draft.name, "Jane Doe");
    assert.equal(reopened.actions[0].client, "gmail");
  }

  const openAll = toggleMessageContactChannel({
    messageId: "msg-2",
    actions: undefined,
    collapsedActionIds: {},
    channel: "all",
    templateId: "collaboration",
  });
  assert.equal(openAll.actions.length, 3);
  assert.equal(openAll.collapsedActionIds["inline-msg-2-email"], undefined);
  assert.equal(openAll.collapsedActionIds["inline-msg-2-whatsapp"], true);
  assert.equal(openAll.collapsedActionIds["inline-msg-2-call"], true);

  const collapseAll = toggleMessageContactChannel({
    messageId: "msg-2",
    actions: openAll.actions,
    collapsedActionIds: openAll.collapsedActionIds,
    channel: "all",
  });
  assert.equal(collapseAll.collapsedActionIds["inline-msg-2-email"], true);
  assert.equal(collapseAll.collapsedActionIds["inline-msg-2-whatsapp"], true);
  assert.equal(collapseAll.collapsedActionIds["inline-msg-2-call"], true);

  const openWhatsAppOnly = toggleMessageContactChannel({
    messageId: "msg-2",
    actions: collapseAll.actions,
    collapsedActionIds: collapseAll.collapsedActionIds,
    channel: "whatsapp",
  });
  assert.equal(openWhatsAppOnly.collapsedActionIds["inline-msg-2-email"], true);
  assert.equal(openWhatsAppOnly.collapsedActionIds["inline-msg-2-whatsapp"], undefined);
  assert.equal(openWhatsAppOnly.collapsedActionIds["inline-msg-2-call"], true);

  // Switching to Call collapses WhatsApp while keeping both actions and drafts on msg-2
  const withWaDraft = openWhatsAppOnly.actions.map((a) =>
    a.type === "whatsapp-message"
      ? applyActionDraftPatch(a, { draft: { name: "Alex", message: "Quick sync?" } })
      : a,
  );
  const switchToCall = toggleMessageContactChannel({
    messageId: "msg-2",
    actions: withWaDraft,
    collapsedActionIds: openWhatsAppOnly.collapsedActionIds,
    channel: "call",
  });
  assert.equal(switchToCall.collapsedActionIds["inline-msg-2-email"], true);
  assert.equal(switchToCall.collapsedActionIds["inline-msg-2-whatsapp"], true);
  assert.equal(switchToCall.collapsedActionIds["inline-msg-2-call"], undefined);
  const waAfterSwitch = switchToCall.actions.find((a) => a.type === "whatsapp-message");
  assert.ok(waAfterSwitch && waAfterSwitch.type === "whatsapp-message");
  assert.equal(waAfterSwitch.draft.name, "Alex");
  assert.equal(waAfterSwitch.draft.message, "Quick sync?");
});

test("cached contact response exposes interactive #chat-* triggers alongside launch cards", () => {
  const cached = responseCache.get("How can I contact Altaj?");
  assert.ok(cached, "Expected cached contact response");
  assert.ok(cached.answer.includes("#chat-email"));
  assert.ok(cached.answer.includes("#chat-whatsapp"));
  assert.ok(cached.answer.includes("#chat-call"));
  for (const profile of VERIFIED_SOCIAL_PROFILES) {
    assert.ok(cached.answer.includes(profile.url));
  }
  assert.ok(!cached.answer.includes("altajvirani.vercel.app"));
  assert.deepEqual(
    cached.actions?.map((a) => a.type),
    ["email-inquiry", "whatsapp-message", "phone-call"],
  );
});

test("resolveInlineSocialTrigger resolves verified social URLs and #chat-* aliases while leaving project links intact", () => {
  assert.equal(resolveInlineSocialTrigger("https://www.linkedin.com/in/altajvirani/")?.platform, "linkedin");
  assert.equal(resolveInlineSocialTrigger("https://linkedin.com/in/AltajVirani")?.platform, "linkedin");
  assert.equal(resolveInlineSocialTrigger("https://github.com/altajvirani")?.platform, "github");
  assert.equal(resolveInlineSocialTrigger("https://github.com/altajvirani/")?.platform, "github");
  assert.equal(resolveInlineSocialTrigger("https://stackoverflow.com/users/10182929/altaj-virani")?.platform, "stackoverflow");
  assert.equal(resolveInlineSocialTrigger("https://x.com/AltajVirani")?.platform, "x");
  assert.equal(resolveInlineSocialTrigger("https://twitter.com/altajvirani")?.platform, "x");
  assert.equal(resolveInlineSocialTrigger("https://www.instagram.com/altajvirani")?.platform, "instagram");

  // Hash aliases resolve to canonical external profile URLs
  assert.equal(resolveInlineSocialTrigger("#chat-linkedin")?.url, "https://www.linkedin.com/in/altajvirani/");
  assert.equal(resolveInlineSocialTrigger("#social-github")?.url, "https://github.com/altajvirani");
  assert.equal(resolveInlineSocialTrigger("#chat-twitter")?.url, "https://x.com/AltajVirani");

  // Repository links and third-party domains remain regular links
  assert.equal(resolveInlineSocialTrigger("https://github.com/altajvirani/SnapWright"), null);
  assert.equal(resolveInlineSocialTrigger("https://www.ltm.com/"), null);
  assert.equal(resolveInlineSocialTrigger("https://marketplace.visualstudio.com/items?itemName=altajvirani.snapwright"), null);
});

test("direct social queries hit cached social chips cleanly even mid-conversation and classify as in-domain", async () => {
  assert.equal(classifyIntentHeuristic("What are his socials?")?.intent, "IN_DOMAIN");
  assert.equal(classifyIntentHeuristic("Share Altaj's X and Instagram")?.intent, "IN_DOMAIN");

  const socials = responseCache.get("What are Altaj's socials?");
  assert.ok(socials, "Expected cached socials response");
  for (const profile of VERIFIED_SOCIAL_PROFILES) {
    assert.ok(socials.answer.includes(profile.url));
  }
  assert.ok(!socials.answer.includes("#chat-email"));
  assert.equal(socials.actions, undefined);

  // Generic data-driven builder supports arbitrary profiles without hardcoding handles
  const customProfiles = buildVerifiedSocialProfiles({
    github: "https://github.com/octocat",
    x: "https://x.com/octocat",
    email: "hello@example.com",
    location: "Remote",
  });
  assert.equal(customProfiles.length, 2);
  assert.equal(customProfiles[0].platform, "github");
  assert.equal(customProfiles[1].handle, "@octocat");
  assert.equal(
    resolveInlineSocialTrigger("https://twitter.com/octocat", customProfiles)?.url,
    "https://x.com/octocat",
  );

  // Mid-conversation standalone "socials" resolves cleanly without returning unrelated channels
  const prevMemoryMode = process.env.CHAT_MEMORY_MODE;
  const prevDbUrl = process.env.DATABASE_URL;
  try {
    process.env.CHAT_MEMORY_MODE = "memory";
    delete process.env.DATABASE_URL;
    const grounded = await getGroundedSocialProfiles();
    assert.equal(grounded.length, 5);

    const midConv = await processAgentQuery(
      "socials",
      [
        { role: "user", text: "How did Altaj cut Key Vault calls 35x?" },
        { role: "model", text: "He built a 12-hour shared certificate cache." },
      ],
      "sess_socials_mid_conv_1234",
    );
    for (const profile of VERIFIED_SOCIAL_PROFILES) {
      assert.ok(midConv.answer.includes(profile.url));
    }
    assert.ok(!midConv.answer.includes("#chat-email"));
    assert.ok(!midConv.answer.includes("SnapWright"));
    assert.equal(midConv.actions, undefined);

    const phrasedSocials = await processAgentQuery(
      "give me all his social links",
      [],
      "sess_socials_phrased_1234",
    );
    for (const profile of VERIFIED_SOCIAL_PROFILES) {
      assert.ok(phrasedSocials.answer.includes(profile.url));
    }
    assert.equal(phrasedSocials.actions, undefined);
  } finally {
    if (prevMemoryMode === undefined) delete process.env.CHAT_MEMORY_MODE;
    else process.env.CHAT_MEMORY_MODE = prevMemoryMode;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test("computeDefaultCollapsedActionIds keeps multiple channels toggled off unless one channel is specifically requested", () => {
  const emailAction = createEmailComposerAction({ id: "a-email", templateId: "intro" });
  const waAction = {
    ...emailAction,
    id: "a-wa",
    type: "whatsapp-message" as const,
    label: "Send via WhatsApp",
    draft: { name: "", message: "Hello" },
    formattedText: "Hello",
  };
  const callAction: ContactAssistantAction = {
    id: "a-call",
    type: "phone-call",
    label: "Call Direct Voice Line",
  };
  const multi = [emailAction, waAction, callAction];

  // Single-channel action stays toggled open automatically
  assert.deepEqual(computeDefaultCollapsedActionIds([emailAction], "email altaj"), {});

  // Multi-channel generic contact query defaults ALL channels to toggled off
  assert.deepEqual(
    computeDefaultCollapsedActionIds(multi, "How can I contact Altaj?"),
    { "a-email": true, "a-wa": true, "a-call": true },
  );

  // Multi-channel query naming multiple channels defaults ALL channels to toggled off
  assert.deepEqual(
    computeDefaultCollapsedActionIds(multi, "Help me email or WhatsApp Altaj right here"),
    { "a-email": true, "a-wa": true, "a-call": true },
  );

  // Multi-channel fallback for an unrelated query defaults ALL channels to toggled off
  assert.deepEqual(
    computeDefaultCollapsedActionIds(multi, "Tell me about SnapWright"),
    { "a-email": true, "a-wa": true, "a-call": true },
  );

  // Query specifically naming ONE channel keeps ONLY that channel open
  assert.equal(inferRequestedContactChannel("What is Altaj's email?"), "email");
  assert.deepEqual(
    computeDefaultCollapsedActionIds(multi, "What is Altaj's email?"),
    { "a-wa": true, "a-call": true },
  );

  assert.equal(inferRequestedContactChannel("Message him on WhatsApp"), "whatsapp");
  assert.deepEqual(
    computeDefaultCollapsedActionIds(multi, "Message him on WhatsApp"),
    { "a-email": true, "a-call": true },
  );

  // Explicit defaultOpen flag on one action opens only that action
  assert.deepEqual(
    computeDefaultCollapsedActionIds(
      [emailAction, { ...waAction, defaultOpen: true }, callAction],
      "contact",
    ),
    { "a-email": true, "a-call": true },
  );
});

test("canonical resume markdown and application datastore include all verified social profiles", () => {
  const resumeMd = fs.readFileSync(
    path.resolve(process.cwd(), "public/assets/altaj-virani-resume.md"),
    "utf8",
  );
  const appStore = applicationDataStore as {
    portfolio?: { socialLinks?: Record<string, string> };
    knowledgeBase?: Array<{ id?: string; content?: string; keywords?: string[] }>;
  };
  const profileEntry = appStore.knowledgeBase?.find(
    (entry) => entry.id === "profile_overview",
  );
  assert.ok(profileEntry?.content, "Expected profile_overview knowledgeBase entry");

  for (const profile of VERIFIED_SOCIAL_PROFILES) {
    assert.ok(
      resumeMd.includes(profile.url),
      `Resume markdown missing social profile URL: ${profile.url}`,
    );
    assert.ok(
      profileEntry.content.includes(profile.url),
      `applicationDataStore profile_overview missing social profile URL: ${profile.url}`,
    );
  }
  assert.equal(
    appStore.portfolio?.socialLinks?.stackoverflow,
    "https://stackoverflow.com/users/10182929/altaj-virani",
  );
  assert.equal(appStore.portfolio?.socialLinks?.x, "https://x.com/AltajVirani");
  assert.equal(
    appStore.portfolio?.socialLinks?.instagram,
    "https://www.instagram.com/altajvirani",
  );
});

test("getContactChipLabel and resolved social triggers provide consistent canonical channel/platform names", () => {
  assert.equal(getContactChipLabel("email"), "Email");
  assert.equal(getContactChipLabel("whatsapp"), "WhatsApp");
  assert.equal(getContactChipLabel("call"), "Call");
  assert.equal(getContactChipLabel("all"), "Contact");

  assert.deepEqual(
    VERIFIED_SOCIAL_PROFILES.map((p) => p.label),
    ["LinkedIn", "GitHub", "Stack Overflow", "X (Twitter)", "Instagram"],
  );
  assert.equal(
    resolveInlineSocialTrigger(`mailto:${DEFAULT_RECIPIENT_EMAIL}`),
    null,
  );
  assert.equal(
    resolveInlineContactTrigger(`mailto:${DEFAULT_RECIPIENT_EMAIL}`, DEFAULT_RECIPIENT_EMAIL)?.channel,
    "email",
  );
});

test("toggleExperienceItemId toggles items on/off starting from empty default and supports forceExpand", () => {
  const initial: Record<string, boolean> = {};
  assert.deepEqual(initial, {});

  const openedFirst = toggleExperienceItemId(initial, "exp-1");
  assert.deepEqual(openedFirst, { "exp-1": true });

  const openedSecond = toggleExperienceItemId(openedFirst, "exp-2");
  assert.deepEqual(openedSecond, { "exp-1": true, "exp-2": true });

  // Clicking an expanded item collapses it
  const collapsedFirst = toggleExperienceItemId(openedSecond, "exp-1");
  assert.deepEqual(collapsedFirst, { "exp-2": true });

  // forceExpand opens if closed and stays open if already expanded
  const forcedOpen = toggleExperienceItemId(collapsedFirst, "exp-1", true);
  assert.deepEqual(forcedOpen, { "exp-2": true, "exp-1": true });
  const forcedAgain = toggleExperienceItemId(forcedOpen, "exp-1", true);
  assert.equal(forcedAgain, forcedOpen);
});

test("computeBackToTopMode switches cleanly between hidden, floating, and footer states", () => {
  // At top of page, footer off-screen -> hidden
  assert.equal(
    computeBackToTopMode({ scrollY: 0, footerTop: 2800, viewportHeight: 900 }),
    "hidden",
  );
  assert.equal(
    computeBackToTopMode({ scrollY: 180, footerTop: 2620, viewportHeight: 900 }),
    "hidden",
  );

  // Scrolled down mid-page, footer still below viewport -> floating above Ask AI Twin
  assert.equal(
    computeBackToTopMode({ scrollY: 600, footerTop: 1200, viewportHeight: 900 }),
    "floating",
  );

  // Footer comes into view -> docks into footer
  assert.equal(
    computeBackToTopMode({ scrollY: 2000, footerTop: 860, viewportHeight: 900 }),
    "footer",
  );

  // Short viewport where footer is visible even at scrollY 0 -> docks into footer
  assert.equal(
    computeBackToTopMode({ scrollY: 0, footerTop: 700, viewportHeight: 900 }),
    "footer",
  );
});

test("computeActiveExperienceId activates the milestone spanning or closest to the reading anchor", () => {
  assert.equal(computeActiveExperienceId([], 160), null);

  const cards = [
    { id: "exp-1", top: 100, bottom: 340 },
    { id: "exp-2", top: 372, bottom: 612 },
    { id: "exp-3", top: 644, bottom: 884 },
  ];

  // Above first card -> first card active
  assert.equal(computeActiveExperienceId(cards, 60), "exp-1");
  // Spanning first card
  assert.equal(computeActiveExperienceId(cards, 200), "exp-1");
  // In gap closer to second card
  assert.equal(computeActiveExperienceId(cards, 365), "exp-2");
  // Spanning second card
  assert.equal(computeActiveExperienceId(cards, 450), "exp-2");
  // Spanning third card
  assert.equal(computeActiveExperienceId(cards, 700), "exp-3");
  // Past last card -> last card active
  assert.equal(computeActiveExperienceId(cards, 950), "exp-3");
});


