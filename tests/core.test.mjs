import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const root = process.cwd();
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.join(root, "src", specifier.slice(2));
      for (const candidate of [
        base + ".ts",
        base + ".tsx",
        path.join(base, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { TBC } = await import("@/lib/schema");
const { SAMPLE_CLIENT_REQUESTS } = await import("@/lib/samples");
const { locateQuote, verifyAgent1Output, detectContradictions } = await import(
  "@/lib/verifier"
);
const { runHeuristicAgent1 } = await import("@/lib/fallback/analyze");
const { runHeuristicAgent2 } = await import("@/lib/fallback/clarify");
const { verifyAndApplyAgent2 } = await import("@/lib/verifier/clarify");
const { assertSafePublicUrl, parseHtmlToPageDigest } = await import(
  "@/lib/canvas/crawler"
);
const { DEMO_PROTOTYPE_PACKS } = await import("@/lib/canvas/demo-prototypes");
const { runHeuristicAgent3 } = await import("@/lib/fallback/canvas");
const { normalizeAgent3Canvas } = await import("@/lib/canvas/normalize");
const {
  diffCanvasPages,
  summarizeCanvasDiffs,
  diffsToChecklistItems,
} = await import("@/lib/canvas/diff");

const TEST_META = {
  provider: "heuristic",
  modelId: "heuristic-v1",
  mode: "heuristic_fallback",
  visionUsed: false,
  generatedAt: "2026-12-28T00:00:00.000Z",
};

// -----------------------------------------------------------------------------
// 1. Grounding Verifier Tests
// -----------------------------------------------------------------------------

test("Grounding Verifier locates exact and smart-quote normalized spans", () => {
  const source = "We need a “modern” storefront — live before November 15.";
  const exact = locateQuote(source, "live before November 15");
  assert.ok(exact);
  assert.equal(source.slice(exact.start, exact.end), "live before November 15");

  const normalized = locateQuote(source, '"modern" storefront - live');
  assert.ok(normalized);
  assert.ok(source.slice(normalized.start, normalized.end).includes("modern"));

  const missing = locateQuote(source, "budget is $10,000");
  assert.equal(missing, null);
});

test("Grounding Verifier downgrades fabricated 'confirmed' claims and enforces 'To be confirmed'", () => {
  const result = verifyAgent1Output({
    rawRequest: "Please build a modern website quickly for our bakery.",
    output: {
      requirements: [
        {
          category: "budget",
          text: "Budget is $15,000 USD",
          status: "confirmed",
          verbatimQuote: "Our budget is $15,000 USD",
          rationale: "Fabricated by LLM",
        },
        {
          category: "deliverable",
          text: "Website for bakery",
          status: "confirmed",
          verbatimQuote: "website quickly for our bakery",
          rationale: "Grounded quote",
        },
      ],
      ambiguities: [],
      contradictions: [],
      draftBrief: {
        projectTitle: "Bakery Site",
        summary: "Modern website for bakery",
        targetAudience: "Enterprise CTOs in Fortune 500",
        pagesAndScope: "12 custom e-commerce pages",
        coreFeatures: ["Blockchain checkout", "AI sommelier"],
        designDirection: "Brutalist Swiss typography",
        timeline: "Launch December 31, 2026",
        budget: "$15,000",
        contentOwnership: "Client supplies studio photography",
        definitionOfDone: "Deployed to AWS ECS",
      },
      initialChecklist: [],
      clarificationQuestions: [],
      imageObservations: [
        {
          imageIndex: 0,
          category: "colors",
          observation: "Warm amber tones and serif typography.",
        },
      ],
    },
    images: [
      {
        id: "img_1",
        name: "inspo.webp",
        mimeType: "image/webp",
        dataUrl: "data:image/webp;base64,AAAA",
        aiObservations: [],
      },
    ],
    meta: TEST_META,
  });

  const fabricatedReq = result.briefAnalysis.requirements[0];
  assert.equal(fabricatedReq.status, "unclear");
  assert.equal(fabricatedReq.verificationFlag, "downgraded_ungrounded");

  const groundedReq = result.briefAnalysis.requirements[1];
  assert.equal(groundedReq.status, "confirmed");
  assert.equal(groundedReq.verificationFlag, "verified");

  // Hallucinated fields overwritten with exact TBC sentinel
  assert.equal(result.briefAnalysis.draftBrief.budget, TBC);
  assert.equal(result.briefAnalysis.draftBrief.timeline, TBC);
  assert.equal(result.briefAnalysis.draftBrief.targetAudience, TBC);
  assert.equal(result.briefAnalysis.draftBrief.pagesAndScope, TBC);
  assert.deepEqual(result.briefAnalysis.draftBrief.coreFeatures, [TBC]);

  // Vague-term backstop caught "modern" and "quickly"
  const terms = result.briefAnalysis.ambiguities.map((a) =>
    a.term.toLowerCase()
  );
  assert.ok(terms.includes("modern"));
  assert.ok(terms.includes("quickly"));

  // Image observation tagged strictly as inspiration
  assert.equal(
    result.imageObservations[0][0].confirmationStatus,
    "reference_inspiration_confirm_with_client"
  );
});

// -----------------------------------------------------------------------------
// 2. Contradiction Verifier Tests
// -----------------------------------------------------------------------------

test("Contradiction Detector catches dual conflicting quotes and locks conflicted brief fields to TBC", () => {
  const sample = SAMPLE_CLIENT_REQUESTS[1]; // Contradictory Agency Brief
  const detected = detectContradictions(sample.rawRequest);
  assert.ok(detected.length >= 2);
  assert.ok(detected.some((c) => c.ruleId === "page-count"));
  assert.ok(detected.some((c) => c.ruleId === "budget-vs-scope"));

  const raw = runHeuristicAgent1({
    rawRequest: sample.rawRequest,
    projectName: sample.label,
    images: [],
  });
  const verified = verifyAgent1Output({
    rawRequest: sample.rawRequest,
    output: raw,
    images: [],
    meta: TEST_META,
  });

  assert.equal(verified.briefAnalysis.readiness, "not_ready");
  assert.ok(verified.briefAnalysis.contradictions.length >= 2);
  for (const c of verified.briefAnalysis.contradictions) {
    assert.equal(c.quoteA.verified, true);
    assert.equal(c.quoteB.verified, true);
    assert.notEqual(c.quoteA.quote, c.quoteB.quote);
  }
  assert.equal(verified.briefAnalysis.draftBrief.pagesAndScope, TBC);
  assert.equal(verified.briefAnalysis.draftBrief.budget, TBC);
  assert.equal(verified.briefAnalysis.draftBrief.timeline, TBC);
});

// -----------------------------------------------------------------------------
// 3. Agent 2 Clarification Reconciler Tests
// -----------------------------------------------------------------------------

test("Agent 2 Clarification Verifier resolves contradictions, promotes TBC fields, and appends checklist items", () => {
  const sample = SAMPLE_CLIENT_REQUESTS[1];
  const a1Raw = runHeuristicAgent1({
    rawRequest: sample.rawRequest,
    projectName: sample.label,
    images: [],
  });
  const a1 = verifyAgent1Output({
    rawRequest: sample.rawRequest,
    output: a1Raw,
    images: [],
    meta: TEST_META,
  });

  const project = {
    id: "proj_unit_qa",
    freelancerId: sample.recommendedFreelancerId,
    clientName: sample.clientName,
    projectName: sample.label,
    createdAt: TEST_META.generatedAt,
    updatedAt: TEST_META.generatedAt,
    status: "awaiting_client_answers",
    rawRequest: sample.rawRequest,
    referenceImages: [],
    briefAnalysis: a1.briefAnalysis,
    clarificationQuestions: a1.clarificationQuestions,
    checklist: a1.checklist,
    revisionLog: [],
    prototypeCanvas: null,
  };

  const submittedAnswers = project.clarificationQuestions.map((q) => ({
    questionId: q.id,
    answer:
      q.targetBriefField === "budget"
        ? "Confirmed budget is $4,000 fixed."
        : q.targetBriefField === "timeline"
          ? "Launch on June 20 once copy is ready."
          : "Build 5 separate marketing pages with a Markdown blog; skip client portal.",
  }));

  const a2Raw = runHeuristicAgent2({ project, submittedAnswers });
  const a2 = verifyAndApplyAgent2({
    project,
    submittedAnswers,
    output: a2Raw,
    meta: TEST_META,
  });

  assert.equal(a2.nextStatus, "brief_ready");
  assert.equal(
    a2.briefAnalysis.contradictions.filter((c) => !c.resolved).length,
    0
  );
  assert.notEqual(a2.briefAnalysis.draftBrief.budget, TBC);
  assert.notEqual(a2.briefAnalysis.draftBrief.timeline, TBC);
  assert.notEqual(a2.briefAnalysis.draftBrief.pagesAndScope, TBC);
  assert.ok(a2.addedChecklistItems > 0);
  assert.ok(a2.checklist.some((item) => item.origin === "qa_update"));
});

// -----------------------------------------------------------------------------
// 4. Canvas Diff Engine & SSRF Guard Tests
// -----------------------------------------------------------------------------

test("Canvas Diff Engine detects text, color, layout, visibility, reorder, added/removed sections, and pinned notes", () => {
  const pack = DEMO_PROTOTYPE_PACKS.bakery;
  const digests = pack.pages.map((p) =>
    parseHtmlToPageDigest({
      html: p.html,
      sourceUrl: p.url,
      fallbackSlug: p.slug,
      fallbackTitle: p.title,
    })
  );
  const canvas = normalizeAgent3Canvas({
    output: runHeuristicAgent3(digests),
    sourceUrl: pack.sourceUrl,
    sourceMode: "demo",
    meta: TEST_META,
  });

  // Zero edits initially
  assert.equal(
    diffCanvasPages(canvas.originalPages, canvas.currentPages, []).length,
    0
  );

  // Apply realistic client visual edits on Home page
  const editedPages = structuredClone(canvas.currentPages);
  const home = editedPages[0];
  const hero = home.sections.find((s) => s.type === "hero");
  assert.ok(hero);
  hero.content.heading = "Fresh Organic Sourdough Delivered Across Austin";
  hero.style.accentColor = "#059669";
  hero.style.alignment = "left";

  // Hide the CTA section
  const cta = home.sections.find((s) => s.type === "cta");
  assert.ok(cta);
  cta.visible = false;

  // Add a brand-new section block
  home.sections.push({
    ...structuredClone(hero),
    id: "sec-client-added",
    label: "Newsletter Banner",
    order: home.sections.length,
  });

  const annotations = [
    {
      id: "ann_1",
      pageId: home.id,
      sectionId: hero.id,
      note: "Use our new storefront photograph as hero background.",
      author: "client",
      createdAt: TEST_META.generatedAt,
      resolved: false,
    },
  ];

  const diffs = diffCanvasPages(canvas.originalPages, editedPages, annotations);
  const categories = new Set(diffs.map((d) => d.category));

  assert.ok(categories.has("text"), "Expected text diff");
  assert.ok(categories.has("style"), "Expected style/color diff");
  assert.ok(categories.has("layout"), "Expected layout diff");
  assert.ok(categories.has("visibility"), "Expected visibility diff");
  assert.ok(categories.has("added"), "Expected added section diff");
  assert.ok(categories.has("annotation"), "Expected pinned comment diff");

  const summary = summarizeCanvasDiffs(diffs);
  assert.ok(summary.includes("Home"));

  const checklist = diffsToChecklistItems(diffs, "rev_1");
  assert.equal(checklist.length, diffs.length);
  assert.equal(checklist[0].origin, "canvas_revision");
});

test("SSRF Guard blocks private, loopback, metadata, and non-HTTP URLs", async () => {
  const unsafe = [
    "http://127.0.0.1:3000",
    "http://localhost/secret",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1",
    "http://192.168.0.1",
    "http://[::1]:8080",
    "file:///etc/passwd",
    "https://admin:secret@example.com",
  ];

  for (const url of unsafe) {
    await assert.rejects(
      () => assertSafePublicUrl(url),
      `Expected SSRF guard to block ${url}`
    );
  }
});
