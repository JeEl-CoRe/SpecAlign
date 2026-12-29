"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Quote,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ChecklistItem, Project, ProjectStatus } from "@/lib/schema";
import { broadcastProjectSync } from "@/lib/client-sync";
import { cn, generateId } from "@/lib/utils";

interface ProgressChecklistProps {
  project: Project;
  onProjectUpdated: (project: Project) => void;
}

type ChecklistFilter = "all" | "remaining" | "completed" | "qa_update";

const ORIGIN_BADGE: Record<
  ChecklistItem["origin"],
  { label: string; className: string }
> = {
  initial: {
    label: "Agent 1 Audit",
    className: "bg-slate-100 text-slate-700",
  },
  qa_update: {
    label: "From Client Q&A",
    className: "bg-indigo-100 text-indigo-800",
  },
  canvas_revision: {
    label: "Canvas Revision",
    className: "bg-rose-100 text-rose-800",
  },
  manual: {
    label: "Custom Task",
    className: "bg-emerald-100 text-emerald-800",
  },
};

export function ProgressChecklist({
  project,
  onProjectUpdated,
}: ProgressChecklistProps) {
  const [filter, setFilter] = useState<ChecklistFilter>("all");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add custom task form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newOutput, setNewOutput] = useState("");
  const [newStatus, setNewStatus] =
    useState<ChecklistItem["verificationStatus"]>("confirmed");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editOutput, setEditOutput] = useState("");

  const stats = useMemo(() => {
    const total = project.checklist.length;
    const completed = project.checklist.filter((i) => i.completed).length;
    const confirmed = project.checklist.filter(
      (i) => i.verificationStatus === "confirmed"
    ).length;
    const fromQa = project.checklist.filter(
      (i) => i.origin === "qa_update"
    ).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, confirmed, fromQa, percent };
  }, [project.checklist]);

  const filteredItems = useMemo(() => {
    return project.checklist.filter((item) => {
      if (filter === "remaining") return !item.completed;
      if (filter === "completed") return item.completed;
      if (filter === "qa_update") return item.origin === "qa_update";
      return true;
    });
  }, [project.checklist, filter]);

  const persistChecklist = async (
    nextChecklist: ChecklistItem[],
    logSummary?: string,
    overrideStatus?: ProjectStatus
  ) => {
    setIsSaving(true);
    setErrorMsg(null);

    const anyCompleted = nextChecklist.some((i) => i.completed);
    let nextStatus: ProjectStatus | undefined = overrideStatus;
    if (
      !nextStatus &&
      anyCompleted &&
      (project.status === "submitted" ||
        project.status === "brief_ready" ||
        project.status === "awaiting_client_answers")
    ) {
      nextStatus = "in_progress";
    }

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checklist: nextChecklist,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(logSummary
            ? { logEvent: { actor: "freelancer", summary: logSummary } }
            : {}),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Failed to save checklist.");
      }

      const updated = payload.project as Project;
      broadcastProjectSync("project_updated", updated.id);
      onProjectUpdated(updated);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : "Could not update checklist."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleCompleted = (item: ChecklistItem) => {
    const nextCompleted = !item.completed;
    const nextList = project.checklist.map((i) =>
      i.id === item.id ? { ...i, completed: nextCompleted } : i
    );
    const doneCount = nextList.filter((i) => i.completed).length;
    const pct =
      nextList.length === 0
        ? 0
        : Math.round((doneCount / nextList.length) * 100);
    void persistChecklist(
      nextList,
      `${nextCompleted ? "Completed" : "Reopened"} deliverable "${item.title}" (${pct}% complete).`
    );
  };

  const handleToggleVerification = (item: ChecklistItem) => {
    const nextStatus: ChecklistItem["verificationStatus"] =
      item.verificationStatus === "confirmed" ? "to_be_confirmed" : "confirmed";
    const nextList = project.checklist.map((i) =>
      i.id === item.id ? { ...i, verificationStatus: nextStatus } : i
    );
    void persistChecklist(
      nextList,
      `Marked "${item.title}" as ${nextStatus === "confirmed" ? "Confirmed" : "To be confirmed"}.`
    );
  };

  const handleDelete = (item: ChecklistItem) => {
    const nextList = project.checklist.filter((i) => i.id !== item.id);
    void persistChecklist(nextList, `Removed checklist task "${item.title}".`);
  };

  const startEdit = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditOutput(item.expectedOutput);
  };

  const saveEdit = (item: ChecklistItem) => {
    const cleanTitle = editTitle.trim();
    const cleanOutput = editOutput.trim();
    if (!cleanTitle) return;
    const nextList = project.checklist.map((i) =>
      i.id === item.id
        ? {
            ...i,
            title: cleanTitle,
            expectedOutput: cleanOutput || i.expectedOutput,
          }
        : i
    );
    setEditingId(null);
    void persistChecklist(nextList, `Updated checklist deliverable "${cleanTitle}".`);
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    const created: ChecklistItem = {
      id: generateId("chk"),
      title: cleanTitle,
      expectedOutput:
        newOutput.trim() || "Built, verified, and ready for client review.",
      verificationStatus: newStatus,
      completed: false,
      origin: "manual",
    };
    const nextList = [...project.checklist, created];
    setNewTitle("");
    setNewOutput("");
    setNewStatus("confirmed");
    setShowAddForm(false);
    void persistChecklist(nextList, `Added custom task "${cleanTitle}".`);
  };

  const handleMarkProjectComplete = () => {
    void persistChecklist(
      project.checklist,
      "Marked project as Completed (100% of deliverables ticked).",
      "completed"
    );
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      {/* Header + Progress Meter */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-bold text-slate-900">
              Deliverables &amp; Progress Checklist
            </h3>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
              {stats.percent}% Complete
            </span>
            {isSaving && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Loader2 className="h-3 w-3 animate-spin" />
                Syncing...
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tick deliverables as you build — live completion percentage syncs
            automatically to the Client Portal.
          </p>

          {/* Progress Bar */}
          <div className="mt-3 max-w-xl">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span>
                <strong className="text-slate-800">{stats.completed}</strong> of{" "}
                <strong className="text-slate-800">{stats.total}</strong>{" "}
                completed
              </span>
              <span>·</span>
              <span>
                <strong className="text-emerald-700">{stats.confirmed}</strong>{" "}
                confirmed
              </span>
              {stats.fromQa > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                    <Sparkles className="h-3 w-3" />
                    {stats.fromQa} added from Client Q&amp;A
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.total > 0 &&
            stats.percent === 100 &&
            project.status !== "completed" && (
              <button
                type="button"
                onClick={handleMarkProjectComplete}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Project Completed
              </button>
            )}

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Add Custom Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomTask}
          className="mt-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900">
              Add Custom Deliverable / Task
            </h4>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Task title (e.g., Build responsive menu section)"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <select
              value={newStatus}
              onChange={(e) =>
                setNewStatus(
                  e.target.value as ChecklistItem["verificationStatus"]
                )
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="confirmed">Status: Confirmed</option>
              <option value="to_be_confirmed">Status: To be confirmed</option>
            </select>
          </div>
          <input
            type="text"
            value={newOutput}
            onChange={(e) => setNewOutput(e.target.value)}
            placeholder="Expected output / acceptance criteria..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !newTitle.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Task
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      {project.checklist.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${stats.total})` },
              {
                id: "remaining",
                label: `Remaining (${stats.total - stats.completed})`,
              },
              { id: "completed", label: `Completed (${stats.completed})` },
              ...(stats.fromQa > 0
                ? [
                    {
                      id: "qa_update" as const,
                      label: `From Client Q&A (${stats.fromQa})`,
                    },
                  ]
                : []),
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
      )}

      {/* Checklist Rows */}
      <div className="mt-4 space-y-2.5">
        {project.checklist.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
            <p className="text-xs font-semibold text-slate-700">
              No deliverables in this checklist yet
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Run Agent 1 Brief Audit to extract deliverables automatically, or
              click &ldquo;Add Task&rdquo; above.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
            No tasks match this filter.
          </div>
        ) : (
          filteredItems.map((item) => {
            const origin = ORIGIN_BADGE[item.origin];
            const isEditing = editingId === item.id;

            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-xl border p-3.5 transition-all",
                  item.completed
                    ? "border-emerald-200/80 bg-emerald-50/35"
                    : "border-slate-200/90 bg-white hover:border-slate-300"
                )}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editOutput}
                      onChange={(e) => setEditOutput(e.target.value)}
                      placeholder="Expected output..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    {/* Interactive Checkbox */}
                    <button
                      type="button"
                      onClick={() => handleToggleCompleted(item)}
                      disabled={isSaving}
                      aria-label={
                        item.completed
                          ? `Mark "${item.title}" incomplete`
                          : `Mark "${item.title}" complete`
                      }
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        item.completed
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-xs font-bold leading-snug sm:text-[13px]",
                            item.completed
                              ? "text-slate-500 line-through"
                              : "text-slate-900"
                          )}
                        >
                          {item.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                              origin.className
                            )}
                          >
                            {origin.label}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleToggleVerification(item)}
                            title="Click to toggle Confirmed vs To be confirmed"
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors",
                              item.verificationStatus === "confirmed"
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200/80"
                                : "bg-amber-100 text-amber-900 hover:bg-amber-200/80"
                            )}
                          >
                            {item.verificationStatus === "confirmed"
                              ? "Confirmed"
                              : "To be confirmed"}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label={`Edit "${item.title}"`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Delete "${item.title}"`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-1 text-xs text-slate-600">
                        <strong className="font-medium text-slate-700">
                          Expected Output:
                        </strong>{" "}
                        {item.expectedOutput}
                      </p>

                      {item.sourceQuote && (
                        <p className="mt-1.5 inline-flex items-start gap-1 text-[11px] italic text-slate-500">
                          <Quote className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                          <span>&ldquo;{item.sourceQuote}&rdquo;</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
