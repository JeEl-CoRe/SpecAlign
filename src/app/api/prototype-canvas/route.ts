import { NextRequest, NextResponse } from "next/server";
import type { ModelMessage } from "ai";
import { ZodError } from "zod";
import { AGENT_3_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { runStructuredWithFallback } from "@/lib/ai/provider";
import { Agent3AIOutputSchema } from "@/lib/ai/schemas";
import {
  crawlPrototypeUrl,
  parseHtmlToPageDigest,
  type PageDigest,
} from "@/lib/canvas/crawler";
import {
  DEMO_PROTOTYPE_PACKS,
  inferDemoPreset,
} from "@/lib/canvas/demo-prototypes";
import { normalizeAgent3Canvas } from "@/lib/canvas/normalize";
import { runHeuristicAgent3 } from "@/lib/fallback/canvas";
import { PrototypeCanvasRequestSchema } from "@/lib/schema";
import { getProjectById, updateProject } from "@/lib/store";

export const dynamic = "force-dynamic";

function buildAgent3Messages(
  projectName: string,
  digests: PageDigest[]
): ModelMessage[] {
  const compactDigests = digests.map((d) => ({
    slug: d.slug,
    title: d.title,
    themeColorHint: d.themeColorHint,
    fontHint: d.fontHint,
    navBrand: d.navBrand,
    navLinks: d.navLinks,
    blocks: d.blocks,
    footerText: d.footerText,
    footerLinks: d.footerLinks,
  }));

  return [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Convert the crawled prototype DOM digest for "${projectName}" into an editable multi-page Canvas model. Preserve every real heading, label, link, price, and CTA verbatim.\n\n${JSON.stringify(compactDigests, null, 2)}`,
        },
      ],
    },
  ];
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = PrototypeCanvasRequestSchema.parse(body);

    const project = await getProjectById(input.projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    let sourceUrl = "";
    let digests: PageDigest[] = [];
    const pageSourceUrls: Record<string, string> = {};

    if (input.mode === "url") {
      if (!input.url) {
        return NextResponse.json(
          { error: "Please enter a live http:// or https:// prototype URL." },
          { status: 400 }
        );
      }
      try {
        const crawled = await crawlPrototypeUrl(input.url);
        sourceUrl = crawled.sourceUrl;
        digests = crawled.digests;
      } catch (crawlError) {
        return NextResponse.json(
          {
            error:
              crawlError instanceof Error
                ? crawlError.message
                : "Unable to fetch the prototype URL.",
          },
          { status: 400 }
        );
      }
    } else if (input.mode === "html") {
      const html = input.rawHtml?.trim() ?? "";
      if (html.length < 20) {
        return NextResponse.json(
          { error: "Please paste valid HTML markup (at least 20 characters)." },
          { status: 400 }
        );
      }
      sourceUrl = "pasted://raw-html-prototype";
      digests = [
        parseHtmlToPageDigest({
          html,
          sourceUrl,
          fallbackSlug: "home",
          fallbackTitle: project.projectName,
        }),
      ];
    } else {
      const presetId =
        input.demoPreset ?? inferDemoPreset(project.projectName, project.rawRequest);
      const pack = DEMO_PROTOTYPE_PACKS[presetId];
      sourceUrl = pack.sourceUrl;
      digests = pack.pages.map((page) =>
        parseHtmlToPageDigest({
          html: page.html,
          sourceUrl: page.url,
          fallbackSlug: page.slug,
          fallbackTitle: page.title,
        })
      );
    }

    for (const d of digests) {
      pageSourceUrls[d.slug] = d.sourceUrl;
    }

    const { data: rawAIOutput, meta } = await runStructuredWithFallback({
      schema: Agent3AIOutputSchema,
      system: AGENT_3_SYSTEM_PROMPT,
      requiresVision: false,
      timeoutMs: 30_000,
      buildMessages: () => buildAgent3Messages(project.projectName, digests),
      fallback: () => runHeuristicAgent3(digests),
    });

    const canvas = normalizeAgent3Canvas({
      output: rawAIOutput,
      sourceUrl,
      sourceMode: input.mode,
      meta,
      pageSourceUrls,
    });

    const totalSections = canvas.currentPages.reduce(
      (sum, p) => sum + p.sections.length,
      0
    );

    const updatedProject = await updateProject(project.id, {
      status: "prototype_in_review",
      prototypeCanvas: canvas,
      logEvent: {
        actor: "agent_3",
        summary: `Reconstructed ${canvas.currentPages.length}-page Interactive Canvas (${totalSections} editable sections) from ${
          input.mode === "url"
            ? sourceUrl
            : input.mode === "html"
              ? "pasted HTML prototype"
              : "built-in multi-page demo prototype"
        }.`,
      },
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Failed to save generated Prototype Canvas." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        project: updatedProject,
        canvas,
        pageCount: canvas.currentPages.length,
        sectionCount: totalSections,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid prototype canvas request.",
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }
    console.error("[POST /api/prototype-canvas] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate Prototype Canvas." },
      { status: 500 }
    );
  }
}
