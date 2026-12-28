# BriefReady — Full Project Context, Architecture & Phased Build Plan

> **Core Mission:** Turn messy client project requests (and reference images) into grounded, editable briefs, automated client Q&A, trackable freelancer checklists, and an interactive Prototype-to-Canvas visual feedback loop — **without silently inventing details** and **built at $0 cost**.

---

## 1. Problem Statement & Core Principle

Freelancers and small teams often receive vague project requests by chat or email (e.g., *"Build a modern website quickly"*). Guessing missing pages, features, content ownership, deadlines, or definition of done causes mismatched expectations and costly rework.

**Non-Negotiable Rule:**
- Separate **Confirmed** requirements from **Unclear** wording, **Contradictions**, and **Missing** decisions.
- Always **quote the original client wording** for every confirmed or unclear item.
- **Never present assumptions as facts** — unresolved fields in the draft brief must explicitly say **`To be confirmed`**.

---

## 2. Two-Portal Product Architecture

BriefReady provides **two dedicated, separately built portals** synced in real time at $0 cost:

| Portal | Route | Primary User | Core Capabilities |
|---|---|---|---|
| **Role Launcher** | `/` | Anyone | Clean entry point to open the **Client Portal** or **Freelancer Portal** (or open both side-by-side in two tabs for live demoing). |
| **Client Portal** | `/client` | Client | 1. Browse all freelancers in the app & select one.<br>2. Write what they want to build & attach **reference images**.<br>3. Receive & answer **AI-generated clarifying questions**.<br>4. Track project brief & progress status.<br>5. View all prototype pages inside the **Interactive Canvas**, visually **edit the frontend**, and **send changes back** to the freelancer. |
| **Freelancer Portal** | `/freelancer` | Freelancer | 1. View incoming client projects assigned to them.<br>2. Review the **original request + reference images** side-by-side with the AI audit (Confirmed / Unclear / Missing, Ambiguities, Contradictions).<br>3. View & edit the **AI-generated Point Brief** (auto-updated when the client answers questions) + **Copy / Export (`.md`, `.txt`, PDF)**.<br>4. **Tick off the Deliverables & Requirements Checklist** to track live build progress.<br>5. Submit a **Prototype URL** to the AI Agent so it generates editable Canvas pages for the client.<br>6. Receive the client's **Canvas visual edits & Before/After change diff** to apply to the main site. |

---

## 3. End-to-End Multi-Agent Workflow

```mermaid
flowchart TD
    C1["Client Page: Browse & Select Freelancer"] --> C2["Client Writes Request + Attaches Reference Images"]
    C2 --> A1["Agent 1: Brief & Requirement Extraction Agent (Multimodal)"]

    A1 --> V["Deterministic Grounding Verifier (Quote Spans, Hallucination Guard, 'To be confirmed')"]
    V --> F1["Freelancer Page: Point Brief + Audit + Contradictions + Tickable Checklist"]
    V --> A2["Agent 2: Missing Info & Clarification Agent"]

    A2 -->|"Posts prioritised questions"| C3["Client Page: Clarification Q&A Panel"]
    C3 -->|"Client submits answers"| A2B["Agent 2: Brief & Checklist Updater"]
    A2B -->|"Updates confirmed fields & checklist"| F1

    F1 --> F2["Freelancer Ticks Progress Checklist & Builds Prototype"]
    F2 -->|"Submits Prototype Link"| A3["Agent 3: Prototype-to-Canvas Agent"]

    A3 -->|"Crawls prototype & builds multi-page editable canvas"| CV["Interactive App Canvas (All Pages Rendered)"]
    CV --> C4["Client Views & Edits Frontend Visually in Canvas"]
    C4 -->|"Sends visual edits & Before/After diff"| F3["Freelancer Page: Change Requests & Revision Checklist"]
    F3 -->|"Freelancer updates main site"| DONE["Project Aligned & Ready to Ship"]
```

---

## 4. All AI Features & Agent Responsibilities

### Agent 1 — Brief & Requirement Extraction Agent (Multimodal)
Reads the client's raw text **and attached reference images** in a single structured AI SDK call (`generateText` + `Output.object()`), then passes through the **Deterministic Grounding Verifier**:
1. **Smart Requirement Detector *(Core)***: Extracts deliverables, features, constraints, dates, and responsibilities; labels each `Confirmed`, `Unclear`, or `Missing` with verbatim source citations and character offsets.
2. **Ambiguity Scanner**: Flags vague terms (`"quickly"`, `"modern"`, `"simple"`, `"user-friendly"`, `"professional"`, `"ASAP"`, etc.) and explains why clarification is needed.
3. **Contradiction Detector**: Identifies mutually conflicting requirements (e.g., requesting both a *"one-page website"* and *"five separate pages"*) and highlights **both conflicting quotes**.
4. **Deliverables Generator**: Converts confirmed requirements into a tickable **Deliverables & Requirements Checklist** (tasks + expected outputs) for the freelancer.
5. **One-Click Project Brief**: Generates a structured, editable brief built strictly from confirmed facts (marking unresolved or conflicted fields as **`To be confirmed`**), with Copy & Export (`.md`, `.txt`, Print-to-PDF).
6. **Reference Image Analyzer**: Extracts visual cues (style, layout patterns, color palette, UI components visible in uploaded reference images) while explicitly marking inferred visual inspirations as *Reference Inspiration — Confirm with Client* rather than assumed hard requirements.

### Agent 2 — Missing Info & Clarification Agent (Client ↔ Freelancer Loop)
1. **AI Client Question Generator**: Synthesizes all `Missing` decisions, `Unclear` points, `Ambiguities`, and `Contradictions` into a short, prioritised (`High` / `Medium` / `Low`) set of questions displayed directly on the **Client Page**.
2. **Answer-to-Brief Auto-Updater**: When the client submits answers, Agent 2 reconciles each answer against the existing brief:
   - Promotes resolved `Unclear` / `Missing` / `To be confirmed` fields to `Confirmed` (citing the client's answer).
   - Resolves flagged contradictions and ambiguities.
   - Appends newly confirmed features/deliverables to the **Freelancer's tickable checklist**.
   - Records an update timeline entry on the Freelancer Page so the freelancer sees exactly what changed.

### Agent 3 — Prototype-to-Canvas Agent (Visual Editing & Handoff)
1. **Prototype Ingestion**: Freelancer pastes a live prototype URL (plus optional raw HTML paste or built-in sample prototype for offline testing). Server safely fetches the site (`http`/`https` only, SSRF-guarded against private IPs), parses DOM/CSS/navigation, and discovers linked subpages (up to 6 pages).
2. **Multi-Page Canvas Reconstruction**: Converts every detected page into a structured, editable **Canvas Page Model** (`Navbar`, `Hero`, `Features/Grid`, `Content/Split`, `Form/CTA`, `Footer`, theme tokens, typography, and copy).
3. **Client Frontend Visual Editor (In-App Canvas)**:
   - Switch between all extracted pages (`Home`, `About`, `Services`, `Contact`, etc.).
   - Click any section or element to **edit text, button labels, colors, background, alignment, padding, hide/show blocks, reorder sections, or add new blocks**.
   - Drop **pinned comments** on specific sections.
   - Live toggle between **Edit Mode** and **Clean Preview Mode**.
4. **Change Diff & Send Back to Freelancer**:
   - Computes an exact **Before vs. After Diff** for every modified text, color, layout, and section change.
   - Sends the updated Canvas + structured Change Request list directly to the **Freelancer Page**, where the freelancer can inspect every change side-by-side and add them straight to their progress checklist.

---

## 5. Zero-Cost ($0) Tech Stack & Infrastructure Plan

| Layer | Implementation | Cost |
|---|---|---:|
| **Framework** | Next.js (App Router) + React + TypeScript + Tailwind CSS | $0 |
| **AI SDK & Models** | Vercel AI SDK (`ai`) with auto-detected $0 provider adapter:<br>1. **Google AI Studio Free Tier** (`@ai-sdk/google`, supports Vision for reference images — no credit card)<br>2. **Groq Free Tier** (`@ai-sdk/groq` — fast, no credit card)<br>3. **Local Ollama** (`@ai-sdk/openai-compatible` — 100% offline/unlimited)<br>4. **Built-in Deterministic Heuristic Fallback** (zero-key & `429` safety net so demos never fail) | $0 |
| **Shared State / Sync** | Server JSON store (`/api/projects` persisted locally to `.data/store.json` with ephemeral `/tmp` fallback on serverless) + browser `localStorage` & `BroadcastChannel` for instant live sync between `/client` and `/freelancer` tabs. | $0 |
| **Image Uploads** | Client-side resized base64 data URLs (kept lightweight, e.g., <= 800px WebP/JPEG) stored inside project payload — no paid S3/Blob needed. | $0 |
| **Prototype Crawling** | Built-in Node.js `fetch` + `cheerio` (or lightweight HTML parser) + AI Canvas structuring — no paid headless browser SaaS needed. | $0 |
| **Hosting** | Localhost or **Vercel Hobby (Free)** | $0 |

---

## 6. Core Data Model (`src/lib/schema.ts`)

```text
Freelancer
├── id, name, role, bio, skills[], hourlyBand, availability, avatarInitials, accentColor

Project
├── id, freelancerId, clientName, createdAt, updatedAt
├── status: "submitted" | "awaiting_client_answers" | "brief_ready" | "in_progress" | "prototype_in_review" | "revisions_requested" | "completed"
├── rawRequest: string
├── referenceImages: ReferenceImage[] (id, name, dataUrl, aiObservations[])
├── briefAnalysis: BriefAnalysis
│   ├── requirements: ExtractedItem[] (confirmed | unclear | missing + verified citation span)
│   ├── ambiguities: VagueTermFlag[] (term, span, whyAmbiguous, decisionNeeded)
│   ├── contradictions: ContradictionFlag[] (quoteA, quoteB, explanation, severity)
│   ├── draftBrief: DraftBrief (strictly confirmed facts; unresolved = "To be confirmed")
│   └── readiness: "not_ready" | "needs_clarification" | "ready"
├── clarificationQuestions: ClarificationQuestion[] (id, priority, question, reason, answer, answeredAt)
├── checklist: ChecklistItem[] (id, title, expectedOutput, status, completed, source, origin: "initial" | "qa_update" | "canvas_revision")
├── revisionLog: UpdateEvent[] (timestamp, actor, summary)
└── prototypeCanvas: PrototypeCanvas | null
    ├── sourceUrl: string
    ├── generatedAt: string
    ├── theme: { primaryColor, secondaryColor, backgroundColor, textColor, fontFamily }
    ├── originalPages: CanvasPage[]
    ├── currentPages: CanvasPage[] (client's live visual edits)
    ├── annotations: CanvasAnnotation[] (pageId, sectionId, note, author)
    └── submittedRevisions: CanvasRevisionSubmission[] (submittedAt, clientNote, diffs[], appliedByFreelancer)
```

---

## 7. Phased Build Plan (5 Clean, Demoable Phases)

### Phase 1 — Foundation, $0 Sync Store & Dual-Portal Shell
- Scaffold Next.js (App Router) + TypeScript + Tailwind CSS inside `hackathon-project-`.
- Define complete shared TypeScript & Zod schemas (`src/lib/schema.ts`) and $0 AI provider adapter (`src/lib/ai/provider.ts`).
- Build the $0 project persistence API (`/api/projects`, `/api/projects/[id]`) + client `BroadcastChannel` real-time tab sync.
- Seed a curated directory of freelancers (`src/lib/freelancers.ts`) and sample client requests (`src/lib/samples.ts`).
- Build:
  - **Role Launcher (`/`)**
  - **Client Portal (`/client`)**: Freelancer Directory → Select Freelancer → Project Request composer + **Reference Image uploader** (with client-side compression & preview).
  - **Freelancer Portal (`/freelancer`)**: Freelancer profile switcher + incoming projects inbox shell.

### Phase 2 — Agent 1: Multimodal Brief Extraction, Grounding Verifier & Freelancer Brief Studio
- Implement **Agent 1 (`POST /api/analyze`)**:
  - Reads client text + attached reference images via AI SDK (`generateText` + `Output.object()`).
  - Runs all core extraction modules (Smart Requirement Detector, Ambiguity Scanner, Contradiction Detector, Deliverables Generator, One-Click Brief).
  - Passes output through the **Deterministic Grounding Verifier** (`src/lib/verifier/`) to verify verbatim quote spans, downgrade ungrounded `Confirmed` claims, catch missed vague terms, and enforce `To be confirmed`.
  - Includes a **Zero-Key / `429` Local Heuristic Fallback** so every feature works even without an API key.
- Build the **Freelancer Review Studio**:
  - Sticky left pane showing the **Original Client Request with color-coded highlights** (Emerald = Confirmed, Amber = Ambiguous/Unclear, Rose = Contradictions) + **Reference Images gallery**.
  - Filterable Requirements Audit, Ambiguity Scanner cards, and dual-quote Contradiction alerts.
  - **One-Click Editable Project Brief** with explicit `To be confirmed` badges + **Copy Markdown / Copy Plain Text / Download `.md` / Print PDF**.

### Phase 3 — Agent 2: Client Q&A Clarification Loop & Freelancer Progress Checklist
- Implement **Agent 2 (`POST /api/clarify`)**:
  - Routes prioritised clarifying questions (`High` / `Medium` / `Low`) directly onto the **Client Portal** with an action badge.
  - Client answers questions inline and clicks **"Submit Answers & Update Brief"**.
  - Agent 2 reconciles answers against the brief: updates `To be confirmed` fields to `Confirmed` (citing the client's answer), marks conflicts/ambiguities resolved, adds newly confirmed items to the Freelancer's checklist, and logs the update.
- Build the **Freelancer Tickable Progress Checklist**:
  - Interactive checklist of features & expected outputs where the freelancer ticks items off to track real-time completion percentage (`% Complete`).
  - Ability to add custom tasks, edit outputs, and mark items `Confirmed` vs `To be confirmed`.
  - Syncs live progress percentage back to the Client Portal's project status card.

### Phase 4 — Agent 3: Prototype-to-Canvas Agent & Client Visual Frontend Editor
- Implement **Agent 3 (`POST /api/prototype-canvas`)**:
  - Freelancer pastes a prototype URL (with SSRF-safe server fetch + multi-page HTML/CSS parser using `cheerio`) **or** pastes raw HTML / loads a built-in demo prototype.
  - AI Agent reconstructs all discovered pages (`Home`, `About`, `Features`, `Pricing`, `Contact`, etc.) into our structured **Editable Canvas Schema** (`CanvasPage[]` -> `CanvasSection[]`).
- Build the **Interactive In-App Canvas (`src/components/canvas/`)**:
  - Page switcher tabs showing every page extracted from the prototype.
  - Visual frontend renderer displaying each page cleanly inside the app.
  - **Client Visual Editing Controls**: click any section to edit headings, body text, CTA buttons, nav links, accent/background/text colors, layout alignment, toggle section visibility, reorder sections up/down, duplicate/add sections, or attach pinned section comments.
  - Side-by-side **Inspector Panel** + **Preview vs. Edit** toggle + Reset/Undo.

### Phase 5 — Visual Diff Handoff Back to Freelancer, Polish & Verification
- Build the **Client → Freelancer Revision Handoff**:
  - Client clicks **"Send Frontend Edits to Freelancer"** -> deterministic Diff Engine compares `originalPages` vs `currentPages` (exact field-level Before/After changes + pinned comments) + optional AI implementation summary.
  - Freelancer Page displays a dedicated **"Client Canvas Revisions"** view:
    - Live preview of the Client's edited Canvas pages.
    - Categorized Before → After visual diff cards (Text changes, Style/Color changes, Layout/Section changes, Pinned notes).
    - One-click **"Add Changes to Checklist"** and **"Mark Revisions Applied"**.
- Final Quality & Verification:
  - Unit tests for Grounding Verifier, Contradiction Verifier, and Canvas Diff Engine.
  - TypeScript strict check (`tsc --noEmit`) and Next.js production build (`npm run build`).
  - Complete `README.md` and `.env.example` with 2-minute $0 setup instructions.

---

## 8. Planned Directory Structure

```text
hackathon-project-/
├── PROJECT_CONTEXT.md                 # This master context & phased plan
├── .env.example                       # $0 provider keys (GOOGLE / GROQ / OLLAMA)
├── package.json
└── src/
    ├── app/
    │   ├── page.tsx                   # Role Launcher (Client vs Freelancer)
    │   ├── client/page.tsx            # Client Portal (Directory, Request + Images, Q&A, Canvas Editor)
    │   ├── freelancer/page.tsx        # Freelancer Portal (Brief, Audit, Tickable Checklist, Prototype Link, Revisions)
    │   └── api/
    │       ├── projects/route.ts      # GET/POST shared projects store ($0 sync)
    │       ├── projects/[id]/route.ts # GET/PATCH single project
    │       ├── analyze/route.ts       # Agent 1: Multimodal Brief + Grounding Verifier
    │       ├── clarify/route.ts       # Agent 2: Apply Client Answers -> Update Brief & Checklist
    │       └── prototype-canvas/route.ts # Agent 3: Fetch Prototype URL -> Build Multi-Page Canvas
    ├── lib/
    │   ├── schema.ts                  # Unified Zod schemas & TS types
    │   ├── store.ts                   # $0 file/memory/BroadcastChannel sync layer
    │   ├── freelancers.ts             # Curated freelancer directory
    │   ├── samples.ts                 # Built-in sample requests & demo prototype
    │   ├── formatters.ts              # Copy / .md / .txt / Print PDF formatters
    │   ├── ai/
    │   │   ├── provider.ts            # $0 AI SDK provider auto-selector
    │   │   └── prompts.ts             # Prompts for Agent 1, Agent 2 & Agent 3
    │   ├── verifier/                  # Deterministic anti-hallucination & quote offset guards
    │   ├── fallback/                  # Zero-key / 429 heuristic fallback analyzers
    │   └── canvas/
    │       ├── crawler.ts             # Safe HTML/CSS multi-page prototype fetcher & parser
    │       └── diff.ts                # Exact Before/After visual change diff engine
    └── components/
        ├── client/                    # FreelancerDirectory, RequestComposer, ClientQAPanel
        ├── freelancer/                # SourcePane, AuditPanel, EditableBrief, ProgressChecklist, PrototypeSubmitter, RevisionDiffPanel
        └── canvas/                    # InteractiveCanvas, SectionRenderer, VisualInspector, PageTabs
```
