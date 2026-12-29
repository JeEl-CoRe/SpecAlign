import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { runStructuredWithFallback } from "@/lib/ai/provider";
import { diffCanvasPages, summarizeCanvasDiffs } from "@/lib/canvas/diff";
import {
  CanvasRevisionSubmitSchema,
  type CanvasRevisionSubmission,
  type PrototypeCanvas,
} from "@/lib/schema";
import { getProjectById, updateProject } from "@/lib/store";
import { generateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DiffSummaryOutputSchema = z.object({
  summary: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = CanvasRevisionSubmitSchema.parse(body);

    const project = await getProjectById(input.projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    if (!project.prototypeCanvas) {
      return NextResponse.json(
        { error: "No Prototype Canvas exists for this project yet." },
        { status: 400 }
      );
    }

    const diffs = diffCanvasPages(
      project.prototypeCanvas.originalPages,
      input.currentPages,
      input.annotations
    );

    if (diffs.length === 0 && !input.clientNote) {
      return NextResponse.json(
        {
          error:
            "No visual edits or pinned comments were found compared to the original prototype. Make at least one edit or add a note first.",
        },
        { status: 400 }
      );
    }

    const deterministicSummary = summarizeCanvasDiffs(diffs);

    const { data: summaryObj } = await runStructuredWithFallback({
      schema: DiffSummaryOutputSchema,
      system:
        "You summarize client frontend visual change diffs into a crisp 1-2 sentence implementation handoff note for the freelancer. Cite only the exact changes provided.",
      requiresVision: false,
      timeoutMs: 12_000,
      buildMessages: () => [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Summarize these visual Canvas edits concisely:\nClient note: ${input.clientNote || "(none)"}\nDiffs:\n${JSON.stringify(
                diffs.slice(0, 25).map((d) => ({
                  page: d.pageTitle,
                  section: d.sectionLabel,
                  category: d.category,
                  label: d.label,
                  before: d.before,
                  after: d.after,
                }))
              )}`,
            },
          ],
        },
      ],
      fallback: () => ({ summary: deterministicSummary }),
    });

    const submission: CanvasRevisionSubmission = {
      id: generateId("rev"),
      submittedAt: new Date().toISOString(),
      clientNote: input.clientNote,
      diffs,
      aiSummary: summaryObj.summary.trim() || deterministicSummary,
      appliedByFreelancer: false,
      appliedAt: null,
    };

    const nextCanvas: PrototypeCanvas = {
      ...project.prototypeCanvas,
      currentPages: input.currentPages,
      annotations: input.annotations,
      submittedRevisions: [
        submission,
        ...project.prototypeCanvas.submittedRevisions,
      ],
    };

    const updatedProject = await updateProject(project.id, {
      status: "revisions_requested",
      prototypeCanvas: nextCanvas,
      logEvent: {
        actor: "client",
        summary: `Sent ${diffs.length} visual Canvas edit${diffs.length === 1 ? "" : "s"} to freelancer: ${submission.aiSummary}`,
      },
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Failed to save Canvas revision handoff." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        project: updatedProject,
        submission,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid canvas revision payload.",
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }
    console.error("[POST /api/canvas-revisions] Error:", error);
    return NextResponse.json(
      { error: "Failed to submit visual edits to freelancer." },
      { status: 500 }
    );
  }
}
