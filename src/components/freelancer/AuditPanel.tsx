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
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  needs_clarification: {
    label: "Needs Clarification",
    className: "border-amber-200 bg-amber-50 text-amber-900",
    dot: "bg-amber-500",
  },
  not_ready: {
    label: "Not Ready — High Risk",
    className: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
  },
} as const;

const STATUS_PILL: Record<ExtractedItem["status"], string> = {
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  unclear: "border-amber-200 bg-amber-50 text-amber-900",
  missing: "border-slate-200 bg-slate-100 text-slate-700",
};

const PRIORITY_PILL = {
  high: "border-rose-200 bg-rose-50 text-rose-800",
  medium: "border-amber-200 bg-amber-50 text-amber-900",
  low: "border-slate-200 bg-slate-100 text-slate-700",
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
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                readiness.className
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", readiness.dot)} />
              {readiness.label}
            </span>

            {aiMeta && (
              <span
                title={aiMeta.fallbackReason || `Model: ${aiMeta.modelId}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                {aiMeta.mode === "ai"
                  ? `${aiMeta.provider} · ${aiMeta.modelId}`
                  : "Zero-Key Heuristic Fallback"}
              </span>
            )}
          </div>

          {report && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {report.quotesVerified}/{report.quotesChecked} quotes verified
              </span>
              {report.downgradedClaims > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {report.downgradedClaims} ungrounded downgraded
                </span>
              )}
            </div>
          )}
        </div>

        {/* Summary Counters */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2">
            <p className="text-[11px] font-medium text-emerald-800">
              Confirmed
            </p>
            <p className="mt-0.5 text-lg font-bold text-emerald-950">
              {counts.confirmed}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2">
            <p className="text-[11px] font-medium text-amber-900">Unclear</p>
            <p className="mt-0.5 text-lg font-bold text-amber-950">
              {counts.unclear}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-[11px] font-medium text-slate-600">Missing</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">
              {counts.missing}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 px-3 py-2">
            <p className="text-[11px] font-medium text-amber-900">
              Ambiguities
            </p>
            <p className="mt-0.5 text-lg font-bold text-amber-950">
              {analysis.ambiguities.length}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 px-3 py-2">
            <p className="text-[11px] font-medium text-rose-800">
              Contradictions
            </p>
            <p className="mt-0.5 text-lg font-bold text-rose-950">
              {analysis.contradictions.length}
            </p>
          </div>
        </div>

        {report && report.notes.length > 0 && (
          <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] text-slate-600">
            <strong className="font-semibold text-slate-800">
              Grounding Guard:
            </strong>{" "}
            {report.notes.join(" ")}
          </div>
        )}
      </div>

      {/* Contradiction Alerts */}
      {analysis.contradictions.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-rose-600" />
            <h3 className="text-sm font-bold text-rose-950">
              Contradiction Alerts ({analysis.contradictions.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-rose-800">
            Conflicting client statements detected — related brief fields are
            held at <strong>To be confirmed</strong> until resolved.
          </p>

          <div className="mt-3 space-y-3">
            {analysis.contradictions.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-rose-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-800">
                    {c.severity} severity
                  </span>
                  {c.resolved && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Resolved
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs font-medium leading-relaxed text-slate-800">
                  {c.explanation}
                </p>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onFocusSpan(c.quoteA)}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-all",
                      focusedSpan?.start === c.quoteA.start &&
                        focusedSpan?.end === c.quoteA.end
                        ? "border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-200"
                        : "border-rose-200/80 bg-rose-50/40 hover:border-rose-300"
                    )}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-rose-700">
                      Quote A (Click to highlight)
                    </span>
                    <span className="mt-1 block text-xs italic text-slate-800">
                      &ldquo;{c.quoteA.quote}&rdquo;
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onFocusSpan(c.quoteB)}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-all",
                      focusedSpan?.start === c.quoteB.start &&
                        focusedSpan?.end === c.quoteB.end
                        ? "border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-200"
                        : "border-rose-200/80 bg-rose-50/40 hover:border-rose-300"
                    )}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-rose-700">
                      Quote B (Click to highlight)
                    </span>
                    <span className="mt-1 block text-xs italic text-slate-800">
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
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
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
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  reqFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {filteredRequirements.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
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
                    "rounded-xl border p-3.5 transition-all",
                    isFocused
                      ? "border-indigo-400 bg-indigo-50/30 ring-2 ring-indigo-100"
                      : "border-slate-200/90 bg-slate-50/40"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase",
                          STATUS_PILL[item.status]
                        )}
                      >
                        {item.status}
                      </span>
                      <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700">
                        {item.category}
                      </span>
                      {item.verificationFlag === "downgraded_ungrounded" && (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          Downgraded (ungrounded quote)
                        </span>
                      )}
                      {item.verificationFlag === "qa_confirmed" && (
                        <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                          Confirmed via Client Q&amp;A
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-900">
                    {item.text}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    {item.rationale}
                  </p>

                  {item.span?.verified && (
                    <button
                      type="button"
                      onClick={() => onFocusSpan(item.span)}
                      className="mt-2.5 inline-flex max-w-full items-start gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                    >
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-indigo-500" />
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
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Ambiguity Scanner ({analysis.ambiguities.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Vague phrases flagged deterministically
          </span>
        </div>

        {analysis.ambiguities.length === 0 ? (
          <p className="mt-3 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 text-xs text-emerald-800">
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
                  "rounded-xl border p-3 text-left transition-all",
                  focusedSpan?.start === amb.span.start &&
                    focusedSpan?.end === amb.span.end
                    ? "border-indigo-400 bg-indigo-50/30 ring-2 ring-indigo-100"
                    : "border-amber-200/80 bg-amber-50/40 hover:border-amber-300"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-amber-200/80 px-2 py-0.5 font-mono text-xs font-bold text-amber-950">
                    &ldquo;{amb.term}&rdquo;
                  </span>
                  <span className="text-[10px] font-medium text-amber-800">
                    Highlight quote
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-700">{amb.whyAmbiguous}</p>
                <p className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-amber-900">
                  <HelpCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-700" />
                  <span>Decision needed: {amb.decisionNeeded}</span>
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Generated Clarifying Questions Preview */}
      {questions.length > 0 && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquareMore className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Prioritized Client Questions ({questions.length})
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              {questions.filter((q) => Boolean(q.answer)).length}/{questions.length} answered in Client Portal
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className={cn(
                  "rounded-xl border p-3 text-xs",
                  q.answer
                    ? "border-emerald-200/80 bg-emerald-50/40"
                    : "border-slate-200/80 bg-slate-50/60"
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-400">
                    Q{idx + 1}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase",
                      PRIORITY_PILL[q.priority]
                    )}
                  >
                    {q.priority}
                  </span>
                  {q.targetBriefField && (
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      {q.targetBriefField}
                    </span>
                  )}
                  {q.answer && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Answered
                    </span>
                  )}
                </div>
                <p className="mt-1.5 font-semibold text-slate-900">
                  {q.question}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{q.reason}</p>
                {q.answer && (
                  <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-emerald-950 ring-1 ring-emerald-200/70">
                    <strong className="font-semibold text-emerald-800">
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
