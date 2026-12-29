import { NextRequest, NextResponse } from "next/server";
import type { ModelMessage } from "ai";
import { ZodError } from "zod";
import { AGENT_1_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { runStructuredWithFallback } from "@/lib/ai/provider";
import { Agent1AIOutputSchema } from "@/lib/ai/schemas";
import { runHeuristicAgent1 } from "@/lib/fallback/analyze";
import {
  AnalyzeRequestSchema,
  type ChecklistItem,
  type ProjectStatus,
  type ReferenceImage,
} from "@/lib/schema";
import { getProjectById, updateProject } from "@/lib/store";
import { verifyAgent1Output } from "@/lib/verifier";

export const dynamic = "force-dynamic";

const MAX_VISION_IMAGES = 4;

function dataUrlToBase64(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(",");
  return commaIdx === -1 ? dataUrl : dataUrl.slice(commaIdx + 1);
}

function buildAgent1UserPrompt(
  rawRequest: string,
  projectName: string,
  images: ReferenceImage[],
  supportsVision: boolean
): string {
  const imageSection =
    images.length === 0
      ? "No reference images were attached."
      : supportsVision
        ? `${images.length} reference image(s) attached (0-indexed: ${images
            .slice(0, MAX_VISION_IMAGES)
            .map((img, i) => `[${i}] "${img.name}"`)
            .join(", ")}). Extract visual cues (style, layout, colors, UI components) ONLY into imageObservations — NEVER treat visual cues as confirmed brief facts unless explicitly stated in the client text.`
        : `${images.length} reference image(s) were attached (${images
            .map((img) => `"${img.name}"`)
            .join(", ")}), but the active model is text-only. Do NOT invent image details; add a note in imageObservations advising manual review.`;

  return `Project Title Hint: ${projectName}

CLIENT RAW REQUEST (COPY QUOTES VERBATIM FROM BELOW):
"""
${rawRequest}
"""

REFERENCE IMAGES:
${imageSection}

Produce a complete, grounded structured analysis strictly obeying all non-negotiable grounding rules.`;
}

function buildMultimodalMessages(
  rawRequest: string,
  projectName: string,
  images: ReferenceImage[],
  supportsVision: boolean
): ModelMessage[] {
  const textPart = {
    type: "text" as const,
    text: buildAgent1UserPrompt(rawRequest, projectName, images, supportsVision),
  };

  if (!supportsVision || images.length === 0) {
    return [{ role: "user", content: [textPart] }];
  }

  const imageParts = images.slice(0, MAX_VISION_IMAGES).map((img) => ({
    type: "file" as const,
    mediaType: img.mimeType || "image/webp",
    data: dataUrlToBase64(img.dataUrl),
    filename: img.name,
  }));

  return [
    {
      role: "user",
      content: [textPart, ...imageParts],
    },
  ];
}

function mergeChecklistPreservingManual(
  existing: ChecklistItem[],
  fresh: ChecklistItem[]
): ChecklistItem[] {
  const preserved = existing.filter(
    (item) => item.origin === "manual" || item.origin === "canvas_revision" || item.completed
  );
  const seen = new Set(preserved.map((item) => item.title.toLowerCase()));
  const merged = [...preserved];
  for (const item of fresh) {
    if (seen.has(item.title.toLowerCase())) continue;
    seen.add(item.title.toLowerCase());
    merged.push(item);
  }
  return merged;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId } = AnalyzeRequestSchema.parse(body);

    const project = await getProjectById(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const { data: rawAIOutput, meta } = await runStructuredWithFallback({
      schema: Agent1AIOutputSchema,
      system: AGENT_1_SYSTEM_PROMPT,
      requiresVision: project.referenceImages.length > 0,
      timeoutMs: 30_000,
      buildMessages: (supportsVision) =>
        buildMultimodalMessages(
          project.rawRequest,
          project.projectName,
          project.referenceImages,
          supportsVision
        ),
      fallback: () =>
        runHeuristicAgent1({
          rawRequest: project.rawRequest,
          projectName: project.projectName,
          images: project.referenceImages,
        }),
    });

    const verified = verifyAgent1Output({
      rawRequest: project.rawRequest,
      output: rawAIOutput,
      images: project.referenceImages,
      meta,
      previousQuestions: project.clarificationQuestions,
    });

    const updatedImages: ReferenceImage[] = project.referenceImages.map(
      (img, idx) => ({
        ...img,
        aiObservations: verified.imageObservations[idx] ?? img.aiObservations,
      })
    );

    const openQuestionsCount = verified.clarificationQuestions.filter(
      (q) => !q.answer
    ).length;
    const nextStatus: ProjectStatus =
      project.status === "in_progress" ||
      project.status === "prototype_in_review" ||
      project.status === "revisions_requested" ||
      project.status === "completed"
        ? project.status
        : openQuestionsCount > 0
          ? "awaiting_client_answers"
          : "brief_ready";

    const confirmedCount = verified.briefAnalysis.requirements.filter(
      (r) => r.status === "confirmed"
    ).length;
    const unclearCount = verified.briefAnalysis.requirements.filter(
      (r) => r.status === "unclear"
    ).length;
    const missingCount = verified.briefAnalysis.requirements.filter(
      (r) => r.status === "missing"
    ).length;

    const updatedProject = await updateProject(project.id, {
      status: nextStatus,
      referenceImages: updatedImages,
      briefAnalysis: verified.briefAnalysis,
      clarificationQuestions: verified.clarificationQuestions,
      checklist: mergeChecklistPreservingManual(
        project.checklist,
        verified.checklist
      ),
      logEvent: {
        actor: "agent_1",
        summary: `Ran Brief Audit (${meta.mode === "ai" ? `${meta.provider}/${meta.modelId}` : "Zero-Key Heuristic"}): ${confirmedCount} confirmed, ${unclearCount} unclear, ${missingCount} missing, ${verified.briefAnalysis.ambiguities.length} ambiguities, ${verified.briefAnalysis.contradictions.length} contradictions.`,
      },
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Failed to persist analysis." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        project: updatedProject,
        analysis: verified.briefAnalysis,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid analyze request payload.",
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }
    console.error("[POST /api/analyze] Error:", error);
    return NextResponse.json(
      { error: "Failed to analyze project request." },
      { status: 500 }
    );
  }
}
