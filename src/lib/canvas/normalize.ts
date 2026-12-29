import type { Agent3AIOutput } from "@/lib/ai/schemas";
import type {
  AIMeta,
  CanvasPage,
  CanvasSection,
  CanvasTheme,
  PrototypeCanvas,
} from "@/lib/schema";

const HEX_COLOR = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

function safeHex(value: string | undefined | null, fallback: string): string {
  const clean = (value ?? "").trim();
  if (!HEX_COLOR.test(clean)) return fallback;
  if (clean.length === 4) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`.toLowerCase();
  }
  return clean.toLowerCase();
}

function safeSlug(raw: string, index: number): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return cleaned || (index === 0 ? "home" : `page-${index + 1}`);
}

/**
 * Normalizes Agent 3 output (live AI or heuristic fallback) into a strict,
 * stable-ID PrototypeCanvas with clean baseline `originalPages` and editable `currentPages`.
 */
export function normalizeAgent3Canvas(args: {
  output: Agent3AIOutput;
  sourceUrl: string;
  sourceMode: PrototypeCanvas["sourceMode"];
  meta: AIMeta;
  pageSourceUrls?: Record<string, string>;
}): PrototypeCanvas {
  const { output, sourceUrl, sourceMode, meta, pageSourceUrls } = args;

  const theme: CanvasTheme = {
    primaryColor: safeHex(output.theme.primaryColor, "#4f46e5"),
    secondaryColor: safeHex(output.theme.secondaryColor, "#0f172a"),
    backgroundColor: safeHex(output.theme.backgroundColor, "#ffffff"),
    textColor: safeHex(output.theme.textColor, "#0f172a"),
    fontFamily: output.theme.fontFamily.trim() || "Inter, sans-serif",
  };

  const usedSlugs = new Set<string>();
  const pages: CanvasPage[] = output.pages.slice(0, 6).map((rawPage, pIdx) => {
    let slug = safeSlug(rawPage.slug || rawPage.title, pIdx);
    while (usedSlugs.has(slug)) {
      slug = `${slug}-${pIdx + 1}`;
    }
    usedSlugs.add(slug);

    const sections: CanvasSection[] = rawPage.sections.map((sec, sIdx) => ({
      id: `sec-${slug}-${sIdx}`,
      type: sec.type,
      label: sec.label.trim() || `${sec.type} section`,
      visible: true,
      order: sIdx,
      content: {
        eyebrow: sec.content.eyebrow?.trim() || null,
        heading: sec.content.heading?.trim() || null,
        subheading: sec.content.subheading?.trim() || null,
        body: sec.content.body?.trim() || null,
        ctaLabel: sec.content.ctaLabel?.trim() || null,
        ctaHref: sec.content.ctaHref?.trim() || null,
        secondaryCtaLabel: sec.content.secondaryCtaLabel?.trim() || null,
        items: sec.content.items.map((item, iIdx) => ({
          id: `item-${slug}-${sIdx}-${iIdx}`,
          title: item.title.trim(),
          description: item.description.trim(),
          badge: item.badge?.trim() || null,
          price: item.price?.trim() || null,
          href: item.href?.trim() || null,
        })),
      },
      style: {
        backgroundColor: safeHex(sec.style.backgroundColor, theme.backgroundColor),
        textColor: safeHex(sec.style.textColor, theme.textColor),
        accentColor: safeHex(sec.style.accentColor, theme.primaryColor),
        alignment: sec.style.alignment,
        paddingY: sec.style.paddingY,
      },
    }));

    return {
      id: `page-${slug}`,
      slug,
      title: rawPage.title.trim() || slug,
      sourceUrl: pageSourceUrls?.[slug] ?? sourceUrl,
      sections,
    };
  });

  const baseline = structuredClone(pages);
  const editable = structuredClone(pages);

  return {
    sourceUrl,
    sourceMode,
    generatedAt: new Date().toISOString(),
    theme,
    originalPages: baseline,
    currentPages: editable,
    annotations: [],
    submittedRevisions: [],
    aiMeta: meta,
  };
}
