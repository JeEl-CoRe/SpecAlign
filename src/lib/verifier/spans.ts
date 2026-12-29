import type { SourceSpan } from "@/lib/schema";

/**
 * Deterministic quote-span utilities. Every quote produced by an AI model (or
 * the heuristic fallback) must be located verbatim inside the source text
 * before it is allowed to back a "confirmed" claim.
 */

const CHAR_MAP: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201A": "'",
  "\u201B": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u201E": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2212": "-",
  "\u00A0": " ",
  "\u2026": "...",
};

interface NormalizedText {
  text: string;
  /** map[i] = index in the original string of normalized char i */
  map: number[];
}

/** Lowercases, unifies smart quotes/dashes, and collapses whitespace while
 * keeping a map back to original character offsets. */
export function normalizeWithMap(input: string): NormalizedText {
  let text = "";
  const map: number[] = [];
  let prevSpace = true;

  for (let i = 0; i < input.length; i++) {
    const mapped = CHAR_MAP[input[i]] ?? input[i];
    for (const ch of mapped) {
      if (/\s/.test(ch)) {
        if (prevSpace) continue;
        text += " ";
        map.push(i);
        prevSpace = true;
        continue;
      }
      prevSpace = false;
      const lower = ch.toLowerCase();
      for (const lc of lower) {
        text += lc;
        map.push(i);
      }
    }
  }

  if (text.endsWith(" ")) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

const EDGE_PUNCT = /^[\s"'`.,;:!?()[\]-]+|[\s"'`.,;:!?()[\]-]+$/g;

export interface LocatedRange {
  start: number;
  end: number;
}

/** Locates a quote verbatim (exact → case-insensitive → normalized). */
export function locateQuote(source: string, quote: string | null | undefined): LocatedRange | null {
  if (!quote) return null;
  const q = quote.trim();
  if (q.length < 2) return null;

  const direct = source.indexOf(q);
  if (direct !== -1) return { start: direct, end: direct + q.length };

  const ci = source.toLowerCase().indexOf(q.toLowerCase());
  if (ci !== -1 && source.length === source.toLowerCase().length) {
    return { start: ci, end: ci + q.length };
  }

  const ns = normalizeWithMap(source);
  const candidates = [normalizeWithMap(q).text];
  const stripped = candidates[0].replace(EDGE_PUNCT, "");
  if (stripped.length >= 3 && stripped !== candidates[0]) candidates.push(stripped);

  for (const nq of candidates) {
    if (!nq) continue;
    const idx = ns.text.indexOf(nq);
    if (idx !== -1) {
      const start = ns.map[idx];
      const end = ns.map[idx + nq.length - 1] + 1;
      return { start, end };
    }
  }
  return null;
}

export function buildSpan(
  source: string,
  quote: string,
  kind: SourceSpan["source"] = "raw_request",
  sourceId?: string
): SourceSpan {
  const range = locateQuote(source, quote);
  if (!range) {
    return { quote: quote.trim(), start: -1, end: -1, source: kind, sourceId, verified: false };
  }
  return {
    quote: source.slice(range.start, range.end),
    start: range.start,
    end: range.end,
    source: kind,
    sourceId,
    verified: true,
  };
}

export function rangesOverlap(a: LocatedRange, b: LocatedRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Returns the sentence/line containing `index` (trimmed, with offsets). */
export function sentenceAround(source: string, index: number, endIndex = index): LocatedRange {
  let start = index;
  while (start > 0) {
    const prev = source[start - 1];
    if (prev === "\n") break;
    if (/[.!?]/.test(prev) && /\s/.test(source[start] ?? " ")) break;
    start--;
  }
  let end = Math.max(endIndex, index);
  while (end < source.length) {
    const ch = source[end];
    if (ch === "\n") break;
    if (/[.!?]/.test(ch) && (end + 1 >= source.length || /\s/.test(source[end + 1]))) {
      end++;
      break;
    }
    end++;
  }
  while (start < end && /\s/.test(source[start])) start++;
  while (end > start && /\s/.test(source[end - 1])) end--;
  return { start, end };
}

export interface SentenceSegment extends LocatedRange {
  text: string;
}

/** Splits text into sentences/list lines with exact offsets. Bare list markers
 * like "1." are skipped so quotes remain verbatim substrings. */
export function splitSentences(source: string): SentenceSegment[] {
  const out: SentenceSegment[] = [];
  let segStart = 0;

  const push = (s: number, e: number) => {
    let a = s;
    let b = e;
    while (a < b && /\s/.test(source[a])) a++;
    while (b > a && /\s/.test(source[b - 1])) b--;
    // strip leading list markers ("1.", "-", "*", "•")
    const marker = /^(\d+[.)]|[-*•])\s+/.exec(source.slice(a, b));
    if (marker) a += marker[0].length;
    if (b - a < 2) return;
    const text = source.slice(a, b);
    if (/^\d+[.)]?$/.test(text)) return;
    out.push({ start: a, end: b, text });
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\n") {
      push(segStart, i);
      segStart = i + 1;
      continue;
    }
    if (/[.!?]/.test(ch) && (i + 1 >= source.length || /\s/.test(source[i + 1]))) {
      // Don't split on list markers like "1." at line start
      const lineStart = source.lastIndexOf("\n", i - 1) + 1;
      if (/^\s*\d+$/.test(source.slice(lineStart, i))) continue;
      push(segStart, i + 1);
      segStart = i + 1;
    }
  }
  push(segStart, source.length);
  return out;
}
