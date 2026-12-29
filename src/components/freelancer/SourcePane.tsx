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
    <div className="space-y-4 lg:sticky lg:top-6">
      {/* Original Request Card */}
      <div className="border border-[#D1D1CD] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D1D1CD] pb-3">
          <div>
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#111111]">
              Original Client Request
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-[#525252] tabular-nums">
              Verbatim source ({rawRequest.length} chars)
            </p>
          </div>
          {focusedSpan && onClearFocus && (
            <button
              type="button"
              onClick={onClearFocus}
              className="rounded-[2px] border border-[#111111] bg-[#F4F4F2] px-2 py-0.5 font-mono text-[11px] font-medium text-[#111111] hover:bg-[#ECECE9]"
            >
              Clear focus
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
                "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-opacity",
                layers.confirmed
                  ? "border-[#15803D] bg-[#15803D]/10 text-[#15803D]"
                  : "border-[#D1D1CD] bg-[#F4F4F2] text-[#737370] opacity-70"
              )}
            >
              <span className="h-2 w-2 bg-[#15803D]" />
              Confirmed
            </button>
            <button
              type="button"
              onClick={() => toggleLayer("ambiguous")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-opacity",
                layers.ambiguous
                  ? "border-[#B45309] bg-amber-100/70 text-[#B45309]"
                  : "border-[#D1D1CD] bg-[#F4F4F2] text-[#737370] opacity-70"
              )}
            >
              <span className="h-2 w-2 bg-[#B45309]" />
              Unclear / Vague
            </button>
            <button
              type="button"
              onClick={() => toggleLayer("contradiction")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-opacity",
                layers.contradiction
                  ? "border-[#C83223] bg-[#FDECE9] text-[#69120A]"
                  : "border-[#D1D1CD] bg-[#F4F4F2] text-[#737370] opacity-70"
              )}
            >
              <span className="h-2 w-2 bg-[#C83223]" />
              Contradictions
            </button>
          </div>
        )}

        {/* Highlighted Verbatim Text */}
        <div className="mt-3 max-h-[420px] overflow-y-auto whitespace-pre-wrap border border-[#D1D1CD] bg-[#F4F4F2] p-4 text-[13px] leading-[21px] text-[#111111]">
          {segments.map((seg) => {
            if (!seg.kind && !seg.focused) {
              return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
            }
            const kindClass =
              seg.kind === "contradiction"
                ? "bg-[#FDECE9] text-[#69120A] decoration-[#C83223] underline decoration-wavy underline-offset-2"
                : seg.kind === "ambiguous"
                  ? "bg-amber-200/75 text-[#111111]"
                  : seg.kind === "confirmed"
                    ? "bg-[#15803D]/15 text-[#111111]"
                    : "bg-[#ECECE9] text-[#111111]";

            return (
              <mark
                key={`${seg.start}-${seg.end}`}
                className={cn(
                  "px-0.5 transition-all",
                  kindClass,
                  seg.focused &&
                    "ring-2 ring-[#111111] ring-offset-1 font-semibold"
                )}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>
      </div>

      {/* Reference Images Gallery + AI Observations */}
      <div className="border border-[#D1D1CD] bg-white p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#D1D1CD] pb-3">
          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-4 w-4 text-[#111111]" />
            <h3 className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#111111]">
              Reference Images ({referenceImages.length})
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 bg-[#FDECE9] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#69120A]">
            <ShieldCheck className="h-3 w-3" />
            Inspiration Only
          </span>
        </div>

        {referenceImages.length === 0 ? (
          <p className="mt-3 border border-dashed border-[#D1D1CD] bg-[#F4F4F2] p-4 text-center text-[13px] text-[#525252]">
            No reference images uploaded by the client.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {referenceImages.map((img) => (
              <div
                key={img.id}
                className="border border-[#D1D1CD] bg-[#F4F4F2]"
              >
                <button
                  type="button"
                  onClick={() => onInspectImage(img)}
                  className="group relative block aspect-[16/9] w-full overflow-hidden bg-[#ECECE9] text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
                  />
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 bg-[#111111] px-2 py-1 font-mono text-[10px] uppercase text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Eye className="h-3 w-3" />
                    Inspect
                  </span>
                </button>

                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#111111]">
                      {img.name}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-[#525252] tabular-nums">
                      {img.width && img.height
                        ? `${img.width}×${img.height}`
                        : ""}
                      {img.sizeBytes ? ` · ${formatBytes(img.sizeBytes)}` : ""}
                    </span>
                  </div>

                  {img.aiObservations.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-[#D1D1CD] pt-2.5">
                      <div className="flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                        <Sparkles className="h-3 w-3 text-[#C83223]" />
                        <span>Reference Inspiration — Confirm with Client</span>
                      </div>
                      {img.aiObservations.map((obs, idx) => (
                        <div
                          key={`${img.id}-obs-${idx}`}
                          className="border border-[#D1D1CD] bg-white px-2.5 py-1.5 text-[12px] leading-relaxed text-[#111111]"
                        >
                          <span className="mr-1.5 bg-[#ECECE9] px-1 py-0.5 font-mono text-[9px] font-medium uppercase text-[#111111]">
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
