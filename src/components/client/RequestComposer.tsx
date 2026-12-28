"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { FreelancerProfile } from "@/lib/freelancers";
import {
  compressImageFile,
  type CompressedImageResult,
} from "@/lib/image-compression";
import { SAMPLE_CLIENT_REQUESTS, type SampleClientRequest } from "@/lib/samples";
import type { Project } from "@/lib/schema";
import { broadcastProjectSync } from "@/lib/client-sync";
import { FreelancerAvatar } from "@/components/shared/FreelancerAvatar";
import { cn, formatBytes } from "@/lib/utils";

interface RequestComposerProps {
  selectedFreelancer: FreelancerProfile;
  onSelectFreelancerById: (freelancerId: string) => void;
  onProjectCreated: (project: Project) => void;
}

const MAX_IMAGES = 6;

export function RequestComposer({
  selectedFreelancer,
  onSelectFreelancerById,
  onProjectCreated,
}: RequestComposerProps) {
  const [clientName, setClientName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [rawRequest, setRawRequest] = useState("");
  const [images, setImages] = useState<CompressedImageResult[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdProject, setCreatedProject] = useState<Project | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleApplySample = (sample: SampleClientRequest) => {
    setClientName(sample.clientName);
    setProjectName(sample.label);
    setRawRequest(sample.rawRequest);
    onSelectFreelancerById(sample.recommendedFreelancerId);
    setErrorMessage(null);
    setCreatedProject(null);
  };

  const processFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((file) =>
      file.type.startsWith("image/")
    );
    if (incoming.length === 0) {
      setErrorMessage("Please choose valid image files (PNG, JPG, WebP, GIF).");
      return;
    }

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setErrorMessage(`You can attach up to ${MAX_IMAGES} reference images.`);
      return;
    }

    setErrorMessage(null);
    setIsCompressing(true);

    try {
      const toProcess = incoming.slice(0, remainingSlots);
      const compressed = await Promise.all(
        toProcess.map((file) => compressImageFile(file))
      );
      setImages((prev) => [...prev, ...compressed]);
      if (incoming.length > remainingSlots) {
        setErrorMessage(
          `Attached the first ${remainingSlots} image${remainingSlots === 1 ? "" : "s"} (limit ${MAX_IMAGES}).`
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Failed to process uploaded image."
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setCreatedProject(null);

    if (!clientName.trim()) {
      setErrorMessage("Please enter your name or company name.");
      return;
    }
    if (rawRequest.trim().length < 10) {
      setErrorMessage(
        "Please describe what you want to build (at least 10 characters)."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          freelancerId: selectedFreelancer.id,
          clientName: clientName.trim(),
          projectName: projectName.trim() || undefined,
          rawRequest: rawRequest.trim(),
          referenceImages: images.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            dataUrl: img.dataUrl,
            width: img.width,
            height: img.height,
            sizeBytes: img.sizeBytes,
          })),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Could not submit project request.");
      }

      const project = payload.project as Project;
      broadcastProjectSync("project_created", project.id);
      setCreatedProject(project);
      onProjectCreated(project);
      setClientName("");
      setProjectName("");
      setRawRequest("");
      setImages([]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while submitting your request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Sparkles className="h-3.5 w-3.5" />
            Step 2 · Describe Your Project
          </span>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Project Request &amp; Reference Images
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Write naturally — even if your notes are rough. BriefReady never
            guesses missing details; it asks clear follow-ups instead.
          </p>
        </div>

        {/* Selected freelancer badge */}
        <div className="flex items-center gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3.5 py-2.5">
          <FreelancerAvatar
            initials={selectedFreelancer.avatarInitials}
            accentColor={selectedFreelancer.accentColor}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-indigo-700">
              Sending to
            </p>
            <p className="truncate text-sm font-bold text-slate-900">
              {selectedFreelancer.name}
            </p>
          </div>
        </div>
      </div>

      {/* Quick-load sample requests */}
      <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Try a realistic sample request:
          </span>
          <span className="text-[11px] text-slate-500">
            Tests ambiguity detection, contradiction trapping &amp; partial
            grounding
          </span>
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {SAMPLE_CLIENT_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleApplySample(sample)}
              className="group rounded-xl border border-slate-200 bg-white p-3 text-left transition-all hover:border-indigo-300 hover:shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 group-hover:text-indigo-700">
                  {sample.label}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {sample.badge}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                {sample.summary}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="client-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Your Name / Company <span className="text-rose-500">*</span>
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Priya Nair (PulseMetrics)"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label
              htmlFor="project-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Project Title{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="project-name"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., PulseMetrics Launch Website"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="raw-request"
              className="block text-xs font-semibold text-slate-700"
            >
              What do you want to build?{" "}
              <span className="text-rose-500">*</span>
            </label>
            <span className="font-mono text-[11px] text-slate-400">
              {rawRequest.length} chars
            </span>
          </div>
          <textarea
            id="raw-request"
            rows={7}
            value={rawRequest}
            onChange={(e) => setRawRequest(e.target.value)}
            placeholder="Paste your rough notes, chat message, or project goals here — pages, features, deadline, budget, or anything you already know..."
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* Reference Image Uploader */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-slate-700">
              Reference Images{" "}
              <span className="font-normal text-slate-400">
                (optional · up to {MAX_IMAGES} images, auto-compressed to
                &le;800px WebP/JPEG at $0)
              </span>
            </label>
            <span className="text-[11px] font-medium text-slate-500">
              {images.length}/{MAX_IMAGES} attached
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={cn(
              "mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
              isDragging
                ? "border-indigo-500 bg-indigo-50/70"
                : "border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void processFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />

            {isCompressing ? (
              <div className="flex items-center gap-2 text-sm font-medium text-indigo-700">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Compressing reference images client-side...</span>
              </div>
            ) : (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-2xs ring-1 ring-slate-200">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-sm font-medium text-slate-800">
                  Drop inspiration screenshots, sketches, or wireframes here
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  or click to browse · resized in your browser so uploads stay
                  fast and free
                </p>
              </>
            )}
          </div>

          {images.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((img, idx) => (
                <div
                  key={`${img.name}-${idx}`}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-800">
                        {img.name}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {img.width}×{img.height} · {formatBytes(img.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove ${img.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            Visual cues from reference images are tagged as{" "}
            <strong className="font-medium text-slate-700">
              Reference Inspiration — Confirm with Client
            </strong>{" "}
            so AI never treats inspiration as unconfirmed requirements.
          </p>
        </div>

        {/* Error & Success banners */}
        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {createdProject && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">
                  Request sent to {selectedFreelancer.name}!
                </p>
                <p className="text-xs text-emerald-800">
                  &ldquo;{createdProject.projectName}&rdquo; is now synced live
                  to the Freelancer Portal.
                </p>
              </div>
            </div>
            <a
              href="/freelancer"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              View in Freelancer Tab
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Stored locally at $0 cost and synced immediately across browser tabs.
          </p>
          <button
            type="submit"
            disabled={isSubmitting || isCompressing}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending Request...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Send Request to {selectedFreelancer.name}
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
