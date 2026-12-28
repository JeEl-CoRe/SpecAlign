"use client";

import { useMemo, useState } from "react";
import { Check, Clock, Search, Sparkles, Star } from "lucide-react";
import { FREELANCERS, type FreelancerProfile } from "@/lib/freelancers";
import { FreelancerAvatar } from "@/components/shared/FreelancerAvatar";
import { cn } from "@/lib/utils";

interface FreelancerDirectoryProps {
  selectedId: string;
  onSelect: (freelancer: FreelancerProfile) => void;
}

const FEATURED_SKILLS = [
  "All",
  "Next.js",
  "SaaS Websites",
  "Landing Pages",
  "Booking Flows",
  "Interactive Prototypes",
  "Local Business",
];

export function FreelancerDirectory({
  selectedId,
  onSelect,
}: FreelancerDirectoryProps) {
  const [query, setQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FREELANCERS.filter((f) => {
      const matchesSkill =
        skillFilter === "All" ||
        f.skills.some((s) => s.toLowerCase() === skillFilter.toLowerCase());
      if (!matchesSkill) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.role.toLowerCase().includes(q) ||
        f.bio.toLowerCase().includes(q) ||
        f.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [query, skillFilter]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <Sparkles className="h-3.5 w-3.5" />
            Step 1 · Select a Freelancer
          </span>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Browse Specialists
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pick who you want to send your project request and reference images
            to.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or skill..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      {/* Skill filter pills */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {FEATURED_SKILLS.map((skill) => {
          const active = skillFilter === skill;
          return (
            <button
              key={skill}
              type="button"
              onClick={() => setSkillFilter(skill)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
              )}
            >
              {skill}
            </button>
          );
        })}
      </div>

      {/* Freelancer grid */}
      <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((freelancer) => {
          const isSelected = freelancer.id === selectedId;
          return (
            <button
              key={freelancer.id}
              type="button"
              onClick={() => onSelect(freelancer)}
              className={cn(
                "group relative flex flex-col justify-between rounded-xl border p-4 text-left transition-all",
                isSelected
                  ? "border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/20 shadow-xs"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FreelancerAvatar
                      initials={freelancer.avatarInitials}
                      accentColor={freelancer.accentColor}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {freelancer.name}
                      </h3>
                      <p className="text-xs font-medium text-slate-500">
                        {freelancer.role}
                      </p>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                      isSelected
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-transparent group-hover:border-slate-300"
                    )}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {freelancer.bio}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {freelancer.skills.slice(0, 4).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="font-semibold text-slate-800">
                  {freelancer.hourlyBand}
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {freelancer.responseTime}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 text-amber-500" />
                    {freelancer.completedProjects}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
          No freelancers matched &ldquo;{query}&rdquo;. Try clearing your
          search or skill filter.
        </div>
      )}
    </section>
  );
}
