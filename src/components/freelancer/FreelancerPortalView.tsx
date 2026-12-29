"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { FREELANCERS, getFreelancerById } from "@/lib/freelancers";
import type { Project, ReferenceImage, SourceSpan } from "@/lib/schema";
import {
  broadcastProjectSync,
  loadProjectsCache,
  saveProjectsCache,
  subscribeProjectSync,
} from "@/lib/client-sync";
import { PortalNavbar } from "@/components/shared/PortalNavbar";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SourcePane } from "@/components/freelancer/SourcePane";
import { AuditPanel } from "@/components/freelancer/AuditPanel";
import { EditableBrief } from "@/components/freelancer/EditableBrief";
import { ProgressChecklist } from "@/components/freelancer/ProgressChecklist";
import { PrototypeSubmitter } from "@/components/freelancer/PrototypeSubmitter";
import { cn, formatRelativeTime } from "@/lib/utils";

type TopView = "inbox" | "workspace";
type StudioTab = "studio" | "checklist" | "prototype" | "timeline";
type RightPaneView = "both" | "audit" | "brief";

export function FreelancerPortalView({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const [topView, setTopView] = useState<TopView>("inbox");
  const [selectedFreelancerId, setSelectedFreelancerId] =
    useState<string>("all");
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjects[0]?.id ?? null
  );
  const [studioTab, setStudioTab] = useState<StudioTab>("studio");
  const [rightPaneView, setRightPaneView] = useState<RightPaneView>("both");
  const [searchQuery, setSearchQuery] = useState("");
  const [lastSyncLabel, setLastSyncLabel] = useState<string | null>(
    "Live Sync Ready"
  );
  const [freshProjectId, setFreshProjectId] = useState<string | null>(null);
  const [focusedSpan, setFocusedSpan] = useState<SourceSpan | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<ReferenceImage | null>(
    null
  );

  const fetchProjects = useCallback(
    async (reason?: string, incomingProjectId?: string) => {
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
          if (incomingProjectId) {
            setFreshProjectId(incomingProjectId);
            setSelectedProjectId(incomingProjectId);
            const matched = next.find((p) => p.id === incomingProjectId);
            if (
              matched &&
              selectedFreelancerId !== "all" &&
              matched.freelancerId !== selectedFreelancerId
            ) {
              setSelectedFreelancerId(matched.freelancerId);
            }
          }
        }
      } catch {
        const cached = loadProjectsCache<Project>();
        if (cached.length > 0) {
          setProjects(cached);
        }
      }
    },
    [selectedFreelancerId]
  );

  useEffect(() => {
    saveProjectsCache(initialProjects);

    const unsubscribe = subscribeProjectSync((msg) => {
      if (msg.type === "project_created") {
        void fetchProjects("New client brief received", msg.projectId);
      } else if (msg.type === "answers_submitted") {
        void fetchProjects("Client answered clarifying Q&A", msg.projectId);
      } else if (msg.type === "canvas_updated") {
        void fetchProjects("Client updated Prototype Canvas", msg.projectId);
      } else {
        void fetchProjects("Synced live update", msg.projectId);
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

  const countsByFreelancer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of projects) {
      map[p.freelancerId] = (map[p.freelancerId] ?? 0) + 1;
    }
    return map;
  }, [projects]);

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (
        selectedFreelancerId !== "all" &&
        p.freelancerId !== selectedFreelancerId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.projectName.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.rawRequest.toLowerCase().includes(q)
      );
    });
  }, [projects, selectedFreelancerId, searchQuery]);

  const activeProject = useMemo(() => {
    if (selectedProjectId) {
      const found = visibleProjects.find((p) => p.id === selectedProjectId);
      if (found) return found;
    }
    return visibleProjects[0] ?? null;
  }, [visibleProjects, selectedProjectId]);

  const replaceProjectInState = useCallback((updated: Project) => {
    setProjects((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveProjectsCache(next);
      return next;
    });
  }, []);

  const handleRunAudit = async (project: Project, openWorkspace = true) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setFocusedSpan(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: project.id }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Brief analysis failed.");
      }

      const updated = payload.project as Project;
      replaceProjectInState(updated);
      broadcastProjectSync("brief_analyzed", updated.id);
      if (openWorkspace) {
        setTopView("workspace");
        setStudioTab("studio");
      }
      setLastSyncLabel("Brief Audit synced");
    } catch (error) {
      setAnalyzeError(
        error instanceof Error
          ? error.message
          : "Unable to analyze this project right now."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const activeChecklistStats = useMemo(() => {
    if (!activeProject || activeProject.checklist.length === 0) {
      return { completed: 0, total: 0, percent: 0 };
    }
    const total = activeProject.checklist.length;
    const completed = activeProject.checklist.filter((i) => i.completed).length;
    return { completed, total, percent: Math.round((completed / total) * 100) };
  }, [activeProject]);

  const openRevisionsCount =
    activeProject?.prototypeCanvas?.submittedRevisions.filter(
      (r) => !r.appliedByFreelancer
    ).length ?? 0;

  return (
    <div className="min-h-screen bg-[#D6D6D2] text-[#111111]">
      <PortalNavbar
        activePortal="freelancer"
        lastSyncLabel={lastSyncLabel}
        navItems={[
          {
            id: "inbox",
            label: "Incoming Briefs",
            count: visibleProjects.length,
            active: topView === "inbox",
            onClick: () => setTopView("inbox"),
          },
          {
            id: "workspace",
            label: "Active Workspace",
            badge:
              openRevisionsCount > 0 ? `${openRevisionsCount} Diff` : undefined,
            active: topView === "workspace",
            onClick: () => setTopView("workspace"),
          },
        ]}
        rightExtra={
          <div className="flex items-center gap-2">
            <select
              id="freelancer-switcher"
              aria-label="Filter by freelancer profile"
              value={selectedFreelancerId}
              onChange={(e) => {
                setSelectedFreelancerId(e.target.value);
                setSelectedProjectId(null);
                setFocusedSpan(null);
                setAnalyzeError(null);
              }}
              className="rounded-[2px] border border-[#D1D1CD] bg-[#ECECE9] px-3 py-1.5 font-mono text-[12px] font-medium text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
            >
              <option value="all">
                All Specialists ({projects.length})
              </option>
              {FREELANCERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({countsByFreelancer[f.id] ?? 0})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void fetchProjects("Refreshed")}
              aria-label="Refresh projects"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#D1D1CD] bg-white text-[#111111] transition-colors duration-100 hover:border-[#111111]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      />

      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 pb-16 pt-8 sm:px-8">
        {/* VIEW 1: INCOMING BRIEFS (Matches Stitch FreelancerInbox) */}
        {topView === "inbox" ? (
          <>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex flex-col gap-1.5">
                <span className="self-start bg-[#ECECE9] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#111111]">
                  Freelancer Portal
                </span>
                <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#111111] lg:text-[36px] lg:leading-[42px]">
                  Incoming client briefs
                </h1>
              </div>
              <p className="text-[14px] text-[#525252]">
                Review confirmed facts and missing scope before you start
                building.
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {/* Left 4 cols: Search + Incoming Requests List */}
              <aside
                aria-label="Incoming requests"
                className="flex flex-col gap-3 lg:col-span-4"
              >
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#525252]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter client or project..."
                    className="w-full rounded-[2px] border border-[#D1D1CD] bg-white py-2.5 pl-9 pr-3 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                {visibleProjects.length === 0 ? (
                  <div className="border border-dashed border-[#D1D1CD] bg-white p-6 text-center text-[13px] text-[#525252]">
                    No incoming briefs yet. Submit one from the Client Portal to
                    see it appear live.
                  </div>
                ) : (
                  visibleProjects.map((project) => {
                    const isSelected = activeProject?.id === project.id;
                    const isFresh = freshProjectId === project.id;
                    const openQ = project.clarificationQuestions.filter(
                      (q) => !q.answer
                    ).length;
                    const assigned = getFreelancerById(project.freelancerId);

                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(project.id);
                          setFocusedSpan(null);
                          setAnalyzeError(null);
                          if (isFresh) setFreshProjectId(null);
                        }}
                        className={cn(
                          "flex flex-col gap-2 bg-white p-5 text-left transition-colors duration-100",
                          isSelected
                            ? "border-2 border-[#111111]"
                            : "border border-[#D1D1CD] hover:border-[#111111]"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {isFresh ? (
                              <span className="bg-[#C83223] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                                New
                              </span>
                            ) : openQ > 0 ? (
                              <span className="bg-[#FDECE9] px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-[#C83223]">
                                {openQ} Open Q&amp;A
                              </span>
                            ) : (
                              <StatusBadge status={project.status} />
                            )}
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-[#525252]">
                            {formatRelativeTime(project.updatedAt)}
                          </span>
                        </div>

                        <h2 className="text-[18px] font-semibold leading-6 text-[#111111]">
                          {project.projectName}
                        </h2>
                        <p className="text-[13px] text-[#525252]">
                          {project.clientName}
                          {selectedFreelancerId === "all" && assigned
                            ? ` · ${assigned.name}`
                            : ""}
                        </p>
                      </button>
                    );
                  })
                )}
              </aside>

              {/* Right 8 cols: Brief Audit Detail Card */}
              <section
                aria-label="Selected brief audit"
                className="flex flex-col gap-6 border border-[#D1D1CD] bg-white p-6 sm:p-8 lg:col-span-8"
              >
                {activeProject ? (
                  <>
                    <div className="flex flex-col justify-between gap-4 border-b border-[#D1D1CD] pb-5 sm:flex-row sm:items-center">
                      <div>
                        <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                          From {activeProject.clientName}
                        </span>
                        <h2 className="mt-1 text-[24px] font-semibold leading-[30px] text-[#111111]">
                          {activeProject.projectName}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!activeProject.briefAnalysis && (
                          <button
                            type="button"
                            disabled={isAnalyzing}
                            onClick={() => void handleRunAudit(activeProject)}
                            className="inline-flex items-center gap-2 rounded-[2px] bg-[#C83223] px-5 py-3 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-60"
                          >
                            {isAnalyzing ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Auditing...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                <span>Run Brief Audit</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTopView("workspace")}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-[2px] px-5 py-3 text-[14px] font-semibold transition-colors duration-100",
                            activeProject.briefAnalysis
                              ? "bg-[#C83223] text-white hover:bg-[#111111]"
                              : "border border-[#111111] bg-white text-[#111111] hover:bg-[#ECECE9]"
                          )}
                        >
                          <span>Open Workspace</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {analyzeError && (
                      <div className="flex items-center gap-2 border border-[#B91C1C] bg-[#FDECE9] px-4 py-3 text-xs text-[#69120A]">
                        <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                        <span>{analyzeError}</span>
                      </div>
                    )}

                    {/* Confirmed vs Needs Confirmation Grid */}
                    {activeProject.briefAnalysis ? (
                      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="flex flex-col gap-2.5">
                          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#15803D]">
                            Confirmed Scope (
                            {
                              activeProject.briefAnalysis.requirements.filter(
                                (r) => r.status === "confirmed"
                              ).length
                            }
                            )
                          </span>
                          <ul className="flex flex-col gap-2">
                            {activeProject.briefAnalysis.requirements
                              .filter((r) => r.status === "confirmed")
                              .slice(0, 5)
                              .map((r) => (
                                <li
                                  key={r.id}
                                  className="flex items-start gap-2 text-[14px] leading-[21px] text-[#111111]"
                                >
                                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[#15803D]" />
                                  <span>{r.text}</span>
                                </li>
                              ))}
                            {activeProject.briefAnalysis.requirements.filter(
                              (r) => r.status === "confirmed"
                            ).length === 0 && (
                              <li className="text-[13px] text-[#525252]">
                                No fully confirmed items yet — check unclear
                                items in Workspace.
                              </li>
                            )}
                          </ul>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                            Needs Confirmation (
                            {
                              activeProject.briefAnalysis.requirements.filter(
                                (r) => r.status !== "confirmed"
                              ).length
                            }
                            )
                          </span>
                          <ul className="flex flex-col gap-2">
                            {activeProject.briefAnalysis.requirements
                              .filter((r) => r.status !== "confirmed")
                              .slice(0, 5)
                              .map((r) => (
                                <li
                                  key={r.id}
                                  className="flex items-start gap-2 text-[14px] leading-[21px] text-[#111111]"
                                >
                                  <HelpCircle className="mt-1 h-4 w-4 shrink-0 text-[#C83223]" />
                                  <span>{r.text}</span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="border border-[#D1D1CD] bg-[#F4F4F2] p-5 text-[14px] text-[#525252]">
                        Click <strong className="text-[#111111]">Run Brief Audit</strong>{" "}
                        above to separate confirmed scope from vague wording,
                        contradictions, and missing decisions automatically.
                      </div>
                    )}

                    {/* Verbatim Client Message */}
                    <div className="flex flex-col gap-2 border border-[#D1D1CD] bg-[#F4F4F2] p-5">
                      <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                        Original Client Message
                      </span>
                      <p className="whitespace-pre-wrap text-[14px] leading-[21px] text-[#111111]">
                        {activeProject.rawRequest}
                      </p>
                    </div>

                    {activeProject.referenceImages.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                          Reference Images (
                          {activeProject.referenceImages.length})
                        </span>
                        <div className="grid grid-cols-3 gap-3">
                          {activeProject.referenceImages.map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => setLightboxImage(img)}
                              className="border border-[#D1D1CD] bg-[#F4F4F2] text-left hover:border-[#111111]"
                            >
                              <div className="aspect-[16/10] overflow-hidden">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.dataUrl}
                                  alt={img.name}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <p className="truncate px-2 py-1 font-mono text-[10px] text-[#111111]">
                                {img.name}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="py-12 text-center text-[14px] text-[#525252]">
                    Select a brief on the left to inspect it.
                  </p>
                )}
              </section>
            </div>
          </>
        ) : (
          /* VIEW 2: ACTIVE WORKSPACE (Matches Stitch FreelancerWorkspace) */
          <>
            {activeProject ? (
              <>
                {/* Active Project Header + Progress Meter */}
                <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <StatusBadge status={activeProject.status} />
                      <span className="font-mono text-[12px] text-[#525252]">
                        Client: {activeProject.clientName} ·{" "}
                        {getFreelancerById(activeProject.freelancerId)?.name ??
                          activeProject.freelancerId}
                      </span>
                    </div>
                    <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#111111] lg:text-[36px] lg:leading-[42px]">
                      {activeProject.projectName}
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-end gap-4">
                    <div className="flex min-w-[220px] flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
                          Checklist
                        </span>
                        <span className="text-[14px] font-semibold tabular-nums text-[#111111]">
                          {activeChecklistStats.completed} /{" "}
                          {activeChecklistStats.total} Complete
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#E2E2DE]">
                        <div
                          className="h-full bg-[#C83223] transition-all duration-150"
                          style={{ width: `${activeChecklistStats.percent}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => void handleRunAudit(activeProject, false)}
                      className="inline-flex items-center gap-2 rounded-[2px] bg-[#C83223] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-60"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Auditing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {activeProject.briefAnalysis
                              ? "Re-run Brief Audit"
                              : "Run Brief Audit"}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {analyzeError && (
                  <div className="flex items-center gap-2 border border-[#B91C1C] bg-[#FDECE9] px-4 py-3 text-xs text-[#69120A]">
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
                    <span>{analyzeError}</span>
                  </div>
                )}

                {(() => {
                  const latestQaUpdate = [...activeProject.revisionLog]
                    .reverse()
                    .find((evt) => evt.actor === "agent_2");
                  if (!latestQaUpdate) return null;
                  return (
                    <div className="flex items-start justify-between gap-3 border border-[#15803D] bg-white px-4 py-3 text-[13px] text-[#111111]">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                        <div>
                          <strong className="font-semibold text-[#15803D]">
                            Latest Client Q&amp;A Update:
                          </strong>{" "}
                          {latestQaUpdate.summary}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#525252]">
                        {formatRelativeTime(latestQaUpdate.timestamp)}
                      </span>
                    </div>
                  );
                })()}

                {/* Tabbed Freelancer Studio */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D1D1CD]">
                    <div
                      role="tablist"
                      aria-label="Freelancer studio sections"
                      className="flex flex-wrap items-center gap-6 sm:gap-8"
                    >
                      {(
                        [
                          { id: "studio", label: "Brief & Audit Studio" },
                          {
                            id: "checklist",
                            label: `Deliverables (${activeProject.checklist.length})`,
                          },
                          {
                            id: "prototype",
                            label:
                              openRevisionsCount > 0
                                ? `Client Visual Diffs (${openRevisionsCount})`
                                : "Prototype & Visual Diffs",
                          },
                          {
                            id: "timeline",
                            label: `Timeline (${activeProject.revisionLog.length})`,
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={studioTab === tab.id}
                          onClick={() => setStudioTab(tab.id)}
                          className={cn(
                            "-mb-px border-b-2 py-3.5 text-[14px] font-semibold transition-colors duration-100",
                            studioTab === tab.id
                              ? "border-[#C83223] text-[#111111]"
                              : "border-transparent text-[#525252] hover:text-[#111111]"
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {studioTab === "studio" && activeProject.briefAnalysis && (
                      <div className="flex items-center gap-1 pb-2">
                        {(
                          [
                            { id: "both", label: "Audit + Brief" },
                            { id: "audit", label: "Audit Only" },
                            { id: "brief", label: "Brief Only" },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setRightPaneView(mode.id)}
                            className={cn(
                              "rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-100",
                              rightPaneView === mode.id
                                ? "bg-[#111111] text-white"
                                : "border border-[#D1D1CD] bg-white text-[#525252] hover:border-[#111111]"
                            )}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* TAB 1: Brief & Audit Studio */}
                  {studioTab === "studio" && (
                    <div className="grid items-start gap-6 pt-8 xl:grid-cols-12">
                      <div className="xl:col-span-5">
                        <SourcePane
                          rawRequest={activeProject.rawRequest}
                          referenceImages={activeProject.referenceImages}
                          briefAnalysis={activeProject.briefAnalysis}
                          focusedSpan={focusedSpan}
                          onClearFocus={() => setFocusedSpan(null)}
                          onInspectImage={(img) => setLightboxImage(img)}
                        />
                      </div>

                      <div className="space-y-6 xl:col-span-7">
                        {activeProject.briefAnalysis ? (
                          <>
                            {(rightPaneView === "both" ||
                              rightPaneView === "audit") && (
                              <AuditPanel
                                analysis={activeProject.briefAnalysis}
                                questions={activeProject.clarificationQuestions}
                                focusedSpan={focusedSpan}
                                onFocusSpan={(span) => setFocusedSpan(span)}
                              />
                            )}

                            {(rightPaneView === "both" ||
                              rightPaneView === "brief") && (
                              <EditableBrief
                                key={`${activeProject.id}-${activeProject.updatedAt}`}
                                project={activeProject}
                                onProjectUpdated={replaceProjectInState}
                              />
                            )}
                          </>
                        ) : (
                          <div className="border-2 border-[#111111] bg-white p-8 text-center">
                            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                              01 / Extract
                            </span>
                            <h3 className="mt-2 text-[20px] font-semibold text-[#111111]">
                              Run Grounded Brief Audit
                            </h3>
                            <p className="mx-auto mt-2 max-w-md text-[14px] leading-[21px] text-[#525252]">
                              Verify every quote verbatim, flag ambiguities and
                              contradictions, and generate an editable brief
                              with explicit To be confirmed markers.
                            </p>
                            <button
                              type="button"
                              disabled={isAnalyzing}
                              onClick={() =>
                                void handleRunAudit(activeProject, false)
                              }
                              className="mt-5 inline-flex items-center gap-2 rounded-[2px] bg-[#C83223] px-5 py-3 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-60"
                            >
                              {isAnalyzing ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  <span>Running Audit...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-4 w-4" />
                                  <span>Run Brief Audit</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Deliverables Progress Checklist */}
                  {studioTab === "checklist" && (
                    <div className="pt-8">
                      <ProgressChecklist
                        project={activeProject}
                        onProjectUpdated={replaceProjectInState}
                      />
                    </div>
                  )}

                  {/* TAB 3: Prototype Submission & Client Visual Diffs */}
                  {studioTab === "prototype" && (
                    <div className="pt-8">
                      <PrototypeSubmitter
                        key={activeProject.id}
                        project={activeProject}
                        onProjectUpdated={replaceProjectInState}
                      />
                    </div>
                  )}

                  {/* TAB 4: Timeline */}
                  {studioTab === "timeline" && (
                    <div className="pt-8">
                      <div className="border border-[#D1D1CD] bg-white p-6">
                        <h3 className="border-b border-[#111111] pb-2.5 text-[18px] font-semibold text-[#111111]">
                          Project Activity Log
                        </h3>
                        <div className="mt-4 space-y-2">
                          {[...activeProject.revisionLog]
                            .reverse()
                            .map((evt) => (
                              <div
                                key={evt.id}
                                className="flex items-start justify-between gap-3 border border-[#D1D1CD] bg-[#F4F4F2] px-4 py-3 text-[13px]"
                              >
                                <div className="flex items-start gap-2.5">
                                  <span className="mt-0.5 bg-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-white">
                                    {evt.actor}
                                  </span>
                                  <span className="text-[#111111]">
                                    {evt.summary}
                                  </span>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] text-[#525252]">
                                  {formatRelativeTime(evt.timestamp)}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="border border-[#D1D1CD] bg-white p-12 text-center">
                <p className="text-[16px] font-semibold text-[#111111]">
                  No project selected
                </p>
                <p className="mt-1 text-[14px] text-[#525252]">
                  Return to Incoming Briefs to select a project.
                </p>
              </div>
            )}
          </>
        )}
      </main>

      {/* Lightbox Modal for Reference Images */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/80 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden border-2 border-[#111111] bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D1D1CD] px-5 py-3">
              <div>
                <p className="text-[14px] font-semibold text-[#111111]">
                  {lightboxImage.name}
                </p>
                <p className="font-mono text-[11px] text-[#525252]">
                  Reference Inspiration — Confirm with Client before treating as
                  requirement
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="flex h-8 w-8 items-center justify-center border border-[#D1D1CD] text-[#111111] hover:border-[#111111]"
                aria-label="Close image preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-[#F4F4F2] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.dataUrl}
                alt={lightboxImage.name}
                className="mx-auto max-h-[68vh] border border-[#D1D1CD] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
