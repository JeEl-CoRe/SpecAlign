import type { DraftBriefFieldKey } from "@/lib/schema";

export interface VagueTermRule {
  term: string;
  pattern: RegExp;
  whyAmbiguous: string;
  decisionNeeded: string;
  field: DraftBriefFieldKey;
  priority: "high" | "medium" | "low";
}

/** Deterministic vague-wording lexicon used as an Ambiguity Scanner backstop. */
export const VAGUE_TERM_RULES: VagueTermRule[] = [
  { term: "ASAP", pattern: /\bASAP\b|\bas soon as possible\b/gi, whyAmbiguous: "No concrete date — everyone's idea of 'as soon as possible' differs.", decisionNeeded: "Exact launch date or hard deadline.", field: "timeline", priority: "high" },
  { term: "quickly", pattern: /\bquick(ly)?\b/gi, whyAmbiguous: "Speed expectation without a date or duration.", decisionNeeded: "Target delivery date or number of weeks.", field: "timeline", priority: "high" },
  { term: "soon", pattern: /\bsoon\b/gi, whyAmbiguous: "Relative timing without a date.", decisionNeeded: "Specific deadline.", field: "timeline", priority: "medium" },
  { term: "fast", pattern: /\bfast\b/gi, whyAmbiguous: "Could mean delivery speed or page performance — neither is measurable as written.", decisionNeeded: "Deadline and/or performance target (e.g. Lighthouse score).", field: "timeline", priority: "medium" },
  { term: "modern", pattern: /\bmodern\b/gi, whyAmbiguous: "Subjective style word with no visual reference.", decisionNeeded: "Reference sites, colors, or typography the client likes.", field: "designDirection", priority: "medium" },
  { term: "clean", pattern: /\bclean\b/gi, whyAmbiguous: "Subjective aesthetic preference.", decisionNeeded: "Concrete layout/style examples.", field: "designDirection", priority: "low" },
  { term: "simple", pattern: /\bsimple\b/gi, whyAmbiguous: "Could describe visual style, scope, or tech — unclear which.", decisionNeeded: "What 'simple' means for scope and features.", field: "pagesAndScope", priority: "medium" },
  { term: "user-friendly", pattern: /\buser[- ]friendly\b/gi, whyAmbiguous: "Not measurable without target users or tasks.", decisionNeeded: "Primary user tasks and accessibility expectations.", field: "targetAudience", priority: "low" },
  { term: "professional", pattern: /\bprofessional\b/gi, whyAmbiguous: "Subjective tone/style requirement.", decisionNeeded: "Brand guidelines or example sites.", field: "designDirection", priority: "low" },
  { term: "sleek", pattern: /\bsleek\b/gi, whyAmbiguous: "Subjective style word.", decisionNeeded: "Visual references.", field: "designDirection", priority: "low" },
  { term: "make it pop", pattern: /\b(make|making)\s+(it|our [a-z]+|the [a-z]+)\s+pop\b|\bpop\b/gi, whyAmbiguous: "Emotional goal with no visual specification.", decisionNeeded: "Which elements should stand out and how (color, motion, contrast).", field: "designDirection", priority: "low" },
  { term: "cool", pattern: /\bcool\b/gi, whyAmbiguous: "Subjective — no concrete spec.", decisionNeeded: "Specific examples of the effect wanted.", field: "designDirection", priority: "low" },
  { term: "nice", pattern: /\bnice\b/gi, whyAmbiguous: "Subjective quality word.", decisionNeeded: "Concrete acceptance criteria.", field: "definitionOfDone", priority: "low" },
  { term: "beautiful", pattern: /\bbeautiful\b/gi, whyAmbiguous: "Subjective quality word.", decisionNeeded: "Visual references.", field: "designDirection", priority: "low" },
  { term: "standard features", pattern: /\bstandard (saas )?features\b/gi, whyAmbiguous: "'Standard' features differ per product — list is not defined.", decisionNeeded: "Exact list of features required.", field: "coreFeatures", priority: "high" },
  { term: "some", pattern: /\bsome (cool |nice )?(animations|features|pages|sections|images)\b/gi, whyAmbiguous: "Unspecified quantity.", decisionNeeded: "Exact number and type.", field: "coreFeatures", priority: "medium" },
  { term: "etc.", pattern: /\betc\.?|\band (so on|more)\b/gi, whyAmbiguous: "Open-ended list hides unstated scope.", decisionNeeded: "Complete list of items.", field: "pagesAndScope", priority: "medium" },
  { term: "lightweight", pattern: /\blightweight\b/gi, whyAmbiguous: "Unclear whether it refers to scope, performance, or design.", decisionNeeded: "Concrete scope or performance target.", field: "pagesAndScope", priority: "low" },
  { term: "minimal", pattern: /\bminimal(ist)?\b/gi, whyAmbiguous: "Subjective style/scope word.", decisionNeeded: "Visual references or scope list.", field: "designDirection", priority: "low" },
  { term: "affordable", pattern: /\baffordable|cheap|low[- ]cost\b/gi, whyAmbiguous: "No budget figure.", decisionNeeded: "Budget amount or range.", field: "budget", priority: "high" },
  { term: "intuitive", pattern: /\bintuitive|seamless|engaging\b/gi, whyAmbiguous: "Experience goal with no measurable criteria.", decisionNeeded: "Key user flows and success criteria.", field: "definitionOfDone", priority: "low" },
  { term: "best", pattern: /\b(the )?best\b/gi, whyAmbiguous: "Superlative with no benchmark.", decisionNeeded: "Which competitors or metrics to beat.", field: "definitionOfDone", priority: "low" },
  { term: "high quality", pattern: /\bhigh[- ]quality|premium\b/gi, whyAmbiguous: "Subjective quality bar.", decisionNeeded: "Concrete quality/acceptance criteria.", field: "definitionOfDone", priority: "low" },
];

export function findVagueRuleForTerm(term: string): VagueTermRule | undefined {
  const t = term.trim().toLowerCase();
  return VAGUE_TERM_RULES.find(
    (r) => r.term.toLowerCase() === t || new RegExp(r.pattern.source, "i").test(term)
  );
}

export const STOPWORDS = new Set(
  "a an and are as at be been but by can could do does for from had has have how i if in into is it its just let like make me more most my need needs no not of on or our out over please should so some such than that the their them then there these they this those to too up us very want wants was we were what when where which while who will with would you your yours also get got really just able about any each".split(" ")
);
