# Portfolio & Unified Intelligence Platform

[![Vercel Deployment](https://img.shields.io/badge/Vercel-Production%20Live-black?style=flat&logo=vercel)](https://altajvirani.vercel.app)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![Neon Postgres](https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=flat&logo=postgresql)](https://neon.tech)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-AI%20Twin-4285F4?style=flat&logo=google)](https://deepmind.google/technologies/gemini)
[![Model Context Protocol](https://img.shields.io/badge/MCP-Stdio%20%26%20HTTP-7C3AED?style=flat)](https://modelcontextprotocol.io)
[![Cloudflare Turnstile](https://img.shields.io/badge/Cloudflare-Turnstile%20Defense-F38020?style=flat&logo=cloudflare)](https://www.cloudflare.com)

A personal portfolio, interactive systems engineering showcase, and grounded intelligence platform. Built with a tactile, skeuomorphic papercraft aesthetic, the platform features a Profile-Grounded AI Twin, a Git/PR-style version control engine with persistent working drafts in Neon PostgreSQL, a Myers LCS diff analyzer with 1-line AI executive summaries, and dual-transport Model Context Protocol (MCP) servers.

---

## Architecture & Workflow Overview

![Platform Architecture & Workflow](./public/assets/platform-architecture-workflow.png)

```mermaid
flowchart TD
    subgraph UI ["Public Portfolio Client"]
        Client["Interactive Papercraft UI<br/>• 3D Origami Hero Canvas<br/>• Organization-Grouped Timeline<br/>• Decoupled Static Presentation"]
    end

    subgraph Security ["Edge Defense & Access Control"]
        Turnstile["Cloudflare Turnstile & Edge Headers<br/>• Strict CSP & Referrer Policies<br/>• Origin & Rate-Limit Guards"]
        OAuth["Google OAuth 2.0 (PKCE)<br/>• CSRF Token Guard<br/>• 2-Account Whitelist"]
    end

    subgraph Entrypoints ["Application Entrypoints"]
        Twin["Grounded AI Twin (/api/chat)<br/>• Google Gemini LLM Engine<br/>• In-Chat Contact & Mermaid Tools"]
        Contact["Protected Contact API (/api/contact)<br/>• Email Dispatch & Turnstile Session<br/>• Server-Side Call & WhatsApp"]
        Admin["Admin Studio (/admin & /api/admin/*)<br/>• Monaco VS Code Deck<br/>• Synchronized GFM Markdown Preview"]
        MCP["Dual-Transport MCP (/api/mcp & Stdio)<br/>• 14 HTTP Tools / 17 Stdio Tools"]
    end

    subgraph Engine ["Agent Grounding & Version Engine"]
        Ingestion["Multi-Tier Document Ingestion<br/>(PDF / DOCX / MD / TXT → Canonical GFM)"]
        Diff["Myers LCS Line Diff Analyzer<br/>& 1-Line AI Executive Summaries"]
        Branching["Git / PR-Style Versioning<br/>(Base Version Lineage & Working Drafts)"]
    end

    subgraph Database ["Neon Serverless PostgreSQL"]
        Versions[("document_versions<br/>(Immutable Snapshots)")]
        Drafts[("document_drafts<br/>(Working Drafts Layer)")]
        Audit[("document_audit_log<br/>(Audit Trail)")]
        ChatDB[("chat_conversations &<br/>chat_rate_limits")]
    end

    Client --> Turnstile
    Turnstile --> Twin
    Turnstile --> Contact
    OAuth --> Admin
    OAuth --> MCP
    Twin --> Ingestion
    Twin --> ChatDB
    Admin --> Branching
    Admin --> Diff
    MCP --> Branching
    Branching --> Versions
    Branching --> Drafts
    Admin --> Audit
    MCP --> Audit
    Versions -.->|"Active Ground Truth"| Twin
```

---

## Core System Capabilities

### 1. Tactile Skeuomorphic Frontend
* **Papercraft & Airmail Visual Identity**: Tactile paper textures (`paper-grain`), precision cobalt grid overlays, airmail borders, skeuomorphic stamp controls, and micro-interactions powered by Motion.
* **Interactive 3D Hero Canvas**: Custom Three.js origami particle scene in [`HeroOrigamiCanvas.tsx`](./src/components/HeroOrigamiCanvas.tsx) responding smoothly to pointer motion.
* **Organization-Grouped Timeline & Responsive Controls**: Career chapters grouped under organization mastheads (`LTM`) with role progression indicators, sticky navigation tracks, glassmorphic horizontal scroll vignettes, portal-positioned hover tooltips ([`HoverPopup.tsx`](./src/components/HoverPopup.tsx)), and progressive list disclosure.
* **Keyboard Shortcuts, Command Palette & Smooth Scrolling**: Global `⌘K` / `Ctrl+K` / `?` Quick Shortcut Palette ([`ShortcutPalette.tsx`](./src/components/ShortcutPalette.tsx)), single-key navigation (`1–6` sections, `T` top, `A` AI Twin), and smooth `requestAnimationFrame` page/drawer scrolling with sticky-header clearance and chat scroll isolation ([`portfolioHelpers.ts`](./src/utils/portfolioHelpers.ts)).
* **Unified Contact & Privacy-Hardened Direct Channels**: Visitor-directed Email dispatch (`Gmail`, `Outlook`, `Yahoo`, default `mailto:`) alongside Turnstile-gated Call and WhatsApp channel resolution ([`ContactSection.tsx`](./src/components/ContactSection.tsx), [`contactChannels.ts`](./src/shared/contactChannels.ts)), keeping phone destinations strictly server-side.
* **Legal, Compliance, SEO & Analytics**: Dedicated `/privacy`, `/terms` ([`LegalPage.tsx`](./src/components/LegalPage.tsx)), and custom `404` fallback handling ([`404.html`](./public/404.html)), paired with Schema.org JSON-LD metadata, Open Graph cards ([`og-preview.jpg`](./public/assets/og-preview.jpg)), `robots.txt`, `sitemap.xml`, `llms.txt`, and Vercel Web Analytics (`@vercel/analytics`).

### 2. Profile-Grounded AI Twin Assistant
* **Strict Anti-Hallucination Grounding**: Constrained strictly to verified engineering records and canonical resume Markdown loaded from the active version store ([`groundingEngine.ts`](./api/_lib/groundingEngine.ts)).
* **Gemini Inference, Caching & Rate Limiting**: Powered by the Google Gemini API (`@google/genai`) with two-tier intent classification ([`intentClassifier.ts`](./api/_lib/intentClassifier.ts)), pre-seeded response cache ([`responseCache.ts`](./api/_lib/responseCache.ts)), and SHA-256 IP + global daily budget rate limiting stored in Neon PostgreSQL (`chat_rate_limits`) via [`chatRateLimit.ts`](./api/_lib/chatRateLimit.ts).
* **Persistent Conversation Memory & Draft State**: Bounded turn history and live action-card drafts persist in Neon PostgreSQL (`chat_conversations`) with `.local/chat-conversations.json` disk fallback ([`chatMemory.ts`](./api/_lib/chatMemory.ts)), sanitized via [`chatHistory.ts`](./src/shared/chatHistory.ts) and restored/updated via `GET` / `PATCH /api/chat`.
* **Interactive Mermaid Diagram Viewer**: Renders verified architecture diagrams inline inside chat via [`MermaidDiagram.tsx`](./src/components/MermaidDiagram.tsx) (`mermaid` + `react-zoom-pan-pinch`) with zoom/pan controls, preview/code toggle, fullscreen modal, clipboard copy, and SVG export.
* **In-Chat Contact Function Calling**: Gemini contact tools (`open_contact_composer`, `prepare_email_inquiry`, `prepare_whatsapp_message`, `initiate_phone_call`) render interactive Email, WhatsApp, and Call action cards inside the chat drawer ([`ChatActionTray.tsx`](./src/components/ChatActionTray.tsx)).

### 3. Agent Grounding Engine
* **3-Tier Document Ingestion** ([`resumeValidator.ts`](./api/_lib/resumeValidator.ts)):
  1. *Validation & Static Extraction*: Validates file headers (`%PDF-` magic bytes, up to `10 MB` across `.pdf`, `.docx`, `.md`, `.txt`), extracts raw PDF text (`pdf-parse`), and recovers embedded `/URI` hyperlinks.
  2. *Canonical Formatting*: Standardizes Markdown cleanly via Prettier (`formatMarkdown`).
  3. *Multimodal Gemini Verification*: Cross-checks PDF page visuals against extracted text and links for verbatim fidelity.
* **Myers LCS Line Diff Engine**: Computes side-by-side split and unified inline diffs via [`diffEngine.ts`](./api/_lib/diffEngine.ts).
* **1-Line AI Executive Summaries**: Generates concise summaries describing diffs between revision snapshots.

### 4. Git / PR-Style Versioning & Draft Engine
* **Parent Lineage (`base_version`)**: Tracks parent snapshot lineage across `resume` and `portfolio` versions.
* **Persistent Neon PostgreSQL Draft Layer**: Stores per-admin working edits in `document_drafts`, isolated from published versions.
* **Staged Lifecycle**:
  - `Save Draft`: Persists work-in-progress edits to the draft table.
  - `Discard Draft`: Resets the working copy back to its base snapshot.
  - `Commit (PR)`: Creates an immutable snapshot in `document_versions` (`is_active: false` by default).
  - `Publish Live`: Promotes a revision snapshot to live active ground truth.
* **Bi-Directional Checkouts**: Supports rollback and fast-forward activation across historical versions.

### 5. Two-Account Security Guard & Defense-in-Depth
* **Strict Allowlist & Google OAuth 2.0 PKCE**: Administrative mutations in `/admin` and `/api/mcp` are restricted to allowlisted accounts configured in `ADMIN_GOOGLE_EMAILS` (`ALLOWED_ADMIN_ACCOUNTS` in [`adminAuth.ts`](./api/_lib/adminAuth.ts)), verified with HTTP-only session cookies (`admin_session`) and cryptographic CSRF tokens (`admin_csrf`).
* **Audit Trail**: Every administrative and MCP mutation is recorded in `document_audit_log` (and `admin_audit_log` for datastore saves) with document type, action, version transition, actor email, AI summary, JSONB details, and timestamp.
* **Turnstile Session Cookie & Edge Security Headers**: Cloudflare Turnstile protects `/api/chat` and `/api/contact` (including server-side `CONTACT_PHONE` and `CONTACT_WHATSAPP_URL` resolution), issuing an HMAC-signed `HttpOnly` cookie (`portfolio_human_verified`, 2-hour TTL, bound to User-Agent fingerprint) so visitors verify once per session ([`botProtection.ts`](./api/_lib/botProtection.ts)). [`vercel.json`](./vercel.json) and [`server.ts`](./server.ts) enforce strict CSP (Cloudflare Turnstile, jsDelivr, Google Fonts, Vercel Web Analytics), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy`.

### 6. Dual-Transport Model Context Protocol (MCP)
Supports both local stdio and remote HTTP JSON-RPC 2.0 transports:
* **Stdio Server**: `npm run mcp` (`tsx api/_lib/mcpServer.ts`): exposes **17 tools**.
* **HTTP Endpoint**: `/api/mcp` (`api/_lib/mcpHttpHandler.ts`): exposes **14 tools**.
* **Registered Tools**:
  - `authenticate_portfolio`
  - `get_active_document`
  - `list_versions`
  - `get_version`
  - `get_draft`
  - `save_draft`
  - `discard_draft`
  - `commit_revision`
  - `publish_revision`
  - `save_version`
  - `switch_version`
  - `diff_versions`
  - `delete_version`
  - `get_audit_log`
  - `get_portfolio_datastore` *(Stdio)*
  - `update_portfolio_datastore` *(Stdio)*
  - `logout_portfolio` *(Stdio)*

---

## Data Boundary Policy

> [!NOTE]
> **Decoupled Architecture**: The public-facing portfolio components ([`Hero.tsx`](./src/components/Hero.tsx), [`Experience.tsx`](./src/components/Experience.tsx), [`ProjectsResearch.tsx`](./src/components/ProjectsResearch.tsx), [`SkillsSection.tsx`](./src/components/SkillsSection.tsx), [`AwardsEducation.tsx`](./src/components/AwardsEducation.tsx)) import typed static data from [`src/data/portfolioData.ts`](./src/data/portfolioData.ts) and [`src/data/skillsData.tsx`](./src/data/skillsData.tsx).
>
> [`src/data/applicationDataStore.json`](./src/data/applicationDataStore.json), Neon PostgreSQL version snapshots, and [`public/assets/altaj-virani-resume.md`](./public/assets/altaj-virani-resume.md) power the Admin Studio, MCP tools, and AI Twin grounding without mutating the public UI presentation layer.

---

## Repository Structure

```text
Portfolio/
├── api/                          # Vercel Serverless Functions & Backend Logic
│   ├── _lib/                     # Core Engine Modules
│   │   ├── adminAuth.ts          # Google OAuth 2.0, CSRF & Admin API Routing
│   │   ├── adminStore.ts         # Neon PostgreSQL / Local Admin Document Store
│   │   ├── apiAdapter.ts         # HTTP Request/Response Normalization Adapter
│   │   ├── botProtection.ts      # Turnstile Verification, Security Headers & Threat Filtering
│   │   ├── chatApi.ts            # Chat Origin Check, Rate Limiting & Response Handler
│   │   ├── chatMemory.ts         # Persistent Conversation History (Neon / Local)
│   │   ├── chatRateLimit.ts      # Sliding-Window Rate Limiter
│   │   ├── contactHandler.ts     # Contact Payload Validation & Webmail URL Builder
│   │   ├── diffEngine.ts         # Myers LCS Side-by-Side & Unified Diff Engine
│   │   ├── groundingEngine.ts    # Grounded Gemini AI Twin Execution Pipeline
│   │   ├── intentClassifier.ts   # Query Intent & Guardrail Classifier
│   │   ├── mcpHttpHandler.ts     # HTTP JSON-RPC 2.0 MCP Transport Handler
│   │   ├── mcpServer.ts          # Stdio Model Context Protocol Server
│   │   ├── responseCache.ts      # Cached Responses for Common Portfolio Queries
│   │   ├── resumeValidator.ts    # PDF/Markdown Extraction, Prettier Format & AI Summaries
│   │   └── versionEngine.ts      # Git/PR Branching, Working Drafts & Audit Trail
│   ├── admin/
│   │   ├── data.ts               # Portfolio Datastore API Endpoint
│   │   └── versions.ts           # Versions, Drafts, Diff & Audit Endpoint
│   ├── auth/
│   │   ├── google/
│   │   │   ├── start.ts          # Google OAuth PKCE Login Initiation
│   │   │   └── callback.ts       # Google OAuth PKCE Callback Handler
│   │   ├── logout.ts             # Session Sign-Out Endpoint
│   │   └── session.ts            # Current Session Verification Endpoint
│   ├── chat.ts                   # Grounded AI Twin API Endpoint
│   ├── contact.ts                # Contact Validation API Endpoint
│   ├── health.ts                 # Health Check API Endpoint
│   └── mcp.ts                    # Remote HTTP MCP Endpoint
├── public/                       # Static Assets & Web Standard Files
│   ├── assets/                   # Portrait, Monogram, LTM Logo, Diagram, OG Preview, Project Art & Resume Files
│   ├── 404.html                  # Static HTTP 404 Error Page
│   ├── apple-touch-icon.png      # iOS Home-Screen Icon (180×180)
│   ├── llms.txt                  # LLM Crawler Guide (llmstxt.org)
│   ├── manifest.json             # Web App Manifest
│   ├── robots.txt                # Search Crawler Policy
│   └── sitemap.xml               # XML Sitemap
├── scripts/
│   └── syncVercelEnv.ts          # Vercel Environment Synchronization Helper
├── src/                          # React 19 + TypeScript Frontend
│   ├── components/               # UI Components & Route Views
│   │   ├── AdminPage.tsx         # Admin Command Center & Monaco Studio
│   │   ├── AgentChatbot.tsx      # Interactive Profile-Grounded AI Twin
│   │   ├── AwardsEducation.tsx   # Honors, Academic Records & Certifications
│   │   ├── ChatActionTray.tsx    # In-Chat Email, WhatsApp & Call Action Cards
│   │   ├── CloudflareTurnstile.tsx # Cloudflare Turnstile Verification Widget
│   │   ├── ContactSection.tsx    # Contact Form, Webmail Links & Direct Channels
│   │   ├── Experience.tsx        # Organization-Grouped Timeline & Mobile Transit Bar
│   │   ├── Footer.tsx            # Tactile Footer, Legal Links & Stamp Control
│   │   ├── Header.tsx            # Sticky Navigation Header & Shortcut Trigger
│   │   ├── Hero.tsx              # Hero Presentation, 3D Origami Canvas & Portrait Card
│   │   ├── HeroOrigamiCanvas.tsx # Three.js Interactive Particle & Origami Mesh
│   │   ├── HoverPopup.tsx        # Portal-Positioned Context Tooltips
│   │   ├── InteractiveText.tsx   # Tactile Magnetic Headings & Emphasis
│   │   ├── LegalPage.tsx         # Privacy Policy, Terms of Service & 404 Views
│   │   ├── MarkdownRenderer.tsx  # GFM Chat & Resume Markdown Renderer
│   │   ├── MarqueeBanner.tsx     # Engineering Capabilities Marquee Ribbon
│   │   ├── MermaidDiagram.tsx    # Zoomable, Pan-Enabled Mermaid Diagram Viewer
│   │   ├── PaperCutout.tsx       # Papercraft Container & Washi Tape Primitives
│   │   ├── ProjectsResearch.tsx  # Interactive Project & Research Case Studies
│   │   ├── ShortcutPalette.tsx   # ⌘K / ? Quick Command & Navigation Palette
│   │   ├── SkillChip.tsx         # Interactive Tech Tag Chip
│   │   ├── SkillsSection.tsx     # Categorized Skills Matrix & Inspector
│   │   ├── TactileUI.tsx         # Skeuomorphic Spinners, Skeletons & Audit Modal
│   │   └── TechLogos.tsx         # Brand & Technology Vector Marks
│   ├── data/                     # Portfolio Data, Skills Matrix & Datastore Seed JSON
│   │   ├── applicationDataStore.json
│   │   ├── portfolioData.ts
│   │   └── skillsData.tsx
│   ├── shared/                   # Client/Server Shared Logic & Validation
│   │   ├── chatHistory.ts        # Shared History Sanitization & Turn Merging
│   │   └── contactChannels.ts    # Unified Email/WhatsApp/Call Validation & Gemini Tools
│   ├── utils/                    # UI Helpers & node:test Unit Tests
│   │   ├── portfolioHelpers.ts
│   │   └── portfolioHelpers.test.ts
│   ├── App.tsx                   # Root Application, Routes, Shortcuts & Turnstile Controller
│   ├── index.css                 # Tailwind CSS 4 & Tactile Papercraft Styles
│   ├── main.tsx                  # React Entry & Vercel Web Analytics
│   └── types.ts                  # Shared TypeScript Interfaces
├── index.html                    # Entry Document, SEO Metadata & Schema.org JSON-LD
├── metadata.json                 # Application Metadata Descriptor
├── package.json                  # Dependencies & Scripts
├── preflight.yml                 # Launch Readiness Check Config
├── server.ts                     # Local Express + Vite Server
├── tsconfig.json                 # TypeScript Configuration
├── vercel.json                   # Security Headers & Production Rewrites
└── vite.config.ts                # Vite 8 + Tailwind CSS 4 Configuration
```

---

## Local Development & Setup

### Prerequisites
* **Node.js**: v22.0.0+ recommended
* **npm**: v9.0.0+
* **PostgreSQL / Neon Account**: Optional locally (falls back to `.local/versions/`, `.local/admin-data-store.json`, and `.local/chat-conversations.json` when `DATABASE_URL` is unset), required in production.

### 1. Installation
```bash
git clone https://github.com/altajvirani/Portfolio.git
cd Portfolio
npm install
```

### 2. Environment Configuration
Copy [`.env.example`](./.env.example) to `.env.local` in the root directory and fill in your credentials (never commit `.env*` secret files):

```ini
# Google OAuth 2.0 (Admin & MCP Authentication)
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:3000/api/auth/google/callback"
MCP_GOOGLE_REDIRECT_URI="http://127.0.0.1:8787/mcp/oauth/callback"
ADMIN_GOOGLE_EMAILS="admin@example.com,developer@example.com"

# Application URL & Contact
APP_URL="http://localhost:3000"
CONTACT_RECIPIENT_EMAIL="contact@example.com"
CONTACT_PHONE="+10000000000"
CONTACT_WHATSAPP_URL="https://wa.me/message/..."

# Neon Serverless PostgreSQL Database
DATABASE_URL="postgres://user:password@ep-sample-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"

# Google Gemini API (AI Twin Grounding; code falls back to gemini-2.5-flash when unset)
GEMINI_API_KEY="your-gemini-api-key"
GEMINI_MODEL="gemini-3.5-flash-lite"

# Cloudflare Turnstile (Bot Defense)
CLOUDFLARE_TURNSTILE_SITE_KEY="your-turnstile-site-key"
VITE_CLOUDFLARE_TURNSTILE_SITE_KEY="your-turnstile-site-key"
CLOUDFLARE_TURNSTILE_SECRET_KEY="your-turnstile-secret-key"

# Rate Limiting & Safety Caps
CHAT_LIMIT_PER_MINUTE="15"
CHAT_LIMIT_PER_DAY="100"
CHAT_GLOBAL_DAILY_LIMIT="250"
```

### 3. Run Development Server
```bash
npm run dev
```
Launches the Express + Vite server at `http://localhost:3000`.

### 4. Run Stdio MCP Server
```bash
npm run mcp
```

Sample MCP client configuration:
```json
{
  "mcpServers": {
    "portfolio": {
      "command": "npx",
      "args": ["tsx", "api/_lib/mcpServer.ts"],
      "cwd": "/path/to/Portfolio"
    }
  }
}
```

---

## Verification, Launch Readiness & Deployment

### Tests, Type Checking, Build & Preflight
```bash
# Unit tests (24 tests via node:test + tsx)
npm test

# TypeScript type verification
npm run lint

# Vite production build
npm run build

# Launch readiness check via preflight.sh
preflight scan --ci
```

### Deploying to Vercel
```bash
# Validate & sync .env.production to Vercel (add --dry-run to preview safely)
npm run sync-env -- --dry-run
npm run sync-env

# Or deploy directly via Vercel CLI
npx --yes vercel --prod --yes
```

Configure production environment variables in Vercel (**Project Settings > Environment Variables**, matching [`.env.example`](./.env.example)):
* `APP_URL` (`https://altajvirani.vercel.app`)
* `DATABASE_URL`
* `GOOGLE_CLIENT_ID`
* `GOOGLE_CLIENT_SECRET`
* `GOOGLE_REDIRECT_URI` (`https://altajvirani.vercel.app/api/auth/google/callback`)
* `MCP_GOOGLE_REDIRECT_URI` (`http://127.0.0.1:8787/mcp/oauth/callback`)
* `ADMIN_GOOGLE_EMAILS`
* `GEMINI_API_KEY`
* `GEMINI_MODEL`
* `CHAT_LIMIT_PER_MINUTE`
* `CHAT_LIMIT_PER_DAY`
* `CHAT_GLOBAL_DAILY_LIMIT`
* `CONTACT_RECIPIENT_EMAIL`
* `CONTACT_PHONE`
* `CONTACT_WHATSAPP_URL`
* `CLOUDFLARE_TURNSTILE_SITE_KEY`
* `VITE_CLOUDFLARE_TURNSTILE_SITE_KEY`
* `CLOUDFLARE_TURNSTILE_SECRET_KEY`

---

## License & Security Policy

* **Security**: Administrative mutations are gated by Google OAuth 2.0 PKCE, CSRF validation, and allowlist verification. Never commit `.env*` secret files, tokens, or credentials.
* **License**: Private & Proprietary © 2026 Altaj Virani. All Rights Reserved.
