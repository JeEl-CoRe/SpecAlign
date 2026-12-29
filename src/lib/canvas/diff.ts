import type {
  CanvasAnnotation,
  CanvasDiffItem,
  CanvasPage,
  CanvasSection,
  CanvasSectionItem,
  ChecklistItem,
} from "@/lib/schema";
import { generateId } from "@/lib/utils";

function displayVal(val: string | null | undefined): string {
  const clean = (val ?? "").trim();
  return clean.length > 0 ? clean : "(empty)";
}

function summarizeSection(sec: CanvasSection): string {
  const headline = sec.content.heading || sec.label;
  return `[${sec.type}] ${headline}`;
}

function diffSectionItems(args: {
  page: CanvasPage;
  sec: CanvasSection;
  origItems: CanvasSectionItem[];
  currItems: CanvasSectionItem[];
  out: CanvasDiffItem[];
}) {
  const { page, sec, origItems, currItems, out } = args;
  const origById = new Map(origItems.map((item) => [item.id, item]));
  const currById = new Map(currItems.map((item) => [item.id, item]));

  for (const curr of currItems) {
    const orig = origById.get(curr.id);
    if (!orig) {
      out.push({
        id: generateId("diff"),
        pageId: page.id,
        pageTitle: page.title,
        sectionId: sec.id,
        sectionLabel: sec.label,
        category: "text",
        fieldPath: `content.items.${curr.id}`,
        label: "Added Card / Link Item",
        before: "(not present)",
        after: `${curr.title}${curr.price ? ` (${curr.price})` : ""}${curr.description ? ` — ${curr.description}` : ""}`,
      });
      continue;
    }

    const itemFields: Array<{
      key: keyof Pick<
        CanvasSectionItem,
        "title" | "description" | "price" | "badge" | "href"
      >;
      label: string;
    }> = [
      { key: "title", label: `Item "${orig.title}" Title` },
      { key: "description", label: `Item "${orig.title}" Description` },
      { key: "price", label: `Item "${orig.title}" Price` },
      { key: "badge", label: `Item "${orig.title}" Badge` },
      { key: "href", label: `Item "${orig.title}" Link` },
    ];

    for (const f of itemFields) {
      const beforeVal = (orig[f.key] ?? "").trim();
      const afterVal = (curr[f.key] ?? "").trim();
      if (beforeVal !== afterVal) {
        out.push({
          id: generateId("diff"),
          pageId: page.id,
          pageTitle: page.title,
          sectionId: sec.id,
          sectionLabel: sec.label,
          category: "text",
          fieldPath: `content.items.${curr.id}.${f.key}`,
          label: f.label,
          before: displayVal(beforeVal),
          after: displayVal(afterVal),
        });
      }
    }
  }

  for (const orig of origItems) {
    if (!currById.has(orig.id)) {
      out.push({
        id: generateId("diff"),
        pageId: page.id,
        pageTitle: page.title,
        sectionId: sec.id,
        sectionLabel: sec.label,
        category: "text",
        fieldPath: `content.items.${orig.id}`,
        label: "Removed Card / Link Item",
        before: `${orig.title}${orig.price ? ` (${orig.price})` : ""}`,
        after: "(removed)",
      });
    }
  }
}

/**
 * Deterministically compares `originalPages` vs `currentPages` plus pinned
 * comments and emits exact field-level Before/After visual change diffs.
 */
export function diffCanvasPages(
  originalPages: CanvasPage[],
  currentPages: CanvasPage[],
  annotations: CanvasAnnotation[] = []
): CanvasDiffItem[] {
  const diffs: CanvasDiffItem[] = [];
  const origPageById = new Map(originalPages.map((p) => [p.id, p]));

  for (const currPage of currentPages) {
    const origPage = origPageById.get(currPage.id);
    if (!origPage) {
      // Entire new page added
      for (const sec of currPage.sections) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: sec.id,
          sectionLabel: sec.label,
          category: "added",
          fieldPath: "section",
          label: "Added Section on New Page",
          before: "(not present)",
          after: summarizeSection(sec),
        });
      }
      continue;
    }

    const origSecById = new Map(origPage.sections.map((s) => [s.id, s]));
    const currSecById = new Map(currPage.sections.map((s) => [s.id, s]));

    // Track relative order among sections that exist in both snapshots
    const sharedOrigOrder = origPage.sections
      .filter((s) => currSecById.has(s.id))
      .map((s) => s.id);
    const sharedCurrOrder = currPage.sections
      .filter((s) => origSecById.has(s.id))
      .map((s) => s.id);

    currPage.sections.forEach((currSec) => {
      const origSec = origSecById.get(currSec.id);
      if (!origSec) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: currSec.id,
          sectionLabel: currSec.label,
          category: "added",
          fieldPath: "section",
          label: "Added New Section Block",
          before: "(not present)",
          after: summarizeSection(currSec),
        });
        return;
      }

      // Visibility
      if (origSec.visible !== currSec.visible) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: currSec.id,
          sectionLabel: currSec.label,
          category: "visibility",
          fieldPath: "visible",
          label: "Section Visibility",
          before: origSec.visible ? "Visible" : "Hidden",
          after: currSec.visible ? "Visible" : "Hidden",
        });
      }

      // Order change
      const origPos = sharedOrigOrder.indexOf(currSec.id);
      const currPos = sharedCurrOrder.indexOf(currSec.id);
      if (origPos !== -1 && currPos !== -1 && origPos !== currPos) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: currSec.id,
          sectionLabel: currSec.label,
          category: "order",
          fieldPath: "order",
          label: "Section Position",
          before: `Position #${origPos + 1}`,
          after: `Position #${currPos + 1}`,
        });
      }

      // Content scalar fields
      const textFields: Array<{
        key: keyof Pick<
          CanvasSection["content"],
          | "eyebrow"
          | "heading"
          | "subheading"
          | "body"
          | "ctaLabel"
          | "ctaHref"
          | "secondaryCtaLabel"
        >;
        label: string;
      }> = [
        { key: "eyebrow", label: "Eyebrow" },
        { key: "heading", label: "Heading" },
        { key: "subheading", label: "Subheading" },
        { key: "body", label: "Body Copy" },
        { key: "ctaLabel", label: "Primary Button Label" },
        { key: "ctaHref", label: "Primary Button Link" },
        { key: "secondaryCtaLabel", label: "Secondary Button Label" },
      ];

      for (const tf of textFields) {
        const beforeVal = (origSec.content[tf.key] ?? "").trim();
        const afterVal = (currSec.content[tf.key] ?? "").trim();
        if (beforeVal !== afterVal) {
          diffs.push({
            id: generateId("diff"),
            pageId: currPage.id,
            pageTitle: currPage.title,
            sectionId: currSec.id,
            sectionLabel: currSec.label,
            category: "text",
            fieldPath: `content.${tf.key}`,
            label: tf.label,
            before: displayVal(beforeVal),
            after: displayVal(afterVal),
          });
        }
      }

      // Content items diff
      diffSectionItems({
        page: currPage,
        sec: currSec,
        origItems: origSec.content.items,
        currItems: currSec.content.items,
        out: diffs,
      });

      // Style color fields
      const colorFields: Array<{
        key: keyof Pick<
          CanvasSection["style"],
          "backgroundColor" | "textColor" | "accentColor"
        >;
        label: string;
      }> = [
        { key: "backgroundColor", label: "Background Color" },
        { key: "textColor", label: "Text Color" },
        { key: "accentColor", label: "Accent / Button Color" },
      ];

      for (const cf of colorFields) {
        const beforeVal = origSec.style[cf.key].trim().toLowerCase();
        const afterVal = currSec.style[cf.key].trim().toLowerCase();
        if (beforeVal !== afterVal) {
          diffs.push({
            id: generateId("diff"),
            pageId: currPage.id,
            pageTitle: currPage.title,
            sectionId: currSec.id,
            sectionLabel: currSec.label,
            category: "style",
            fieldPath: `style.${cf.key}`,
            label: cf.label,
            before: beforeVal,
            after: afterVal,
          });
        }
      }

      // Layout fields
      if (origSec.style.alignment !== currSec.style.alignment) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: currSec.id,
          sectionLabel: currSec.label,
          category: "layout",
          fieldPath: "style.alignment",
          label: "Alignment",
          before: origSec.style.alignment,
          after: currSec.style.alignment,
        });
      }
      if (origSec.style.paddingY !== currSec.style.paddingY) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: currSec.id,
          sectionLabel: currSec.label,
          category: "layout",
          fieldPath: "style.paddingY",
          label: "Vertical Padding",
          before: origSec.style.paddingY,
          after: currSec.style.paddingY,
        });
      }
    });

    // Removed sections
    for (const origSec of origPage.sections) {
      if (!currSecById.has(origSec.id)) {
        diffs.push({
          id: generateId("diff"),
          pageId: currPage.id,
          pageTitle: currPage.title,
          sectionId: origSec.id,
          sectionLabel: origSec.label,
          category: "removed",
          fieldPath: "section",
          label: "Removed Section",
          before: summarizeSection(origSec),
          after: "(removed)",
        });
      }
    }
  }

  // Pinned annotations
  const pageTitleMap = new Map(currentPages.map((p) => [p.id, p.title]));
  const sectionLabelMap = new Map<string, string>();
  for (const p of currentPages) {
    for (const s of p.sections) {
      sectionLabelMap.set(`${p.id}:${s.id}`, s.label);
    }
  }

  for (const ann of annotations) {
    if (ann.resolved) continue;
    diffs.push({
      id: generateId("diff"),
      pageId: ann.pageId,
      pageTitle: pageTitleMap.get(ann.pageId) ?? ann.pageId,
      sectionId: ann.sectionId,
      sectionLabel:
        sectionLabelMap.get(`${ann.pageId}:${ann.sectionId}`) ?? ann.sectionId,
      category: "annotation",
      fieldPath: `annotation.${ann.id}`,
      label: "Pinned Client Note",
      before: "(no comment)",
      after: ann.note,
    });
  }

  return diffs;
}

export function summarizeCanvasDiffs(diffs: CanvasDiffItem[]): string {
  if (diffs.length === 0) return "No visual edits detected.";
  const counts = {
    text: diffs.filter((d) => d.category === "text").length,
    style: diffs.filter((d) => d.category === "style").length,
    layout: diffs.filter((d) =>
      ["layout", "visibility", "order", "added", "removed"].includes(d.category)
    ).length,
    annotation: diffs.filter((d) => d.category === "annotation").length,
  };
  const pages = [...new Set(diffs.map((d) => d.pageTitle))];
  const parts: string[] = [];
  if (counts.text > 0) parts.push(`${counts.text} copy/text edit(s)`);
  if (counts.style > 0) parts.push(`${counts.style} color/style change(s)`);
  if (counts.layout > 0) parts.push(`${counts.layout} layout/section update(s)`);
  if (counts.annotation > 0) parts.push(`${counts.annotation} pinned comment(s)`);
  return `Client requested ${parts.join(", ")} across ${pages.join(", ")}.`;
}

export function diffsToChecklistItems(
  diffs: CanvasDiffItem[],
  submissionId: string
): ChecklistItem[] {
  return diffs.map((d) => ({
    id: generateId("chk"),
    title: `[${d.pageTitle} · ${d.sectionLabel}] Update ${d.label}`,
    expectedOutput:
      d.category === "annotation"
        ? `Address pinned client note: "${d.after}"`
        : `Change from "${d.before}" → "${d.after}"`,
    verificationStatus: "confirmed",
    completed: false,
    origin: "canvas_revision",
    sourceQuote: d.after,
    sourceRefId: submissionId,
  }));
}
