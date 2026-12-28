import type { FreelancerProfile } from "@/lib/freelancers";
import { cn } from "@/lib/utils";

const ACCENT_MAP: Record<FreelancerProfile["accentColor"], string> = {
  emerald: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  indigo: "bg-indigo-100 text-indigo-800 ring-indigo-200",
  amber: "bg-amber-100 text-amber-800 ring-amber-200",
  sky: "bg-sky-100 text-sky-800 ring-sky-200",
  rose: "bg-rose-100 text-rose-800 ring-rose-200",
  violet: "bg-violet-100 text-violet-800 ring-violet-200",
};

export function FreelancerAvatar({
  initials,
  accentColor,
  size = "md",
}: {
  initials: string;
  accentColor: FreelancerProfile["accentColor"];
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : "h-10 w-10 text-sm";

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl font-semibold ring-1",
        ACCENT_MAP[accentColor],
        sizeClass
      )}
    >
      {initials}
    </div>
  );
}
