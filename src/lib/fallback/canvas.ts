import type { Agent3AIOutput } from "@/lib/ai/schemas";
import type { PageDigest } from "@/lib/canvas/crawler";

/**
 * Deterministic Zero-Key / 429 Canvas Builder for Agent 3.
 * Maps cheerio-extracted PageDigests directly into editable Canvas pages with
 * 100% copy fidelity (real headings, nav links, cards, forms, and footers).
 */
export function runHeuristicAgent3(digests: PageDigest[]): Agent3AIOutput {
  const firstHint = digests.find((d) => d.themeColorHint)?.themeColorHint;
  const primaryColor = firstHint || "#4f46e5";
  const fontFamily =
    digests.find((d) => d.fontHint)?.fontHint || "Inter, system-ui, sans-serif";

  const pages: Agent3AIOutput["pages"] = digests.map((digest) => {
    const sections: Agent3AIOutput["pages"][number]["sections"] = [];

    // 1. Navbar
    if (digest.navBrand || digest.navLinks.length > 0) {
      sections.push({
        type: "navbar",
        label: "Navigation Bar",
        content: {
          eyebrow: null,
          heading: digest.navBrand || digest.title,
          subheading: null,
          body: null,
          ctaLabel: digest.navLinks.length > 0 ? digest.navLinks[digest.navLinks.length - 1].label : null,
          ctaHref: digest.navLinks.length > 0 ? digest.navLinks[digest.navLinks.length - 1].href : null,
          secondaryCtaLabel: null,
          items: digest.navLinks.map((link) => ({
            title: link.label,
            description: "",
            badge: null,
            price: null,
            href: link.href,
          })),
        },
        style: {
          backgroundColor: "#ffffff",
          textColor: "#0f172a",
          accentColor: primaryColor,
          alignment: "left",
          paddingY: "sm",
        },
      });
    }

    // 2. Content sections extracted by cheerio
    digest.blocks.forEach((block, idx) => {
      const isHero = block.suggestedType === "hero";
      const isCta = block.suggestedType === "cta";
      const isAltTint = idx % 2 === 1 && !isCta;

      sections.push({
        type: block.suggestedType,
        label: block.label,
        content: {
          eyebrow: block.eyebrow,
          heading: block.heading,
          subheading: block.subheading,
          body: block.body,
          ctaLabel: block.ctaLabel,
          ctaHref: block.ctaHref,
          secondaryCtaLabel: block.secondaryCtaLabel,
          items: block.items,
        },
        style: {
          backgroundColor: isCta
            ? "#0f172a"
            : isHero
              ? "#f8fafc"
              : isAltTint
                ? "#f8fafc"
                : "#ffffff",
          textColor: isCta ? "#ffffff" : "#0f172a",
          accentColor: primaryColor,
          alignment: isHero || isCta ? "center" : "left",
          paddingY: isHero ? "lg" : "md",
        },
      });
    });

    // 3. Footer
    if (digest.footerText || digest.footerLinks.length > 0) {
      sections.push({
        type: "footer",
        label: "Footer",
        content: {
          eyebrow: null,
          heading: digest.navBrand || digest.title,
          subheading: digest.footerText,
          body: null,
          ctaLabel: null,
          ctaHref: null,
          secondaryCtaLabel: null,
          items: digest.footerLinks.map((link) => ({
            title: link.label,
            description: "",
            badge: null,
            price: null,
            href: link.href,
          })),
        },
        style: {
          backgroundColor: "#0f172a",
          textColor: "#f8fafc",
          accentColor: primaryColor,
          alignment: "left",
          paddingY: "sm",
        },
      });
    }

    return {
      slug: digest.slug,
      title: digest.title,
      sections,
    };
  });

  return {
    theme: {
      primaryColor,
      secondaryColor: "#0f172a",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily,
    },
    pages,
  };
}
