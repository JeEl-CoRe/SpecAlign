"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import type { ClarificationQuestion, Project } from "@/lib/schema";
import { broadcastProjectSync } from "@/lib/client-sync";
import { formatRelativeTime } from "@/lib/utils";

interface ClientQAPanelProps {
  project: Project;
  onProjectUpdated: (project: Project, summary?: string) => void;
}

const PRIORITY_LABEL: Record<ClarificationQuestion["priority"], string> = {
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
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
  const answeredQuestions = project.clarificationQuestions.filter((q) =>
    Boolean(q.answer)
  );

  const filledCount = openQuestions.filter(
    (q) => (draftAnswers[q.id] ?? "").trim().length > 0
  ).length;

  const submitAnswers = async (
    payloadAnswers: Array<{ questionId: string; answer: string }>
  ) => {
    if (payloadAnswers.length === 0) {
      setErrorMessage("Please enter an answer before saving.");
      return;
    }

    setErrorMessage(null);
    setLastUpdateSummary(null);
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
          : "Your answers were applied to the Project Brief.";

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

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const payloadAnswers = openQuestions
      .map((q) => ({
        questionId: q.id,
        answer: (draftAnswers[q.id] ?? "").trim(),
      }))
      .filter((entry) => entry.answer.length > 0);
    await submitAnswers(payloadAnswers);
  };

  if (project.clarificationQuestions.length === 0) {
    return (
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-[#111111] pb-2">
          <h2 className="text-[24px] font-semibold leading-[30px] tracking-[-0.015em] text-[#111111]">
            Open Questions
          </h2>
          <span className="bg-[#ECECE9] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#111111]">
            0 Open
          </span>
        </div>
        <div className="border border-[#D1D1CD] bg-white p-6 text-[14px] leading-[21px] text-[#525252]">
          {project.briefAnalysis
            ? "No open clarifying questions — every requirement is confirmed."
            : "Once your specialist audits your request, any missing decisions, vague terms, or conflicts will appear right here for you to confirm."}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111111] pb-2.5">
        <h2 className="text-[24px] font-semibold leading-[30px] tracking-[-0.015em] text-[#111111]">
          Open Questions
        </h2>
        {openQuestions.length > 0 ? (
          <span className="bg-[#C83223] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-white">
            {openQuestions.length} awaiting your reply
          </span>
        ) : (
          <span className="bg-[#15803D] px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-white">
            All Confirmed
          </span>
        )}
      </div>

      {lastUpdateSummary && (
        <div className="flex items-start gap-2.5 border border-[#15803D] bg-white p-4 text-[13px] text-[#111111]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
          <div>
            <p className="font-semibold text-[#15803D]">
              Brief &amp; Checklist Updated
            </p>
            <p className="mt-0.5 text-[#525252]">{lastUpdateSummary}</p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2.5 border border-[#B91C1C] bg-[#FDECE9] p-4 text-[13px] text-[#69120A]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {openQuestions.length > 0 && (
        <form onSubmit={handleSubmitAll} className="flex flex-col gap-4">
          {openQuestions.map((q, idx) => {
            const val = draftAnswers[q.id] ?? "";
            return (
              <article
                key={q.id}
                className="flex flex-col gap-3 border border-[#D1D1CD] bg-white p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                    Q{idx + 1}
                    {q.targetBriefField ? ` · ${q.targetBriefField}` : ""}
                  </span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                    {PRIORITY_LABEL[q.priority]}
                  </span>
                </div>

                <div>
                  <h3 className="text-[15px] font-semibold leading-5 text-[#111111]">
                    {q.question}
                  </h3>
                  <p className="mt-1 text-[13px] text-[#525252]">{q.reason}</p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    id={`qa-${q.id}`}
                    type="text"
                    value={val}
                    onChange={(e) =>
                      setDraftAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Type your concrete answer here..."
                    className="flex-1 rounded-[2px] border border-[#D1D1CD] bg-white px-4 py-2.5 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isSubmitting || !val.trim()}
                    onClick={() =>
                      void submitAnswers([
                        { questionId: q.id, answer: val.trim() },
                      ])
                    }
                    className="rounded-[2px] border border-[#111111] bg-white px-4 py-2.5 text-[14px] font-semibold text-[#111111] transition-colors duration-100 hover:bg-[#ECECE9] disabled:cursor-not-allowed disabled:border-[#D1D1CD] disabled:text-[#737370]"
                  >
                    Save
                  </button>
                </div>
              </article>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D1D1CD] pt-4">
            <span className="font-mono text-[12px] text-[#525252] tabular-nums">
              {filledCount} / {openQuestions.length} filled
            </span>
            <button
              type="submit"
              disabled={isSubmitting || filledCount === 0}
              className="inline-flex items-center gap-2 rounded-[2px] bg-[#C83223] px-5 py-3 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#E2E2DE] disabled:text-[#737370]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Updating Brief...</span>
                </>
              ) : (
                <>
                  <span>Submit Answers &amp; Update Brief</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Answered Questions History */}
      {answeredQuestions.length > 0 && (
        <div className="mt-2 flex flex-col gap-3 border-t border-[#D1D1CD] pt-4">
          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#15803D]">
            Confirmed Answers ({answeredQuestions.length})
          </span>
          {answeredQuestions.map((q) => (
            <div
              key={q.id}
              className="border border-[#D1D1CD] bg-[#F4F4F2] p-4 text-[13px]"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#111111]">{q.question}</p>
                {q.answeredAt && (
                  <span className="shrink-0 font-mono text-[11px] text-[#525252]">
                    {formatRelativeTime(q.answeredAt)}
                  </span>
                )}
              </div>
              <p className="mt-2 border-l-2 border-[#15803D] pl-3 text-[#111111]">
                {q.answer}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
