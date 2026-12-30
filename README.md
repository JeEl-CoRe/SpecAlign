<div align="center">

<img src="./public/specalign-logo.png" alt="SpecAlign Logo" width="150" />

# SpecAlign

**Turn messy client project requests and reference images into quote-verified briefs, prioritized client Q&A, live build checklists, and an interactive Prototype-to-Canvas visual feedback loop — built at `$0` cost.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-specalign--jet.vercel.app-C83223?style=for-the-badge)](https://specalign-jet.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-2E4299?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vercel AI SDK](https://img.shields.io/badge/AI%20SDK-v7-008B80?style=for-the-badge)](https://ai-sdk.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-525252?style=for-the-badge)](./LICENSE)

[Live App](https://specalign-jet.vercel.app) · [Client Portal](https://specalign-jet.vercel.app/client) · [Freelancer Portal](https://specalign-jet.vercel.app/freelancer) · [Architecture](#multi-agent-architecture) · [Quick Start](#quick-start)

</div>

---

## Why SpecAlign?

Freelancers and small product teams regularly kick off projects from vague chat or email messages — *"Build a modern website quickly, make it pop, and add standard features."* Guessing missing pages, deadlines, budgets, content ownership, or acceptance criteria leads to scope creep and expensive rework.

**SpecAlign** eliminates silent assumptions through a strict, deterministic anti-hallucination architecture:

- **Separates fact from uncertainty:** Every extracted item is classified as `Confirmed`, `Unclear`, or `Missing`.
- **Verbatim source grounding:** Every confirmed or unclear requirement, ambiguity, and contradiction is backed by exact character-offset quotes from the client's original text.
- **Zero fabricated brief fields:** Ungrounded or mutually contradicted fields are automatically overwritten with **`To be confirmed`**.
- **Reference images stay inspiration:** Visual cues extracted from uploaded reference images are permanently tagged **`Reference Inspiration — Confirm with Client`** and are never silently promoted to hard scope.

---

## Live Demo

SpecAlign is deployed publicly on **Vercel Hobby (`$0`)** with persistent **Vercel Blob** cloud storage:

| Portal | URL | Role |
|---|---|---|
| **Launcher** | [specalign-jet.vercel.app](https://specalign-jet.vercel.app) | Swiss-modern interactive deck to enter either portal |
| **Client Portal** | [specalign-jet.vercel.app/client](https://specalign-jet.vercel.app/client) | Pick a specialist, submit request + reference images, answer Q&A, track progress, edit prototypes visually |
| **Freelancer Portal** | [specalign-jet.vercel.app/freelancer](https://specalign-jet.vercel.app/freelancer) | Audit incoming briefs, inspect color-coded quote highlights, export briefs, tick deliverables, publish prototypes, review visual diffs |

### 60-Second Walkthrough
1. Open **[/client](https://specalign-jet.vercel.app/client)** and **[/freelancer](https://specalign-jet.vercel.app/freelancer)** side-by-side (or on two devices).
2. In **Client Portal → New Project**, pick a specialist, click a sample brief (e.g. **Contradictory Agency Brief** or **Artisan Bakery & Catering**), optionally drop reference images, and click **Send Request**.
3. In **Freelancer Portal**, open the incoming brief and click **Run Brief Audit** — inspect the sticky color-coded verbatim highlights, dual-quote **Contradiction Alerts**, **Ambiguity Scanner**, and **One-Click Editable Brief** (with `.md`, `.txt`, and Print/PDF exports).
4. Back in **Client Portal → My Projects**, answer the prioritized clarifying questions inline and click **Submit Answers & Update Brief** — watch `To be confirmed` fields flip to `Confirmed`, contradictions resolve, and new deliverables appear on the freelancer's checklist.
5. In **Freelancer Portal → Deliverables**, tick items off and watch the live **Build Progress** bar update in the Client Portal.
6. In **Freelancer Portal → Prototype & Visual Diffs**, publish a live staging URL, pasted HTML, or one of the built-in 4-page demo prototypes.
7. In **Client Portal → Prototype Review**, switch pages, visually edit headings, buttons, colors, alignment, visibility, or drop pinned comments, then click **Send Frontend Edits**.
8. In **Freelancer Portal → Client Visual Diffs**, review exact **Before → After** diff cards (with live hex color swatches), click **Add Changes to Checklist**, and **Mark Revisions Applied**.

---

## Multi-Agent Architecture

```mermaid
flowchart TD
    C1["Client Portal (/client): Select Specialist + Request + Reference Images"]
    C1 --> A1["Agent 1 (POST /api/analyze): Multimodal Brief & Requirement Extraction"]
    A1 --> V1["Deterministic Grounding Verifier (Quote Spans, Hallucination Guard, 'To be confirmed')"]
    V1 --> F1["Freelancer Review Studio: Highlighted Source + Audit + Contradictions + Editable Brief"]
    V1 --> C2["Client Portal: Prioritized Clarification Q&A Panel"]
    C2 -->|"Client submits answers"| A2["Agent 2 (POST /api/clarify): Answer-Grounded Brief & Checklist Updater"]
    A2 -->|"Promotes confirmed fields & adds tasks"| F1
    F1 --> F2["Freelancer Deliverables Checklist (% Complete synced live)"]
    F2 -->|"Submits Prototype URL / HTML / Demo"| A3["Agent 3 (POST /api/prototype-canvas): SSRF-Safe Crawler & Canvas Builder"]
    A3 --> CV["Interactive Multi-Page Canvas Editor (Edit Mode + Clean Preview + Pinned Notes)"]
    CV -->|"Send Frontend Edits"| DIFF["Deterministic Visual Diff Engine (POST /api/canvas-revisions)"]
    DIFF --> F3["Freelancer Portal: Categorized Before/After Diff Cards + One-Click Checklist Import"]
```

---

## Core Capabilities

### 1. Agent 1 — Multimodal Brief & Requirement Extraction + Grounding Verifier
- **Smart Requirement Detector:** Extracts deliverables, features, constraints, timelines, budgets, responsibilities, and design notes with verified character-offset quotes.
- **Ambiguity Scanner:** Flags subjective terms (`ASAP`, `quickly`, `modern`, `clean`, `simple`, `user-friendly`, `make it pop`, `standard features`, etc.) with the concrete decision needed.
- **Contradiction Detector:** Flags conflicting requirements (e.g., *"one-page website"* vs. *"five separate pages"*, tight budget vs. CMS/login portal, tight deadline vs. unready assets) with both verbatim quotes and locks affected brief fields to `To be confirmed`.
- **Deterministic Hallucination Guard:** Independently verifies every quote against the client's raw request, downgrades ungrounded `confirmed` claims to `unclear` (`downgraded_ungrounded`), and enforces `To be confirmed` on unverified brief fields.
- **One-Click Grounded Brief:** 10-field editable brief with Copy Markdown, Copy Plain Text, `.md` / `.txt` downloads, and Print-to-PDF export.

### 2. Agent 2 — Client Clarification Loop & Live Progress Checklist
- **Prioritized Client Q&A:** Routes `High` / `Medium` / `Low` questions targeting missing decisions, vague terms, and contradictions directly to the Client Portal.
- **Answer-Grounded Auto-Updater:** Reconciles client answers against the brief, citing each `questionId`, resolving linked conflicts/ambiguities, promoting `To be confirmed` fields to `Confirmed`, and appending new build tasks to the freelancer's checklist.
- **Tickable Deliverables Checklist:** Freelancers tick off deliverables, toggle `Confirmed` / `To be confirmed`, edit outputs inline, or add custom tasks — syncing live completion percentage back to the Client Portal.

### 3. Agent 3 — Prototype-to-Canvas & Deterministic Visual Diff Handoff
- **Three Ingestion Modes:** SSRF-guarded live prototype URL crawler (up to 6 same-origin pages via `cheerio`), raw HTML paste, or built-in 4-page demo prototypes (*Bakery*, *SaaS*, *Agency*).
- **Interactive Visual Frontend Editor:** Multi-page tab switcher, Edit Mode vs. Clean Preview toggle, Undo stack, Reset to baseline, and a side-by-side **Visual Inspector** for editing copy, CTA buttons, nav/card/pricing items, colors, alignment, padding, section order, visibility, adding new blocks, and dropping pinned section comments.
- **Before → After Visual Diff Engine:** Deterministically compares `originalPages` vs. `currentPages` plus unresolved comments and sends categorized diff cards (`Text & Copy`, `Style & Colors` with live color swatches, `Layout & Sections`, `Pinned Notes`) back to the Freelancer Portal with one-click checklist import.

---

## Zero-Cost (`$0`) Stack & Provider Failover

SpecAlign is engineered to run end-to-end at **`$0`** with automatic provider failover so live demos never break:

| Layer | Implementation | Cost |
|---|---|---:|
| **Framework & UI** | Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 (Swiss Design System) | `$0` |
| **AI SDK & Models** | Vercel AI SDK v7 (`generateText` + `Output.object()`) with ordered failover:<br>1. **Google AI Studio Free Tier** (`@ai-sdk/google`, Vision + Structured JSON)<br>2. **Groq Free Tier** (`@ai-sdk/groq`, fast failover)<br>3. **Local Ollama** (`@ai-sdk/openai-compatible`, offline unlimited)<br>4. **Built-In Deterministic Heuristic Engine** (zero-key & `429` safety net) | `$0` |
| **Persistence & Sync** | **Vercel Blob** (private cloud store on Vercel) + local `.data/store.json` (on localhost) + browser `BroadcastChannel` & `localStorage` cross-tab sync | `$0` |
| **Image Uploads** | Client-side Canvas compression (`<= 800px` WebP/JPEG) | `$0` |
| **Prototype Crawling** | Built-in Node.js `fetch` + DNS/IP SSRF guard + `cheerio` semantic DOM parser | `$0` |
| **Hosting** | **Vercel Hobby** (`https://specalign-jet.vercel.app`) | `$0` |

---

## API Reference

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/projects` | `GET`, `POST` | List projects (optional `?freelancerId=`) or create a new client project with compressed reference images |
| `/api/projects/[id]` | `GET`, `PATCH`, `DELETE` | Fetch, update (brief edits, checklist ticks, canvas drafts, revision status), or delete a single project |
| `/api/analyze` | `POST` | **Agent 1:** Multimodal brief extraction + Deterministic Grounding Verifier |
| `/api/clarify` | `POST` | **Agent 2:** Reconcile client Q&A answers into confirmed brief fields, resolved conflicts, and checklist items |
| `/api/prototype-canvas` | `POST` | **Agent 3:** Crawl live URL / parse HTML / load demo pack into an editable multi-page Canvas |
| `/api/canvas-revisions` | `POST` | Compute field-level Before → After visual diffs + implementation summary and send to Freelancer Portal |
| `/api/ai-status` | `GET` | Return active `$0` AI provider & vision capability metadata (without exposing secrets) |

---

## Quick Start

### 1. Clone & Run Locally (Zero API Keys Required)

```bash
git clone https://github.com/JeEl-CoRe/hackathon-project-.git
cd hackathon-project-
npm install
npm run dev
```

Open **http://localhost:3000** — SpecAlign works immediately out of the box using the built-in Zero-Key Deterministic Heuristic Engine and local `.data/store.json` persistence.

### 2. Optional: Enable a `$0` Free-Tier AI Provider

```bash
cp .env.example .env.local
```

Configure **any** of the optional environment variables below (or leave blank for Zero-Key mode):

| Variable | Description | Default |
|---|---|---|
| `AI_PROVIDER` | Routing mode: `auto` \| `google` \| `groq` \| `ollama` \| `heuristic` | `auto` |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Free key from [Google AI Studio](https://aistudio.google.com/apikey) *(Recommended — supports Vision)* | — |
| `GOOGLE_MODEL` | Override Gemini model ID | `gemini-2.5-flash` |
| `GROQ_API_KEY` | Free key from [Groq Console](https://console.groq.com/keys) | — |
| `GROQ_MODEL` | Override Groq text model ID | `llama-3.3-70b-versatile` |
| `GROQ_VISION_MODEL` | Optional Groq vision model ID | — |
| `OLLAMA_BASE_URL` | Local Ollama endpoint (e.g. `http://127.0.0.1:11434/v1`) | — |
| `OLLAMA_MODEL` | Local Ollama text model | `llama3.2` |
| `BLOB_READ_WRITE_TOKEN` | Auto-injected on Vercel when connected to a private Vercel Blob store | *(local JSON fallback)* |

---

## Project Structure

```text
├── public/
│   └── specalign-logo.png               # SpecAlign brand asset
├── src/
│   ├── app/
│   │   ├── page.tsx                     # Swiss Editorial Role Launcher (/)
│   │   ├── client/page.tsx              # Client Portal (/client)
│   │   ├── freelancer/page.tsx          # Freelancer Portal (/freelancer)
│   │   ├── icon.svg                     # SpecAlign SVG favicon
│   │   └── api/
│   │       ├── ai-status/route.ts       # Active $0 AI engine status
│   │       ├── projects/route.ts        # GET/POST projects store
│   │       ├── projects/[id]/route.ts   # GET/PATCH/DELETE project
│   │       ├── analyze/route.ts         # Agent 1: Multimodal Brief + Verifier
│   │       ├── clarify/route.ts         # Agent 2: Client Q&A Reconciler
│   │       ├── prototype-canvas/route.ts# Agent 3: Prototype-to-Canvas Crawler
│   │       └── canvas-revisions/route.ts# Visual Diff Handoff
│   ├── components/
│   │   ├── launcher/                    # LauncherDeck (interactive card shuffle)
│   │   ├── shared/                      # BrandLogo, PortalNavbar, StatusBadge
│   │   ├── client/                      # FreelancerDirectory, RequestComposer, ClientQAPanel, ClientPortalView
│   │   ├── freelancer/                  # SourcePane, AuditPanel, EditableBrief, ProgressChecklist, PrototypeSubmitter, RevisionDiffPanel
│   │   └── canvas/                      # InteractiveCanvas, PageTabs, SectionRenderer, VisualInspector
│   └── lib/
│       ├── schema.ts                    # Unified Zod schemas & TypeScript types
│       ├── store.ts                     # Dual-mode store (Vercel Blob cloud + local JSON)
│       ├── client-sync.ts               # BroadcastChannel + localStorage live tab sync
│       ├── formatters.ts                # Markdown, Plain Text & Print-to-PDF exporters
│       ├── ai/                          # $0 provider failover chain, flat schemas & prompts
│       ├── verifier/                    # Quote span locator, lexicon, contradiction & Q&A verifiers
│       ├── fallback/                    # Zero-key / 429 heuristic engines for Agents 1–3
│       └── canvas/                      # SSRF-safe crawler, demo packs, normalizer & diff engine
└── tests/
    └── core.test.mjs                    # Automated unit tests (node:test)
```

---

## Security & Quality Verification

- **SSRF Protection:** Prototype URL crawling (`src/lib/canvas/crawler.ts`) restricts protocols to `http`/`https`, rejects embedded credentials, performs DNS lookup prior to fetch, blocks loopback/private/link-local/CGNAT IPv4 & IPv6 ranges (including `169.254.169.254`), re-validates every redirect hop, and enforces `8s` timeouts and `1 MB` size caps.
- **Schema Validation:** Every API request and persisted project payload is validated strictly with Zod v4.
- **Automated Test Suite & Build Checks:**

```bash
npm test          # 6 unit tests: Grounding Verifier, Contradiction Detector, Agent 2, Canvas Diff Engine & SSRF Guard
npm run typecheck # Strict TypeScript verification (tsc --noEmit)
npm run lint      # ESLint checks
npm run build     # Next.js production build
```

---

## License

Released under the [MIT License](./LICENSE).
