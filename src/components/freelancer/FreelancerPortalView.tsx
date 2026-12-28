"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Clock,
  FileSearch,
  History,
  Image as ImageIcon,
  Inbox,
  Paintbrush,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { FREELANCERS, getFreelancerById } from "@/lib/freelancers";
import type { Project, ReferenceImage } from "@/lib/schema";
import {
  loadProjectsCache,
  saveProjectsCache,
  subscribeProjectSync,
} from "@/lib/client-sync";
import { PortalNavbar } from "@/components/shared/PortalNavbar";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FreelancerAvatar } from "@/components/shared/FreelancerAvatar";
import { cn, formatBytes, formatRelativeTime } from "@/lib/utils";

type StudioTab = "source" | "brief" | "checklist" | "prototype";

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
  const [studioTab, setStudioTab] = useState<StudioTab>("source");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string | null>(
    "Live Sync Ready"
  );
  const [freshProjectId, setFreshProjectId] = useState<string | null>(null);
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
      } finally {
        setIsLoading(false);
      }
    },
    [selectedFreelancerId]
  );

  useEffect(() => {
    saveProjectsCache(initialProjects);

    const unsubscribe = subscribeProjectSync((msg) => {
      if (msg.type === "project_created") {
        void fetchProjects("New client request received!", msg.projectId);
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

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNavbar activePortal="freelancer" lastSyncLabel={lastSyncLabel} />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Top Header & Freelancer Profile Switcher */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <UserCheck className="h-3.5 w-3.5" />
              <span>Freelancer Studio · Phase 1 Inbox Shell</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Freelancer Portal
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Switch your freelancer profile to review assigned client requests,
              reference images, grounded briefs, and live Canvas revisions.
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
          <aside className="space-y-3 lg:col-span-4">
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
                {isLoading ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-center text-xs text-slate-500">
                    Loading incoming projects...
                  </div>
                ) : visibleProjects.length === 0 ? (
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
                          if (isFresh) setFreshProjectId(null);
                        }}
                        className={cn(
                          "w-full rounded-xl border p-3.5 text-left transition-all",
                          isSelected
                            ? "border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/15"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-1 text-sm font-bold text-slate-900">
                            {project.projectName}
                          </h3>
                          {isFresh && (
                            <span className="shrink-0 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              NEW
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 truncate text-xs font-medium text-slate-600">
                          {project.clientName}
                        </p>

                        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                          {project.rawRequest}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <StatusBadge status={project.status} />
                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            {project.referenceImages.length > 0 && (
                              <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                                <ImageIcon className="h-3 w-3" />
                                {project.referenceImages.length}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatRelativeTime(project.updatedAt)}
                            </span>
                          </div>
                        </div>

                        {selectedFreelancerId === "all" && assigned && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            <span>Assigned to {assigned.name}</span>
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </aside>

          {/* Right Project Workspace */}
          <section className="lg:col-span-8">
            {activeProject ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                {/* Project Header */}
                <div className="border-b border-slate-100 p-5 sm:p-6">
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

                  {/* Studio Sub-Navigation */}
                  <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
                    {(
                      [
                        {
                          id: "source",
                          label: "Source Request & Images",
                          icon: FileSearch,
                        },
                        {
                          id: "brief",
                          label: "Brief & Audit (Phase 2)",
                          icon: Sparkles,
                        },
                        {
                          id: "checklist",
                          label: "Checklist & Q&A (Phase 3)",
                          icon: CheckSquare,
                        },
                        {
                          id: "prototype",
                          label: "Prototype & Canvas (Phase 4–5)",
                          icon: Paintbrush,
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
                </div>

                {/* Tab Body */}
                <div className="p-5 sm:p-6">
                  {studioTab === "source" && (
                    <div className="space-y-6">
                      {/* Verbatim Request */}
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Original Verbatim Client Request
                          </h3>
                          <span className="font-mono text-[11px] text-slate-400">
                            {activeProject.rawRequest.length} chars · Grounding
                            Source
                          </span>
                        </div>
                        <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800">
                          {activeProject.rawRequest}
                        </div>
                      </div>

                      {/* Reference Images Gallery */}
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Client Reference Images (
                            {activeProject.referenceImages.length})
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Inspiration only until confirmed
                          </span>
                        </div>

                        {activeProject.referenceImages.length === 0 ? (
                          <div className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center text-xs text-slate-500">
                            No reference images attached to this request.
                          </div>
                        ) : (
                          <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {activeProject.referenceImages.map((img) => (
                              <button
                                key={img.id}
                                type="button"
                                onClick={() => setLightboxImage(img)}
                                className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-all hover:border-emerald-400 hover:shadow-xs"
                              >
                                <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={img.dataUrl}
                                    alt={img.name}
                                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                  />
                                </div>
                                <div className="px-2.5 py-2">
                                  <p className="truncate text-xs font-medium text-slate-800">
                                    {img.name}
                                  </p>
                                  <p className="font-mono text-[10px] text-slate-500">
                                    {img.width && img.height
                                      ? `${img.width}×${img.height}`
                                      : "Image"}
                                    {img.sizeBytes
                                      ? ` · ${formatBytes(img.sizeBytes)}`
                                      : ""}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Activity & Revision Timeline */}
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <History className="h-3.5 w-3.5" />
                          <span>Project Timeline</span>
                        </div>
                        <div className="mt-2.5 space-y-2">
                          {activeProject.revisionLog.map((evt) => (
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
                    </div>
                  )}

                  {studioTab === "brief" && (
                    <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-6">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Ready for Phase 2 · Agent 1
                      </span>
                      <h3 className="mt-3 text-base font-bold text-slate-900">
                        Multimodal Brief Extraction &amp; Grounding Verifier
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        In Phase 2,{" "}
                        <code className="font-mono text-xs text-slate-800">
                          POST /api/analyze
                        </code>{" "}
                        will run Agent 1 on this request and its{" "}
                        {activeProject.referenceImages.length} reference
                        image(s), verify every quote span deterministically,
                        flag ambiguities &amp; contradictions, and build the
                        one-click editable brief with explicit{" "}
                        <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs text-amber-900">
                          To be confirmed
                        </code>{" "}
                        markers.
                      </p>
                    </div>
                  )}

                  {studioTab === "checklist" && (
                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-6">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        Ready for Phase 3 · Agent 2
                      </span>
                      <h3 className="mt-3 text-base font-bold text-slate-900">
                        Client Q&amp;A Loop &amp; Tickable Progress Checklist
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        In Phase 3,{" "}
                        <code className="font-mono text-xs text-slate-800">
                          POST /api/clarify
                        </code>{" "}
                        will automatically promote client answers into confirmed
                        brief fields and keep your tickable deliverables
                        checklist synced live with the Client Portal.
                      </p>
                    </div>
                  )}

                  {studioTab === "prototype" && (
                    <div className="rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-6">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                        Ready for Phases 4 &amp; 5 · Agent 3
                      </span>
                      <h3 className="mt-3 text-base font-bold text-slate-900">
                        Prototype-to-Canvas &amp; Client Visual Revision Diffs
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        In Phases 4–5,{" "}
                        <code className="font-mono text-xs text-slate-800">
                          POST /api/prototype-canvas
                        </code>{" "}
                        will safely crawl your prototype URL into an editable
                        multi-page Canvas for the client and return exact
                        Before/After visual change diffs here.
                      </p>
                    </div>
                  )}
                </div>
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
