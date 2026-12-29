import { PROJECT_STATUS_META, type ProjectStatus } from "@/lib/schema";
import { cn } from "@/lib/utils";

const SWISS_STATUS_STYLE: Record<ProjectStatus, string> = {
  submitted: "bg-[#ECECE9] text-[#111111]",
  awaiting_client_answers: "bg-[#FDECE9] text-[#69120A]",
  brief_ready: "bg-[#15803D]/10 text-[#15803D]",
  in_progress: "bg-[#C83223] text-white",
  prototype_in_review: "bg-[#111111] text-white",
  revisions_requested: "bg-[#C83223] text-white",
  completed: "bg-[#15803D] text-white",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  const meta = PROJECT_STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] whitespace-nowrap",
        SWISS_STATUS_STYLE[status],
        className
      )}
    >
      {meta.label}
    </span>
  );
}
