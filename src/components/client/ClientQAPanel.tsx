"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquareMore,
  Send,
  Sparkles,
} from "lucide-react";
import type { ClarificationQuestion, Project } from "@/lib/schema";
import { broadcastProjectSync } from "@/lib/client-sync";
import { cn, formatRelativeTime } from "@/lib/utils";

interface ClientQAPanelProps {
  project: Project;
  onProjectUpdated: (project: Project, summary?: string) => void;
}

const PRIORITY_STYLES: Record<
  ClarificationQuestion["priority"],
  { badge: string; border: string }
> = {
  high: {
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    border: "border-rose-200/80",
  },
  medium: {
    badge: "border-amber-200 bg-amber-50 text-amber-900",
    border: "border-amber-200/80",
  },
  low: {
    badge: "border-slate-200 bg-slate-100 text-slate-700",
    border: "border-slate-200",
  },
};

export function ClientQAPanel({
  project,
  onProjectUpdated,
}: ClientQAPanelProps) {
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdateSummary, setLastUpdateSummary] = useState<string | null>(
    null
  );

  const openQuestions = project.clarificationQuestions.filter((q) => !q.answer);
  const answeredQuestions = project.clarificationQuestions.filter(
    (q) => Boolean(q.answer)
  );

  const filledCount = openQuestions.filter(
    (q) => (draftAnswers[q.id] ?? "").trim().length > 0
  ).length;

  const handleSubmitAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLastUpdateSummary(null);

    const payloadAnswers = openQuestions
      .map((q) => ({
        questionId: q.id,
        answer: (draftAnswers[q.id] ?? "").trim(),
      }))
      .filter((entry) => entry.answer.length > 0);

    if (payloadAnswers.length === 0) {
      setErrorMessage("Please answer at least one open question before submitting.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/clarify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          answers: payloadAnswers,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Could not submit your answers.");
      }

      const updated = payload.project as Project;
      const summary =
        typeof payload.summary === "string"
          ? payload.summary
          : "Your answers were reconciled into the Project Brief.";

      broadcastProjectSync("answers_submitted", updated.id);
      setDraftAnswers((prev) => {
        const next = { ...prev };
        for (const a of payloadAnswers) {
          delete next[a.questionId];
        }
        return next;
      });
      setLastUpdateSummary(summary);
      onProjectUpdated(updated, summary);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Failed to submit clarifying answers."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (project.clarificationQuestions.length === 0) {
    return (
      <section className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
          <MessageSquareMore className="h-4 w-4 text-amber-600" />
          <span>Clarifying Questions (Agent 2)</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-amber-900/90">
          {project.briefAnalysis
            ? "No open clarifying questions — your request is already clear and confirmed!"
            : "Once the freelancer runs Agent 1 Brief Audit on your request, any missing decisions, vague wording, or contradictions will appear here for you to confirm inline."}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquareMore className="h-4 w-4 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">
              AI Clarifying Questions
            </h3>
            {openQuestions.length > 0 ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                {openQuestions.length} awaiting your answer
              </span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                All answered
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Answer any or all questions below. Agent 2 immediately promotes your
            answers into confirmed brief fields and updates your freelancer&apos;s
            checklist.
          </p>
        </div>
      </div>

      {lastUpdateSummary && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">
              Brief &amp; Freelancer Checklist Updated!
            </p>
            <p className="mt-0.5 leading-relaxed text-emerald-800">
              {lastUpdateSummary}
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Open Questions Form */}
      {openQuestions.length > 0 && (
        <form onSubmit={handleSubmitAnswers} className="mt-4 space-y-3.5">
          {openQuestions.map((q, idx) => {
            const style = PRIORITY_STYLES[q.priority];
            return (
              <div
                key={q.id}
                className={cn(
                  "rounded-xl border bg-slate-50/60 p-4 transition-colors focus-within:border-indigo-400 focus-within:bg-white",
                  style.border
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-400">
                      Q{idx + 1}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase",
                        style.badge
                      )}
                    >
                      {q.priority} priority
                    </span>
                    {q.targetBriefField && (
                      <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                        {q.targetBriefField}
                      </span>
                    )}
                  </div>
                </div>

                <label
                  htmlFor={`qa-${q.id}`}
                  className="mt-2 block text-sm font-semibold text-slate-900"
                >
                  {q.question}
                </label>
                <p className="mt-1 text-xs text-slate-500">{q.reason}</p>

                <textarea
                  id={`qa-${q.id}`}
                  rows={2}
                  value={draftAnswers[q.id] ?? ""}
                  onChange={(e) =>
                    setDraftAnswers((prev) => ({
                      ...prev,
                      [q.id]: e.target.value,
                    }))
                  }
                  placeholder="Type your concrete answer here..."
                  className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              {filledCount} of {openQuestions.length} open question
              {openQuestions.length === 1 ? "" : "s"} filled
            </span>
            <button
              type="submit"
              disabled={isSubmitting || filledCount === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating Brief &amp; Checklist...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Submit Answers &amp; Update Brief
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Answered History */}
      {answeredQuestions.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Confirmed Answers ({answeredQuestions.length})</span>
          </div>
          <div className="mt-2.5 space-y-2">
            {answeredQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-800">{q.question}</p>
                  {q.answeredAt && (
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {formatRelativeTime(q.answeredAt)}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-emerald-950 ring-1 ring-emerald-200/60">
                  <strong className="font-semibold text-emerald-800">
                    Your answer:
                  </strong>{" "}
                  {q.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
