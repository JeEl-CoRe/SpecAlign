import type { Agent1AIOutput } from "@/lib/ai/schemas";
import {
  TBC,
  type AIMeta,
  type BriefAnalysis,
  type ChecklistItem,
  type ClarificationQuestion,
  type ContradictionFlag,
  type DraftBrief,
  type DraftBriefFieldKey,
  type ExtractedItem,
  type ImageObservation,
  type ReadinessStatus,
  type ReferenceImage,
  type RequirementCategory,
  type VagueTermFlag,
  type VerifierReport,
} from "@/lib/schema";
import { generateId } from "@/lib/utils";
import { STOPWORDS, VAGUE_TERM_RULES, findVagueRuleForTerm } from "@/lib/verifier/lexicon";
import { detectContradictions, fieldsForContradiction } from "@/lib/verifier/contradictions";
import { buildSpan, rangesOverlap } from "@/lib/verifier/spans";

export * from "@/lib/verifier/spans";
export { detectContradictions, fieldsForContradiction } from "@/lib/verifier/contradictions";
export { VAGUE_TERM_RULES } from "@/lib/verifier/lexicon";

// -----------------------------------------------------------------------------
// Grounding helpers
// -----------------------------------------------------------------------------

const TBC_LIKE = /^(to be confirmed|tbc|tbd|to be determined|unknown|not specified|not stated|not provided|n\/a|none|unclear|pending|-)\.?$/i;

export function isTBC(value: string | null | undefined): boolean {
  if (!value) return true;
  return TBC_LIKE.test(value.trim());
}

function contentTokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []).filter((t) => !STOPWORDS.has(t));
}

function numericTokens(text: string): string[] {
  return (text.match(/\d[\d,.:]*/g) ?? []).map((t) => t.replace(/[,]/g, "").replace(/[.:]+$/, "")).filter(Boolean);
}

/** Share of the value's content words that appear (prefix-stemmed) in the sources. */
export function groundingRatio(value: string, sources: string[]): number {
  const tokens = contentTokens(value);
  if (tokens.length === 0) return 1;
  const sourceTokens = new Set(sources.flatMap(contentTokens));
  const stems = new Set([...sourceTokens].map((t) => t.slice(0, 5)));
  const hits = tokens.filter((t) => sourceTokens.has(t) || (t.length >= 5 && stems.has(t.slice(0, 5)))).length;
  return hits / tokens.length;
}

export function numbersGrounded(value: string, sources: string[]): boolean {
  const nums = numericTokens(value);
  if (nums.length === 0) return true;
  const joined = sources.join(" ").replace(/,/g, "");
  return nums.every((n) => joined.includes(n));
}

const MONTH_OR_DAY = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b(next|this)\s+(week|month)\b|\btomorrow\b|\bq[1-4]\b/i;

const FIELD_MIN_GROUNDING: Record<DraftBriefFieldKey, number> = {
  projectTitle: 0,
  summary: 0.35,
  targetAudience: 0.5,
  pagesAndScope: 0.5,
  coreFeatures: 0.5,
  designDirection: 0.5,
  timeline: 0.4,
  budget: 0.4,
  contentOwnership: 0.5,
  definitionOfDone: 0.5,
};

const CATEGORY_TO_FIELD: Record<RequirementCategory, DraftBriefFieldKey> = {
  deliverable: "pagesAndScope",
  feature: "coreFeatures",
  constraint: "pagesAndScope",
  timeline: "timeline",
  budget: "budget",
  responsibility: "contentOwnership",
  design: "designDirection",
  other: "summary",
};

export function fieldForRequirement(item: Pick<ExtractedItem, "category" | "text">): DraftBriefFieldKey {
  const t = item.text.toLowerCase();
  if (/\b(audience|customers?|users?|visitors?)\b/.test(t) && item.category === "other") return "targetAudience";
  if (/\b(definition of done|acceptance|hosting|domain|handoff|go-live)\b/.test(t)) return "definitionOfDone";
  return CATEGORY_TO_FIELD[item.category];
}

// -----------------------------------------------------------------------------
// Main verifier
// -----------------------------------------------------------------------------

export interface VerifyAgent1Input {
  rawRequest: string;
  output: Agent1AIOutput;
  images: ReferenceImage[];
  meta: AIMeta;
  /** Previously answered questions to carry over on re-analysis. */
  previousQuestions?: ClarificationQuestion[];
}

export interface VerifyAgent1Result {
  briefAnalysis: BriefAnalysis;
  checklist: ChecklistItem[];
  clarificationQuestions: ClarificationQuestion[];
  imageObservations: Record<number, ImageObservation[]>;
}

export function verifyAgent1Output(input: VerifyAgent1Input): VerifyAgent1Result {
  const { rawRequest, output, meta } = input;
  const sources = [rawRequest];
  const notes: string[] = [];
  let quotesChecked = 0;
  let quotesVerified = 0;
  let downgradedClaims = 0;
  let droppedUngroundedItems = 0;

  // 1) Smart Requirement Detector — verify every quote span ------------------
  const requirements: ExtractedItem[] = [];
  const seenReq = new Set<string>();
  for (const r of output.requirements) {
    const text = r.text.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seenReq.has(key)) continue;
    seenReq.add(key);

    if (r.status === "missing") {
      requirements.push({
        id: generateId("req"),
        category: r.category,
        text,
        status: "missing",
        span: null,
        rationale: r.rationale,
        verificationFlag: "missing_info",
      });
      continue;
    }

    const quote = r.verbatimQuote?.trim() ?? "";
    quotesChecked++;
    const span = quote ? buildSpan(rawRequest, quote) : null;
    if (span?.verified) {
      quotesVerified++;
      requirements.push({
        id: generateId("req"),
        category: r.category,
        text,
        status: r.status,
        span,
        rationale: r.rationale,
        verificationFlag: "verified",
      });
    } else {
      if (r.status === "confirmed") downgradedClaims++;
      requirements.push({
        id: generateId("req"),
        category: r.category,
        text,
        status: "unclear",
        span: span ?? null,
        rationale: `${r.rationale} — Verifier: quoted text could not be found verbatim in the client request, so this claim was downgraded from "${r.status}" to "unclear".`,
        verificationFlag: "downgraded_ungrounded",
      });
    }
  }
  if (downgradedClaims > 0) notes.push(`${downgradedClaims} "confirmed" claim(s) lacked a verbatim quote and were downgraded to unclear.`);

  // 2) Ambiguity Scanner — verify AI flags + lexicon backstop -----------------
  const ambiguities: VagueTermFlag[] = [];
  const pushAmbiguity = (flag: Omit<VagueTermFlag, "id" | "resolved">) => {
    if (!flag.span.verified) return false;
    const overlap = ambiguities.some(
      (a) => a.term.toLowerCase() === flag.term.toLowerCase() || rangesOverlap(a.span, flag.span)
    );
    if (overlap) return false;
    ambiguities.push({ ...flag, id: generateId("amb"), resolved: false });
    return true;
  };

  for (const a of output.ambiguities) {
    quotesChecked++;
    let span = buildSpan(rawRequest, a.term);
    if (!span.verified) span = buildSpan(rawRequest, a.verbatimQuote);
    if (span.verified) {
      quotesVerified++;
      pushAmbiguity({ term: a.term, span, whyAmbiguous: a.whyAmbiguous, decisionNeeded: a.decisionNeeded });
    } else {
      droppedUngroundedItems++;
    }
  }

  let backstopAmbiguitiesAdded = 0;
  for (const rule of VAGUE_TERM_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`);
    let m: RegExpExecArray | null;
    while ((m = re.exec(rawRequest)) !== null) {
      const span = {
        quote: m[0],
        start: m.index,
        end: m.index + m[0].length,
        source: "raw_request" as const,
        verified: true,
      };
      const added = pushAmbiguity({
        term: m[0],
        span,
        whyAmbiguous: rule.whyAmbiguous,
        decisionNeeded: rule.decisionNeeded,
      });
      if (added) backstopAmbiguitiesAdded++;
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  ambiguities.sort((x, y) => x.span.start - y.span.start);

  // 3) Contradiction Detector — both quotes must verify + rule backstop ------
  const contradictions: ContradictionFlag[] = [];
  for (const c of output.contradictions) {
    quotesChecked += 2;
    const qa = buildSpan(rawRequest, c.quoteA);
    const qb = buildSpan(rawRequest, c.quoteB);
    if (qa.verified && qb.verified && !rangesOverlap(qa, qb)) {
      quotesVerified += 2;
      contradictions.push({
        id: generateId("con"),
        quoteA: qa,
        quoteB: qb,
        explanation: c.explanation,
        severity: c.severity,
        resolved: false,
      });
    } else {
      droppedUngroundedItems++;
    }
  }
  let backstopContradictionsAdded = 0;
  for (const d of detectContradictions(rawRequest)) {
    const dup = contradictions.some(
      (c) =>
        (rangesOverlap(c.quoteA, d.rangeA) && rangesOverlap(c.quoteB, d.rangeB)) ||
        (rangesOverlap(c.quoteA, d.rangeB) && rangesOverlap(c.quoteB, d.rangeA))
    );
    if (dup) continue;
    contradictions.push({
      id: generateId("con"),
      quoteA: { quote: rawRequest.slice(d.rangeA.start, d.rangeA.end), ...d.rangeA, source: "raw_request", verified: true },
      quoteB: { quote: rawRequest.slice(d.rangeB.start, d.rangeB.end), ...d.rangeB, source: "raw_request", verified: true },
      explanation: d.explanation,
      severity: d.severity,
      resolved: false,
    });
    backstopContradictionsAdded++;
  }
  if (droppedUngroundedItems > 0) notes.push(`${droppedUngroundedItems} ambiguity/contradiction flag(s) were dropped because their quotes were not found in the request.`);

  // 4) One-Click Brief — enforce "To be confirmed" ----------------------------
  const tbcFieldsEnforced = new Set<DraftBriefFieldKey>();
  const contradictedFields = new Set<DraftBriefFieldKey>(
    contradictions.flatMap((c) => fieldsForContradiction(c.quoteA.quote, c.quoteB.quote))
  );

  const enforceText = (key: DraftBriefFieldKey, value: string): string => {
    const v = value.trim();
    if (isTBC(v)) {
      if (v && v !== TBC) tbcFieldsEnforced.add(key);
      return TBC;
    }
    if (key === "projectTitle") return v;
    const fail = () => {
      tbcFieldsEnforced.add(key);
      return TBC;
    };
    if (contradictedFields.has(key)) return fail();
    if (!numbersGrounded(v, sources)) return fail();
    if (groundingRatio(v, sources) < FIELD_MIN_GROUNDING[key]) return fail();
    if (key === "timeline" && (!/\d/.test(v) && !MONTH_OR_DAY.test(v))) return fail();
    if (key === "budget" && !/\d/.test(v)) return fail();
    return v;
  };

  const ai = output.draftBrief;
  const features = ai.coreFeatures
    .map((f) => f.trim())
    .filter((f) => f && !isTBC(f))
    .filter((f) => numbersGrounded(f, sources) && groundingRatio(f, sources) >= FIELD_MIN_GROUNDING.coreFeatures);
  if (features.length < ai.coreFeatures.filter((f) => f.trim() && !isTBC(f)).length) tbcFieldsEnforced.add("coreFeatures");

  const draftBrief: DraftBrief = {
    projectTitle: enforceText("projectTitle", ai.projectTitle) === TBC ? "Untitled Client Project" : ai.projectTitle.trim(),
    summary: enforceText("summary", ai.summary),
    targetAudience: enforceText("targetAudience", ai.targetAudience),
    pagesAndScope: enforceText("pagesAndScope", ai.pagesAndScope),
    coreFeatures: features.length > 0 ? features : [TBC],
    designDirection: enforceText("designDirection", ai.designDirection),
    timeline: enforceText("timeline", ai.timeline),
    budget: enforceText("budget", ai.budget),
    contentOwnership: enforceText("contentOwnership", ai.contentOwnership),
    definitionOfDone: enforceText("definitionOfDone", ai.definitionOfDone),
  };
  if (tbcFieldsEnforced.size > 0) notes.push(`"${TBC}" enforced on: ${[...tbcFieldsEnforced].join(", ")}.`);

  // 5) Readiness --------------------------------------------------------------
  const readiness = scoreReadiness(requirements, ambiguities, contradictions);

  // 6) Deliverables checklist -------------------------------------------------
  const checklist = buildChecklist(rawRequest, output.initialChecklist, requirements);

  // 7) Clarifying questions ---------------------------------------------------
  const clarificationQuestions = buildQuestions({
    aiQuestions: output.clarificationQuestions,
    requirements,
    ambiguities,
    contradictions,
    draftBrief,
    previous: input.previousQuestions ?? [],
  });

  // 8) Reference Image Analyzer — tag every cue as inspiration ----------------
  const imageObservations: Record<number, ImageObservation[]> = {};
  for (const obs of output.imageObservations) {
    if (obs.imageIndex < 0 || obs.imageIndex >= input.images.length) continue;
    const list = (imageObservations[obs.imageIndex] ??= []);
    if (list.length >= 8) continue;
    list.push({
      category: obs.category,
      observation: obs.observation.trim(),
      confirmationStatus: "reference_inspiration_confirm_with_client",
    });
  }
  input.images.forEach((img, idx) => {
    if (!imageObservations[idx]?.length) {
      imageObservations[idx] = [
        {
          category: "note",
          observation: meta.visionUsed
            ? `No distinct visual cues were extracted from "${img.name}". Review manually.`
            : `"${img.name}" was attached, but the active engine (${meta.provider}) cannot read images. Review it manually and confirm any visual direction with the client.`,
          confirmationStatus: "reference_inspiration_confirm_with_client",
        },
      ];
    }
  });

  const verifierReport: VerifierReport = {
    quotesChecked,
    quotesVerified,
    downgradedClaims,
    droppedUngroundedItems,
    backstopAmbiguitiesAdded,
    backstopContradictionsAdded,
    tbcFieldsEnforced: [...tbcFieldsEnforced],
    notes,
  };

  return {
    briefAnalysis: { requirements, ambiguities, contradictions, draftBrief, readiness, aiMeta: meta, verifierReport },
    checklist,
    clarificationQuestions,
    imageObservations,
  };
}

export function scoreReadiness(
  requirements: ExtractedItem[],
  ambiguities: VagueTermFlag[],
  contradictions: ContradictionFlag[]
): ReadinessStatus {
  const openContradictions = contradictions.filter((c) => !c.resolved).length;
  const openAmbiguities = ambiguities.filter((a) => !a.resolved).length;
  const missing = requirements.filter((r) => r.status === "missing").length;
  const unclear = requirements.filter((r) => r.status === "unclear").length;
  if (openContradictions > 0 || missing >= 3) return "not_ready";
  if (unclear > 0 || openAmbiguities > 0 || missing > 0) return "needs_clarification";
  return "ready";
}

function shorten(text: string, max = 90): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t;
}

function buildChecklist(
  rawRequest: string,
  aiItems: Agent1AIOutput["initialChecklist"],
  requirements: ExtractedItem[]
): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const seen = new Set<string>();

  for (const item of aiItems) {
    const title = item.title.trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    const span = item.sourceQuote ? buildSpan(rawRequest, item.sourceQuote) : null;
    items.push({
      id: generateId("chk"),
      title,
      expectedOutput: item.expectedOutput.trim() || "Delivered and verified against the client's wording.",
      verificationStatus: span?.verified && item.verificationStatus === "confirmed" ? "confirmed" : "to_be_confirmed",
      completed: false,
      origin: "initial",
      sourceQuote: span?.verified ? span.quote : undefined,
    });
  }

  // Ensure every confirmed deliverable/feature has a checklist entry
  for (const r of requirements) {
    if (r.status === "missing" || !["deliverable", "feature", "design"].includes(r.category)) continue;
    const quote = r.span?.verified ? r.span.quote : undefined;
    const covered = items.some(
      (i) => (quote && i.sourceQuote && rangesOverlap(buildSpan(rawRequest, i.sourceQuote), r.span!)) || i.title.toLowerCase() === r.text.toLowerCase()
    );
    if (covered) continue;
    const title = shorten(r.text);
    if (seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    items.push({
      id: generateId("chk"),
      title,
      expectedOutput:
        r.category === "deliverable"
          ? "Built, responsive, and matching the quoted client wording."
          : r.category === "design"
            ? "Visual direction applied and approved by the client."
            : "Implemented and tested end-to-end.",
      verificationStatus: r.status === "confirmed" ? "confirmed" : "to_be_confirmed",
      completed: false,
      origin: "initial",
      sourceQuote: quote,
      sourceRefId: r.id,
    });
  }
  return items.slice(0, 20);
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

const MISSING_TEMPLATES: Partial<Record<DraftBriefFieldKey, { q: string; priority: "high" | "medium" | "low" }>> = {
  timeline: { q: "What is the exact launch date or deadline for this project?", priority: "high" },
  budget: { q: "What budget (or budget range) should this project fit within?", priority: "high" },
  pagesAndScope: { q: "Which exact pages or sections should the site include?", priority: "high" },
  coreFeatures: { q: "Which specific features must be included at launch?", priority: "high" },
  contentOwnership: { q: "Who will provide the copy, images, and logo — you or the freelancer?", priority: "medium" },
  targetAudience: { q: "Who is the primary audience for this project?", priority: "medium" },
  designDirection: { q: "Do you have reference sites, brand colors, or fonts we should follow?", priority: "medium" },
  definitionOfDone: { q: "What must be true for you to consider the project done (hosting, domain, handoff, approvals)?", priority: "low" },
};

function buildQuestions(args: {
  aiQuestions: Agent1AIOutput["clarificationQuestions"];
  requirements: ExtractedItem[];
  ambiguities: VagueTermFlag[];
  contradictions: ContradictionFlag[];
  draftBrief: DraftBrief;
  previous: ClarificationQuestion[];
}): ClarificationQuestion[] {
  const out: ClarificationQuestion[] = [];
  const seenText = new Set<string>();
  const coveredFields = new Set<DraftBriefFieldKey>();

  const add = (q: Omit<ClarificationQuestion, "id" | "answer" | "answeredAt">) => {
    const key = q.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seenText.has(key)) return;
    seenText.add(key);
    if (q.targetBriefField) coveredFields.add(q.targetBriefField);
    out.push({ ...q, id: generateId("q"), answer: null, answeredAt: null });
  };

  // Carry over already-answered questions
  for (const prev of args.previous) {
    if (!prev.answer) continue;
    const key = prev.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    seenText.add(key);
    if (prev.targetBriefField) coveredFields.add(prev.targetBriefField);
    out.push(prev);
  }

  const linkedFor = (field: DraftBriefFieldKey | undefined) =>
    field
      ? [
          ...args.requirements.filter((r) => r.status !== "confirmed" && fieldForRequirement(r) === field).map((r) => r.id),
          ...args.ambiguities.filter((a) => findVagueRuleForTerm(a.term)?.field === field).map((a) => a.id),
        ]
      : [];

  // Contradictions first (high priority)
  for (const c of args.contradictions) {
    const field = fieldsForContradiction(c.quoteA.quote, c.quoteB.quote)[0];
    add({
      priority: "high",
      question: `You wrote "${shorten(c.quoteA.quote, 70)}" but also "${shorten(c.quoteB.quote, 70)}". Which should we follow?`,
      reason: c.explanation,
      targetBriefField: field,
      linkedItemIds: [c.id, ...linkedFor(field)],
    });
  }

  for (const q of args.aiQuestions) {
    const field = q.targetBriefField ?? undefined;
    add({ priority: q.priority, question: q.question.trim(), reason: q.reason.trim(), targetBriefField: field, linkedItemIds: linkedFor(field) });
  }

  // Missing decisions + TBC fields
  const missingFields = new Set<DraftBriefFieldKey>(
    args.requirements.filter((r) => r.status === "missing").map(fieldForRequirement)
  );
  (Object.keys(MISSING_TEMPLATES) as DraftBriefFieldKey[]).forEach((f) => {
    const val = args.draftBrief[f];
    const tbc = Array.isArray(val) ? val.every(isTBC) : isTBC(val);
    if (tbc) missingFields.add(f);
  });
  for (const field of missingFields) {
    if (coveredFields.has(field)) continue;
    const tpl = MISSING_TEMPLATES[field];
    if (!tpl) continue;
    add({ priority: tpl.priority, question: tpl.q, reason: `"${field}" is currently "${TBC}" in the brief.`, targetBriefField: field, linkedItemIds: linkedFor(field) });
  }

  // Ambiguities not already covered
  for (const a of args.ambiguities) {
    const rule = findVagueRuleForTerm(a.term);
    const field = rule?.field;
    if (field && coveredFields.has(field)) continue;
    add({
      priority: rule?.priority ?? "low",
      question: `What exactly do you mean by "${a.term}"? ${a.decisionNeeded}`,
      reason: a.whyAmbiguous,
      targetBriefField: field,
      linkedItemIds: [a.id],
    });
  }

  const answered = out.filter((q) => q.answer);
  const open = out
    .filter((q) => !q.answer)
    .sort((x, y) => PRIORITY_RANK[x.priority] - PRIORITY_RANK[y.priority])
    .slice(0, 8);
  return [...answered, ...open];
}
