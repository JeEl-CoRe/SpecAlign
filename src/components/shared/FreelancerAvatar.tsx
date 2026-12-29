import type { FreelancerProfile } from "@/lib/freelancers";
import { cn } from "@/lib/utils";

export function FreelancerAvatar({
  initials,
  size = "md",
}: {
  initials: string;
  accentColor?: FreelancerProfile["accentColor"];
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-[11px]"
      : size === "lg"
        ? "h-11 w-11 text-sm"
        : "h-9 w-9 text-xs";

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center border border-[#111111] bg-[#F4F4F2] font-mono font-semibold uppercase tracking-wider text-[#111111]",
        sizeClass
      )}
    >
      {initials}
    </div>
  );
}
