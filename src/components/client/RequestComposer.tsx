"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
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
    <section
      aria-labelledby="step-2-heading"
      className="grid grid-cols-1 items-start gap-8 border-t border-[#111111] pt-8 lg:grid-cols-12"
    >
      {/* Left 8 Columns: Paper Composer Card */}
      <form
        id="client-request-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-6 border border-[#D1D1CD] bg-white p-6 sm:p-8 lg:col-span-8"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-[#D1D1CD] pb-4 sm:flex-row sm:items-end">
          <div>
            <h2
              id="step-2-heading"
              className="text-[24px] font-semibold leading-[30px] tracking-[-0.015em] text-[#111111]"
            >
              02. Describe your project
            </h2>
            <p className="mt-1 text-[14px] text-[#525252]">
              Write naturally — even rough notes work. Missing details are
              flagged to confirm instead of guessed.
            </p>
          </div>
        </div>

        {/* Sample Examples Row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-[#D1D1CD] bg-[#F4F4F2] px-4 py-3">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#525252]">
            Try example:
          </span>
          {SAMPLE_CLIENT_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleApplySample(sample)}
              title={sample.summary}
              className="text-[13px] font-semibold text-[#C83223] transition-colors duration-100 hover:text-[#111111] hover:underline"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Name & Title Inputs */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold text-[#111111]">
              Your Name or Company <span className="text-[#C83223]">*</span>
            </span>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Elena Rossi (Flour & Ember)"
              className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-4 py-3 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[14px] font-semibold text-[#111111]">
              Project Title{" "}
              <span className="font-normal text-[#737370]">(optional)</span>
            </span>
            <input
              id="project-title"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Bakery Launch Website"
              className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-4 py-3 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
            />
          </label>
        </div>

        {/* Project Notes Textarea */}
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#111111]">
              What do you want to build?{" "}
              <span className="text-[#C83223]">*</span>
            </span>
            <span className="font-mono text-[11px] text-[#737370] tabular-nums">
              {rawRequest.length} chars
            </span>
          </div>
          <textarea
            id="raw-request"
            rows={6}
            value={rawRequest}
            onChange={(e) => setRawRequest(e.target.value)}
            placeholder="Share your goals, pages you need, key features, deadline, or budget..."
            className="w-full rounded-[2px] border border-[#D1D1CD] bg-white px-4 py-3 text-[14px] leading-[21px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
          />
        </label>

        {/* Reference Images Dropzone */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-semibold text-[#111111]">
              Reference Images{" "}
              <span className="font-normal text-[#737370]">(optional)</span>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#525252] tabular-nums">
              {images.length} / {MAX_IMAGES} images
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
              "flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed p-6 text-center transition-colors duration-100",
              isDragging
                ? "border-[#111111] bg-[#ECECE9]"
                : "border-[#D1D1CD] bg-[#F4F4F2] hover:border-[#111111]"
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
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#111111]">
                <Loader2 className="h-4 w-4 animate-spin text-[#C83223]" />
                <span>Compressing images...</span>
              </div>
            ) : (
              <>
                <ImagePlus className="h-5 w-5 text-[#525252]" />
                <p className="text-[14px] font-medium text-[#111111]">
                  Drop inspiration screenshots or sketches here
                </p>
                <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#525252]">
                  Up to {MAX_IMAGES} images · Compressed in browser · Marked as
                  inspiration only
                </span>
              </>
            )}
          </div>

          {images.length > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((img, idx) => (
                <div
                  key={`${img.name}-${idx}`}
                  className="border border-[#D1D1CD] bg-white"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#ECECE9]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#111111]">
                        {img.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#525252] tabular-nums">
                        {img.width}×{img.height} · {formatBytes(img.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-[#525252] transition-colors duration-100 hover:text-[#B91C1C]"
                      aria-label={`Remove ${img.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Error & Success Feedback */}
        {errorMessage && (
          <div className="flex items-start gap-2.5 border border-[#B91C1C] bg-[#FDECE9] px-4 py-3 text-[13px] text-[#69120A]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {createdProject && (
          <div className="flex flex-col justify-between gap-3 border border-[#15803D] bg-[#15803D]/5 px-4 py-3.5 text-[13px] text-[#111111] sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <div>
                <p className="font-semibold">
                  Request sent to {selectedFreelancer.name}
                </p>
                <p className="text-xs text-[#525252]">
                  &ldquo;{createdProject.projectName}&rdquo; is live in the
                  Freelancer Portal.
                </p>
              </div>
            </div>
            <a
              href="/freelancer"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-100 hover:bg-[#C83223]"
            >
              Open Freelancer Tab
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </form>

      {/* Right 4 Columns: Sticky Architectural Summary Card */}
      <aside className="flex flex-col gap-6 border-2 border-[#111111] bg-white p-6 sm:p-8 lg:sticky lg:top-6 lg:col-span-4">
        <div className="flex flex-col gap-1 border-b border-[#D1D1CD] pb-4">
          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
            Sending To
          </span>
          <h3 className="text-[18px] font-semibold leading-6 text-[#111111]">
            {selectedFreelancer.name}
          </h3>
          <p className="text-[14px] text-[#525252]">{selectedFreelancer.role}</p>
          <p className="mt-1 font-mono text-[12px] text-[#111111] tabular-nums">
            {selectedFreelancer.hourlyBand} · {selectedFreelancer.responseTime}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
            What happens next
          </span>
          <ul className="flex flex-col gap-2.5 text-[14px] leading-[21px] text-[#111111]">
            <li className="flex items-baseline gap-2.5">
              <span className="font-mono text-[12px] font-medium text-[#C83223]">
                01
              </span>
              <span>Your notes become a structured, quote-cited brief.</span>
            </li>
            <li className="flex items-baseline gap-2.5">
              <span className="font-mono text-[12px] font-medium text-[#C83223]">
                02
              </span>
              <span>Missing details are flagged to confirm with you.</span>
            </li>
            <li className="flex items-baseline gap-2.5">
              <span className="font-mono text-[12px] font-medium text-[#C83223]">
                03
              </span>
              <span>
                Track build progress &amp; edit prototype pages visually.
              </span>
            </li>
          </ul>
        </div>

        <button
          type="submit"
          form="client-request-form"
          disabled={isSubmitting || isCompressing}
          className="inline-flex w-full items-center justify-between rounded-[2px] bg-[#C83223] px-6 py-4 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#E2E2DE] disabled:text-[#737370]"
        >
          {isSubmitting ? (
            <>
              <span>Sending Request...</span>
              <Loader2 className="h-4 w-4 animate-spin" />
            </>
          ) : (
            <>
              <span>Send Request to {selectedFreelancer.name}</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </aside>
    </section>
  );
}
