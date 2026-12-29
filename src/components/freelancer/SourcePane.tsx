"use client";

import { useMemo, useState } from "react";
import { Eye, Image as ImageIcon, ShieldCheck, Sparkles } from "lucide-react";
import type {
  BriefAnalysis,
  ReferenceImage,
  SourceSpan,
} from "@/lib/schema";
import { cn, formatBytes } from "@/lib/utils";

type HighlightKind = "confirmed" | "ambiguous" | "contradiction";

interface HighlightLayerState {
  confirmed: boolean;
  ambiguous: boolean;
  contradiction: boolean;
}

interface TextSegment {
  text: string;
  start: number;
  end: number;
  kind: HighlightKind | null;
  focused: boolean;
}

interface SourcePaneProps {
  rawRequest: string;
  referenceImages: ReferenceImage[];
  briefAnalysis: BriefAnalysis | null;
  focusedSpan: SourceSpan | null;
  onClearFocus?: () => void;
  onInspectImage: (image: ReferenceImage) => void;
}

const PRIORITY: Record<HighlightKind, number> = {
  confirmed: 1,
  ambiguous: 2,
  contradiction: 3,
};

function buildHighlightedSegments(
  rawRequest: string,
  analysis: BriefAnalysis | null,
  layers: HighlightLayerState,
  focusedSpan: SourceSpan | null
): TextSegment[] {
  if (!rawRequest) return [];

  const len = rawRequest.length;
  const charKind: Array<HighlightKind | null> = new Array(len).fill(null);

  const paint = (span: SourceSpan | null | undefined, kind: HighlightKind) => {
    if (!span || !span.verified || span.start < 0 || span.end <= span.start) {
      return;
    }
    const start = Math.max(0, Math.min(len, span.start));
    const end = Math.max(start, Math.min(len, span.end));
    for (let i = start; i < end; i++) {
      const current = charKind[i];
      if (!current || PRIORITY[kind] >= PRIORITY[current]) {
        charKind[i] = kind;
      }
    }
  };

  if (analysis) {
    if (layers.confirmed) {
      for (const req of analysis.requirements) {
        if (req.status === "confirmed") paint(req.span, "confirmed");
      }
    }
    if (layers.ambiguous) {
      for (const req of analysis.requirements) {
        if (req.status === "unclear") paint(req.span, "ambiguous");
      }
      for (const amb of analysis.ambiguities) {
        if (!amb.resolved) paint(amb.span, "ambiguous");
      }
    }
    if (layers.contradiction) {
      for (const con of analysis.contradictions) {
        if (!con.resolved) {
          paint(con.quoteA, "contradiction");
          paint(con.quoteB, "contradiction");
        }
      }
    }
  }

  const focusStart =
    focusedSpan && focusedSpan.verified && focusedSpan.start >= 0
      ? focusedSpan.start
      : -1;
  const focusEnd =
    focusedSpan && focusedSpan.verified && focusedSpan.end > focusStart
      ? focusedSpan.end
      : -1;

  const segments: TextSegment[] = [];
  let segStart = 0;

  const isFocusedAt = (idx: number) => idx >= focusStart && idx < focusEnd;

  for (let i = 1; i <= len; i++) {
    const prevKind = charKind[i - 1];
    const currKind = i < len ? charKind[i] : null;
    const prevFocus = isFocusedAt(i - 1);
    const currFocus = i < len ? isFocusedAt(i) : false;

    if (i === len || currKind !== prevKind || currFocus !== prevFocus) {
      segments.push({
        text: rawRequest.slice(segStart, i),
        start: segStart,
        end: i,
        kind: prevKind,
        focused: prevFocus,
      });
      segStart = i;
    }
  }

  return segments;
}

export function SourcePane({
  rawRequest,
  referenceImages,
  briefAnalysis,
  focusedSpan,
  onClearFocus,
  onInspectImage,
}: SourcePaneProps) {
  const [layers, setLayers] = useState<HighlightLayerState>({
    confirmed: true,
    ambiguous: true,
    contradiction: true,
  });

  const segments = useMemo(
    () =>
      buildHighlightedSegments(rawRequest, briefAnalysis, layers, focusedSpan),
    [rawRequest, briefAnalysis, layers, focusedSpan]
  );

  const toggleLayer = (key: keyof HighlightLayerState) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-4 lg:sticky lg:top-20">
      {/* Original Request Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Original Client Request
            </h3>
            <p className="text-[11px] text-slate-500">
              Verbatim grounding source ({rawRequest.length} chars)
            </p>
          </div>
          {focusedSpan && onClearFocus && (
            <button
              type="button"
              onClick={onClearFocus}
              className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
            >
              Clear quote focus
            </button>
          )}
        </div>

        {/* Highlight Legend / Toggles */}
        {briefAnalysis && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleLayer("confirmed")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity",
                layers.confirmed
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-400 opacity-70"
              )}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Confirmed
            </button>
            <button
              type="button"
              onClick={() => toggleLayer("ambiguous")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity",
                layers.ambiguous
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-slate-50 text-slate-400 opacity-70"
              )}
            >
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Unclear / Vague
            </button>
            <button
              type="button"
              onClick={() => toggleLayer("contradiction")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity",
                layers.contradiction
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : "border-slate-200 bg-slate-50 text-slate-400 opacity-70"
              )}
            >
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Contradictions
            </button>
          </div>
        )}

        {/* Highlighted Verbatim Text */}
        <div className="mt-3 max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-[13px]">
          {segments.map((seg) => {
            if (!seg.kind && !seg.focused) {
              return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
            }
            const kindClass =
              seg.kind === "contradiction"
                ? "bg-rose-200/80 text-rose-950 decoration-rose-500 underline decoration-wavy underline-offset-2"
                : seg.kind === "ambiguous"
                  ? "bg-amber-200/75 text-amber-950"
                  : seg.kind === "confirmed"
                    ? "bg-emerald-100/90 text-emerald-950"
                    : "bg-indigo-100 text-indigo-950";

            return (
              <mark
                key={`${seg.start}-${seg.end}`}
                className={cn(
                  "rounded-xs px-0.5 transition-all",
                  kindClass,
                  seg.focused &&
                    "ring-2 ring-indigo-600 ring-offset-1 font-semibold shadow-2xs"
                )}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>
      </div>

      {/* Reference Images Gallery + AI Observations */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-4 w-4 text-indigo-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Reference Images ({referenceImages.length})
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
            <ShieldCheck className="h-3 w-3" />
            Inspiration Only
          </span>
        </div>

        {referenceImages.length === 0 ? (
          <p className="mt-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            No reference images uploaded by the client.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {referenceImages.map((img) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50"
              >
                <button
                  type="button"
                  onClick={() => onInspectImage(img)}
                  className="group relative block aspect-[16/9] w-full overflow-hidden bg-slate-100 text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Eye className="h-3 w-3" />
                    Inspect
                  </span>
                </button>

                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {img.name}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">
                      {img.width && img.height
                        ? `${img.width}×${img.height}`
                        : ""}
                      {img.sizeBytes ? ` · ${formatBytes(img.sizeBytes)}` : ""}
                    </span>
                  </div>

                  {img.aiObservations.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-slate-200/70 pt-2.5">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        <Sparkles className="h-3 w-3 text-amber-600" />
                        <span>Reference Inspiration — Confirm with Client</span>
                      </div>
                      {img.aiObservations.map((obs, idx) => (
                        <div
                          key={`${img.id}-obs-${idx}`}
                          className="rounded-lg border border-amber-200/70 bg-amber-50/60 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-700"
                        >
                          <span className="mr-1.5 rounded bg-amber-200/70 px-1 py-0.5 font-mono text-[9px] font-semibold uppercase text-amber-900">
                            {obs.category}
                          </span>
                          {obs.observation}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
