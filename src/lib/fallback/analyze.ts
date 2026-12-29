import type { Agent1AIOutput } from "@/lib/ai/schemas";
import { TBC, type ReferenceImage, type RequirementCategory } from "@/lib/schema";
import { VAGUE_TERM_RULES } from "@/lib/verifier/lexicon";
import { splitSentences } from "@/lib/verifier/spans";

/**
 * Zero-key / 429 Heuristic Agent 1. Produces the same Agent1AIOutput shape as
 * the LLM so it flows through the identical Deterministic Grounding Verifier.
 * Every quote it emits is an exact substring of the client request.
 */

const SKIP_SENTENCE = /^(hi|hello|hey|dear|thanks|thank you|cheers|regards|best|let (us|me) know|looking forward)\b/i;
const UNCERTAIN = /\b(not sure|unsure|maybe|might|perhaps|haven'?t|have not|not yet|undecided|tbd|whether|or just|if you('ll| will)?|could you)\b|\?/i;

const CATEGORY_RULES: Array<{ category: RequirementCategory; pattern: RegExp }> = [
  { category: "budget", pattern: /\bbudget\b|\b(under|less than|up to|max(imum)?|around)\s+\$\s?\d/i },
  { category: "timeline", pattern: /\b(deadline|launch|go live|live (before|by)|by (next|the end)|before (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|asap|this week|next week|next month|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i },
  { category: "responsibility", pattern: /\b(we('ll| will)? (send|provide|supply)|you('ll| will)? (help|source|provide|write)|our (team|marketing team)|copy|photos|logo|content)\b/i },
  { category: "design", pattern: /\b(design|look|style|colou?rs?|fonts?|typography|brand|animations?|aesthetic)\b/i },
  { category: "feature", pattern: /\b(features?|integrat\w*|search|booking|payments?|e-?mails?|newsletter|demo|login|upload|links?|map|cms|portal|checkout|forms?)\b/i },
  { category: "deliverable", pattern: /\b(pages?|website|site|sections?|portal|app|blog|menu|header|footer|gallery|hero|pricing)\b/i },
  { category: "constraint", pattern: /\b(must|only|strictly|no more than|lightweight|mobile)\b/i },
];

const MISSING_CHECKS: Array<{ category: RequirementCategory; present: RegExp; text: string; rationale: string }> = [
  { category: "timeline", present: /\b(deadline|launch|live|by|before|asap|week|month|date|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i, text: "Launch date / deadline is not stated.", rationale: "No timeline or deadline appears in the request." },
  { category: "budget", present: /\bbudget\b|\$\s?\d[\d,]*\s*(k|budget)?\b(?!\s*[-–]?\s*(loaf|each))/i, text: "Project budget is not stated.", rationale: "No budget figure or range appears in the request." },
  { category: "responsibility", present: /\b(copy|content|photos|images|logo|text|assets)\b/i, text: "Content ownership (copy, images, logo) is not stated.", rationale: "The request doesn't say who supplies content and assets." },
  { category: "other", present: /\b(audience|customers?|users?|visitors?|clients?|investors?|patients?|guests?)\b/i, text: "Target audience is not stated.", rationale: "The request doesn't describe who the site is for." },
  { category: "deliverable", present: /\bpages?\b|\bsections?\b/i, text: "Exact pages / sitemap are not stated.", rationale: "The request doesn't list which pages to build." },
  { category: "other", present: /\b(definition of done|acceptance|hosting|domain|handoff|launch checklist)\b/i, text: "Definition of done (hosting, domain, handoff, approvals) is not stated.", rationale: "No acceptance criteria for handoff are given." },
];

function hasVague(text: string): boolean {
  return VAGUE_TERM_RULES.some((r) => new RegExp(r.pattern.source, "i").test(text));
}

function classify(text: string): RequirementCategory {
  for (const rule of CATEGORY_RULES) if (rule.pattern.test(text)) return rule.category;
  return "other";
}

export function runHeuristicAgent1(args: {
  rawRequest: string;
  projectName: string;
  images: ReferenceImage[];
}): Agent1AIOutput {
  const { rawRequest, projectName, images } = args;
  const sentences = splitSentences(rawRequest).filter(
    (s) => !SKIP_SENTENCE.test(s.text) && !/:\s*$/.test(s.text) && s.text.length >= 12
  );

  const requirements: Agent1AIOutput["requirements"] = [];
  for (const s of sentences) {
    const category = classify(s.text);
    const vague = hasVague(s.text);
    const uncertain = UNCERTAIN.test(s.text);
    if (category === "other" && !vague && !uncertain) continue;
    const status = vague || uncertain ? "unclear" : "confirmed";
    requirements.push({
      category,
      text: s.text.length > 160 ? `${s.text.slice(0, 157).trim()}…` : s.text,
      status,
      verbatimQuote: s.text,
      rationale:
        status === "confirmed"
          ? "Stated explicitly by the client."
          : uncertain
            ? "Client wording signals the decision is still open."
            : "Contains subjective or vague wording that needs a concrete definition.",
    });
  }

  for (const check of MISSING_CHECKS) {
    if (check.present.test(rawRequest)) continue;
    requirements.push({ category: check.category, text: check.text, status: "missing", verbatimQuote: null, rationale: check.rationale });
  }

  const confirmed = requirements.filter((r) => r.status === "confirmed" && r.verbatimQuote);
  const pick = (cats: RequirementCategory[], extra?: RegExp) =>
    confirmed.filter((r) => cats.includes(r.category) && (!extra || extra.test(r.verbatimQuote ?? ""))).map((r) => r.verbatimQuote as string);

  const firstMeaningful = sentences[0]?.text;
  const pageQuotes = pick(["deliverable", "feature", "constraint"], /\bpages?\b|\bsections?\b/i);
  const featureQuotes = pick(["feature", "deliverable"]).slice(0, 8);
  const timeline = pick(["timeline"]);
  const budget = pick(["budget"]);
  const design = pick(["design"]);
  const content = pick(["responsibility"]);
  const audience = confirmed
    .filter((r) => /\b(audience|customers?|users?|visitors?)\b/i.test(r.verbatimQuote ?? ""))
    .map((r) => r.verbatimQuote as string);

  const initialChecklist: Agent1AIOutput["initialChecklist"] = confirmed
    .filter((r) => ["deliverable", "feature", "design"].includes(r.category))
    .slice(0, 12)
    .map((r) => ({
      title: (r.verbatimQuote as string).length > 90 ? `${(r.verbatimQuote as string).slice(0, 88).trim()}…` : (r.verbatimQuote as string),
      expectedOutput:
        r.category === "deliverable"
          ? "Built, responsive, and matching the quoted client wording."
          : r.category === "design"
            ? "Visual direction applied and approved by the client."
            : "Implemented and tested end-to-end.",
      verificationStatus: "confirmed" as const,
      sourceQuote: r.verbatimQuote,
    }));

  return {
    requirements,
    ambiguities: [], // Filled by the verifier's deterministic lexicon backstop
    contradictions: [], // Filled by the verifier's deterministic contradiction rules
    draftBrief: {
      projectTitle: projectName,
      summary: firstMeaningful ? `Client request: "${firstMeaningful}"` : TBC,
      targetAudience: audience[0] ?? TBC,
      pagesAndScope: pageQuotes.length ? pageQuotes.join(" ") : TBC,
      coreFeatures: featureQuotes.length ? featureQuotes : [TBC],
      designDirection: design.length ? design.join(" ") : TBC,
      timeline: timeline.length ? timeline.join(" ") : TBC,
      budget: budget.length ? budget.join(" ") : TBC,
      contentOwnership: content.length ? content.join(" ") : TBC,
      definitionOfDone: TBC,
    },
    initialChecklist,
    clarificationQuestions: [], // Generated deterministically by the verifier
    imageObservations: images.map((img, idx) => ({
      imageIndex: idx,
      category: "note" as const,
      observation: `Reference image "${img.name}"${img.width && img.height ? ` (${img.width}×${img.height})` : ""} attached. Zero-key mode cannot inspect images — review it manually and confirm the visual direction with the client.`,
    })),
  };
}
