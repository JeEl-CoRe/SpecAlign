"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  MessageSquareMore,
  Paintbrush,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { FREELANCERS, getFreelancerById } from "@/lib/freelancers";
import { DRAFT_BRIEF_FIELDS, TBC, type Project } from "@/lib/schema";
import {
  loadProjectsCache,
  saveProjectsCache,
  subscribeProjectSync,
} from "@/lib/client-sync";
import { PortalNavbar } from "@/components/shared/PortalNavbar";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FreelancerAvatar } from "@/components/shared/FreelancerAvatar";
import { FreelancerDirectory } from "@/components/client/FreelancerDirectory";
import { RequestComposer } from "@/components/client/RequestComposer";
import { ClientQAPanel } from "@/components/client/ClientQAPanel";
import { InteractiveCanvas } from "@/components/canvas/InteractiveCanvas";
import { cn, formatRelativeTime } from "@/lib/utils";

function getChecklistProgress(project: Project): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = project.checklist.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = project.checklist.filter((item) => item.completed).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export function ClientPortalView({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const [activeTab, setActiveTab] = useState<"compose" | "projects">("compose");
  const [selectedFreelancerId, setSelectedFreelancerId] = useState(
    FREELANCERS[0].id
  );
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjects[0]?.id ?? null
  );
  const [lastSyncLabel, setLastSyncLabel] = useState<string | null>(
    "Live Sync Ready"
  );

  const selectedFreelancer =
    getFreelancerById(selectedFreelancerId) ?? FREELANCERS[0];

  const totalOpenQuestions = useMemo(
    () =>
      projects.reduce(
        (sum, p) =>
          sum + p.clarificationQuestions.filter((q) => !q.answer).length,
        0
      ),
    [projects]
  );

  const fetchProjects = useCallback(async (reason?: string) => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload.projects)) {
        const next = payload.projects as Project[];
        setProjects(next);
        saveProjectsCache(next);
        if (reason) {
          setLastSyncLabel(reason);
        }
      }
    } catch {
      const cached = loadProjectsCache<Project>();
      if (cached.length > 0) {
        setProjects(cached);
      }
    }
  }, []);

  useEffect(() => {
    saveProjectsCache(initialProjects);

    const unsubscribe = subscribeProjectSync((msg) => {
      if (msg.type === "brief_analyzed") {
        void fetchProjects("New clarifying questions ready!");
      } else if (msg.type === "canvas_updated") {
        void fetchProjects("Interactive Prototype Canvas ready!");
      } else {
        void fetchProjects("Synced from Freelancer tab");
      }
    });

    const handleFocus = () => {
      void fetchProjects();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      unsubscribe();
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchProjects, initialProjects]);

  const handleProjectCreated = (project: Project) => {
    setProjects((prev) => {
      const next = [project, ...prev.filter((p) => p.id !== project.id)];
      saveProjectsCache(next);
      return next;
    });
    setSelectedProjectId(project.id);
    setLastSyncLabel("Pushed live to Freelancer Portal");
  };

  const handleProjectUpdated = (updated: Project) => {
    setProjects((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveProjectsCache(next);
      return next;
    });
    setLastSyncLabel("Brief & Checklist updated live");
  };

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  const activeProgress = activeProject
    ? getChecklistProgress(activeProject)
    : { completed: 0, total: 0, percent: 0 };

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNavbar activePortal="client" lastSyncLabel={lastSyncLabel} />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Header + Tab Switcher */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Client Portal
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Select a freelancer, submit your project request with visual
              references, answer clarifying questions, and track build progress.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab("compose")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                activeTab === "compose"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              New Request
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("projects")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                activeTab === "projects"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              My Projects
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px]",
                  activeTab === "projects"
                    ? "bg-indigo-500 text-white"
                    : "bg-slate-100 text-slate-700"
                )}
              >
                {projects.length}
              </span>
              {totalOpenQuestions > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {totalOpenQuestions} Q&amp;A
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Action Banner on Compose tab if questions are waiting */}
        {activeTab === "compose" && totalOpenQuestions > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <MessageSquareMore className="h-4 w-4 text-amber-600" />
              <span>
                You have <strong>{totalOpenQuestions}</strong> AI clarifying
                question{totalOpenQuestions === 1 ? "" : "s"} ready to confirm
                so your freelancer can finalize the brief.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("projects")}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
            >
              Answer Questions
            </button>
          </div>
        )}

        {/* Compose Flow */}
        {activeTab === "compose" ? (
          <div className="mt-6 space-y-6">
            <FreelancerDirectory
              selectedId={selectedFreelancer.id}
              onSelect={(f) => setSelectedFreelancerId(f.id)}
            />

            <RequestComposer
              selectedFreelancer={selectedFreelancer}
              onSelectFreelancerById={(id) => setSelectedFreelancerId(id)}
              onProjectCreated={handleProjectCreated}
            />
          </div>
        ) : (
          /* Submitted Projects Tracker */
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Project list */}
            <div className="space-y-3 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Submitted Projects ({projects.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void fetchProjects("Refreshed")}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Sync
                </button>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No projects submitted yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Switch to &ldquo;New Request&rdquo; to send your first
                    project brief.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {projects.map((project) => {
                    const freelancer = getFreelancerById(project.freelancerId);
                    const isSelected = activeProject?.id === project.id;
                    const openQ = project.clarificationQuestions.filter(
                      (q) => !q.answer
                    ).length;
                    const progress = getChecklistProgress(project);

                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => setSelectedProjectId(project.id)}
                        className={cn(
                          "w-full rounded-xl border p-4 text-left transition-all",
                          isSelected
                            ? "border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/15"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-1 text-sm font-bold text-slate-900">
                            {project.projectName}
                          </h3>
                          <StatusBadge status={project.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Assigned to{" "}
                          <span className="font-medium text-slate-700">
                            {freelancer?.name ?? project.freelancerId}
                          </span>
                        </p>

                        {/* Action badge for open Q&A or ready Canvas */}
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {openQ > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                              <MessageSquareMore className="h-3 w-3 text-amber-600" />
                              {openQ} Q&amp;A
                            </span>
                          )}
                          {project.prototypeCanvas && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                              <Paintbrush className="h-3 w-3 text-indigo-600" />
                              Canvas ({project.prototypeCanvas.currentPages.length}p)
                            </span>
                          )}
                        </div>

                        {/* Live Freelancer Progress Bar */}
                        {progress.total > 0 && (
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-600">
                                Build progress
                              </span>
                              <span className="font-mono font-semibold text-emerald-700">
                                {progress.percent}% ({progress.completed}/
                                {progress.total})
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                                style={{ width: `${progress.percent}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatRelativeTime(project.updatedAt)}
                          </span>
                          {project.referenceImages.length > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                              <ImageIcon className="h-3 w-3" />
                              {project.referenceImages.length} image
                              {project.referenceImages.length === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active project details */}
            <div className="space-y-5 lg:col-span-8">
              {activeProject ? (
                <>
                  {/* Header + Live Progress Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-xl font-bold text-slate-900">
                            {activeProject.projectName}
                          </h2>
                          <StatusBadge status={activeProject.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Submitted by{" "}
                          <strong className="text-slate-700">
                            {activeProject.clientName}
                          </strong>{" "}
                          · Updated {formatRelativeTime(activeProject.updatedAt)}
                        </p>
                      </div>

                      {(() => {
                        const assigned = getFreelancerById(
                          activeProject.freelancerId
                        );
                        if (!assigned) return null;
                        return (
                          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                            <FreelancerAvatar
                              initials={assigned.avatarInitials}
                              accentColor={assigned.accentColor}
                              size="sm"
                            />
                            <div className="text-xs">
                              <p className="font-semibold text-slate-900">
                                {assigned.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {assigned.role}
                              </p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Live Freelancer Deliverables Progress Tracker */}
                    {activeProgress.total > 0 && (
                      <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            <span className="text-xs font-bold text-emerald-950">
                              Live Freelancer Build Progress
                            </span>
                          </div>
                          <span className="font-mono text-xs font-bold text-emerald-800">
                            {activeProgress.percent}% Complete (
                            {activeProgress.completed}/{activeProgress.total}{" "}
                            deliverables)
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${activeProgress.percent}%` }}
                          />
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {activeProject.checklist.slice(0, 6).map((item) => (
                            <span
                              key={item.id}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]",
                                item.completed
                                  ? "border-emerald-300 bg-emerald-100/70 text-emerald-900 line-through"
                                  : "border-slate-200 bg-white text-slate-700"
                              )}
                            >
                              {item.completed ? "✓" : "○"} {item.title}
                            </span>
                          ))}
                          {activeProject.checklist.length > 6 && (
                            <span className="text-[11px] text-slate-500">
                              +{activeProject.checklist.length - 6} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Original Request */}
                    <div className="mt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Original Project Request
                      </h3>
                      <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-800 sm:text-sm">
                        {activeProject.rawRequest}
                      </div>
                    </div>

                    {/* Reference Images */}
                    {activeProject.referenceImages.length > 0 && (
                      <div className="mt-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Reference Images (
                          {activeProject.referenceImages.length})
                        </h3>
                        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {activeProject.referenceImages.map((img) => (
                            <div
                              key={img.id}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                            >
                              <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.dataUrl}
                                  alt={img.name}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <p className="truncate px-2.5 py-1.5 text-[11px] font-medium text-slate-700">
                                {img.name}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Agent 2 Interactive Clarifying Q&A Panel */}
                  <ClientQAPanel
                    key={activeProject.id}
                    project={activeProject}
                    onProjectUpdated={handleProjectUpdated}
                  />

                  {/* Live Grounded Brief Snapshot */}
                  {activeProject.briefAnalysis && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-emerald-600" />
                          <h3 className="text-sm font-bold text-slate-900">
                            Live Grounded Project Brief
                          </h3>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Updates automatically when you answer questions above
                        </span>
                      </div>
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {DRAFT_BRIEF_FIELDS.filter(
                          (f) => f.key !== "projectTitle"
                        ).map((field) => {
                          const val =
                            activeProject.briefAnalysis!.draftBrief[field.key];
                          const isTbcVal = Array.isArray(val)
                            ? val.length === 0 ||
                              val.every((x) => x.trim() === TBC)
                            : val.trim() === TBC;
                          return (
                            <div
                              key={field.key}
                              className={cn(
                                "rounded-xl border p-3 text-xs",
                                isTbcVal
                                  ? "border-amber-200/70 bg-amber-50/30"
                                  : "border-slate-200/80 bg-slate-50/50"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                  {field.label}
                                </span>
                                {isTbcVal && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-900">
                                    {TBC}
                                  </span>
                                )}
                              </div>
                              <p
                                className={cn(
                                  "mt-1 leading-relaxed",
                                  isTbcVal
                                    ? "font-medium text-amber-900"
                                    : "text-slate-800"
                                )}
                              >
                                {Array.isArray(val) ? val.join(" · ") : val}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Interactive In-App Prototype Canvas Visual Editor */}
                  {activeProject.prototypeCanvas ? (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                            <Paintbrush className="h-3.5 w-3.5" />
                            <span>Interactive Prototype Canvas</span>
                          </div>
                          <h3 className="mt-0.5 text-base font-bold text-slate-900">
                            Visually Edit Your Prototype Pages
                          </h3>
                          <p className="text-xs text-slate-600">
                            Switch tabs to explore all{" "}
                            {activeProject.prototypeCanvas.currentPages.length}{" "}
                            pages. Click any section to edit text, buttons,
                            colors, layout, reorder/hide blocks, or pin comments.
                          </p>
                        </div>
                      </div>

                      <InteractiveCanvas
                        key={`client-canvas-${activeProject.id}-${activeProject.prototypeCanvas.generatedAt}`}
                        project={activeProject}
                        canvas={activeProject.prototypeCanvas}
                        onProjectUpdated={handleProjectUpdated}
                      />
                    </section>
                  ) : (
                    <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
                        <Paintbrush className="h-4 w-4 text-indigo-600" />
                        <span>Interactive Prototype Canvas (Agent 3)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-indigo-800/90">
                        Once your freelancer submits a prototype URL (or demo
                        prototype) from the Freelancer Portal, all extracted
                        pages will unlock right here for live visual frontend
                        editing.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Select a project on the left to inspect its details.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
