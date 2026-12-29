"use client";

import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Eye,
  EyeOff,
  MessageSquarePlus,
  Palette,
  Plus,
  Trash2,
  Type,
} from "lucide-react";
import type {
  CanvasAnnotation,
  CanvasSection,
  CanvasSectionItem,
  CanvasSectionType,
} from "@/lib/schema";
import { cn, formatRelativeTime, generateId } from "@/lib/utils";

interface VisualInspectorProps {
  section: CanvasSection | null;
  sectionAnnotations: CanvasAnnotation[];
  onChangeSection: (updater: (sec: CanvasSection) => CanvasSection) => void;
  onAddSection: (type: CanvasSectionType) => void;
  onAddAnnotation: (note: string) => void;
  onDeleteAnnotation: (annotationId: string) => void;
}

const COLOR_SWATCHES = [
  "#ffffff",
  "#f8fafc",
  "#0f172a",
  "#4f46e5",
  "#059669",
  "#b45309",
  "#0f766e",
  "#e11d48",
];

const ADDABLE_BLOCKS: Array<{ type: CanvasSectionType; label: string }> = [
  { type: "hero", label: "Hero" },
  { type: "features", label: "Features" },
  { type: "pricing", label: "Pricing" },
  { type: "content", label: "Content" },
  { type: "cta", label: "CTA Banner" },
  { type: "form", label: "Form" },
];

export function VisualInspector({
  section,
  sectionAnnotations,
  onChangeSection,
  onAddSection,
  onAddAnnotation,
  onDeleteAnnotation,
}: VisualInspectorProps) {
  const [tab, setTab] = useState<"content" | "style" | "comments">("content");
  const [newNote, setNewNote] = useState("");

  const handlePostNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newNote.trim();
    if (!clean) return;
    onAddAnnotation(clean);
    setNewNote("");
  };

  const updateContent = (patch: Partial<CanvasSection["content"]>) => {
    onChangeSection((sec) => ({
      ...sec,
      content: { ...sec.content, ...patch },
    }));
  };

  const updateStyle = (patch: Partial<CanvasSection["style"]>) => {
    onChangeSection((sec) => ({
      ...sec,
      style: { ...sec.style, ...patch },
    }));
  };

  const updateItem = (
    itemId: string,
    patch: Partial<CanvasSectionItem>
  ) => {
    onChangeSection((sec) => ({
      ...sec,
      content: {
        ...sec.content,
        items: sec.content.items.map((item) =>
          item.id === itemId ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const addItem = () => {
    onChangeSection((sec) => ({
      ...sec,
      content: {
        ...sec.content,
        items: [
          ...sec.content.items,
          {
            id: generateId("item"),
            title:
              sec.type === "navbar" || sec.type === "footer"
                ? "New Link"
                : sec.type === "form"
                  ? "New Field"
                  : "New Item",
            description:
              sec.type === "navbar" || sec.type === "footer"
                ? ""
                : "Describe this highlight or option.",
            badge: null,
            price: sec.type === "pricing" ? "$29" : null,
            href: sec.type === "navbar" || sec.type === "footer" ? "#" : null,
          },
        ],
      },
    }));
  };

  const removeItem = (itemId: string) => {
    onChangeSection((sec) => ({
      ...sec,
      content: {
        ...sec.content,
        items: sec.content.items.filter((item) => item.id !== itemId),
      },
    }));
  };

  return (
    <aside className="flex h-full flex-col border-t border-[#D1D1CD] bg-[#F4F4F2] lg:border-l lg:border-t-0">
      {/* Inspector Header & Tabs */}
      <div className="border-b border-[#D1D1CD] bg-white px-4 py-3">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#C83223]">
          Selected Section
        </p>
        <p className="mt-0.5 truncate text-[15px] font-semibold text-[#111111]">
          {section ? section.label : "Click any block to edit"}
        </p>

        {section && (
          <div className="mt-3 grid grid-cols-3 border-b border-[#D1D1CD] text-[12px]">
            <button
              type="button"
              onClick={() => setTab("content")}
              className={cn(
                "-mb-px inline-flex items-center justify-center gap-1 border-b-2 py-2 font-semibold transition-colors duration-100",
                tab === "content"
                  ? "border-[#C83223] text-[#111111]"
                  : "border-transparent text-[#525252] hover:text-[#111111]"
              )}
            >
              <Type className="h-3 w-3" />
              Content
            </button>
            <button
              type="button"
              onClick={() => setTab("style")}
              className={cn(
                "-mb-px inline-flex items-center justify-center gap-1 border-b-2 py-2 font-semibold transition-colors duration-100",
                tab === "style"
                  ? "border-[#C83223] text-[#111111]"
                  : "border-transparent text-[#525252] hover:text-[#111111]"
              )}
            >
              <Palette className="h-3 w-3" />
              Style
            </button>
            <button
              type="button"
              onClick={() => setTab("comments")}
              className={cn(
                "-mb-px inline-flex items-center justify-center gap-1 border-b-2 py-2 font-semibold transition-colors duration-100",
                tab === "comments"
                  ? "border-[#C83223] text-[#111111]"
                  : "border-transparent text-[#525252] hover:text-[#111111]"
              )}
            >
              <MessageSquarePlus className="h-3 w-3" />
              Notes ({sectionAnnotations.length})
            </button>
          </div>
        )}
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {!section ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
            Click any section in the Canvas to edit its copy, buttons, colors,
            layout, or drop a pinned comment.
          </p>
        ) : tab === "content" ? (
          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Section Label
              </label>
              <input
                type="text"
                value={section.label}
                onChange={(e) =>
                  onChangeSection((sec) => ({ ...sec, label: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Eyebrow / Tagline
              </label>
              <input
                type="text"
                value={section.content.eyebrow ?? ""}
                onChange={(e) =>
                  updateContent({ eyebrow: e.target.value || null })
                }
                placeholder="Optional eyebrow text"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Heading
              </label>
              <input
                type="text"
                value={section.content.heading ?? ""}
                onChange={(e) =>
                  updateContent({ heading: e.target.value || null })
                }
                placeholder="Section heading"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Subheading / Description
              </label>
              <textarea
                rows={3}
                value={section.content.subheading ?? ""}
                onChange={(e) =>
                  updateContent({ subheading: e.target.value || null })
                }
                placeholder="Supporting text..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Body Copy
              </label>
              <textarea
                rows={2}
                value={section.content.body ?? ""}
                onChange={(e) =>
                  updateContent({ body: e.target.value || null })
                }
                placeholder="Optional extra body copy..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Primary Button
                </label>
                <input
                  type="text"
                  value={section.content.ctaLabel ?? ""}
                  onChange={(e) =>
                    updateContent({ ctaLabel: e.target.value || null })
                  }
                  placeholder="CTA text"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Secondary Button
                </label>
                <input
                  type="text"
                  value={section.content.secondaryCtaLabel ?? ""}
                  onChange={(e) =>
                    updateContent({ secondaryCtaLabel: e.target.value || null })
                  }
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Items / Cards / Nav Links Editor */}
            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  {section.type === "navbar" || section.type === "footer"
                    ? "Navigation Links"
                    : section.type === "form"
                      ? "Form Fields"
                      : "Cards / Items"}{" "}
                  ({section.content.items.length})
                </span>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>

              <div className="mt-2 space-y-2">
                {section.content.items.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          updateItem(item.id, { title: e.target.value })
                        }
                        placeholder="Title / Label"
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {section.type !== "navbar" && section.type !== "footer" && (
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) =>
                          updateItem(item.id, { description: e.target.value })
                        }
                        placeholder="Description..."
                        className="w-full rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none"
                      />
                    )}

                    {(section.type === "pricing" ||
                      section.type === "features") && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={item.price ?? ""}
                          onChange={(e) =>
                            updateItem(item.id, {
                              price: e.target.value || null,
                            })
                          }
                          placeholder="Price (e.g. $49)"
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-800 focus:border-indigo-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={item.badge ?? ""}
                          onChange={(e) =>
                            updateItem(item.id, {
                              badge: e.target.value || null,
                            })
                          }
                          placeholder="Badge (e.g. Popular)"
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-800 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : tab === "style" ? (
          <div className="space-y-4 text-xs">
            {/* Colors */}
            {(
              [
                { key: "backgroundColor", label: "Background Color" },
                { key: "textColor", label: "Text Color" },
                { key: "accentColor", label: "Accent / Button Color" },
              ] as const
            ).map((colorField) => (
              <div key={colorField.key}>
                <label className="block text-[11px] font-semibold text-slate-600">
                  {colorField.label}
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={section.style[colorField.key]}
                    onChange={(e) =>
                      updateStyle({ [colorField.key]: e.target.value })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                  />
                  <input
                    type="text"
                    value={section.style[colorField.key]}
                    onChange={(e) =>
                      updateStyle({ [colorField.key]: e.target.value })
                    }
                    className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={`${colorField.key}-${hex}`}
                      type="button"
                      onClick={() => updateStyle({ [colorField.key]: hex })}
                      style={{ backgroundColor: hex }}
                      title={hex}
                      className={cn(
                        "h-5 w-5 rounded-md border border-slate-300 transition-transform hover:scale-110",
                        section.style[colorField.key].toLowerCase() === hex &&
                          "ring-2 ring-indigo-500 ring-offset-1"
                      )}
                    />
                  ))}
                </div>
              </div>
            ))}

            {/* Alignment */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Alignment
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-0.5">
                {(
                  [
                    { id: "left", icon: AlignLeft, label: "Left" },
                    { id: "center", icon: AlignCenter, label: "Center" },
                    { id: "right", icon: AlignRight, label: "Right" },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ alignment: opt.id })}
                      className={cn(
                        "inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold",
                        section.style.alignment === opt.id
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-600"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Padding */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Vertical Padding
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-0.5">
                {(
                  [
                    { id: "sm", label: "Compact" },
                    { id: "md", label: "Balanced" },
                    { id: "lg", label: "Spacious" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateStyle({ paddingY: opt.id })}
                    className={cn(
                      "rounded-md py-1.5 text-[11px] font-semibold",
                      section.style.paddingY === opt.id
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Visibility Toggle */}
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
              <span className="font-semibold text-slate-700">
                Section Visibility
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeSection((sec) => ({ ...sec, visible: !sec.visible }))
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold",
                  section.visible
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-700"
                )}
              >
                {section.visible ? (
                  <>
                    <Eye className="h-3 w-3" /> Visible
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3 w-3" /> Hidden
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Pinned Comments Tab */
          <div className="space-y-3 text-xs">
            <form onSubmit={handlePostNote} className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-600">
                Pin a Comment on &ldquo;{section.label}&rdquo;
              </label>
              <textarea
                rows={3}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="e.g., Swap this photo for our storefront banner or tighten spacing..."
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
              />
              <button
                type="submit"
                disabled={!newNote.trim()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Pin Comment
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {sectionAnnotations.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-center text-[11px] text-slate-500">
                  No pinned comments on this section yet.
                </p>
              ) : (
                sectionAnnotations.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-amber-900">
                        {note.author} · {formatRelativeTime(note.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteAnnotation(note.id)}
                        className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-800">
                      {note.note}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add New Section Block Footer */}
      <div className="border-t border-[#D1D1CD] bg-white p-3">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#525252]">
          Add Section Block to Page
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {ADDABLE_BLOCKS.map((blk) => (
            <button
              key={blk.type}
              type="button"
              onClick={() => onAddSection(blk.type)}
              className="inline-flex items-center justify-center gap-1 rounded-[2px] border border-[#D1D1CD] bg-[#F4F4F2] px-2 py-1.5 text-[11px] font-semibold text-[#111111] transition-colors duration-100 hover:border-[#111111] hover:bg-white"
            >
              <Plus className="h-3 w-3" />
              {blk.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
