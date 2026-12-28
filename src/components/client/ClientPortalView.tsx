"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  FolderKanban,
  Image as ImageIcon,
  MessageSquareMore,
  Paintbrush,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { FREELANCERS, getFreelancerById } from "@/lib/freelancers";
import type { Project } from "@/lib/schema";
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
import { cn, formatRelativeTime } from "@/lib/utils";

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
  const [isLoading, setIsLoading] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string | null>(
    "Live Sync Ready"
  );

  const selectedFreelancer =
    getFreelancerById(selectedFreelancerId) ?? FREELANCERS[0];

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
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    saveProjectsCache(initialProjects);

    const unsubscribe = subscribeProjectSync(() => {
      void fetchProjects("Synced from Freelancer tab");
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

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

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
              references, and track clarifications &amp; prototypes.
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
            </button>
          </div>
        </div>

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

              {isLoading ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  Loading projects...
                </div>
              ) : projects.length === 0 ? (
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
            <div className="lg:col-span-8">
              {activeProject ? (
                <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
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

                  {/* Original Request */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Original Project Request
                    </h3>
                    <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800">
                      {activeProject.rawRequest}
                    </div>
                  </div>

                  {/* Reference Images */}
                  {activeProject.referenceImages.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Reference Images ({activeProject.referenceImages.length}
                        )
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

                  {/* Upcoming Phases Hooks (Phase 3 Q&A + Phase 4 Canvas) */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                        <MessageSquareMore className="h-4 w-4 text-amber-600" />
                        <span>Clarifying Questions (Agent 2)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-amber-800/90">
                        {activeProject.clarificationQuestions.length > 0
                          ? `${activeProject.clarificationQuestions.length} clarifying questions ready.`
                          : "Once the freelancer runs Agent 1, any missing or ambiguous items will appear here for you to confirm inline (Phase 3)."}
                      </p>
                    </div>

                    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
                        <Paintbrush className="h-4 w-4 text-indigo-600" />
                        <span>Interactive Prototype Canvas (Agent 3)</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-indigo-800/90">
                        {activeProject.prototypeCanvas
                          ? "Prototype canvas is ready for visual edits."
                          : "When the freelancer shares a prototype URL, all extracted pages will unlock here for live visual frontend editing (Phase 4)."}
                      </p>
                    </div>
                  </div>
                </div>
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
