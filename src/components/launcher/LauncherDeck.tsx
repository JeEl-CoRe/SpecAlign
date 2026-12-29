"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function LauncherDeck({ specialistCount }: { specialistCount: number }) {
  const [front, setFront] = useState<"client" | "freelancer">("client");

  const isClientFront = front === "client";

  return (
    <div className="relative min-h-[248px] w-full max-w-sm select-none">
      {/* Card 1: Client Portal */}
      <article
        role={isClientFront ? undefined : "button"}
        tabIndex={isClientFront ? undefined : 0}
        aria-label={isClientFront ? undefined : "Bring Client Portal card to front"}
        onClick={() => {
          if (!isClientFront) setFront("client");
        }}
        onKeyDown={(e) => {
          if (!isClientFront && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setFront("client");
          }
        }}
        className={cn(
          "relative flex min-h-[248px] flex-col justify-between gap-4 rounded-2xl border border-[#D6D6D2] p-6 text-white transition-all duration-300 ease-out",
          isClientFront
            ? "z-20 translate-x-0 translate-y-0 bg-[#C83223] hover:-translate-y-2"
            : "z-10 translate-x-8 -translate-y-10 cursor-pointer bg-[#A8271A] hover:translate-x-8 hover:-translate-y-13 sm:translate-x-10 sm:-translate-y-11 sm:hover:translate-x-10 sm:hover:-translate-y-14"
        )}
      >
        <div className="flex flex-col gap-2.5">
          <header className="flex items-center justify-between gap-2 border-b border-white/30 pb-2">
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em]">
              Client Portal
            </span>
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em]">
              {isClientFront ? "/client" : "Click to switch"}
            </span>
          </header>
          <p className="text-[14px] leading-[21px] text-white/95">
            Browse {specialistCount} specialists, describe what you want to
            build, attach references, answer clarifying questions, and edit
            prototype pages.
          </p>
        </div>

        <footer className="flex items-center gap-2 border-t border-white/30 pt-3">
          <Link
            href="/client"
            tabIndex={isClientFront ? 0 : -1}
            onClick={(e) => {
              if (!isClientFront) {
                e.preventDefault();
                setFront("client");
              }
            }}
            className={cn(
              "inline-flex w-full items-center justify-between rounded-lg bg-white px-4 py-2 text-[14px] font-semibold text-[#111111] transition-colors duration-100 hover:bg-[#ECECE9]",
              !isClientFront && "pointer-events-none opacity-85"
            )}
          >
            <span>Open Client Portal</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </footer>
      </article>

      {/* Card 2: Freelancer Portal */}
      <article
        role={!isClientFront ? undefined : "button"}
        tabIndex={!isClientFront ? undefined : 0}
        aria-label={!isClientFront ? undefined : "Bring Freelancer Portal card to front"}
        onClick={() => {
          if (isClientFront) setFront("freelancer");
        }}
        onKeyDown={(e) => {
          if (isClientFront && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setFront("freelancer");
          }
        }}
        className={cn(
          "absolute inset-0 flex min-h-[248px] flex-col justify-between gap-4 rounded-2xl border border-[#D6D6D2] p-6 text-white transition-all duration-300 ease-out",
          !isClientFront
            ? "z-20 translate-x-0 translate-y-0 bg-[#C83223] hover:-translate-y-2"
            : "z-10 translate-x-8 -translate-y-10 cursor-pointer bg-[#A8271A] hover:translate-x-8 hover:-translate-y-13 sm:translate-x-10 sm:-translate-y-11 sm:hover:translate-x-10 sm:hover:-translate-y-14"
        )}
      >
        <div className="flex flex-col gap-2.5">
          <header className="flex items-center justify-between gap-2 border-b border-white/30 pb-2">
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em]">
              Freelancer Portal
            </span>
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em]">
              {!isClientFront ? "/freelancer" : "Click to switch"}
            </span>
          </header>
          <p className="text-[14px] leading-[21px] text-white/95">
            Switch profiles, inspect incoming client requests and references,
            audit briefs, track checklists, and review visual diffs.
          </p>
        </div>

        <footer className="flex items-center gap-2 border-t border-white/30 pt-3">
          <Link
            href="/freelancer"
            tabIndex={!isClientFront ? 0 : -1}
            onClick={(e) => {
              if (isClientFront) {
                e.preventDefault();
                setFront("freelancer");
              }
            }}
            className={cn(
              "inline-flex w-full items-center justify-between rounded-lg bg-white px-4 py-2 text-[14px] font-semibold text-[#111111] transition-colors duration-100 hover:bg-[#ECECE9]",
              isClientFront && "pointer-events-none opacity-85"
            )}
          >
            <span>Open Freelancer Portal</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </footer>
      </article>
    </div>
  );
}
