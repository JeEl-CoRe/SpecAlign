"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Code2,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  ShieldCheck,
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
        `Generated ${payload.pageCount}-page Interactive Canvas (${payload.sectionCount} editable sections) and pushed it live to the Client Portal.`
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
    <div className="space-y-6">
      {/* Client Canvas Revisions Diff Panel (Prominent when revisions exist) */}
      {project.prototypeCanvas &&
        project.prototypeCanvas.submittedRevisions.length > 0 && (
          <RevisionDiffPanel
            key={`revisions-${project.prototypeCanvas.submittedRevisions.length}-${project.updatedAt}`}
            project={project}
            canvas={project.prototypeCanvas}
            onProjectUpdated={onProjectUpdated}
          />
        )}

      {/* Submitter Form Card */}
      <section className="border-2 border-[#111111] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D1D1CD] pb-4">
          <div>
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
              Live Prototype
            </span>
            <h3 className="mt-0.5 text-[20px] font-semibold text-[#111111]">
              Share build for client visual review
            </h3>
            <p className="mt-1 text-[13px] text-[#525252]">
              Submit a live staging URL, paste exported HTML, or load a 4-page
              demo prototype. All discovered pages become visually editable in
              the Client Portal.
            </p>
          </div>

          <a
            href="/client"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#111111] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition-colors duration-100 hover:bg-[#ECECE9]"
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
                desc: "Direct parse, offline ready",
                icon: Code2,
              },
              {
                id: "demo",
                label: "Built-In Demo Prototype",
                desc: "4-page instant preview",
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
                  "flex items-start gap-2.5 p-3.5 text-left transition-colors duration-100",
                  active
                    ? "border-2 border-[#111111] bg-[#F4F4F2]"
                    : "border border-[#D1D1CD] bg-white hover:border-[#111111]"
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    active ? "text-[#C83223]" : "text-[#525252]"
                  )}
                />
                <div>
                  <p className="text-[13px] font-semibold text-[#111111]">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-[#525252]">{opt.desc}</p>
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
                className="block text-[13px] font-semibold text-[#111111]"
              >
                Public Prototype URL (http:// or https://)
              </label>
              <input
                id="prototype-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://my-staging-preview.vercel.app"
                className="mt-1.5 w-full rounded-[2px] border border-[#D1D1CD] bg-white px-4 py-3 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
              />
              <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-[#525252]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                Private IPs, localhost, and non-HTTP protocols are blocked
                automatically.
              </p>
            </div>
          )}

          {mode === "html" && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="prototype-html"
                  className="block text-[13px] font-semibold text-[#111111]"
                >
                  Raw HTML Prototype Markup
                </label>
                <button
                  type="button"
                  onClick={() => setRawHtml(SAMPLE_DEMO_PROTOTYPE_HTML)}
                  className="text-xs font-semibold text-[#C83223] hover:underline"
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
                className="mt-1.5 w-full rounded-[2px] border border-[#D1D1CD] bg-[#F4F4F2] px-3.5 py-2.5 font-mono text-xs text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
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
                        "p-3.5 text-left transition-colors duration-100",
                        active
                          ? "border-2 border-[#111111] bg-[#F4F4F2]"
                          : "border border-[#D1D1CD] bg-white hover:border-[#111111]"
                      )}
                    >
                      <p className="text-[13px] font-semibold text-[#111111]">
                        {pack.name}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-[#525252]">
                        {pack.description}
                      </p>
                    </button>
                  );
                }
              )}
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 border border-[#B91C1C] bg-[#FDECE9] px-3.5 py-2.5 text-xs text-[#69120A]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 border border-[#15803D] bg-[#15803D]/5 px-3.5 py-2.5 text-xs text-[#111111]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D1D1CD] pt-4">
            <span className="font-mono text-[11px] text-[#525252]">
              {project.prototypeCanvas
                ? `Published ${formatRelativeTime(project.prototypeCanvas.generatedAt)} · ${project.prototypeCanvas.currentPages.length} pages`
                : "No prototype published yet."}
            </span>
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-2 rounded-[2px] bg-[#C83223] px-5 py-3 text-[13px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building Multi-Page Canvas...
                </>
              ) : (
                <>
                  <span>
                    {project.prototypeCanvas
                      ? "Publish Updated Canvas to Client"
                      : "Publish Editable Canvas to Client"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* If canvas exists without revisions yet, show the helpful placeholder */}
      {project.prototypeCanvas &&
        project.prototypeCanvas.submittedRevisions.length === 0 && (
          <RevisionDiffPanel
            project={project}
            canvas={project.prototypeCanvas}
            onProjectUpdated={onProjectUpdated}
          />
        )}

      {/* Read-Only Live Preview of Client's Edited Canvas */}
      {project.prototypeCanvas && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-[16px] font-semibold text-[#111111]">
                Live Preview of Client&apos;s Edited Canvas
              </h4>
              <p className="text-[13px] text-[#525252]">
                Switch tabs below to inspect every page with the client&apos;s
                latest visual edits.
              </p>
            </div>
            <span className="bg-[#ECECE9] px-2.5 py-1 font-mono text-[11px] font-medium uppercase text-[#111111]">
              {project.prototypeCanvas.currentPages.length} Pages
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
