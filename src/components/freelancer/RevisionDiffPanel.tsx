"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  Layout,
  Loader2,
  MessageSquare,
  Palette,
  PlusCircle,
  Type,
} from "lucide-react";
import type {
  CanvasDiffItem,
  CanvasRevisionSubmission,
  Project,
  PrototypeCanvas,
} from "@/lib/schema";
import { diffsToChecklistItems } from "@/lib/canvas/diff";
import { broadcastProjectSync } from "@/lib/client-sync";
import { cn, formatRelativeTime } from "@/lib/utils";

interface RevisionDiffPanelProps {
  project: Project;
  canvas: PrototypeCanvas;
  onProjectUpdated: (project: Project) => void;
}

type DiffCategoryFilter = "all" | "text" | "style" | "layout" | "annotation";

function mapFilterBucket(
  category: CanvasDiffItem["category"]
): Exclude<DiffCategoryFilter, "all"> {
  if (category === "text") return "text";
  if (category === "style") return "style";
  if (category === "annotation") return "annotation";
  return "layout";
}

function isHexColor(val: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

const BUCKET_META = {
  text: { label: "Text & Copy", icon: Type },
  style: { label: "Style & Colors", icon: Palette },
  layout: { label: "Layout & Sections", icon: Layout },
  annotation: { label: "Pinned Notes", icon: MessageSquare },
} as const;

export function RevisionDiffPanel({
  project,
  canvas,
  onProjectUpdated,
}: RevisionDiffPanelProps) {
  const revisions = canvas.submittedRevisions;
  const [selectedRevId, setSelectedRevId] = useState<string>(
    revisions[0]?.id ?? ""
  );
  const [filter, setFilter] = useState<DiffCategoryFilter>("all");
  const [isUpdating, setIsUpdating] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeRevision: CanvasRevisionSubmission | null =
    revisions.find((r) => r.id === selectedRevId) ?? revisions[0] ?? null;

  const bucketCounts = useMemo(() => {
    const diffs = activeRevision?.diffs ?? [];
    return {
      all: diffs.length,
      text: diffs.filter((d) => mapFilterBucket(d.category) === "text").length,
      style: diffs.filter((d) => mapFilterBucket(d.category) === "style").length,
      layout: diffs.filter((d) => mapFilterBucket(d.category) === "layout")
        .length,
      annotation: diffs.filter(
        (d) => mapFilterBucket(d.category) === "annotation"
      ).length,
    };
  }, [activeRevision]);

  const filteredDiffs = useMemo(() => {
    const diffs = activeRevision?.diffs ?? [];
    if (filter === "all") return diffs;
    return diffs.filter((d) => mapFilterBucket(d.category) === filter);
  }, [activeRevision, filter]);

  if (!activeRevision) {
    return (
      <section className="border border-dashed border-[#D1D1CD] bg-white p-6 text-center">
        <p className="text-[14px] font-semibold text-[#111111]">
          No client visual revisions submitted yet
        </p>
        <p className="mt-1 text-[13px] text-[#525252]">
          Once the client edits pages in the Client Portal Canvas and clicks
          &ldquo;Send Frontend Edits&rdquo;, Before → After diff cards will
          appear here automatically.
        </p>
      </section>
    );
  }

  const handleAddChangesToChecklist = async () => {
    setIsUpdating(true);
    setFeedbackMsg(null);

    const candidateItems = diffsToChecklistItems(
      activeRevision.diffs,
      activeRevision.id
    );
    const existingTitles = new Set(
      project.checklist.map((i) => i.title.toLowerCase())
    );
    const freshItems = candidateItems.filter(
      (i) => !existingTitles.has(i.title.toLowerCase())
    );

    if (freshItems.length === 0) {
      setIsUpdating(false);
      setFeedbackMsg(
        "All changes from this revision are already in your checklist."
      );
      return;
    }

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checklist: [...project.checklist, ...freshItems],
          logEvent: {
            actor: "freelancer",
            summary: `Imported ${freshItems.length} Canvas visual revision task(s) into the Deliverables Checklist.`,
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok)
        throw new Error(payload?.error || "Failed to update checklist.");

      const updated = payload.project as Project;
      broadcastProjectSync("project_updated", updated.id);
      onProjectUpdated(updated);
      setFeedbackMsg(
        `Added ${freshItems.length} change request(s) to your Deliverables Checklist.`
      );
    } catch (error) {
      setFeedbackMsg(
        error instanceof Error
          ? error.message
          : "Could not add changes to checklist."
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMarkApplied = async () => {
    setIsUpdating(true);
    setFeedbackMsg(null);
    const now = new Date().toISOString();

    const nextCanvas: PrototypeCanvas = {
      ...canvas,
      originalPages: structuredClone(canvas.currentPages),
      annotations: canvas.annotations.map((a) => ({ ...a, resolved: true })),
      submittedRevisions: canvas.submittedRevisions.map((r) =>
        r.id === activeRevision.id
          ? { ...r, appliedByFreelancer: true, appliedAt: now }
          : r
      ),
    };

    const allChecklistDone =
      project.checklist.length > 0 &&
      project.checklist.every((i) => i.completed);

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: allChecklistDone ? "completed" : "in_progress",
          prototypeCanvas: nextCanvas,
          logEvent: {
            actor: "freelancer",
            summary: `Marked client Canvas revision (${activeRevision.diffs.length} change(s)) as applied to main site.`,
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || "Failed to mark applied.");

      const updated = payload.project as Project;
      broadcastProjectSync("canvas_updated", updated.id);
      onProjectUpdated(updated);
      setFeedbackMsg(
        "Revisions marked as applied. Canvas baseline updated."
      );
    } catch (error) {
      setFeedbackMsg(
        error instanceof Error
          ? error.message
          : "Could not mark revisions applied."
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <section className="flex flex-col gap-5 border-2 border-[#111111] bg-white p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D1D1CD] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
              Client Visual Diffs
            </span>
            {activeRevision.appliedByFreelancer ? (
              <span className="bg-[#15803D] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                Applied{" "}
                {activeRevision.appliedAt
                  ? formatRelativeTime(activeRevision.appliedAt)
                  : ""}
              </span>
            ) : (
              <span className="bg-[#C83223] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                {activeRevision.diffs.length} Change
                {activeRevision.diffs.length === 1 ? "" : "s"} Requested
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-[21px] text-[#111111]">
            {activeRevision.aiSummary}
          </p>
          {activeRevision.clientNote && (
            <p className="mt-2 border-l-2 border-[#111111] bg-[#F4F4F2] px-3 py-2 text-[13px] text-[#111111]">
              <strong className="font-semibold">Client Note:</strong> &ldquo;
              {activeRevision.clientNote}&rdquo;
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => void handleAddChangesToChecklist()}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#111111] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] transition-colors duration-100 hover:bg-[#ECECE9] disabled:opacity-50"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlusCircle className="h-3.5 w-3.5" />
            )}
            Add Changes to Checklist
          </button>

          {!activeRevision.appliedByFreelancer && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => void handleMarkApplied()}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#C83223] px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Revisions Applied
            </button>
          )}
        </div>
      </div>

      {/* Submission Switcher */}
      {revisions.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] uppercase text-[#525252]">
            Submissions:
          </span>
          {revisions.map((rev, idx) => (
            <button
              key={rev.id}
              type="button"
              onClick={() => setSelectedRevId(rev.id)}
              className={cn(
                "rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-medium",
                rev.id === activeRevision.id
                  ? "bg-[#111111] text-white"
                  : "border border-[#D1D1CD] bg-[#F4F4F2] text-[#525252] hover:border-[#111111]"
              )}
            >
              #{revisions.length - idx} ({rev.diffs.length} diffs ·{" "}
              {formatRelativeTime(rev.submittedAt)})
            </button>
          ))}
        </div>
      )}

      {feedbackMsg && (
        <div className="flex items-center gap-2 border border-[#15803D] bg-[#15803D]/5 px-3.5 py-2 text-xs font-semibold text-[#15803D]">
          <CheckSquare className="h-3.5 w-3.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Category Filters */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "all", label: `All (${bucketCounts.all})` },
            { id: "text", label: `Text (${bucketCounts.text})` },
            { id: "style", label: `Style & Color (${bucketCounts.style})` },
            { id: "layout", label: `Layout & Sections (${bucketCounts.layout})` },
            {
              id: "annotation",
              label: `Pinned Notes (${bucketCounts.annotation})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              "rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-100",
              filter === tab.id
                ? "bg-[#111111] text-white"
                : "border border-[#D1D1CD] bg-[#F4F4F2] text-[#525252] hover:border-[#111111] hover:text-[#111111]"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Stitch-Style Before (#F4F4F2) vs Client Edit After (#FDECE9) Diff Cards */}
      <div className="flex flex-col gap-4">
        {filteredDiffs.map((diff) => {
          const bucket = mapFilterBucket(diff.category);
          const meta = BUCKET_META[bucket];
          const Icon = meta.icon;
          const showSwatches =
            diff.category === "style" &&
            isHexColor(diff.before) &&
            isHexColor(diff.after);

          return (
            <article
              key={diff.id}
              className="flex flex-col gap-3 border border-[#D1D1CD] bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D1D1CD] pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                    {diff.pageTitle} · {diff.sectionLabel} · {diff.label}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 bg-[#ECECE9] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#525252]">
                  <Icon className="h-3 w-3" />
                  {meta.label}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1 bg-[#F4F4F2] p-4">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                    Before
                  </span>
                  <div className="flex items-center gap-2 break-words text-[14px] leading-[21px] text-[#525252]">
                    {showSwatches && (
                      <span
                        className="inline-block h-4 w-4 shrink-0 border border-[#111111]"
                        style={{ backgroundColor: diff.before }}
                      />
                    )}
                    <span>{diff.before}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1 bg-[#FDECE9] p-4">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                    Client Edit (After)
                  </span>
                  <div className="flex items-center gap-2 break-words text-[14px] font-medium leading-[21px] text-[#69120A]">
                    {showSwatches && (
                      <span
                        className="inline-block h-4 w-4 shrink-0 border border-[#69120A]"
                        style={{ backgroundColor: diff.after }}
                      />
                    )}
                    <span>{diff.after}</span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
