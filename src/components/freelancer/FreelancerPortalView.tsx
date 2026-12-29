"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Clock,
  History,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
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
import { FreelancerAvatar } from "@/components/shared/FreelancerAvatar";
import { SourcePane } from "@/components/freelancer/SourcePane";
import { AuditPanel } from "@/components/freelancer/AuditPanel";
import { EditableBrief } from "@/components/freelancer/EditableBrief";
import { ProgressChecklist } from "@/components/freelancer/ProgressChecklist";
import { PrototypeSubmitter } from "@/components/freelancer/PrototypeSubmitter";
import { cn, formatRelativeTime } from "@/lib/utils";

type StudioTab = "studio" | "checklist" | "prototype" | "timeline";
type RightPaneView = "both" | "audit" | "brief";

export function FreelancerPortalView({
  initialProjects,
}: {
  initialProjects: Project[];
}) {
  const [selectedFreelancerId, setSelectedFreelancerId] =
    useState<string>("all");
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjects[0]?.id ?? null
  );
  const [studioTab, setStudioTab] = useState<StudioTab>("studio");
  const [rightPaneView, setRightPaneView] = useState<RightPaneView>("both");
  const [inboxCollapsed, setInboxCollapsed] = useState(false);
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
        void fetchProjects("New client request received!", msg.projectId);
      } else if (msg.type === "answers_submitted") {
        void fetchProjects("Client answered clarifying Q&A!", msg.projectId);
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

  const activeFreelancerProfile =
    selectedFreelancerId === "all"
      ? null
      : getFreelancerById(selectedFreelancerId) ?? null;

  const replaceProjectInState = useCallback((updated: Project) => {
    setProjects((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveProjectsCache(next);
      return next;
    });
  }, []);

  const handleRunAudit = async (project: Project) => {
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
      setStudioTab("studio");
      setLastSyncLabel("Agent 1 Brief Audit synced");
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

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNavbar activePortal="freelancer" lastSyncLabel={lastSyncLabel} />

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-7 sm:px-6 lg:px-8">
        {/* Top Header & Freelancer Profile Switcher */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <UserCheck className="h-3.5 w-3.5" />
              <span>Freelancer Review Studio</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Freelancer Portal
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Audit incoming requests with Agent 1, inspect verbatim quote
              highlights, and export grounded briefs without hallucinations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="freelancer-switcher"
              className="text-xs font-semibold text-slate-600"
            >
              Viewing as:
            </label>
            <select
              id="freelancer-switcher"
              value={selectedFreelancerId}
              onChange={(e) => {
                setSelectedFreelancerId(e.target.value);
                setSelectedProjectId(null);
                setFocusedSpan(null);
                setAnalyzeError(null);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 shadow-2xs focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
            >
              <option value="all">
                All Freelancers ({projects.length} incoming)
              </option>
              {FREELANCERS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} — {f.role} ({countsByFreelancer[f.id] ?? 0})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setInboxCollapsed((v) => !v)}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 lg:inline-flex"
            >
              {inboxCollapsed ? (
                <>
                  <PanelLeftOpen className="h-3.5 w-3.5" />
                  Show Inbox ({visibleProjects.length})
                </>
              ) : (
                <>
                  <PanelLeftClose className="h-3.5 w-3.5" />
                  Focus Studio
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void fetchProjects("Refreshed inbox")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {/* Selected freelancer mini banner */}
        {activeFreelancerProfile && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <FreelancerAvatar
                initials={activeFreelancerProfile.avatarInitials}
                accentColor={activeFreelancerProfile.accentColor}
              />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {activeFreelancerProfile.name}
                </p>
                <p className="text-xs text-slate-600">
                  {activeFreelancerProfile.role} ·{" "}
                  {activeFreelancerProfile.hourlyBand} ·{" "}
                  {activeFreelancerProfile.availability}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeFreelancerProfile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-emerald-200/70 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-900"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Main Split Workspace */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left Incoming Inbox */}
          {!inboxCollapsed && (
            <aside className="space-y-3 lg:col-span-3">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Inbox className="h-4 w-4 text-emerald-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Incoming Projects
                    </h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {visibleProjects.length}
                  </span>
                </div>

                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter client or project..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8.5 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>

                <div className="mt-3 space-y-2">
                  {visibleProjects.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                      <p className="text-xs font-semibold text-slate-700">
                        No projects in this inbox yet
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Submit a request from the Client Portal to see it appear
                        here live.
                      </p>
                    </div>
                  ) : (
                    visibleProjects.map((project) => {
                      const assigned = getFreelancerById(project.freelancerId);
                      const isSelected = activeProject?.id === project.id;
                      const isFresh = freshProjectId === project.id;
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
                            "w-full rounded-xl border p-3 text-left transition-all",
                            isSelected
                              ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/15"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-1 text-xs font-bold text-slate-900 sm:text-sm">
                              {project.projectName}
                            </h3>
                            {isFresh && (
                              <span className="shrink-0 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                NEW
                              </span>
                            )}
                          </div>

                          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                            {project.clientName}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <StatusBadge status={project.status} />
                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              {project.referenceImages.length > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-medium text-indigo-700">
                                  <ImageIcon className="h-3 w-3" />
                                  {project.referenceImages.length}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="h-3 w-3" />
                                {formatRelativeTime(project.updatedAt)}
                              </span>
                            </div>
                          </div>

                          {selectedFreelancerId === "all" && assigned && (
                            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              <span>{assigned.name}</span>
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>
          )}

          {/* Right Project Workspace */}
          <section
            className={cn(inboxCollapsed ? "lg:col-span-12" : "lg:col-span-9")}
          >
            {activeProject ? (
              <div className="space-y-5">
                {/* Project Header Card */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-xl font-bold tracking-tight text-slate-950">
                          {activeProject.projectName}
                        </h2>
                        <StatusBadge status={activeProject.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Client:{" "}
                        <strong className="font-semibold text-slate-800">
                          {activeProject.clientName}
                        </strong>{" "}
                        · Received {formatRelativeTime(activeProject.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => void handleRunAudit(activeProject)}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Auditing Request...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" />
                            {activeProject.briefAnalysis
                              ? "Re-run Agent 1 Audit"
                              : "Run Agent 1 Brief Audit"}
                          </>
                        )}
                      </button>

                      {(() => {
                        const assigned = getFreelancerById(
                          activeProject.freelancerId
                        );
                        if (!assigned) return null;
                        return (
                          <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex">
                            <FreelancerAvatar
                              initials={assigned.avatarInitials}
                              accentColor={assigned.accentColor}
                              size="sm"
                            />
                            <div className="text-xs">
                              <p className="font-semibold text-slate-900">
                                {assigned.name}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {assigned.role}
                              </p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {analyzeError && (
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{analyzeError}</span>
                    </div>
                  )}

                  {(() => {
                    const latestQaUpdate = [...activeProject.revisionLog]
                      .reverse()
                      .find((evt) => evt.actor === "agent_2");
                    if (!latestQaUpdate) return null;
                    return (
                      <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <div>
                            <strong className="font-semibold">
                              Latest Client Q&amp;A Update:
                            </strong>{" "}
                            {latestQaUpdate.summary}
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] text-emerald-700">
                          {formatRelativeTime(latestQaUpdate.timestamp)}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Studio Sub-Navigation */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          {
                            id: "studio",
                            label: "Brief & Audit Studio",
                            icon: Sparkles,
                          },
                          {
                            id: "checklist",
                            label:
                              activeProject.checklist.length > 0
                                ? `Checklist (${Math.round(
                                    (activeProject.checklist.filter(
                                      (i) => i.completed
                                    ).length /
                                      activeProject.checklist.length) *
                                      100
                                  )}%)`
                                : "Checklist (0)",
                            icon: CheckSquare,
                          },
                          {
                            id: "prototype",
                            label: (() => {
                              const openRevs =
                                activeProject.prototypeCanvas?.submittedRevisions.filter(
                                  (r) => !r.appliedByFreelancer
                                ).length ?? 0;
                              if (openRevs > 0) {
                                return `Canvas Revisions (${openRevs} New)`;
                              }
                              return activeProject.prototypeCanvas
                                ? `Prototype Canvas (${activeProject.prototypeCanvas.currentPages.length}p)`
                                : "Prototype & Canvas";
                            })(),
                            icon: Paintbrush,
                          },
                          {
                            id: "timeline",
                            label: `Timeline (${activeProject.revisionLog.length})`,
                            icon: History,
                          },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = studioTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setStudioTab(tab.id)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                              active
                                ? "bg-slate-900 text-white shadow-2xs"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {studioTab === "studio" && activeProject.briefAnalysis && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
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
                              "rounded-md px-2.5 py-1 font-medium transition-colors",
                              rightPaneView === mode.id
                                ? "bg-white text-slate-900 shadow-2xs"
                                : "text-slate-500 hover:text-slate-800"
                            )}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* STUDIO TAB: Sticky Left SourcePane + Right Audit & Editable Brief */}
                {studioTab === "studio" && (
                  <div className="grid items-start gap-5 xl:grid-cols-12">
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

                    <div className="space-y-5 xl:col-span-7">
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
                        <div className="rounded-2xl border border-dashed border-emerald-300 bg-white p-8 text-center shadow-xs">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                            <Sparkles className="h-6 w-6" />
                          </div>
                          <h3 className="mt-4 text-lg font-bold text-slate-900">
                            Ready to Audit with Agent 1
                          </h3>
                          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                            Run our Multimodal Brief &amp; Requirement
                            Extraction Agent + Deterministic Grounding Verifier
                            to highlight confirmed facts, catch vague wording
                            and contradictions, and draft a hallucination-free
                            brief.
                          </p>
                          <button
                            type="button"
                            disabled={isAnalyzing}
                            onClick={() => void handleRunAudit(activeProject)}
                            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {isAnalyzing ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Running Grounded Audit...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-4 w-4" />
                                Run Agent 1 Brief Audit
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* CHECKLIST TAB: Interactive Tickable Deliverables & Progress Tracker */}
                {studioTab === "checklist" && (
                  <ProgressChecklist
                    project={activeProject}
                    onProjectUpdated={replaceProjectInState}
                  />
                )}

                {/* PROTOTYPE TAB: Agent 3 Prototype-to-Canvas Submitter + Preview */}
                {studioTab === "prototype" && (
                  <PrototypeSubmitter
                    key={activeProject.id}
                    project={activeProject}
                    onProjectUpdated={replaceProjectInState}
                  />
                )}

                {/* TIMELINE TAB */}
                {studioTab === "timeline" && (
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900">
                      Project Activity &amp; Audit Log
                    </h3>
                    <div className="mt-3 space-y-2">
                      {[...activeProject.revisionLog].reverse().map((evt) => (
                        <div
                          key={evt.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-700">
                              {evt.actor}
                            </span>
                            <span className="text-slate-700">
                              {evt.summary}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {formatRelativeTime(evt.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
                <Inbox className="mx-auto h-8 w-8 text-slate-300" />
                <h3 className="mt-3 text-sm font-bold text-slate-800">
                  No project selected
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Choose an incoming project from the inbox or submit one from
                  the Client Portal.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Lightbox Modal for Reference Images */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {lightboxImage.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  Reference Inspiration — Confirm with Client before treating as
                  hard requirement
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close image preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-slate-100 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.dataUrl}
                alt={lightboxImage.name}
                className="mx-auto max-h-[68vh] rounded-lg object-contain shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
