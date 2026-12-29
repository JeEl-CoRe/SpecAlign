"use client";

import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  MessageSquare,
  Trash2,
} from "lucide-react";
import type { CanvasSection } from "@/lib/schema";
import { cn } from "@/lib/utils";

interface SectionRendererProps {
  section: CanvasSection;
  index: number;
  total: number;
  fontFamily: string;
  editMode: boolean;
  isSelected: boolean;
  commentCount: number;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onToggleVisible: () => void;
  onDelete: () => void;
  onNavigateHref?: (href: string) => void;
}

const PADDING_CLASS: Record<CanvasSection["style"]["paddingY"], string> = {
  sm: "py-5 px-5 sm:px-7",
  md: "py-9 px-5 sm:px-8",
  lg: "py-14 px-5 sm:px-10",
};

const ALIGN_CLASS: Record<CanvasSection["style"]["alignment"], string> = {
  left: "text-left items-start",
  center: "text-center items-center",
  right: "text-right items-end",
};

export function SectionRenderer({
  section,
  index,
  total,
  fontFamily,
  editMode,
  isSelected,
  commentCount,
  onSelect,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onToggleVisible,
  onDelete,
  onNavigateHref,
}: SectionRendererProps) {
  if (!section.visible && !editMode) {
    return null;
  }

  const { content, style } = section;
  const alignClass = ALIGN_CLASS[style.alignment];
  const padClass = PADDING_CLASS[style.paddingY];

  // Hidden placeholder bar in Edit Mode
  if (!section.visible && editMode) {
    return (
      <div
        onClick={onSelect}
        className={cn(
          "relative flex cursor-pointer items-center justify-between border-b border-dashed border-slate-300 bg-slate-100/90 px-5 py-3 text-xs text-slate-500 transition-colors hover:bg-slate-200/70",
          isSelected && "ring-2 ring-inset ring-indigo-500"
        )}
      >
        <div className="flex items-center gap-2">
          <EyeOff className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-semibold text-slate-700">{section.label}</span>
          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] uppercase">
            {section.type} · Hidden
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleVisible();
          }}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Eye className="h-3 w-3" />
          Show
        </button>
      </div>
    );
  }

  const handleLinkClick = (e: React.MouseEvent, href: string | null) => {
    e.preventDefault();
    if (!editMode && href && onNavigateHref) {
      onNavigateHref(href);
    }
  };

  return (
    <div
      onClick={editMode ? onSelect : undefined}
      style={{
        backgroundColor: style.backgroundColor,
        color: style.textColor,
        fontFamily,
      }}
      className={cn(
        "group relative border-b border-black/5 transition-all",
        editMode && "cursor-pointer",
        editMode &&
          !isSelected &&
          "hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-indigo-400/70",
        editMode &&
          isSelected &&
          "outline outline-2 -outline-offset-2 outline-indigo-600"
      )}
    >
      {/* Edit Mode Floating Badge & Controls */}
      {editMode && (
        <div
          className={cn(
            "pointer-events-none absolute left-3 top-2 z-10 flex items-center gap-1.5 transition-opacity",
            isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}
        >
          <span className="rounded-md bg-indigo-600 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-white shadow-xs">
            {section.type} · {section.label}
          </span>
          {commentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
              <MessageSquare className="h-2.5 w-2.5" />
              {commentCount}
            </span>
          )}
        </div>
      )}

      {editMode && isSelected && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-3 top-2 z-20 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 text-slate-700 shadow-md backdrop-blur-xs"
        >
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            title="Move section up"
            className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={onMoveDown}
            title="Move section down"
            className="rounded p-1 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate section"
            className="rounded p-1 hover:bg-slate-100"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleVisible}
            title="Hide section"
            className="rounded p-1 hover:bg-slate-100"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Remove section"
            className="rounded p-1 text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* SECTION TYPE RENDERERS */}
      {section.type === "navbar" && (
        <div className={cn("mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4", padClass)}>
          <div className="flex items-center gap-2 font-bold tracking-tight">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: style.accentColor }}
            />
            <span className="text-sm sm:text-base">
              {content.heading || "Brand"}
            </span>
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-xs font-medium opacity-85">
            {content.items.map((link) => (
              <a
                key={link.id}
                href={link.href || "#"}
                onClick={(e) => handleLinkClick(e, link.href)}
                className="transition-opacity hover:opacity-100"
              >
                {link.title}
              </a>
            ))}
            {content.ctaLabel && (
              <a
                href={content.ctaHref || "#"}
                onClick={(e) => handleLinkClick(e, content.ctaHref)}
                style={{ backgroundColor: style.accentColor }}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-2xs"
              >
                {content.ctaLabel}
              </a>
            )}
          </nav>
        </div>
      )}

      {section.type === "hero" && (
        <div className={cn("mx-auto flex max-w-4xl flex-col", padClass, alignClass)}>
          {content.eyebrow && (
            <span
              style={{
                borderColor: `${style.accentColor}40`,
                backgroundColor: `${style.accentColor}14`,
                color: style.accentColor,
              }}
              className="mb-3 inline-block rounded-full border px-3 py-0.5 text-[11px] font-semibold"
            >
              {content.eyebrow}
            </span>
          )}
          {content.heading && (
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              {content.heading}
            </h1>
          )}
          {content.subheading && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed opacity-80 sm:text-base">
              {content.subheading}
            </p>
          )}
          {content.body && (
            <p className="mt-2 max-w-2xl text-xs leading-relaxed opacity-75 sm:text-sm">
              {content.body}
            </p>
          )}
          {(content.ctaLabel || content.secondaryCtaLabel) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {content.ctaLabel && (
                <a
                  href={content.ctaHref || "#"}
                  onClick={(e) => handleLinkClick(e, content.ctaHref)}
                  style={{ backgroundColor: style.accentColor }}
                  className="rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-xs sm:text-sm"
                >
                  {content.ctaLabel}
                </a>
              )}
              {content.secondaryCtaLabel && (
                <span className="rounded-xl border border-current/20 px-5 py-2.5 text-xs font-semibold opacity-90 sm:text-sm">
                  {content.secondaryCtaLabel}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(section.type === "features" || section.type === "pricing") && (
        <div className={cn("mx-auto max-w-5xl", padClass)}>
          <div className={cn("flex flex-col", alignClass)}>
            {content.eyebrow && (
              <span
                style={{ color: style.accentColor }}
                className="text-[11px] font-bold uppercase tracking-wider"
              >
                {content.eyebrow}
              </span>
            )}
            {content.heading && (
              <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                {content.heading}
              </h2>
            )}
            {content.subheading && (
              <p className="mt-2 max-w-2xl text-xs leading-relaxed opacity-80 sm:text-sm">
                {content.subheading}
              </p>
            )}
          </div>

          {content.items.length > 0 && (
            <div
              className={cn(
                "mt-6 grid gap-4",
                content.items.length === 2
                  ? "sm:grid-cols-2"
                  : content.items.length === 4
                    ? "sm:grid-cols-2"
                    : "sm:grid-cols-2 lg:grid-cols-3"
              )}
            >
              {content.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-current/12 bg-black/[0.02] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold">{item.title}</h3>
                      {item.badge && (
                        <span
                          style={{
                            backgroundColor: `${style.accentColor}20`,
                            color: style.accentColor,
                          }}
                          className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.price && (
                      <p
                        style={{ color: style.accentColor }}
                        className="mt-1.5 text-lg font-extrabold"
                      >
                        {item.price}
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-1.5 text-xs leading-relaxed opacity-80">
                        {item.description}
                      </p>
                    )}
                  </div>
                  {section.type === "pricing" && (
                    <div className="mt-4 pt-2">
                      <span
                        style={{ backgroundColor: style.accentColor }}
                        className="inline-block rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white"
                      >
                        Select
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section.type === "content" && (
        <div className={cn("mx-auto flex max-w-4xl flex-col", padClass, alignClass)}>
          {content.eyebrow && (
            <span
              style={{ color: style.accentColor }}
              className="text-[11px] font-bold uppercase tracking-wider"
            >
              {content.eyebrow}
            </span>
          )}
          {content.heading && (
            <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
              {content.heading}
            </h2>
          )}
          {content.subheading && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed opacity-85">
              {content.subheading}
            </p>
          )}
          {content.body && (
            <p className="mt-2 max-w-2xl text-xs leading-relaxed opacity-75 sm:text-sm">
              {content.body}
            </p>
          )}
          {content.items.length > 0 && (
            <ul className="mt-4 space-y-2 text-left text-xs">
              {content.items.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <span
                    className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: style.accentColor }}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    {item.description ? ` — ${item.description}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {content.ctaLabel && (
            <div className="mt-5">
              <span
                style={{ backgroundColor: style.accentColor }}
                className="inline-block rounded-lg px-4 py-2 text-xs font-semibold text-white"
              >
                {content.ctaLabel}
              </span>
            </div>
          )}
        </div>
      )}

      {section.type === "cta" && (
        <div className={cn("mx-auto flex max-w-4xl flex-col", padClass, alignClass)}>
          {content.heading && (
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {content.heading}
            </h2>
          )}
          {content.subheading && (
            <p className="mt-2 max-w-xl text-xs leading-relaxed opacity-85 sm:text-sm">
              {content.subheading}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {content.ctaLabel && (
              <a
                href={content.ctaHref || "#"}
                onClick={(e) => handleLinkClick(e, content.ctaHref)}
                style={{ backgroundColor: style.accentColor }}
                className="rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-xs"
              >
                {content.ctaLabel}
              </a>
            )}
            {content.secondaryCtaLabel && (
              <span className="rounded-xl border border-current/25 px-5 py-2.5 text-xs font-semibold">
                {content.secondaryCtaLabel}
              </span>
            )}
          </div>
        </div>
      )}

      {section.type === "form" && (
        <div className={cn("mx-auto max-w-2xl", padClass)}>
          <div className={cn("flex flex-col", alignClass)}>
            {content.heading && (
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                {content.heading}
              </h2>
            )}
            {content.subheading && (
              <p className="mt-2 text-xs leading-relaxed opacity-80 sm:text-sm">
                {content.subheading}
              </p>
            )}
          </div>
          <div className="mt-5 space-y-3 rounded-xl border border-current/12 bg-black/[0.02] p-4">
            {(content.items.length > 0
              ? content.items
              : [
                  { id: "f1", title: "Your Name", description: "", badge: null, price: null, href: null },
                  { id: "f2", title: "Email Address", description: "", badge: null, price: null, href: null },
                  { id: "f3", title: "Project Details", description: "", badge: null, price: null, href: null },
                ]
            ).map((field) => (
              <div key={field.id} className="text-left">
                <span className="block text-[11px] font-semibold opacity-80">
                  {field.title}
                </span>
                <div className="mt-1 h-8 w-full rounded-lg border border-current/15 bg-white/80" />
              </div>
            ))}
            <div className="pt-1">
              <span
                style={{ backgroundColor: style.accentColor }}
                className="inline-block rounded-lg px-4 py-2 text-xs font-semibold text-white"
              >
                {content.ctaLabel || "Submit"}
              </span>
            </div>
          </div>
        </div>
      )}

      {section.type === "footer" && (
        <div className={cn("mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 text-xs", padClass)}>
          <div>
            {content.heading && (
              <p className="font-bold">{content.heading}</p>
            )}
            {content.subheading && (
              <p className="mt-0.5 opacity-75">{content.subheading}</p>
            )}
          </div>
          {content.items.length > 0 && (
            <div className="flex flex-wrap gap-4 opacity-80">
              {content.items.map((link) => (
                <a
                  key={link.id}
                  href={link.href || "#"}
                  onClick={(e) => handleLinkClick(e, link.href)}
                  className="hover:opacity-100"
                >
                  {link.title}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
