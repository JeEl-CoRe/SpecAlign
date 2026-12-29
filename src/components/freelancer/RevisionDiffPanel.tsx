"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Layout,
  Loader2,
  MessageSquare,
  Palette,
  PlusCircle,
  Sparkles,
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
  text: {
    label: "Text & Copy",
    badge: "bg-indigo-100 text-indigo-800",
    icon: Type,
  },
  style: {
    label: "Style & Colors",
    badge: "bg-amber-100 text-amber-900",
    icon: Palette,
  },
  layout: {
    label: "Layout & Sections",
    badge: "bg-sky-100 text-sky-800",
    icon: Layout,
  },
  annotation: {
    label: "Pinned Notes",
    badge: "bg-rose-100 text-rose-800",
    icon: MessageSquare,
  },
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
      <section className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center">
        <p className="text-xs font-semibold text-slate-700">
          No client visual revisions submitted yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Once the client edits pages in the Client Portal Canvas and clicks
          &ldquo;Send Frontend Edits&rdquo;, exact Before → After diff cards
          will appear here automatically.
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
      setFeedbackMsg("All changes from this revision are already in your checklist.");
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
            summary: `Imported ${freshItems.length} Canvas visual revision task(s) into the Progress Checklist.`,
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || "Failed to update checklist.");

      const updated = payload.project as Project;
      broadcastProjectSync("project_updated", updated.id);
      onProjectUpdated(updated);
      setFeedbackMsg(
        `Added ${freshItems.length} change request(s) straight to your Progress Checklist!`
      );
    } catch (error) {
      setFeedbackMsg(
        error instanceof Error ? error.message : "Could not add changes to checklist."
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
        "Revisions marked as applied! Canvas baseline synced to latest approved version."
      );
    } catch (error) {
      setFeedbackMsg(
        error instanceof Error ? error.message : "Could not mark revisions applied."
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <section className="rounded-2xl border border-rose-200/90 bg-white p-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700">
              <Sparkles className="h-3.5 w-3.5" />
              Client Canvas Revisions
            </span>
            {activeRevision.appliedByFreelancer ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                Applied{" "}
                {activeRevision.appliedAt
                  ? formatRelativeTime(activeRevision.appliedAt)
                  : ""}
              </span>
            ) : (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                Action Required · {activeRevision.diffs.length} Change
                {activeRevision.diffs.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            {activeRevision.aiSummary}
          </p>
          {activeRevision.clientNote && (
            <p className="mt-2 rounded-lg border border-indigo-200/70 bg-indigo-50/50 px-3 py-1.5 text-xs text-indigo-950">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {isUpdating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlusCircle className="h-3.5 w-3.5 text-indigo-600" />
            )}
            Add Changes to Checklist
          </button>

          {!activeRevision.appliedByFreelancer && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => void handleMarkApplied()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Revisions Applied
            </button>
          )}
        </div>
      </div>

      {/* Revision History Switcher (if multiple submissions) */}
      {revisions.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500">
            Submissions:
          </span>
          {revisions.map((rev, idx) => (
            <button
              key={rev.id}
              type="button"
              onClick={() => setSelectedRevId(rev.id)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                rev.id === activeRevision.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              )}
            >
              #{revisions.length - idx} ({rev.diffs.length} diffs ·{" "}
              {formatRelativeTime(rev.submittedAt)})
            </button>
          ))}
        </div>
      )}

      {feedbackMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900">
          <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Category Filters */}
      <div className="mt-4 flex flex-wrap gap-1.5">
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
              "rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
              filter === tab.id
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Categorized Before -> After Visual Diff Cards */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {filteredDiffs.map((diff) => {
          const bucket = mapFilterBucket(diff.category);
          const meta = BUCKET_META[bucket];
          const Icon = meta.icon;
          const showSwatches =
            diff.category === "style" &&
            isHexColor(diff.before) &&
            isHexColor(diff.after);

          return (
            <div
              key={diff.id}
              className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold",
                      meta.badge
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    {meta.label}
                  </span>
                  <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    {diff.pageTitle}
                  </span>
                </div>
                <span className="text-[10px] font-medium text-slate-500">
                  {diff.sectionLabel}
                </span>
              </div>

              <p className="mt-2 text-xs font-bold text-slate-900">
                {diff.label}
              </p>

              <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
                <div className="rounded-lg border border-rose-200/80 bg-rose-50/60 p-2">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-rose-700">
                    Before
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5 break-words text-rose-950">
                    {showSwatches && (
                      <span
                        className="inline-block h-3.5 w-3.5 shrink-0 rounded border border-slate-300"
                        style={{ backgroundColor: diff.before }}
                      />
                    )}
                    <span className="font-medium">{diff.before}</span>
                  </div>
                </div>

                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />

                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 p-2">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                    After
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5 break-words text-emerald-950">
                    {showSwatches && (
                      <span
                        className="inline-block h-3.5 w-3.5 shrink-0 rounded border border-slate-300"
                        style={{ backgroundColor: diff.after }}
                      />
                    )}
                    <span className="font-semibold">{diff.after}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
