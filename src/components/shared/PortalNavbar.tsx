"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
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

export function PortalNavbar({
  activePortal,
  navItems,
  rightExtra,
}: PortalNavbarProps) {
  return (
    <header className="w-full border-b border-[#D1D1CD] bg-[#D6D6D2]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-6 sm:gap-8">
          <Link
            href="/"
            className="transition-opacity duration-100 hover:opacity-85"
          >
            <BrandLogo size="md" />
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

          {activePortal !== "launcher" && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D1D1CD] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#111111] transition-colors duration-100 hover:border-[#111111] hover:bg-[#ECECE9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Home</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
