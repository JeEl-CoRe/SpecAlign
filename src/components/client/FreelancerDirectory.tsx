"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { FREELANCERS, type FreelancerProfile } from "@/lib/freelancers";
import { cn } from "@/lib/utils";

interface FreelancerDirectoryProps {
  selectedId: string;
  onSelect: (freelancer: FreelancerProfile) => void;
}

const FILTER_GROUPS: Array<{ id: string; label: string; matchSkills?: string[] }> = [
  { id: "all", label: "All" },
  {
    id: "websites",
    label: "Websites",
    matchSkills: ["SaaS Websites", "Marketing Sites", "Landing Pages", "Portfolios", "UI/UX"],
  },
  {
    id: "apps",
    label: "Web Apps",
    matchSkills: ["Next.js", "Dashboards", "Booking Flows", "Web Apps", "Client Portals"],
  },
  {
    id: "local",
    label: "Local Business",
    matchSkills: ["Local Business", "Menus & Catalogs", "Lead Forms"],
  },
];

export function FreelancerDirectory({
  selectedId,
  onSelect,
}: FreelancerDirectoryProps) {
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeGroup = FILTER_GROUPS.find((g) => g.id === groupFilter);

    return FREELANCERS.filter((f) => {
      if (activeGroup?.matchSkills) {
        const matchesGroup = f.skills.some((s) =>
          activeGroup.matchSkills!.some(
            (m) => m.toLowerCase() === s.toLowerCase()
          )
        );
        if (!matchesGroup) return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.role.toLowerCase().includes(q) ||
        f.bio.toLowerCase().includes(q) ||
        f.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [query, groupFilter]);

  return (
    <section aria-labelledby="step-1-heading" className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2
            id="step-1-heading"
            className="text-[24px] font-semibold leading-[30px] tracking-[-0.015em] text-[#111111]"
          >
            01. Choose a specialist
          </h2>
          <p className="mt-1 text-[14px] leading-[21px] text-[#525252]">
            Pick who you want to send your project brief and visual references to.
          </p>
        </div>

        {/* Search & Swiss Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#525252]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or skill..."
              aria-label="Search specialists"
              className="w-60 rounded-[2px] border border-[#D1D1CD] bg-white py-2 pl-9 pr-3 text-[14px] text-[#111111] placeholder:text-[#737370] focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filter by specialty"
          >
            {FILTER_GROUPS.map((group) => {
              const active = groupFilter === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setGroupFilter(group.id)}
                  className={cn(
                    "rounded-[2px] px-3 py-2 text-[13px] font-semibold transition-colors duration-100",
                    active
                      ? "bg-[#111111] text-white"
                      : "border border-[#D1D1CD] bg-white text-[#111111] hover:border-[#111111]"
                  )}
                >
                  {group.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3-Column Swiss Grid of Specialists */}
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((freelancer) => {
          const isSelected = freelancer.id === selectedId;
          return (
            <button
              key={freelancer.id}
              type="button"
              onClick={() => onSelect(freelancer)}
              className={cn(
                "flex h-full flex-col justify-between gap-4 rounded-none bg-white p-6 text-left transition-colors duration-100",
                isSelected
                  ? "border-2 border-[#111111]"
                  : "border border-[#D1D1CD] hover:border-[#111111]"
              )}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-[#111111]">
                      {freelancer.name}
                    </h3>
                    <p className="text-[14px] leading-[21px] text-[#525252]">
                      {freelancer.role}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="shrink-0 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
                      Selected
                    </span>
                  )}
                </div>

                <p className="line-clamp-2 text-[14px] leading-[21px] text-[#525252]">
                  {freelancer.bio}
                </p>
              </div>

              <div className="flex w-full items-center justify-between gap-2 border-t border-[#D1D1CD] pt-3">
                <span className="font-mono text-[12px] font-medium tabular-nums text-[#111111]">
                  {freelancer.hourlyBand}
                </span>
                <span className="truncate font-mono text-[11px] text-[#525252]">
                  {freelancer.skills.slice(0, 2).join(" · ")}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="border border-dashed border-[#D1D1CD] bg-white p-6 text-center text-[14px] text-[#525252]">
          No specialists matched &ldquo;{query}&rdquo;. Try clearing your search
          or filter.
        </div>
      )}
    </section>
  );
}
