"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  X,
} from "lucide-react";
import type {
  CanvasAnnotation,
  CanvasPage,
  CanvasSection,
  CanvasSectionType,
  Project,
  PrototypeCanvas,
} from "@/lib/schema";
import { diffCanvasPages } from "@/lib/canvas/diff";
import { broadcastProjectSync } from "@/lib/client-sync";
import { PageTabs } from "@/components/canvas/PageTabs";
import { SectionRenderer } from "@/components/canvas/SectionRenderer";
import { VisualInspector } from "@/components/canvas/VisualInspector";
import { generateId } from "@/lib/utils";

interface InteractiveCanvasProps {
  project: Project;
  canvas: PrototypeCanvas;
  readOnly?: boolean;
  onProjectUpdated?: (project: Project) => void;
  toolbarRightSlot?: React.ReactNode;
}

interface CanvasSnapshot {
  pages: CanvasPage[];
  annotations: CanvasAnnotation[];
}

function createNewSection(
  type: CanvasSectionType,
  order: number,
  accentColor: string
): CanvasSection {
  const isDark = type === "cta";
  return {
    id: generateId("sec"),
    type,
    label: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Section`,
    visible: true,
    order,
    content: {
      eyebrow: type === "hero" ? "New Highlight" : null,
      heading:
        type === "hero"
          ? "Your Headline Goes Here"
          : type === "cta"
            ? "Ready to Get Started?"
            : type === "form"
              ? "Get in Touch"
              : type === "pricing"
                ? "Pricing & Packages"
                : "New Section Heading",
      subheading: "Click this section to customize copy, buttons, and colors.",
      body: null,
      ctaLabel:
        type === "hero" || type === "cta" || type === "form"
          ? "Take Action"
          : null,
      ctaHref: "#",
      secondaryCtaLabel: null,
      items:
        type === "features" || type === "pricing"
          ? [
              {
                id: generateId("item"),
                title: type === "pricing" ? "Starter Plan" : "Feature One",
                description: "Edit this description in the visual inspector.",
                badge: null,
                price: type === "pricing" ? "$49" : null,
                href: null,
              },
              {
                id: generateId("item"),
                title: type === "pricing" ? "Pro Plan" : "Feature Two",
                description: "Add or remove items anytime.",
                badge: type === "pricing" ? "Popular" : null,
                price: type === "pricing" ? "$99" : null,
                href: null,
              },
            ]
          : [],
    },
    style: {
      backgroundColor: isDark ? "#0f172a" : "#ffffff",
      textColor: isDark ? "#ffffff" : "#0f172a",
      accentColor,
      alignment: type === "hero" || type === "cta" ? "center" : "left",
      paddingY: "md",
    },
  };
}

export function InteractiveCanvas({
  project,
  canvas,
  readOnly = false,
  onProjectUpdated,
  toolbarRightSlot,
}: InteractiveCanvasProps) {
  const [pages, setPages] = useState<CanvasPage[]>(() =>
    structuredClone(canvas.currentPages)
  );
  const [annotations, setAnnotations] = useState<CanvasAnnotation[]>(() =>
    structuredClone(canvas.annotations)
  );
  const [history, setHistory] = useState<CanvasSnapshot[]>([]);
  const [activePageId, setActivePageId] = useState<string>(
    canvas.currentPages[0]?.id ?? ""
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    canvas.currentPages[0]?.sections[0]?.id ?? null
  );
  const [mode, setMode] = useState<"edit" | "preview">(
    readOnly ? "preview" : "edit"
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSendDrawer, setShowSendDrawer] = useState(false);
  const [clientNote, setClientNote] = useState("");
  const [isSendingRevision, setIsSendingRevision] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const liveDiffs = useMemo(
    () => diffCanvasPages(canvas.originalPages, pages, annotations),
    [canvas.originalPages, pages, annotations]
  );

  const activePage =
    pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;

  const selectedSection =
    activePage?.sections.find((s) => s.id === selectedSectionId) ??
    activePage?.sections[0] ??
    null;

  const annotationCountByPage = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of annotations) {
      counts[a.pageId] = (counts[a.pageId] ?? 0) + 1;
    }
    return counts;
  }, [annotations]);

  const annotationCountBySection = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of annotations) {
      if (a.pageId === activePage?.id) {
        counts[a.sectionId] = (counts[a.sectionId] ?? 0) + 1;
      }
    }
    return counts;
  }, [annotations, activePage]);

  const selectedSectionAnnotations = useMemo(() => {
    if (!activePage || !selectedSection) return [];
    return annotations.filter(
      (a) => a.pageId === activePage.id && a.sectionId === selectedSection.id
    );
  }, [annotations, activePage, selectedSection]);

  const pushHistory = () => {
    setHistory((prev) => [
      ...prev.slice(-24),
      { pages: structuredClone(pages), annotations: structuredClone(annotations) },
    ]);
    setHasUnsavedChanges(true);
    setStatusNote(null);
  };

  const mutateActivePage = (updater: (page: CanvasPage) => CanvasPage) => {
    if (!activePage) return;
    pushHistory();
    setPages((prev) =>
      prev.map((p) => (p.id === activePage.id ? updater(p) : p))
    );
  };

  const handleChangeSelectedSection = (
    updater: (sec: CanvasSection) => CanvasSection
  ) => {
    if (!selectedSection) return;
    mutateActivePage((page) => ({
      ...page,
      sections: page.sections.map((s) =>
        s.id === selectedSection.id ? updater(s) : s
      ),
    }));
  };

  const handleMoveSection = (index: number, delta: -1 | 1) => {
    mutateActivePage((page) => {
      const target = index + delta;
      if (target < 0 || target >= page.sections.length) return page;
      const copy = [...page.sections];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return {
        ...page,
        sections: copy.map((s, idx) => ({ ...s, order: idx })),
      };
    });
  };

  const handleDuplicateSection = (index: number) => {
    mutateActivePage((page) => {
      const source = page.sections[index];
      if (!source) return page;
      const copy: CanvasSection = {
        ...structuredClone(source),
        id: generateId("sec"),
        label: `${source.label} (Copy)`,
      };
      const next = [...page.sections];
      next.splice(index + 1, 0, copy);
      setSelectedSectionId(copy.id);
      return {
        ...page,
        sections: next.map((s, idx) => ({ ...s, order: idx })),
      };
    });
  };

  const handleToggleVisible = (sectionId: string) => {
    mutateActivePage((page) => ({
      ...page,
      sections: page.sections.map((s) =>
        s.id === sectionId ? { ...s, visible: !s.visible } : s
      ),
    }));
  };

  const handleDeleteSection = (sectionId: string) => {
    mutateActivePage((page) => {
      const next = page.sections
        .filter((s) => s.id !== sectionId)
        .map((s, idx) => ({ ...s, order: idx }));
      if (selectedSectionId === sectionId) {
        setSelectedSectionId(next[0]?.id ?? null);
      }
      return { ...page, sections: next };
    });
  };

  const handleAddSection = (type: CanvasSectionType) => {
    if (!activePage) return;
    const created = createNewSection(
      type,
      activePage.sections.length,
      canvas.theme.primaryColor
    );
    mutateActivePage((page) => {
      const footerIdx = page.sections.findIndex((s) => s.type === "footer");
      const next = [...page.sections];
      if (footerIdx !== -1) {
        next.splice(footerIdx, 0, created);
      } else {
        next.push(created);
      }
      return {
        ...page,
        sections: next.map((s, idx) => ({ ...s, order: idx })),
      };
    });
    setSelectedSectionId(created.id);
  };

  const handleAddAnnotation = (note: string) => {
    if (!activePage || !selectedSection) return;
    pushHistory();
    const created: CanvasAnnotation = {
      id: generateId("ann"),
      pageId: activePage.id,
      sectionId: selectedSection.id,
      note,
      author: readOnly ? "freelancer" : "client",
      createdAt: new Date().toISOString(),
      resolved: false,
    };
    setAnnotations((prev) => [created, ...prev]);
  };

  const handleDeleteAnnotation = (annotationId: string) => {
    pushHistory();
    setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
  };

  const handleUndo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setPages(last.pages);
    setAnnotations(last.annotations);
    setHistory((prev) => prev.slice(0, -1));
    setHasUnsavedChanges(true);
  };

  const handleReset = () => {
    pushHistory();
    const fresh = structuredClone(canvas.originalPages);
    setPages(fresh);
    setAnnotations([]);
    setActivePageId(fresh[0]?.id ?? "");
    setSelectedSectionId(fresh[0]?.sections[0]?.id ?? null);
    setStatusNote("Reset Canvas back to original prototype baseline.");
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    setStatusNote(null);

    const nextCanvas: PrototypeCanvas = {
      ...canvas,
      currentPages: pages,
      annotations,
    };

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prototypeCanvas: nextCanvas,
          logEvent: {
            actor: "client",
            summary: `Saved visual frontend draft on Interactive Canvas (${annotations.length} pinned comment${annotations.length === 1 ? "" : "s"}).`,
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Failed to save Canvas edits.");
      }

      const updated = payload.project as Project;
      broadcastProjectSync("canvas_updated", updated.id);
      setHasUnsavedChanges(false);
      setStatusNote("Visual draft saved!");
      onProjectUpdated?.(updated);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : "Could not save Canvas edits."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendToFreelancer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingRevision(true);
    setErrorMsg(null);
    setStatusNote(null);

    try {
      const res = await fetch("/api/canvas-revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          currentPages: pages,
          annotations,
          clientNote: clientNote.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(
          payload?.error || "Could not send visual edits to freelancer."
        );
      }

      const updated = payload.project as Project;
      broadcastProjectSync("canvas_updated", updated.id);
      setHasUnsavedChanges(false);
      setShowSendDrawer(false);
      setClientNote("");
      setStatusNote(
        `Sent ${payload.submission.diffs.length} visual change(s) & Before/After diff to the Freelancer Portal!`
      );
      onProjectUpdated?.(updated);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Failed to send edits to freelancer."
      );
    } finally {
      setIsSendingRevision(false);
    }
  };

  const handleNavigateHref = (href: string) => {
    const clean = href.replace(/^\/+|\/+$/g, "").toLowerCase();
    const matched = pages.find(
      (p) =>
        p.slug.toLowerCase() === (clean || "home") ||
        p.title.toLowerCase() === clean
    );
    if (matched) {
      setActivePageId(matched.id);
      setSelectedSectionId(matched.sections[0]?.id ?? null);
    }
  };

  const editMode = !readOnly && mode === "edit";

  const sendButton = !readOnly ? (
    <button
      type="button"
      onClick={() => setShowSendDrawer((v) => !v)}
      disabled={liveDiffs.length === 0}
      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
    >
      <Send className="h-3 w-3" />
      Send Frontend Edits ({liveDiffs.length})
    </button>
  ) : null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <PageTabs
        pages={pages}
        activePageId={activePage?.id ?? ""}
        onSelectPage={(pageId) => {
          setActivePageId(pageId);
          const nextPage = pages.find((p) => p.id === pageId);
          setSelectedSectionId(nextPage?.sections[0]?.id ?? null);
        }}
        sourceUrl={canvas.sourceUrl}
        readOnly={readOnly}
        mode={mode}
        onModeChange={setMode}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onReset={handleReset}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={isSaving}
        onSave={() => void handleSaveDraft()}
        annotationCountByPage={annotationCountByPage}
        rightSlot={
          <>
            {sendButton}
            {toolbarRightSlot}
          </>
        }
      />

      {/* Send Visual Edits Handoff Confirmation Drawer */}
      {!readOnly && showSendDrawer && (
        <form
          onSubmit={handleSendToFreelancer}
          className="border-b border-emerald-200 bg-emerald-50/70 p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                Review Before Sending ({liveDiffs.length} Change
                {liveDiffs.length === 1 ? "" : "s"} Detected)
              </h4>
              <p className="mt-0.5 text-xs text-emerald-800">
                Your freelancer will receive your updated Canvas plus an exact
                Before/After diff list they can add straight to their build
                checklist.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSendDrawer(false)}
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
              aria-label="Close review drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-emerald-200/80 bg-white p-2.5 text-[11px]">
            {liveDiffs.map((diff) => (
              <div
                key={diff.id}
                className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0"
              >
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                  {diff.pageTitle}
                </span>
                <span className="font-semibold text-slate-800">
                  {diff.sectionLabel} · {diff.label}:
                </span>
                <span className="line-through text-rose-700">
                  {diff.before}
                </span>
                <span className="text-slate-400">→</span>
                <span className="font-semibold text-emerald-800">
                  {diff.after}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-semibold text-emerald-900">
                Optional Note to Freelancer
              </label>
              <input
                type="text"
                value={clientNote}
                onChange={(e) => setClientNote(e.target.value)}
                placeholder="e.g., Love the layout overall — please apply these headline and color tweaks!"
                className="mt-1 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSendingRevision}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSendingRevision ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending Diff...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Confirm &amp; Send to Freelancer
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {statusNote && (
        <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>{statusNote}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Split Canvas + Side-by-Side Inspector */}
      <div className={editMode ? "grid lg:grid-cols-12" : "block"}>
        <div
          className={
            editMode
              ? "max-h-[760px] overflow-y-auto bg-white lg:col-span-8"
              : "max-h-[760px] overflow-y-auto bg-white"
          }
        >
          {activePage && activePage.sections.length > 0 ? (
            activePage.sections.map((section, idx) => (
              <SectionRenderer
                key={section.id}
                section={section}
                index={idx}
                total={activePage.sections.length}
                fontFamily={canvas.theme.fontFamily}
                editMode={editMode}
                isSelected={selectedSection?.id === section.id}
                commentCount={annotationCountBySection[section.id] ?? 0}
                onSelect={() => setSelectedSectionId(section.id)}
                onMoveUp={() => handleMoveSection(idx, -1)}
                onMoveDown={() => handleMoveSection(idx, 1)}
                onDuplicate={() => handleDuplicateSection(idx)}
                onToggleVisible={() => handleToggleVisible(section.id)}
                onDelete={() => handleDeleteSection(section.id)}
                onNavigateHref={handleNavigateHref}
              />
            ))
          ) : (
            <div className="p-12 text-center text-xs text-slate-500">
              This page has no sections yet. Add a section block from the
              Inspector.
            </div>
          )}
        </div>

        {editMode && (
          <div className="max-h-[760px] lg:col-span-4">
            <VisualInspector
              section={selectedSection}
              sectionAnnotations={selectedSectionAnnotations}
              onChangeSection={handleChangeSelectedSection}
              onAddSection={handleAddSection}
              onAddAnnotation={handleAddAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
            />
          </div>
        )}
      </div>
    </div>
  );
}
