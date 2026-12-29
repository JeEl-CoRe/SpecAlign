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
    <div className="border-b border-[#111111] bg-[#111111] text-white">
      {/* Top Swiss Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="h-2.5 w-2.5 shrink-0 bg-[#C83223]" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-1.5 bg-[#21211F] px-2.5 py-1 text-[11px] text-[#E2E2DE]">
            <Globe className="h-3 w-3 shrink-0 text-[#8C8C87]" />
            <span className="max-w-[260px] truncate font-mono sm:max-w-[360px]">
              {sourceUrl}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <div className="inline-flex items-center border border-[#333330] bg-[#191918] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onModeChange("edit")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1 font-semibold transition-colors duration-100",
                    mode === "edit"
                      ? "bg-[#C83223] text-white"
                      : "text-[#A8A8A3] hover:text-white"
                  )}
                >
                  <Pencil className="h-3 w-3" />
                  Edit Mode
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange("preview")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[2px] px-2.5 py-1 font-semibold transition-colors duration-100",
                    mode === "preview"
                      ? "bg-white text-[#111111]"
                      : "text-[#A8A8A3] hover:text-white"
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
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#333330] bg-[#191918] px-2.5 py-1 text-[11px] font-medium text-[#F4F4F2] transition-colors duration-100 hover:border-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Undo2 className="h-3 w-3" />
                Undo
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Reset all pages back to original prototype"
                className="inline-flex items-center gap-1 rounded-[2px] border border-[#333330] bg-[#191918] px-2.5 py-1 text-[11px] font-medium text-[#F4F4F2] transition-colors duration-100 hover:border-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>

              <button
                type="button"
                onClick={onSave}
                disabled={isSaving || !hasUnsavedChanges}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1 text-[11px] font-semibold transition-colors duration-100",
                  hasUnsavedChanges
                    ? "bg-white text-[#111111] hover:bg-[#ECECE9]"
                    : "border border-[#333330] bg-[#191918] text-[#8C8C87]"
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

      {/* Extracted Page Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#292927] bg-[#191918] px-3 pt-2">
        {pages.map((page) => {
          const isActive = page.id === activePageId;
          const noteCount = annotationCountByPage[page.id] ?? 0;
          return (
            <button
              key={page.id}
              type="button"
              onClick={() => onSelectPage(page.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 px-3.5 py-2 text-xs font-semibold transition-colors duration-100",
                isActive
                  ? "bg-white text-[#111111]"
                  : "text-[#A8A8A3] hover:bg-[#292927] hover:text-white"
              )}
            >
              <span>{page.title}</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                  isActive
                    ? "bg-[#ECECE9] text-[#111111]"
                    : "bg-[#292927] text-[#A8A8A3]"
                )}
              >
                {page.sections.filter((s) => s.visible).length}
              </span>
              {noteCount > 0 && (
                <span className="bg-[#C83223] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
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
