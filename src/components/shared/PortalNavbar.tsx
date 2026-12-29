"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { ProviderStatus } from "@/lib/ai/provider";
import { cn } from "@/lib/utils";

interface NavItem {
  id: string;
  label: string;
  count?: number;
  badge?: string;
  active: boolean;
  onClick: () => void;
}

interface PortalNavbarProps {
  activePortal: "launcher" | "client" | "freelancer";
  lastSyncLabel?: string | null;
  navItems?: NavItem[];
  rightExtra?: React.ReactNode;
}

const PROVIDER_SHORT: Record<ProviderStatus["primaryProvider"], string> = {
  google: "Google AI ($0)",
  groq: "Groq ($0)",
  ollama: "Ollama ($0)",
  heuristic: "Local Engine ($0)",
};

export function PortalNavbar({
  activePortal,
  lastSyncLabel,
  navItems,
  rightExtra,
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

  const switchHref =
    activePortal === "client"
      ? "/freelancer"
      : activePortal === "freelancer"
        ? "/client"
        : null;
  const switchLabel =
    activePortal === "client"
      ? "Switch to Freelancer"
      : activePortal === "freelancer"
        ? "Switch to Client"
        : null;

  return (
    <header className="w-full border-b border-[#D1D1CD] bg-[#D6D6D2]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-6 sm:gap-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-[#111111] transition-opacity duration-100 hover:opacity-80"
          >
            <span className="h-3 w-3 shrink-0 bg-[#C83223]" aria-hidden="true" />
            <span className="text-[18px] font-semibold leading-6 tracking-[-0.015em]">
              BriefReady
            </span>
          </Link>

          {navItems && navItems.length > 0 ? (
            <nav aria-label="Portal sections" className="flex items-center gap-6">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 pb-1 text-[14px] font-semibold leading-[18px] transition-colors duration-100",
                    item.active
                      ? "border-b-2 border-[#C83223] text-[#111111]"
                      : "border-b-2 border-transparent text-[#525252] hover:text-[#111111]"
                  )}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="bg-[#ECECE9] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#111111]">
                      {item.count}
                    </span>
                  )}
                  {item.badge && (
                    <span className="bg-[#C83223] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          ) : (
            <nav aria-label="Primary" className="flex items-center gap-6">
              <Link
                href="/client"
                className={cn(
                  "pb-1 text-[14px] font-semibold transition-colors duration-100",
                  activePortal === "client"
                    ? "border-b-2 border-[#C83223] text-[#111111]"
                    : "text-[#525252] hover:text-[#111111]"
                )}
              >
                Client Portal
              </Link>
              <Link
                href="/freelancer"
                className={cn(
                  "pb-1 text-[14px] font-semibold transition-colors duration-100",
                  activePortal === "freelancer"
                    ? "border-b-2 border-[#C83223] text-[#111111]"
                    : "text-[#525252] hover:text-[#111111]"
                )}
              >
                Freelancer Portal
              </Link>
            </nav>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {rightExtra}

          {lastSyncLabel && (
            <span
              title={
                aiStatus
                  ? `${PROVIDER_SHORT[aiStatus.primaryProvider]} · ${aiStatus.primaryModelId}`
                  : undefined
              }
              className="hidden items-center gap-1.5 bg-[#ECECE9] px-2.5 py-1 font-mono text-[11px] font-medium text-[#525252] xl:inline-flex"
            >
              <span className="h-1.5 w-1.5 bg-[#15803D]" />
              <span>{lastSyncLabel}</span>
            </span>
          )}

          {switchHref && switchLabel && (
            <div className="flex items-center gap-3">
              <Link
                href={switchHref}
                className="text-[14px] font-semibold text-[#525252] transition-colors duration-100 hover:text-[#111111]"
              >
                {switchLabel}
              </Link>
              <a
                href={switchHref}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${switchLabel} in a new tab for side-by-side sync`}
                className="inline-flex h-8 w-8 items-center justify-center border border-[#D1D1CD] bg-white text-[#111111] transition-colors duration-100 hover:border-[#111111]"
                aria-label={`Open ${switchLabel} in new tab`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
