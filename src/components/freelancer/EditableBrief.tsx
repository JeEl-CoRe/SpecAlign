"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import {
  DRAFT_BRIEF_FIELDS,
  TBC,
  type DraftBrief,
  type Project,
} from "@/lib/schema";
import {
  buildPrintableBriefHtml,
  formatBriefAsMarkdown,
  formatBriefAsPlainText,
} from "@/lib/formatters";
import { broadcastProjectSync } from "@/lib/client-sync";
import { cn } from "@/lib/utils";

interface EditableBriefProps {
  project: Project;
  onProjectUpdated: (project: Project) => void;
}

function isFieldTbc(brief: DraftBrief, key: keyof DraftBrief): boolean {
  const val = brief[key];
  if (Array.isArray(val)) {
    return val.length === 0 || val.every((item) => item.trim() === TBC);
  }
  return !val.trim() || val.trim() === TBC;
}

function slugifyFileName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "project-brief"
  );
}

export function EditableBrief({
  project,
  onProjectUpdated,
}: EditableBriefProps) {
  const analysis = project.briefAnalysis;
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<DraftBrief | null>(
    analysis?.draftBrief ?? null
  );
  const [coreFeaturesText, setCoreFeaturesText] = useState(
    analysis?.draftBrief.coreFeatures.join("\n") ?? TBC
  );
  const [isSaving, setIsSaving] = useState(false);
  const [copiedMode, setCopiedMode] = useState<"md" | "txt" | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  if (!analysis) return null;

  const activeBrief = isEditing && draft ? draft : analysis.draftBrief;
  const tbcCount = DRAFT_BRIEF_FIELDS.filter((f) =>
    isFieldTbc(activeBrief, f.key)
  ).length;
  const confirmedFieldCount = DRAFT_BRIEF_FIELDS.length - tbcCount;

  const startEditing = () => {
    setDraft({ ...analysis.draftBrief });
    setCoreFeaturesText(analysis.draftBrief.coreFeatures.join("\n"));
    setSaveMessage(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraft({ ...analysis.draftBrief });
    setCoreFeaturesText(analysis.draftBrief.coreFeatures.join("\n"));
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!draft) return;
    setIsSaving(true);
    setSaveMessage(null);

    const parsedFeatures = coreFeaturesText
      .split("\n")
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);

    const nextDraftBrief: DraftBrief = {
      ...draft,
      projectTitle: draft.projectTitle.trim() || project.projectName,
      summary: draft.summary.trim() || TBC,
      targetAudience: draft.targetAudience.trim() || TBC,
      pagesAndScope: draft.pagesAndScope.trim() || TBC,
      coreFeatures: parsedFeatures.length > 0 ? parsedFeatures : [TBC],
      designDirection: draft.designDirection.trim() || TBC,
      timeline: draft.timeline.trim() || TBC,
      budget: draft.budget.trim() || TBC,
      contentOwnership: draft.contentOwnership.trim() || TBC,
      definitionOfDone: draft.definitionOfDone.trim() || TBC,
    };

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: nextDraftBrief.projectTitle,
          briefAnalysis: {
            ...analysis,
            draftBrief: nextDraftBrief,
          },
          logEvent: {
            actor: "freelancer",
            summary: "Edited and saved the grounded Project Brief.",
          },
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Failed to save brief changes.");
      }

      const updated = payload.project as Project;
      broadcastProjectSync("project_updated", updated.id);
      onProjectUpdated(updated);
      setIsEditing(false);
      setSaveMessage("Brief saved and synced.");
    } catch (error) {
      setSaveMessage(
        error instanceof Error ? error.message : "Could not save brief."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async (mode: "md" | "txt") => {
    const content =
      mode === "md"
        ? formatBriefAsMarkdown(project)
        : formatBriefAsPlainText(project);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const handleDownload = (ext: "md" | "txt") => {
    const content =
      ext === "md"
        ? formatBriefAsMarkdown(project)
        : formatBriefAsPlainText(project);
    const blob = new Blob([content], {
      type: ext === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugifyFileName(activeBrief.projectTitle)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const html = buildPrintableBriefHtml(project);
    const popup = window.open("", "_blank", "width=900,height=800");
    if (!popup) return;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    setTimeout(() => {
      popup.print();
    }, 250);
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      {/* Header & Export Toolbar */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">
                One-Click Grounded Project Brief
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Built strictly from confirmed facts — unresolved or conflicted
              fields explicitly show{" "}
              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                {TBC}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              {confirmedFieldCount}/{DRAFT_BRIEF_FIELDS.length} grounded
            </span>
            {tbcCount > 0 && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                {tbcCount} {TBC}
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy("md")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedMode === "md" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" />
              )}
              {copiedMode === "md" ? "Copied MD" : "Copy Markdown"}
            </button>

            <button
              type="button"
              onClick={() => void handleCopy("txt")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedMode === "txt" ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" />
              )}
              {copiedMode === "txt" ? "Copied Text" : "Copy Text"}
            </button>

            <button
              type="button"
              onClick={() => handleDownload("md")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              .md
            </button>

            <button
              type="button"
              onClick={() => handleDownload("txt")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              .txt
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" />
              Print / PDF
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Brief
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Brief
              </button>
            )}
          </div>
        </div>

        {saveMessage && (
          <p className="text-xs font-medium text-emerald-700">{saveMessage}</p>
        )}
      </div>

      {/* Brief Fields */}
      <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
        {DRAFT_BRIEF_FIELDS.map((field) => {
          const tbc = isFieldTbc(activeBrief, field.key);
          const fullSpan =
            field.key === "summary" ||
            field.key === "pagesAndScope" ||
            field.key === "coreFeatures" ||
            field.key === "definitionOfDone";

          return (
            <div
              key={field.key}
              className={cn(
                "rounded-xl border p-3.5",
                fullSpan && "sm:col-span-2",
                tbc
                  ? "border-amber-200/80 bg-amber-50/30"
                  : "border-slate-200/80 bg-slate-50/40"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  {field.label}
                </label>
                {tbc ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                    {TBC}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Grounded
                  </span>
                )}
              </div>

              {isEditing && draft ? (
                field.key === "coreFeatures" ? (
                  <textarea
                    rows={4}
                    value={coreFeaturesText}
                    onChange={(e) => setCoreFeaturesText(e.target.value)}
                    placeholder={`One feature per line, or "${TBC}"`}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                ) : field.multiline ? (
                  <textarea
                    rows={2}
                    value={draft[field.key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [field.key]: e.target.value })
                    }
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                ) : (
                  <input
                    type="text"
                    value={draft[field.key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [field.key]: e.target.value })
                    }
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                )
              ) : field.key === "coreFeatures" ? (
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-800">
                  {activeBrief.coreFeatures.map((feat, idx) => (
                    <li key={`${field.key}-${idx}`} className="flex gap-2">
                      <span className="text-slate-400">•</span>
                      <span
                        className={cn(
                          feat === TBC && "font-medium text-amber-900"
                        )}
                      >
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p
                  className={cn(
                    "mt-2 whitespace-pre-wrap text-xs leading-relaxed",
                    tbc
                      ? "font-medium text-amber-900"
                      : "text-slate-800"
                  )}
                >
                  {activeBrief[field.key]}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
