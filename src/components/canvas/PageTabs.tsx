"use client";

import {
  Eye,
  Globe,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  Undo2,
} from "lucide-react";
import type { CanvasPage } from "@/lib/schema";
import { cn } from "@/lib/utils";

interface PageTabsProps {
  pages: CanvasPage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  sourceUrl: string;
  readOnly?: boolean;
  mode: "edit" | "preview";
  onModeChange: (mode: "edit" | "preview") => void;
  canUndo: boolean;
  onUndo: () => void;
  onReset: () => void;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  annotationCountByPage: Record<string, number>;
  rightSlot?: React.ReactNode;
}

export function PageTabs({
  pages,
  activePageId,
  onSelectPage,
  sourceUrl,
  readOnly = false,
  mode,
  onModeChange,
  canUndo,
  onUndo,
  onReset,
  hasUnsavedChanges,
  isSaving,
  onSave,
  annotationCountByPage,
  rightSlot,
}: PageTabsProps) {
  return (
    <div className="border-b border-slate-200 bg-slate-900 text-white">
      {/* Top Browser Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
          </div>
          <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300">
            <Globe className="h-3 w-3 shrink-0 text-slate-400" />
            <span className="max-w-[260px] truncate font-mono sm:max-w-[360px]">
              {sourceUrl}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              {/* Edit vs Preview Mode Toggle */}
              <div className="inline-flex items-center rounded-lg bg-slate-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onModeChange("edit")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors",
                    mode === "edit"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-300 hover:text-white"
                  )}
                >
                  <Pencil className="h-3 w-3" />
                  Edit Mode
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("preview")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition-colors",
                    mode === "preview"
                      ? "bg-emerald-600 text-white"
                      : "text-slate-300 hover:text-white"
                  )}
                >
                  <Eye className="h-3 w-3" />
                  Clean Preview
                </button>
              </div>

              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo last visual edit"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Reset all pages back to original prototype"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-700"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>

              <button
                type="button"
                onClick={onSave}
                disabled={isSaving || !hasUnsavedChanges}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors",
                  hasUnsavedChanges
                    ? "bg-indigo-500 text-white hover:bg-indigo-400"
                    : "bg-slate-800 text-slate-400"
                )}
              >
                {isSaving ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Save className="h-3 w-3" />
                )}
                {isSaving
                  ? "Saving..."
                  : hasUnsavedChanges
                    ? "Save Draft"
                    : "Saved"}
              </button>
            </>
          )}

          {rightSlot}
        </div>
      </div>

      {/* Page Switcher Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-800 bg-slate-950/60 px-3 pt-2">
        {pages.map((page) => {
          const isActive = page.id === activePageId;
          const noteCount = annotationCountByPage[page.id] ?? 0;
          return (
            <button
              key={page.id}
              type="button"
              onClick={() => onSelectPage(page.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-t-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                isActive
                  ? "bg-white text-slate-900"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
              )}
            >
              <span>{page.title}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  isActive
                    ? "bg-slate-100 text-slate-600"
                    : "bg-slate-800 text-slate-400"
                )}
              >
                {page.sections.filter((s) => s.visible).length}
              </span>
              {noteCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {noteCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
