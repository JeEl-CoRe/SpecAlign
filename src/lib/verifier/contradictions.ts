import type { DraftBriefFieldKey } from "@/lib/schema";
import { rangesOverlap, sentenceAround, type LocatedRange } from "@/lib/verifier/spans";

/**
 * Deterministic Contradiction Detector rules — used as a backstop on top of
 * AI output and as the primary detector in zero-key heuristic mode.
 */
interface ContradictionRule {
  id: string;
  a: RegExp[];
  b: RegExp[];
  explanation: string;
  severity: "high" | "medium";
}

const COMPLEX_SCOPE = [
  /\b(full\s+)?cms\b/i,
  /\bclient\s+(login|portal)\b/i,
  /\b(secure\s+)?login\s+portal\b/i,
  /\be-?commerce\b/i,
  /\bdashboard\b/i,
  /\b(online\s+)?payments?\b/i,
  /\bbooking\s+system\b/i,
  /\binvoice\s+downloads?\b/i,
  /\buser\s+accounts?\b/i,
];

const RULES: ContradictionRule[] = [
  {
    id: "page-count",
    a: [/\b(one|single|1)[- ]page\b/i, /\blanding page only\b/i],
    b: [
      /\b(two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(separate\s+|different\s+|individual\s+)?pages\b/i,
      /\bseparate pages\b/i,
      /\bmulti[- ]page\b/i,
    ],
    explanation: "The request asks for a single-page site but also lists multiple separate pages — the sitemap cannot be both.",
    severity: "high",
  },
  {
    id: "budget-vs-scope",
    a: [
      /\b(strictly\s+)?(under|less than|below|max(imum)?|no more than|only|up to)\s+(a\s+)?\$\s?\d[\d,]*(k\b)?/i,
      /\b(tight|small|low|limited|tiny)\s+budget\b/i,
    ],
    b: COMPLEX_SCOPE,
    explanation: "A tightly capped budget is paired with complex functionality (CMS, logins, portals, payments) that typically exceeds it.",
    severity: "medium",
  },
  {
    id: "simple-vs-complex",
    a: [/\b(very\s+)?simple\b/i, /\blightweight\b/i, /\bbasic\b/i, /\bstatic\b/i, /\bno backend\b/i],
    b: COMPLEX_SCOPE,
    explanation: "The site is described as simple/lightweight, yet the request includes complex backend features.",
    severity: "medium",
  },
  {
    id: "deadline-vs-missing-assets",
    a: [
      /\b(by|before)\s+(next|this)\s+(week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
      /\b(next|this)\s+(week|friday|monday)\b/i,
      /\btomorrow\b/i,
      /\bwithin\s+\d+\s+days?\b/i,
      /\bASAP\b/i,
    ],
    b: [
      /\b(haven'?t|have not|not yet)\b[^.!?\n]{0,60}\b(logo|copy|content|photos|images|text|branding)\b/i,
      /\b(logo|copy|content|branding)\b[^.!?\n]{0,30}\b(not (ready|finalized|written)|isn'?t ready)\b/i,
    ],
    explanation: "A very tight deadline is set while core assets (logo, copy, content) are not ready yet.",
    severity: "medium",
  },
];

export interface DetectedContradiction {
  ruleId: string;
  rangeA: LocatedRange;
  rangeB: LocatedRange;
  explanation: string;
  severity: "high" | "medium";
}

function firstMatch(source: string, patterns: RegExp[]): LocatedRange | null {
  let best: LocatedRange | null = null;
  for (const p of patterns) {
    const m = new RegExp(p.source, p.flags.replace("g", "")).exec(source);
    if (m && (best === null || m.index < best.start)) {
      best = { start: m.index, end: m.index + m[0].length };
    }
  }
  return best;
}

export function detectContradictions(source: string): DetectedContradiction[] {
  const found: DetectedContradiction[] = [];
  const usedB: LocatedRange[] = [];

  for (const rule of RULES) {
    const a = firstMatch(source, rule.a);
    const b = firstMatch(source, rule.b);
    if (!a || !b || rangesOverlap(a, b)) continue;

    // Skip simple-vs-complex if budget-vs-scope already flagged the same feature
    if (rule.id === "simple-vs-complex" && usedB.some((r) => rangesOverlap(r, b))) continue;

    let rangeA = sentenceAround(source, a.start, a.end);
    let rangeB = sentenceAround(source, b.start, b.end);
    if (rangesOverlap(rangeA, rangeB)) {
      // Same sentence: quote just the conflicting phrases
      rangeA = a;
      rangeB = b;
    }
    usedB.push(b);
    found.push({ ruleId: rule.id, rangeA, rangeB, explanation: rule.explanation, severity: rule.severity });
  }
  return found;
}

/** Maps a contradiction's quotes onto the brief fields it makes unresolvable. */
export function fieldsForContradiction(quoteA: string, quoteB: string): DraftBriefFieldKey[] {
  const text = `${quoteA} ${quoteB}`.toLowerCase();
  const fields = new Set<DraftBriefFieldKey>();
  if (/\bpages?\b|one-page|single page|sitemap|sections?\b/.test(text)) fields.add("pagesAndScope");
  if (/\$|budget|cost|price/.test(text)) fields.add("budget");
  if (/\b(deadline|friday|monday|week|tomorrow|days?|asap|launch|live by|date)\b/.test(text)) fields.add("timeline");
  if (/\b(logo|copy|content|photos|images|branding)\b/.test(text)) fields.add("contentOwnership");
  if (/\b(cms|login|portal|dashboard|payments?|e-?commerce|booking|invoice)\b/.test(text)) fields.add("pagesAndScope");
  if (fields.size === 0) fields.add("pagesAndScope");
  return [...fields];
}
