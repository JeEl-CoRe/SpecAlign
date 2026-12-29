# BriefReady

**Turn messy client project requests (and reference images) into grounded, hallucination-free briefs, automated client Q&A, trackable freelancer checklists, and an interactive Prototype-to-Canvas visual feedback loop — built at `$0` cost.**

---

## Core Principle (Non-Negotiable Anti-Hallucination Guard)

Freelancers lose hours to vague requests like *"Build a modern website quickly"*. BriefReady enforces a strict grounding contract:

- **Separates** `Confirmed` requirements from `Unclear` wording, `Contradictions`, and `Missing` decisions.
- **Quotes the original client wording verbatim** with verified character spans for every confirmed or unclear item.
- **Never presents assumptions as facts** — ungrounded or contradicted brief fields are automatically overwritten with exact **`To be confirmed`**.
- **Reference images** are always tagged **`Reference Inspiration — Confirm with Client`** rather than silently promoted to hard requirements.

---

## Dual-Portal Multi-Agent Architecture

| Portal | Route | Capabilities |
|---|---|---|
| **Role Launcher** | `/` | Clean entry point + side-by-side live demo launcher + `$0` AI Engine status indicator |
| **Client Portal** | `/client` | Browse 6 specialist freelancers · Write raw request + upload client-compressed reference images · Answer prioritized AI clarifying questions · Track live freelancer build `% Complete` · Visually edit prototype pages in the **Interactive Canvas** & send exact diffs back |
| **Freelancer Portal** | `/freelancer` | Switch freelancer profile · Real-time synced incoming inbox (`BroadcastChannel` + JSON store) · **Review Studio** with sticky color-coded quote highlights, Ambiguity Scanner, Dual-Quote Contradiction Alerts & One-Click Editable Brief (`.md`, `.txt`, Print/PDF) · Tickable **Progress Checklist** · Submit Prototype URL / HTML / Demo to Agent 3 · Review **Client Canvas Revisions** Before → After diff cards & import straight to checklist |

### The 3 AI SDK v7 Agents
1. **Agent 1 (`POST /api/analyze`) — Multimodal Brief & Requirement Extraction** + **Deterministic Grounding Verifier** (`src/lib/verifier/`).
2. **Agent 2 (`POST /api/clarify`) — Clarification Q&A & Brief Auto-Updater** (`src/lib/verifier/clarify.ts`).
3. **Agent 3 (`POST /api/prototype-canvas` + `POST /api/canvas-revisions`) — SSRF-Guarded Prototype-to-Canvas Crawler & Deterministic Visual Diff Engine** (`src/lib/canvas/`).

---

## 2-Minute `$0` Setup

### 1. Install & Run Immediately (Zero API Keys Required!)

BriefReady includes a full deterministic Zero-Key / `429` Heuristic Engine so every single feature works immediately with **$0 cost and zero keys**:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — then open `/client` and `/freelancer` side-by-side in two browser tabs to watch real-time cross-tab sync in action.

### 2. Optional: Enable a `$0` Free-Tier AI Provider

Copy `.env.example` to `.env.local` and set **any one** free provider (BriefReady auto-detects and fails over cleanly across configured providers → Zero-Key Heuristic):

```bash
cp .env.example .env.local
```

| Priority | Provider | Cost | Vision (Reference Images) | Env Variable |
|---|---|---|---|---|
| 1 | **Google AI Studio** *(Recommended)* | `$0` free tier | Yes | `GOOGLE_GENERATIVE_AI_API_KEY` |
| 2 | **Groq Free Tier** | `$0` free tier | Optional (`GROQ_VISION_MODEL`) | `GROQ_API_KEY` |
| 3 | **Local Ollama** | `$0` offline | Optional (`OLLAMA_VISION_MODEL`) | `OLLAMA_BASE_URL` |
| 4 | **Built-In Heuristic Fallback** | `$0` zero-key | Manual note | *(Automatic)* |

---

## 2-Minute Live Demo Script

1. Open **`/client`** and **`/freelancer`** side-by-side in two browser tabs.
2. On **`/client`**, pick a freelancer, click **"Contradictory Agency Brief"** (or **"Artisan Bakery & Catering"**), optionally drop a reference image, and click **Send Request** → watch it appear instantaneously on `/freelancer`.
3. On **`/freelancer`**, click **Run Agent 1 Brief Audit** → inspect the sticky color-coded verbatim highlights (Emerald = Confirmed, Amber = Ambiguous/Unclear, Rose = Contradictions), dual-quote Contradiction Alerts, and the One-Click Editable Brief with `To be confirmed` badges + `.md`/`.txt`/PDF export.
4. Switch back to **`/client`** → open **My Projects**, answer the prioritized clarifying questions inline, and click **Submit Answers & Update Brief** → watch `To be confirmed` fields flip to confirmed and new tasks appear in `/freelancer`'s **Checklist**.
5. On **`/freelancer`**, tick off deliverables in the **Progress Checklist** → watch the live `% Complete` progress bar update on `/client`.
6. On **`/freelancer`**, open **Prototype & Canvas**, pick a live staging URL, raw HTML, or a built-in 4-page demo prototype, and click **Generate Editable Client Canvas**.
7. On **`/client`**, visually edit headings, buttons, colors, alignment, hide/reorder/add sections, drop a pinned comment, and click **Send Frontend Edits**.
8. On **`/freelancer`**, inspect the **Client Canvas Revisions** Before → After visual diff cards, click **Add Changes to Checklist**, and **Mark Revisions Applied**.

---

## Verification & Quality Scripts

```bash
npm test          # Unit tests: Grounding Verifier, Contradiction Detector, Agent 2, Canvas Diff Engine & SSRF Guard
npm run typecheck # Strict TypeScript check (tsc --noEmit)
npm run lint      # ESLint check
npm run build     # Next.js production build
```
