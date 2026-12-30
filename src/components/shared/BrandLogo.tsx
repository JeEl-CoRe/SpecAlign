import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SpecAlignMark({
  className = "h-7 w-5",
}: {
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 130"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path
        d="M50 6L12 60H42V48H31L50 21L69 48H58V60H88L50 6Z"
        fill="#008B80"
      />
      <path
        d="M12 68H42V80H31L50 107L69 80H58V68H88L50 122L12 68Z"
        fill="#2E4299"
      />
      <path
        d="M50 6L55 14V114L50 122L45 114V14L50 6Z"
        fill="#2E4299"
      />
    </svg>
  );
}

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  const markSize =
    size === "sm" ? "h-6 w-5" : size === "lg" ? "h-9 w-7" : "h-7 w-5";
  const textSize =
    size === "sm"
      ? "text-[16px]"
      : size === "lg"
        ? "text-[22px]"
        : "text-[18px]";

  return (
    <span
      className={cn("inline-flex items-center gap-2 select-none", className)}
    >
      <SpecAlignMark className={markSize} />
      <span
        className={cn(
          "font-bold leading-none tracking-[-0.02em]",
          textSize
        )}
      >
        <span className="text-[#2E4299]">Spec</span>
        <span className="text-[#008B80]">Align</span>
      </span>
    </span>
  );
}
