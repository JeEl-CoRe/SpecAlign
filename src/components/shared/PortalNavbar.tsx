"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Briefcase,
  Cpu,
  ExternalLink,
  Layers,
  Radio,
  Sparkles,
  UserRound,
} from "lucide-react";
import type { ProviderStatus } from "@/lib/ai/provider";
import { cn } from "@/lib/utils";

interface PortalNavbarProps {
  activePortal: "launcher" | "client" | "freelancer";
  lastSyncLabel?: string | null;
}

const PROVIDER_LABELS: Record<ProviderStatus["primaryProvider"], string> = {
  google: "Google AI Studio ($0)",
  groq: "Groq Free Tier ($0)",
  ollama: "Local Ollama ($0)",
  heuristic: "Zero-Key Heuristic ($0)",
};

export function PortalNavbar({
  activePortal,
  lastSyncLabel,
}: PortalNavbarProps) {
  const [aiStatus, setAiStatus] = useState<ProviderStatus | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai-status")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (active && payload?.status) {
          setAiStatus(payload.status as ProviderStatus);
        }
      })
      .catch(() => {
        // Ignore transient status fetch issues
      });
    return () => {
      active = false;
    };
  }, []);

  const counterpartHref =
    activePortal === "client"
      ? "/freelancer"
      : activePortal === "freelancer"
        ? "/client"
        : null;
  const counterpartLabel =
    activePortal === "client"
      ? "Open Freelancer Tab"
      : activePortal === "freelancer"
        ? "Open Client Tab"
        : null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <Layers className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight">
                BriefReady
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Grounded Briefs &amp; Canvas
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 md:flex">
            <Link
              href="/"
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                activePortal === "launcher"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Launcher
            </Link>
            <Link
              href="/client"
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                activePortal === "client"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <UserRound className="h-3.5 w-3.5" />
              Client Portal
            </Link>
            <Link
              href="/freelancer"
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                activePortal === "freelancer"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Freelancer Portal
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {lastSyncLabel && (
            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 lg:flex">
              <Radio className="h-3 w-3 animate-pulse" />
              <span>{lastSyncLabel}</span>
            </div>
          )}

          <div
            title={
              aiStatus
                ? `Model: ${aiStatus.primaryModelId} · Vision: ${aiStatus.supportsVision ? "Enabled" : "Text/Fallback"}`
                : "Checking $0 AI Engine"
            }
            className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 sm:flex"
          >
            <Cpu className="h-3 w-3 text-indigo-600" />
            <span>
              {aiStatus
                ? PROVIDER_LABELS[aiStatus.primaryProvider]
                : "$0 AI Engine"}
            </span>
          </div>

          {counterpartHref && counterpartLabel && (
            <a
              href={counterpartHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              <span>{counterpartLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
