import test from "node:test";
import assert from "node:assert/strict";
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
} from "./portfolioHelpers";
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
  DEFAULT_RECIPIENT_EMAIL,
  appendWhatsAppMessageParam,
  buildEmailClientUrls,
  executeContactToolCall,
  formatWhatsAppMessage,
  validateEmailInquiry,
  validateWhatsAppInquiry,
} from "../shared/contactChannels";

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
  assert.equal(groups[0].items.length, 3);
  assert.deepEqual(groups[0].roleProgression, [
    "Graduate Engineer Trainee",
    "Software Engineer",
  ]);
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
  try {
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = "test-secret-key";
    process.env.CONTACT_PHONE = "+15550102030";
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
  }
});
