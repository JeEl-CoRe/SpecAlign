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
    label: "Audit",
    className: "bg-[#ECECE9] text-[#525252]",
  },
  qa_update: {
    label: "From Client Q&A",
    className: "bg-[#111111] text-white",
  },
  canvas_revision: {
    label: "Canvas Diff",
    className: "bg-[#C83223] text-white",
  },
  manual: {
    label: "Custom",
    className: "bg-[#F4F4F2] text-[#111111]",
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
    <section className="border border-[#D1D1CD] bg-white p-6">
      {/* Header + Progress Meter */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#111111] pb-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-[20px] font-semibold text-[#111111]">
              Deliverables Checklist
            </h3>
            <span className="bg-[#ECECE9] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#111111]">
              {stats.percent}% Complete
            </span>
            {isSaving && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#525252]">
                <Loader2 className="h-3 w-3 animate-spin" />
                Syncing...
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] text-[#525252]">
            Tick items as you build — syncs live to the Client Portal.
          </p>

          <div className="mt-3 max-w-xl">
            <div className="h-1.5 w-full bg-[#E2E2DE]">
              <div
                className="h-full bg-[#C83223] transition-all duration-150"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#525252] tabular-nums">
              <span>
                <strong className="text-[#111111]">{stats.completed}</strong> /{" "}
                <strong className="text-[#111111]">{stats.total}</strong>{" "}
                completed
              </span>
              <span>·</span>
              <span className="text-[#15803D]">{stats.confirmed} confirmed</span>
              {stats.fromQa > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#111111]">
                    <Sparkles className="h-3 w-3 text-[#C83223]" />
                    {stats.fromQa} from Client Q&amp;A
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
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Project Completed
              </button>
            )}

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-100 hover:bg-[#C83223]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 border border-[#B91C1C] bg-[#FDECE9] px-3.5 py-2.5 text-xs text-[#69120A]">
          {errorMsg}
        </div>
      )}

      {/* Add Custom Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomTask}
          className="mt-4 space-y-3 border border-[#111111] bg-[#F4F4F2] p-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-mono text-xs font-medium uppercase tracking-[0.05em] text-[#111111]">
              Add Custom Deliverable / Task
            </h4>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 text-[#525252] hover:text-[#111111]"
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
              className="rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:outline-none"
            />
            <select
              value={newStatus}
              onChange={(e) =>
                setNewStatus(
                  e.target.value as ChecklistItem["verificationStatus"]
                )
              }
              className="rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-2 text-[13px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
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
            className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-2 text-[13px] text-[#111111] focus:border-[#111111] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#525252] hover:border-[#111111]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !newTitle.trim()}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#C83223] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#111111] disabled:opacity-50"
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
      )}

      {/* Checklist Rows */}
      <div className="mt-4 space-y-2">
        {project.checklist.length === 0 ? (
          <div className="border border-dashed border-[#D1D1CD] bg-[#F4F4F2] p-8 text-center">
            <p className="text-[14px] font-semibold text-[#111111]">
              No deliverables in this checklist yet
            </p>
            <p className="mt-1 text-[13px] text-[#525252]">
              Run Brief Audit to extract deliverables automatically, or click
              &ldquo;Add Task&rdquo; above.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="border border-dashed border-[#D1D1CD] bg-[#F4F4F2] p-6 text-center text-[13px] text-[#525252]">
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
                  "border p-4 transition-colors duration-100",
                  item.completed
                    ? "border-[#D1D1CD] bg-[#F4F4F2]"
                    : "border-[#D1D1CD] bg-white hover:border-[#111111]"
                )}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editOutput}
                      onChange={(e) => setEditOutput(e.target.value)}
                      placeholder="Expected output..."
                      className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-1.5 text-[13px] text-[#525252] focus:border-[#111111] focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-[2px] border border-[#D1D1CD] px-2.5 py-1 text-xs font-semibold text-[#525252]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item)}
                        className="inline-flex items-center gap-1 rounded-[2px] bg-[#C83223] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#111111]"
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    {/* Swiss Square Checkbox */}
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
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border transition-colors duration-100",
                        item.completed
                          ? "border-[#C83223] bg-[#C83223] text-white"
                          : "border-[#111111] bg-white text-transparent hover:bg-[#ECECE9]"
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-[14px] font-semibold leading-snug",
                            item.completed
                              ? "text-[#737370] line-through"
                              : "text-[#111111]"
                          )}
                        >
                          {item.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase",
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
                              "px-2 py-0.5 font-mono text-[10px] font-medium uppercase transition-colors",
                              item.verificationStatus === "confirmed"
                                ? "bg-[#15803D]/10 text-[#15803D]"
                                : "bg-[#FDECE9] text-[#69120A]"
                            )}
                          >
                            {item.verificationStatus === "confirmed"
                              ? "Confirmed"
                              : "To be confirmed"}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="p-1 text-[#525252] hover:text-[#111111]"
                            aria-label={`Edit "${item.title}"`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-1 text-[#525252] hover:text-[#B91C1C]"
                            aria-label={`Delete "${item.title}"`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-1 text-[13px] text-[#525252]">
                        <strong className="font-medium text-[#111111]">
                          Expected Output:
                        </strong>{" "}
                        {item.expectedOutput}
                      </p>

                      {item.sourceQuote && (
                        <p className="mt-1.5 inline-flex items-start gap-1 text-[12px] italic text-[#525252]">
                          <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#737370]" />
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
