import { lookup } from "dns/promises";
import net from "net";
import * as cheerio from "cheerio";
import type { CanvasSectionType } from "@/lib/schema";

const MAX_PAGES = 6;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_HTML_BYTES = 1_000_000; // 1 MB per page
const MAX_REDIRECTS = 3;

export interface PageDigestBlock {
  suggestedType: CanvasSectionType;
  label: string;
  eyebrow: string | null;
  heading: string | null;
  subheading: string | null;
  body: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  secondaryCtaLabel: string | null;
  items: Array<{
    title: string;
    description: string;
    badge: string | null;
    price: string | null;
    href: string | null;
  }>;
}

export interface PageDigest {
  slug: string;
  title: string;
  sourceUrl: string;
  themeColorHint: string | null;
  fontHint: string | null;
  navBrand: string | null;
  navLinks: Array<{ label: string; href: string }>;
  blocks: PageDigestBlock[];
  footerText: string | null;
  footerLinks: Array<{ label: string; href: string }>;
  discoveredLinks: string[];
}

// -----------------------------------------------------------------------------
// SSRF Guard
// -----------------------------------------------------------------------------

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIPv4(clean)) return isPrivateIpv4(clean);
  if (net.isIPv6(clean)) {
    if (clean === "::1" || clean === "::") return true;
    if (clean.startsWith("fc") || clean.startsWith("fd")) return true; // ULA
    if (clean.startsWith("fe8") || clean.startsWith("fe9") || clean.startsWith("fea") || clean.startsWith("feb")) {
      return true; // link-local
    }
    const mappedV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(clean);
    if (mappedV4) return isPrivateIpv4(mappedV4[1]);
    return false;
  }
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Please enter a valid http:// or https:// URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// prototype URLs are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded credentials are not allowed.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new Error("Private or local network hostnames are blocked for security.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Private, loopback, or link-local IP addresses are blocked.");
    }
    return parsed;
  }

  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new Error(`Could not resolve hostname "${host}".`);
  }

  if (addresses.length === 0) {
    throw new Error(`Hostname "${host}" resolved to no IP addresses.`);
  }
  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new Error(
        `Blocked private network IP (${entry.address}) resolved for "${host}".`
      );
    }
  }

  return parsed;
}

async function safeFetchHtml(targetUrl: string): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = targetUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const validated = await assertSafePublicUrl(currentUrl);
    const response = await fetch(validated.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "BriefReady-PrototypeCanvas/1.0 (+https://briefready.app)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`Redirect (${response.status}) without Location header.`);
      }
      currentUrl = new URL(location, validated).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Prototype URL returned HTTP ${response.status}.`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      throw new Error(`Unsupported content type "${contentType}". Expected an HTML page.`);
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_HTML_BYTES) {
      throw new Error("Prototype HTML page exceeds the 1 MB safety limit.");
    }

    const html = new TextDecoder("utf-8").decode(buffer);
    return { finalUrl: validated.toString(), html };
  }

  throw new Error("Too many redirects while fetching prototype URL.");
}

// -----------------------------------------------------------------------------
// Cheerio Semantic DOM Digest Parser
// -----------------------------------------------------------------------------

function cleanText(raw: string | undefined | null, max = 320): string {
  const normalized = (raw ?? "").replace(/\s+/g, " ").trim();
  return normalized.length > max ? `${normalized.slice(0, max - 1).trim()}…` : normalized;
}

function slugFromUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const trimmed = u.pathname.replace(/^\/+|\/+$/g, "");
    if (!trimmed) return "home";
    return (
      trimmed
        .toLowerCase()
        .replace(/\.html?$/i, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "page"
    );
  } catch {
    return "home";
  }
}

function titleFromSlug(slug: string): string {
  if (slug === "home") return "Home";
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function extractHexFromStyle(css: string): string | null {
  const match = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/.exec(css);
  if (!match) return null;
  const hex = match[0];
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
  }
  return hex.toLowerCase();
}

const SKIP_EXTENSIONS = /\.(png|jpe?g|gif|webp|svg|ico|pdf|zip|css|js|json|xml|mp4|mp3|woff2?)$/i;

export function parseHtmlToPageDigest(args: {
  html: string;
  sourceUrl: string;
  fallbackTitle?: string;
  fallbackSlug?: string;
}): PageDigest {
  const { html, sourceUrl } = args;
  const $ = cheerio.load(html);

  // Extract theme hints before stripping style/script
  const themeColorMeta = $('meta[name="theme-color"]').attr("content")?.trim() ?? null;
  const styleText = $("style").text();
  const themeColorHint =
    (themeColorMeta && /^#[0-9a-fA-F]{3,6}$/.test(themeColorMeta) ? themeColorMeta : null) ||
    extractHexFromStyle(styleText);
  const fontMatch = /font-family\s*:\s*([^;}{]+)/i.exec(styleText);
  const fontHint = fontMatch ? cleanText(fontMatch[1], 80) : null;

  $("script, style, noscript, svg, template").remove();

  const rawTitle = cleanText($("title").first().text(), 80);
  const slug = args.fallbackSlug || slugFromUrl(sourceUrl);
  const title =
    args.fallbackTitle ||
    (rawTitle ? rawTitle.split(/[—–|-]/)[0].trim() || rawTitle : titleFromSlug(slug));

  // Header & Nav Links
  const navContainer = $("header nav, nav, header").first();
  const navLinks: Array<{ label: string; href: string }> = [];
  let navBrand: string | null = null;

  navContainer.find("a").each((idx, el) => {
    const label = cleanText($(el).text(), 40);
    const href = $(el).attr("href")?.trim() || "#";
    if (!label) return;
    if (idx === 0 && (href === "/" || href === "#home" || href === "#")) {
      navBrand = label;
    } else if (!navLinks.some((l) => l.label.toLowerCase() === label.toLowerCase())) {
      navLinks.push({ label, href });
    }
  });
  if (!navBrand && navLinks.length > 0) {
    navBrand = title;
  }

  // Discover same-origin internal subpage URLs
  const discoveredSet = new Set<string>();
  let originUrl: URL | null = null;
  try {
    originUrl = new URL(sourceUrl);
  } catch {
    originUrl = null;
  }

  if (originUrl) {
    $("header a[href], nav a[href], main a[href], footer a[href]").each((_i, el) => {
      const href = $(el).attr("href")?.trim();
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
        return;
      }
      try {
        const resolved = new URL(href, originUrl!);
        if (resolved.origin !== originUrl!.origin) return;
        if (resolved.pathname.startsWith("/api/")) return;
        if (SKIP_EXTENSIONS.test(resolved.pathname)) return;
        resolved.hash = "";
        const normalized = resolved.toString().replace(/\/+$/, "");
        if (normalized !== sourceUrl.replace(/\/+$/, "")) {
          discoveredSet.add(resolved.toString());
        }
      } catch {
        // Ignore malformed links
      }
    });
  }

  // Footer
  const footerEl = $("footer").first();
  const footerText = cleanText(footerEl.clone().find("a").remove().end().text(), 220) || cleanText(footerEl.text(), 220) || null;
  const footerLinks: Array<{ label: string; href: string }> = [];
  footerEl.find("a").each((_i, el) => {
    const label = cleanText($(el).text(), 40);
    const href = $(el).attr("href")?.trim() || "#";
    if (label && footerLinks.length < 8) {
      footerLinks.push({ label, href });
    }
  });

  // Main Content Sections
  const root = $("main").length > 0 ? $("main").first() : $("body");
  let sectionEls = root.find("section").toArray();
  if (sectionEls.length === 0) {
    sectionEls = root
      .children("div, article")
      .toArray()
      .filter((el) => cleanText($(el).text(), 40).length > 15);
  }

  const blocks: PageDigestBlock[] = [];

  sectionEls.slice(0, 10).forEach((el, idx) => {
    const $sec = $(el);
    const classes = `${$sec.attr("class") ?? ""} ${$sec.attr("id") ?? ""}`.toLowerCase();
    const hasForm = $sec.find("form, input, textarea").length > 0;
    const h1 = cleanText($sec.find("h1").first().text(), 140) || null;
    const h2 = cleanText($sec.find("h2").first().text(), 140) || null;
    const heading = h1 || h2 || cleanText($sec.find("h3").first().text(), 140) || null;

    const eyebrow =
      cleanText($sec.find(".eyebrow, .kicker, .tagline").first().text(), 80) || null;

    const paragraphs = $sec
      .children("p, div > p")
      .toArray()
      .filter((p) => !$(p).hasClass("eyebrow") && $(p).closest("article").length === 0)
      .map((p) => cleanText($(p).text(), 320))
      .filter(Boolean);

    const subheading = paragraphs[0] ?? null;
    const body = paragraphs.length > 1 ? paragraphs.slice(1, 3).join(" ") : null;

    // Extract cards / items / form fields
    const items: PageDigestBlock["items"] = [];
    const cardEls = $sec.find("article, .card, li").toArray();
    if (cardEls.length >= 2) {
      cardEls.slice(0, 8).forEach((card) => {
        const $c = $(card);
        const itemTitle =
          cleanText($c.find("h3, h4, strong").first().text(), 90) ||
          cleanText($c.text(), 80);
        const itemDesc =
          cleanText($c.find("p").first().text(), 200) || "";
        const price =
          cleanText($c.find(".price").first().text(), 30) ||
          (/\$\s?\d[\d.,]*(?:\/[a-z]+)?/i.exec($c.text())?.[0] ?? null);
        const badge = cleanText($c.find(".badge, .tag").first().text(), 30) || null;
        const href = $c.find("a").first().attr("href")?.trim() || null;
        if (itemTitle) {
          items.push({ title: itemTitle, description: itemDesc, badge, price, href });
        }
      });
    } else if (hasForm) {
      $sec.find("label").each((_i, lbl) => {
        const label = cleanText($(lbl).text(), 60);
        if (label && items.length < 6) {
          items.push({
            title: label,
            description: "Form input field",
            badge: null,
            price: null,
            href: null,
          });
        }
      });
    }

    // CTAs
    const actionLinks = $sec
      .find("a, button")
      .toArray()
      .filter((a) => $(a).closest("article").length === 0)
      .map((a) => ({
        label: cleanText($(a).text(), 50),
        href: $(a).attr("href")?.trim() || null,
      }))
      .filter((a) => a.label.length > 0);

    const ctaLabel = actionLinks[0]?.label ?? null;
    const ctaHref = actionLinks[0]?.href ?? null;
    const secondaryCtaLabel = actionLinks[1]?.label ?? null;

    // Determine best CanvasSectionType
    let suggestedType: CanvasSectionType = "content";
    if (hasForm || /\b(form|contact|inquiry|demo)\b/.test(classes)) {
      suggestedType = "form";
    } else if (h1 || idx === 0 || /\bhero\b/.test(classes)) {
      suggestedType = "hero";
    } else if (
      /\bpricing|plans?|menu\b/.test(classes) ||
      items.filter((i) => Boolean(i.price)).length >= 2
    ) {
      suggestedType = "pricing";
    } else if (items.length >= 2 || /\bfeatures?|grid|cards?|services\b/.test(classes)) {
      suggestedType = "features";
    } else if (ctaLabel && !body && items.length === 0) {
      suggestedType = "cta";
    }

    const label =
      suggestedType === "hero"
        ? "Hero Section"
        : suggestedType === "pricing"
          ? heading || "Pricing / Menu"
          : suggestedType === "features"
            ? heading || "Features Grid"
            : suggestedType === "form"
              ? heading || "Contact / Inquiry Form"
              : suggestedType === "cta"
                ? heading || "Call to Action"
                : heading || `Section ${idx + 1}`;

    if (heading || subheading || items.length > 0 || ctaLabel) {
      blocks.push({
        suggestedType,
        label: cleanText(label, 50),
        eyebrow,
        heading,
        subheading,
        body,
        ctaLabel,
        ctaHref,
        secondaryCtaLabel,
        items,
      });
    }
  });

  return {
    slug,
    title,
    sourceUrl,
    themeColorHint,
    fontHint,
    navBrand,
    navLinks: navLinks.slice(0, 7),
    blocks,
    footerText,
    footerLinks,
    discoveredLinks: [...discoveredSet].slice(0, MAX_PAGES - 1),
  };
}

export async function crawlPrototypeUrl(entryUrl: string): Promise<{
  sourceUrl: string;
  digests: PageDigest[];
}> {
  const first = await safeFetchHtml(entryUrl);
  const firstDigest = parseHtmlToPageDigest({
    html: first.html,
    sourceUrl: first.finalUrl,
  });

  const digests: PageDigest[] = [firstDigest];
  const visited = new Set<string>([first.finalUrl.replace(/\/+$/, "")]);

  for (const link of firstDigest.discoveredLinks) {
    if (digests.length >= MAX_PAGES) break;
    const norm = link.replace(/\/+$/, "");
    if (visited.has(norm)) continue;
    visited.add(norm);

    try {
      const sub = await safeFetchHtml(link);
      const subDigest = parseHtmlToPageDigest({
        html: sub.html,
        sourceUrl: sub.finalUrl,
      });
      digests.push(subDigest);
    } catch {
      // Skip broken or non-HTML subpages gracefully while keeping root page
    }
  }

  return { sourceUrl: first.finalUrl, digests };
}
