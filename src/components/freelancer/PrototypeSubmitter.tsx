"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Paintbrush,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  DEMO_PROTOTYPE_PACKS,
  inferDemoPreset,
  type DemoPresetId,
} from "@/lib/canvas/demo-prototypes";
import { SAMPLE_DEMO_PROTOTYPE_HTML } from "@/lib/samples";
import type { Project } from "@/lib/schema";
import { broadcastProjectSync } from "@/lib/client-sync";
import { InteractiveCanvas } from "@/components/canvas/InteractiveCanvas";
import { RevisionDiffPanel } from "@/components/freelancer/RevisionDiffPanel";
import { cn, formatRelativeTime } from "@/lib/utils";

interface PrototypeSubmitterProps {
  project: Project;
  onProjectUpdated: (project: Project) => void;
}

type InputMode = "url" | "html" | "demo";

export function PrototypeSubmitter({
  project,
  onProjectUpdated,
}: PrototypeSubmitterProps) {
  const [mode, setMode] = useState<InputMode>("demo");
  const [url, setUrl] = useState(
    project.prototypeCanvas?.sourceMode === "url"
      ? project.prototypeCanvas.sourceUrl
      : ""
  );
  const [rawHtml, setRawHtml] = useState("");
  const [demoPreset, setDemoPreset] = useState<DemoPresetId>(() =>
    inferDemoPreset(project.projectName, project.rawRequest)
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === "url" && !url.trim()) {
      setErrorMsg("Please enter a public http:// or https:// prototype URL.");
      return;
    }
    if (mode === "html" && rawHtml.trim().length < 20) {
      setErrorMsg("Please paste valid HTML markup (or load the sample HTML).");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await fetch("/api/prototype-canvas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          mode,
          ...(mode === "url" ? { url: url.trim() } : {}),
          ...(mode === "html" ? { rawHtml } : {}),
          ...(mode === "demo" ? { demoPreset } : {}),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(
          payload?.error || "Failed to generate Prototype Canvas."
        );
      }

      const updated = payload.project as Project;
      broadcastProjectSync("canvas_updated", updated.id);
      onProjectUpdated(updated);
      setSuccessMsg(
        `Generated ${payload.pageCount}-page Interactive Canvas (${payload.sectionCount} editable sections) and pushed it live to the Client Portal!`
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Could not build Prototype Canvas."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Submitter Form Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <Paintbrush className="h-3.5 w-3.5" />
              <span>Agent 3 · Prototype-to-Canvas Ingestion</span>
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              Convert Prototype into Multi-Page Editable Client Canvas
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Submit a live staging URL, paste exported HTML, or launch a
              built-in 4-page demo prototype. Agent 3 extracts all pages so your
              client can visually edit copy, colors, and sections.
            </p>
          </div>

          <a
            href="/client"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Open Client Tab
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Mode Selector */}
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {(
            [
              {
                id: "url",
                label: "Live Prototype URL",
                desc: "SSRF-safe crawl (up to 6 pages)",
                icon: Globe,
              },
              {
                id: "html",
                label: "Paste Raw HTML",
                desc: "Direct cheerio parse, offline",
                icon: Code2,
              },
              {
                id: "demo",
                label: "Built-In Demo Prototype",
                desc: "4-page instant offline preview",
                icon: Layers,
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMode(opt.id);
                  setErrorMsg(null);
                }}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all",
                  active
                    ? "border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/15"
                    : "border-slate-200 bg-white hover:border-slate-300"
                )}
              >
                <div
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    active
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-slate-500">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-4">
          {mode === "url" && (
            <div>
              <label
                htmlFor="prototype-url"
                className="block text-xs font-semibold text-slate-700"
              >
                Public Prototype URL (http:// or https://)
              </label>
              <input
                id="prototype-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://my-staging-preview.vercel.app"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                SSRF-guarded: private IPs, localhost, and non-HTTP protocols are
                blocked automatically; crawls up to 6 same-origin pages.
              </p>
            </div>
          )}

          {mode === "html" && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="prototype-html"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Raw HTML Prototype Markup
                </label>
                <button
                  type="button"
                  onClick={() => setRawHtml(SAMPLE_DEMO_PROTOTYPE_HTML)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Load sample HTML
                </button>
              </div>
              <textarea
                id="prototype-html"
                rows={6}
                value={rawHtml}
                onChange={(e) => setRawHtml(e.target.value)}
                placeholder="<!DOCTYPE html><html>...</html>"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}

          {mode === "demo" && (
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(Object.keys(DEMO_PROTOTYPE_PACKS) as DemoPresetId[]).map(
                (presetKey) => {
                  const pack = DEMO_PROTOTYPE_PACKS[presetKey];
                  const active = demoPreset === presetKey;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => setDemoPreset(pack.id)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition-all",
                        active
                          ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/15"
                          : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                      )}
                    >
                      <p className="text-xs font-bold text-slate-900">
                        {pack.name}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                        {pack.description}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500">
              {project.prototypeCanvas
                ? `Last generated ${formatRelativeTime(project.prototypeCanvas.generatedAt)} · ${project.prototypeCanvas.currentPages.length} pages`
                : "No prototype canvas generated yet."}
            </span>
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building Multi-Page Canvas...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {project.prototypeCanvas
                    ? "Rebuild Client Canvas"
                    : "Generate Editable Client Canvas"}
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Client Canvas Revisions Diff Panel */}
      {project.prototypeCanvas && (
        <RevisionDiffPanel
          key={`revisions-${project.prototypeCanvas.submittedRevisions.length}-${project.updatedAt}`}
          project={project}
          canvas={project.prototypeCanvas}
          onProjectUpdated={onProjectUpdated}
        />
      )}

      {/* Freelancer Read-Only Live Preview of Generated / Client-Edited Canvas */}
      {project.prototypeCanvas && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Live Preview of Client&apos;s Edited Canvas
              </h4>
              <p className="text-xs text-slate-500">
                Switch tabs below to inspect every page with the client&apos;s
                latest visual edits applied.
              </p>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-semibold text-sky-800">
              {project.prototypeCanvas.currentPages.length} Pages Extracted
            </span>
          </div>

          <InteractiveCanvas
            key={`freelancer-preview-${project.prototypeCanvas.generatedAt}-${project.updatedAt}`}
            project={project}
            canvas={project.prototypeCanvas}
            readOnly
          />
        </div>
      )}
    </div>
  );
}
