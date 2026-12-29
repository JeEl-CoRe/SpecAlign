"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HelpCircle,
  MessageSquareMore,
  Quote,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  BriefAnalysis,
  ClarificationQuestion,
  ExtractedItem,
  SourceSpan,
} from "@/lib/schema";
import { cn } from "@/lib/utils";

interface AuditPanelProps {
  analysis: BriefAnalysis;
  questions: ClarificationQuestion[];
  focusedSpan: SourceSpan | null;
  onFocusSpan: (span: SourceSpan | null) => void;
}

type ReqFilter = "all" | "confirmed" | "unclear" | "missing";

const READINESS_META = {
  ready: {
    label: "Ready to Build",
    className: "bg-[#15803D] text-white",
  },
  needs_clarification: {
    label: "Needs Clarification",
    className: "bg-[#FDECE9] text-[#69120A]",
  },
  not_ready: {
    label: "Not Ready — High Risk",
    className: "bg-[#C83223] text-white",
  },
} as const;

const STATUS_PILL: Record<ExtractedItem["status"], string> = {
  confirmed: "bg-[#15803D]/10 text-[#15803D]",
  unclear: "bg-amber-100 text-[#B45309]",
  missing: "bg-[#ECECE9] text-[#525252]",
};

const PRIORITY_PILL = {
  high: "bg-[#C83223] text-white",
  medium: "bg-[#FDECE9] text-[#69120A]",
  low: "bg-[#ECECE9] text-[#525252]",
} as const;

export function AuditPanel({
  analysis,
  questions,
  focusedSpan,
  onFocusSpan,
}: AuditPanelProps) {
  const [reqFilter, setReqFilter] = useState<ReqFilter>("all");

  const counts = useMemo(() => {
    const confirmed = analysis.requirements.filter(
      (r) => r.status === "confirmed"
    ).length;
    const unclear = analysis.requirements.filter(
      (r) => r.status === "unclear"
    ).length;
    const missing = analysis.requirements.filter(
      (r) => r.status === "missing"
    ).length;
    return {
      all: analysis.requirements.length,
      confirmed,
      unclear,
      missing,
    };
  }, [analysis.requirements]);

  const filteredRequirements = useMemo(() => {
    if (reqFilter === "all") return analysis.requirements;
    return analysis.requirements.filter((r) => r.status === reqFilter);
  }, [analysis.requirements, reqFilter]);

  const readiness = READINESS_META[analysis.readiness];
  const report = analysis.verifierReport;
  const aiMeta = analysis.aiMeta;

  return (
    <div className="space-y-5">
      {/* Telemetry & Grounding Verifier Strip */}
      <div className="border border-[#D1D1CD] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D1D1CD] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em]",
                readiness.className
              )}
            >
              {readiness.label}
            </span>

            {aiMeta && (
              <span
                title={aiMeta.fallbackReason || `Model: ${aiMeta.modelId}`}
                className="inline-flex items-center gap-1.5 bg-[#ECECE9] px-2.5 py-0.5 font-mono text-[11px] text-[#525252]"
              >
                <Cpu className="h-3 w-3 text-[#111111]" />
                {aiMeta.mode === "ai"
                  ? `${aiMeta.provider} · ${aiMeta.modelId}`
                  : "Local Engine ($0)"}
              </span>
            )}
          </div>

          {report && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 bg-[#15803D]/10 px-2 py-0.5 font-medium text-[#15803D] tabular-nums">
                <ShieldCheck className="h-3.5 w-3.5" />
                {report.quotesVerified}/{report.quotesChecked} quotes verified
              </span>
              {report.downgradedClaims > 0 && (
                <span className="inline-flex items-center gap-1 bg-[#FDECE9] px-2 py-0.5 font-medium text-[#69120A]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {report.downgradedClaims} downgraded
                </span>
              )}
            </div>
          )}
        </div>

        {/* Tabular Counters */}
        <div className="mt-4 grid grid-cols-2 gap-px bg-[#D1D1CD] sm:grid-cols-5 border border-[#D1D1CD]">
          <div className="bg-white px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#15803D]">
              Confirmed
            </p>
            <p className="mt-0.5 text-[20px] font-bold tabular-nums text-[#111111]">
              {counts.confirmed}
            </p>
          </div>
          <div className="bg-white px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#B45309]">
              Unclear
            </p>
            <p className="mt-0.5 text-[20px] font-bold tabular-nums text-[#111111]">
              {counts.unclear}
            </p>
          </div>
          <div className="bg-white px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#525252]">
              Missing
            </p>
            <p className="mt-0.5 text-[20px] font-bold tabular-nums text-[#111111]">
              {counts.missing}
            </p>
          </div>
          <div className="bg-white px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#B45309]">
              Ambiguities
            </p>
            <p className="mt-0.5 text-[20px] font-bold tabular-nums text-[#111111]">
              {analysis.ambiguities.length}
            </p>
          </div>
          <div className="bg-white px-3 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#C83223]">
              Conflicts
            </p>
            <p className="mt-0.5 text-[20px] font-bold tabular-nums text-[#C83223]">
              {analysis.contradictions.length}
            </p>
          </div>
        </div>

        {report && report.notes.length > 0 && (
          <div className="mt-3 border border-[#D1D1CD] bg-[#F4F4F2] px-3 py-2 text-[12px] text-[#525252]">
            <strong className="font-semibold text-[#111111]">
              Grounding Check:
            </strong>{" "}
            {report.notes.join(" ")}
          </div>
        )}
      </div>

      {/* Contradiction Alerts */}
      {analysis.contradictions.length > 0 && (
        <section className="border-2 border-[#C83223] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[#D1D1CD] pb-2.5">
            <AlertOctagon className="h-4 w-4 text-[#C83223]" />
            <h3 className="text-[16px] font-semibold text-[#111111]">
              Contradictions Detected ({analysis.contradictions.length})
            </h3>
          </div>
          <p className="mt-2 text-[13px] text-[#525252]">
            Conflicting statements found — affected brief fields stay at{" "}
            <strong className="text-[#111111]">To be confirmed</strong> until
            resolved.
          </p>

          <div className="mt-3 space-y-3">
            {analysis.contradictions.map((c) => (
              <div
                key={c.id}
                className="border border-[#D1D1CD] bg-[#F4F4F2] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-[#C83223] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                    {c.severity} severity
                  </span>
                  {c.resolved && (
                    <span className="bg-[#15803D] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                      Resolved
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[13px] font-medium leading-relaxed text-[#111111]">
                  {c.explanation}
                </p>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onFocusSpan(c.quoteA)}
                    className={cn(
                      "border p-3 text-left transition-colors duration-100",
                      focusedSpan?.start === c.quoteA.start &&
                        focusedSpan?.end === c.quoteA.end
                        ? "border-2 border-[#111111] bg-white"
                        : "border-[#D1D1CD] bg-[#FDECE9] hover:border-[#111111]"
                    )}
                  >
                    <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                      Quote A · Highlight
                    </span>
                    <span className="mt-1 block text-xs italic text-[#111111]">
                      &ldquo;{c.quoteA.quote}&rdquo;
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onFocusSpan(c.quoteB)}
                    className={cn(
                      "border p-3 text-left transition-colors duration-100",
                      focusedSpan?.start === c.quoteB.start &&
                        focusedSpan?.end === c.quoteB.end
                        ? "border-2 border-[#111111] bg-white"
                        : "border-[#D1D1CD] bg-[#FDECE9] hover:border-[#111111]"
                    )}
                  >
                    <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                      Quote B · Highlight
                    </span>
                    <span className="mt-1 block text-xs italic text-[#111111]">
                      &ldquo;{c.quoteB.quote}&rdquo;
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filterable Requirements Audit */}
      <section className="border border-[#D1D1CD] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D1D1CD] pb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            <h3 className="text-[16px] font-semibold text-[#111111]">
              Requirements Audit
            </h3>
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "confirmed", label: `Confirmed (${counts.confirmed})` },
                { id: "unclear", label: `Unclear (${counts.unclear})` },
                { id: "missing", label: `Missing (${counts.missing})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReqFilter(f.id)}
                className={cn(
                  "rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-100",
                  reqFilter === f.id
                    ? "bg-[#111111] text-white"
                    : "border border-[#D1D1CD] bg-[#F4F4F2] text-[#525252] hover:border-[#111111] hover:text-[#111111]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {filteredRequirements.length === 0 ? (
            <p className="border border-dashed border-[#D1D1CD] bg-[#F4F4F2] p-5 text-center text-[13px] text-[#525252]">
              No requirements in this filter.
            </p>
          ) : (
            filteredRequirements.map((item) => {
              const isFocused =
                item.span &&
                focusedSpan &&
                item.span.start === focusedSpan.start &&
                item.span.end === focusedSpan.end;

              return (
                <div
                  key={item.id}
                  className={cn(
                    "border p-4 transition-colors duration-100",
                    isFocused
                      ? "border-2 border-[#111111] bg-white"
                      : "border-[#D1D1CD] bg-[#F4F4F2]"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "px-2 py-0.5 font-mono text-[10px] font-medium uppercase",
                        STATUS_PILL[item.status]
                      )}
                    >
                      {item.status}
                    </span>
                    <span className="bg-[#ECECE9] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#525252]">
                      {item.category}
                    </span>
                    {item.verificationFlag === "downgraded_ungrounded" && (
                      <span className="bg-[#FDECE9] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#69120A]">
                        Downgraded (ungrounded)
                      </span>
                    )}
                    {item.verificationFlag === "qa_confirmed" && (
                      <span className="bg-[#15803D] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                        Confirmed via Client Q&amp;A
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-[14px] font-semibold leading-snug text-[#111111]">
                    {item.text}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#525252]">
                    {item.rationale}
                  </p>

                  {item.span?.verified && (
                    <button
                      type="button"
                      onClick={() => onFocusSpan(item.span)}
                      className="mt-2.5 inline-flex max-w-full items-start gap-1.5 border border-[#D1D1CD] bg-white px-2.5 py-1.5 text-left text-[12px] text-[#111111] transition-colors duration-100 hover:border-[#111111]"
                    >
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#C83223]" />
                      <span className="line-clamp-2 italic">
                        &ldquo;{item.span.quote}&rdquo;
                      </span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Ambiguity Scanner Cards */}
      <section className="border border-[#D1D1CD] bg-white p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#D1D1CD] pb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#B45309]" />
            <h3 className="text-[16px] font-semibold text-[#111111]">
              Ambiguity Scanner ({analysis.ambiguities.length})
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#525252]">
            Click to highlight
          </span>
        </div>

        {analysis.ambiguities.length === 0 ? (
          <p className="mt-3 border border-[#15803D] bg-[#15803D]/5 p-3.5 text-[13px] text-[#15803D]">
            No subjective or ambiguous buzzwords flagged in this request.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {analysis.ambiguities.map((amb) => (
              <button
                key={amb.id}
                type="button"
                onClick={() => onFocusSpan(amb.span)}
                className={cn(
                  "border p-3.5 text-left transition-colors duration-100",
                  focusedSpan?.start === amb.span.start &&
                    focusedSpan?.end === amb.span.end
                    ? "border-2 border-[#111111] bg-white"
                    : "border-[#D1D1CD] bg-[#F4F4F2] hover:border-[#111111]"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="bg-[#111111] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    &ldquo;{amb.term}&rdquo;
                  </span>
                  {amb.resolved && (
                    <span className="font-mono text-[10px] uppercase text-[#15803D]">
                      Resolved
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[13px] text-[#525252]">
                  {amb.whyAmbiguous}
                </p>
                <p className="mt-1.5 flex items-start gap-1 text-[12px] font-medium text-[#111111]">
                  <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C83223]" />
                  <span>Decision needed: {amb.decisionNeeded}</span>
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Generated Clarifying Questions */}
      {questions.length > 0 && (
        <section className="border border-[#D1D1CD] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D1D1CD] pb-3">
            <div className="flex items-center gap-2">
              <MessageSquareMore className="h-4 w-4 text-[#C83223]" />
              <h3 className="text-[16px] font-semibold text-[#111111]">
                Client Clarifying Questions ({questions.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[#525252] tabular-nums">
              {questions.filter((q) => Boolean(q.answer)).length}/
              {questions.length} answered
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="border border-[#D1D1CD] bg-[#F4F4F2] p-3.5 text-[13px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#525252]">
                    Q{idx + 1}
                  </span>
                  <span
                    className={cn(
                      "px-2 py-0.5 font-mono text-[10px] font-medium uppercase",
                      PRIORITY_PILL[q.priority]
                    )}
                  >
                    {q.priority}
                  </span>
                  {q.targetBriefField && (
                    <span className="bg-[#ECECE9] px-1.5 py-0.5 font-mono text-[10px] text-[#525252]">
                      {q.targetBriefField}
                    </span>
                  )}
                  {q.answer && (
                    <span className="bg-[#15803D] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                      Answered
                    </span>
                  )}
                </div>
                <p className="mt-1.5 font-semibold text-[#111111]">
                  {q.question}
                </p>
                <p className="mt-1 text-[12px] text-[#525252]">{q.reason}</p>
                {q.answer && (
                  <p className="mt-2 border-l-2 border-[#15803D] bg-white px-3 py-2 text-[#111111]">
                    <strong className="font-semibold text-[#15803D]">
                      Client Answer:
                    </strong>{" "}
                    {q.answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
