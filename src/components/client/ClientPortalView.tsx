"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, RefreshCw } from "lucide-react";
import { FREELANCERS, getFreelancerById } from "@/lib/freelancers";
import { DRAFT_BRIEF_FIELDS, TBC, type Project } from "@/lib/schema";
import {
  loadProjectsCache,
  saveProjectsCache,
  subscribeProjectSync,
} from "@/lib/client-sync";
import { PortalNavbar } from "@/components/shared/PortalNavbar";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FreelancerDirectory } from "@/components/client/FreelancerDirectory";
import { RequestComposer } from "@/components/client/RequestComposer";
import { ClientQAPanel } from "@/components/client/ClientQAPanel";
import { InteractiveCanvas } from "@/components/canvas/InteractiveCanvas";
import { cn, formatRelativeTime } from "@/lib/utils";

type WorkspaceTab = "overview" | "brief" | "prototype";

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
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("overview");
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
        void fetchProjects("New clarifying questions ready");
      } else if (msg.type === "canvas_updated") {
        void fetchProjects("Prototype Canvas updated");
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
    setLastSyncLabel("Sent to Freelancer Portal");
  };

  const handleProjectUpdated = (updated: Project) => {
    setProjects((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveProjectsCache(next);
      return next;
    });
    setLastSyncLabel("Project updated live");
  };

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  const activeProgress = activeProject
    ? getChecklistProgress(activeProject)
    : { completed: 0, total: 0, percent: 0 };

  const activeOpenQ = activeProject
    ? activeProject.clarificationQuestions.filter((q) => !q.answer).length
    : 0;

  return (
    <div className="min-h-screen bg-[#D6D6D2] text-[#111111]">
      <PortalNavbar
        activePortal="client"
        lastSyncLabel={lastSyncLabel}
        navItems={[
          {
            id: "compose",
            label: "New Project",
            active: activeTab === "compose",
            onClick: () => setActiveTab("compose"),
          },
          {
            id: "projects",
            label: "My Projects",
            count: projects.length,
            badge: totalOpenQuestions > 0 ? `${totalOpenQuestions} Q&A` : undefined,
            active: activeTab === "projects",
            onClick: () => setActiveTab("projects"),
          },
        ]}
      />

      <main className="mx-auto flex max-w-7xl flex-col gap-10 px-6 pb-16 pt-8 sm:px-8">
        {activeTab === "compose" ? (
          <>
            {/* Page Title & Step Indicator (Matches Stitch ClientNewProject) */}
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex flex-col gap-1.5">
                <span className="self-start bg-[#C83223] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-white">
                  Client Portal
                </span>
                <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#111111] lg:text-[36px] lg:leading-[42px]">
                  Start a new project
                </h1>
              </div>

              <div className="flex items-center gap-4 border-b border-[#D1D1CD] pb-2">
                <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#111111]">
                  01 Choose Specialist
                </span>
                <span className="text-[#737370]" aria-hidden="true">
                  /
                </span>
                <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                  02 Describe Project
                </span>
              </div>
            </div>

            {totalOpenQuestions > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#C83223] bg-[#FDECE9] px-5 py-3 text-[13px] text-[#69120A]">
                <span>
                  You have <strong>{totalOpenQuestions}</strong> open clarifying
                  question{totalOpenQuestions === 1 ? "" : "s"} waiting in My
                  Projects.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("projects");
                    setWorkspaceTab("overview");
                  }}
                  className="rounded-[2px] bg-[#C83223] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-100 hover:bg-[#111111]"
                >
                  Answer Questions
                </button>
              </div>
            )}

            <FreelancerDirectory
              selectedId={selectedFreelancer.id}
              onSelect={(f) => setSelectedFreelancerId(f.id)}
            />

            <RequestComposer
              selectedFreelancer={selectedFreelancer}
              onSelectFreelancerById={(id) => setSelectedFreelancerId(id)}
              onProjectCreated={handleProjectCreated}
            />
          </>
        ) : (
          /* Client Project Workspace (Matches Stitch ClientWorkspace) */
          <>
            {/* Project Switcher Bar when multiple projects exist */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D1D1CD] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                  Projects ({projects.length}):
                </span>
                {projects.map((p) => {
                  const selected = activeProject?.id === p.id;
                  const openQ = p.clarificationQuestions.filter(
                    (q) => !q.answer
                  ).length;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProjectId(p.id)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-[2px] px-3 py-1.5 text-[13px] font-semibold transition-colors duration-100",
                        selected
                          ? "border-2 border-[#111111] bg-white text-[#111111]"
                          : "border border-[#D1D1CD] bg-[#F4F4F2] text-[#525252] hover:border-[#111111] hover:text-[#111111]"
                      )}
                    >
                      <span className="max-w-[200px] truncate">
                        {p.projectName}
                      </span>
                      {openQ > 0 && (
                        <span className="bg-[#C83223] px-1.5 py-0.5 font-mono text-[10px] text-white">
                          {openQ}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void fetchProjects("Synced")}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#111111] transition-colors duration-100 hover:border-[#111111]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync
              </button>
            </div>

            {activeProject ? (
              <>
                {/* Active Project Header + Progress Bar */}
                <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusBadge status={activeProject.status} />
                      <span className="font-mono text-[12px] text-[#525252]">
                        Assigned to{" "}
                        {getFreelancerById(activeProject.freelancerId)?.name ??
                          activeProject.freelancerId}{" "}
                        · Updated {formatRelativeTime(activeProject.updatedAt)}
                      </span>
                    </div>
                    <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#111111] lg:text-[36px] lg:leading-[42px]">
                      {activeProject.projectName}
                    </h1>
                  </div>

                  <div className="flex min-w-[256px] flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                        Build Progress
                      </span>
                      <span className="text-[14px] font-semibold tabular-nums text-[#111111]">
                        {activeProgress.completed} / {activeProgress.total}{" "}
                        Deliverables ({activeProgress.percent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#E2E2DE]">
                      <div
                        className="h-full bg-[#C83223] transition-all duration-150"
                        style={{ width: `${activeProgress.percent}%` }}
                      />
                    </div>
                  </div>
                </section>

                {/* Swiss Horizontal Tabbed Workspace */}
                <div>
                  <div
                    role="tablist"
                    aria-label="Project workspace sections"
                    className="flex flex-wrap items-center gap-6 border-b border-[#D1D1CD] sm:gap-8"
                  >
                    <button
                      role="tab"
                      type="button"
                      aria-selected={workspaceTab === "overview"}
                      onClick={() => setWorkspaceTab("overview")}
                      className={cn(
                        "-mb-px border-b-2 py-3.5 text-[14px] font-semibold transition-colors duration-100",
                        workspaceTab === "overview"
                          ? "border-[#C83223] text-[#111111]"
                          : "border-transparent text-[#525252] hover:text-[#111111]"
                      )}
                    >
                      Overview &amp; Questions ({activeOpenQ})
                    </button>

                    <button
                      role="tab"
                      type="button"
                      aria-selected={workspaceTab === "brief"}
                      onClick={() => setWorkspaceTab("brief")}
                      className={cn(
                        "-mb-px border-b-2 py-3.5 text-[14px] font-semibold transition-colors duration-100",
                        workspaceTab === "brief"
                          ? "border-[#C83223] text-[#111111]"
                          : "border-transparent text-[#525252] hover:text-[#111111]"
                      )}
                    >
                      Project Brief
                    </button>

                    <button
                      role="tab"
                      type="button"
                      aria-selected={workspaceTab === "prototype"}
                      onClick={() => setWorkspaceTab("prototype")}
                      className={cn(
                        "-mb-px border-b-2 py-3.5 text-[14px] font-semibold transition-colors duration-100",
                        workspaceTab === "prototype"
                          ? "border-[#C83223] text-[#111111]"
                          : "border-transparent text-[#525252] hover:text-[#111111]"
                      )}
                    >
                      Prototype Review
                      {activeProject.prototypeCanvas
                        ? ` (${activeProject.prototypeCanvas.currentPages.length} pages)`
                        : ""}
                    </button>
                  </div>

                  {/* TAB 1: Overview & Clarifying Questions */}
                  {workspaceTab === "overview" && (
                    <div className="grid grid-cols-1 items-start gap-8 pt-8 lg:grid-cols-12">
                      <div className="lg:col-span-7">
                        <ClientQAPanel
                          key={activeProject.id}
                          project={activeProject}
                          onProjectUpdated={handleProjectUpdated}
                        />
                      </div>

                      <div className="flex flex-col gap-6 lg:col-span-5">
                        {/* Deliverables Readout */}
                        <section className="flex flex-col gap-4 border border-[#D1D1CD] bg-white p-6">
                          <div className="flex items-baseline justify-between border-b border-[#D1D1CD] pb-2.5">
                            <h3 className="text-[18px] font-semibold text-[#111111]">
                              Deliverables
                            </h3>
                            <span className="font-mono text-[12px] tabular-nums text-[#525252]">
                              {activeProgress.completed} /{" "}
                              {activeProgress.total}
                            </span>
                          </div>
                          {activeProject.checklist.length === 0 ? (
                            <p className="text-[14px] text-[#525252]">
                              Deliverables will appear here once your specialist
                              audits the brief.
                            </p>
                          ) : (
                            <ul className="flex flex-col gap-2.5">
                              {activeProject.checklist.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex items-start gap-2.5 text-[14px] leading-[21px]"
                                >
                                  {item.completed ? (
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                                  ) : (
                                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#737370]" />
                                  )}
                                  <span
                                    className={
                                      item.completed
                                        ? "text-[#525252] line-through"
                                        : "text-[#111111]"
                                    }
                                  >
                                    {item.title}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </section>

                        {/* Original Request */}
                        <section className="flex flex-col gap-2 border border-[#D1D1CD] bg-[#F4F4F2] p-6">
                          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                            Your Original Request
                          </span>
                          <p className="whitespace-pre-wrap text-[14px] leading-[21px] text-[#111111]">
                            {activeProject.rawRequest}
                          </p>
                        </section>

                        {/* Reference Images */}
                        {activeProject.referenceImages.length > 0 && (
                          <section className="flex flex-col gap-3 border border-[#D1D1CD] bg-white p-6">
                            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                              Reference Images (
                              {activeProject.referenceImages.length})
                            </span>
                            <div className="grid grid-cols-2 gap-3">
                              {activeProject.referenceImages.map((img) => (
                                <div
                                  key={img.id}
                                  className="border border-[#D1D1CD] bg-[#F4F4F2]"
                                >
                                  <div className="aspect-[16/10] overflow-hidden bg-[#ECECE9]">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={img.dataUrl}
                                      alt={img.name}
                                      className="h-full w-full object-cover"
                                    />
                                  </div>
                                  <p className="truncate px-2 py-1.5 font-mono text-[11px] text-[#111111]">
                                    {img.name}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </section>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Project Brief */}
                  {workspaceTab === "brief" && (
                    <div className="pt-8">
                      {activeProject.briefAnalysis ? (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {DRAFT_BRIEF_FIELDS.filter(
                            (f) => f.key !== "projectTitle"
                          ).map((field) => {
                            const val =
                              activeProject.briefAnalysis!.draftBrief[
                                field.key
                              ];
                            const isTbcVal = Array.isArray(val)
                              ? val.length === 0 ||
                                val.every((x) => x.trim() === TBC)
                              : val.trim() === TBC;

                            return (
                              <article
                                key={field.key}
                                className="flex flex-col gap-3 border border-[#D1D1CD] bg-white p-6"
                              >
                                <header className="flex items-baseline justify-between gap-2 border-b border-[#D1D1CD] pb-2">
                                  <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                                    {field.label}
                                  </span>
                                  {isTbcVal ? (
                                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                                      {TBC}
                                    </span>
                                  ) : (
                                    <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#15803D]">
                                      Confirmed
                                    </span>
                                  )}
                                </header>
                                <p
                                  className={cn(
                                    "whitespace-pre-wrap text-[14px] leading-[21px]",
                                    isTbcVal
                                      ? "text-[#525252]"
                                      : "text-[#111111]"
                                  )}
                                >
                                  {Array.isArray(val)
                                    ? val.join("\n• ")
                                    : val}
                                </p>
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="border border-[#D1D1CD] bg-white p-8 text-center text-[14px] text-[#525252]">
                          Your grounded Project Brief will appear here as soon
                          as your specialist runs the Brief Audit.
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: Prototype Review & Interactive Canvas Editor */}
                  {workspaceTab === "prototype" && (
                    <div className="pt-8">
                      {activeProject.prototypeCanvas ? (
                        <InteractiveCanvas
                          key={`client-canvas-${activeProject.id}-${activeProject.prototypeCanvas.generatedAt}`}
                          project={activeProject}
                          canvas={activeProject.prototypeCanvas}
                          onProjectUpdated={handleProjectUpdated}
                        />
                      ) : (
                        <div className="border border-[#D1D1CD] bg-white p-8 text-center">
                          <p className="text-[16px] font-semibold text-[#111111]">
                            No prototype published yet
                          </p>
                          <p className="mt-1 text-[14px] text-[#525252]">
                            Once your specialist submits a prototype link or
                            demo build, all extracted pages will unlock here for
                            live visual editing.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="border border-[#D1D1CD] bg-white p-10 text-center">
                <p className="text-[16px] font-semibold text-[#111111]">
                  No projects submitted yet
                </p>
                <p className="mt-1 text-[14px] text-[#525252]">
                  Switch to &ldquo;New Project&rdquo; to send your first brief.
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
