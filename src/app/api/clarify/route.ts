import { NextRequest, NextResponse } from "next/server";
import type { ModelMessage } from "ai";
import { ZodError } from "zod";
import { AGENT_2_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { runStructuredWithFallback } from "@/lib/ai/provider";
import { Agent2AIOutputSchema } from "@/lib/ai/schemas";
import { runHeuristicAgent2 } from "@/lib/fallback/clarify";
import { ClarifyRequestSchema, type Project } from "@/lib/schema";
import { getProjectById, updateProject } from "@/lib/store";
import {
  verifyAndApplyAgent2,
  type SubmittedAnswerInput,
} from "@/lib/verifier/clarify";

export const dynamic = "force-dynamic";

function buildAgent2Messages(
  project: Project,
  submittedAnswers: SubmittedAnswerInput[]
): ModelMessage[] {
  const analysis = project.briefAnalysis!;
  const questionById = new Map(
    project.clarificationQuestions.map((q) => [q.id, q])
  );

  const answersPayload = submittedAnswers
    .map((entry) => {
      const q = questionById.get(entry.questionId);
      if (!q) return null;
      return {
        questionId: q.id,
        priority: q.priority,
        targetBriefField: q.targetBriefField ?? null,
        linkedItemIds: q.linkedItemIds,
        question: q.question,
        clientAnswer: entry.answer,
      };
    })
    .filter(Boolean);

  const contextPayload = {
    projectName: project.projectName,
    currentDraftBrief: analysis.draftBrief,
    openRequirements: analysis.requirements
      .filter((r) => r.status !== "confirmed")
      .map((r) => ({ id: r.id, category: r.category, status: r.status, text: r.text })),
    openAmbiguities: analysis.ambiguities
      .filter((a) => !a.resolved)
      .map((a) => ({ id: a.id, term: a.term, decisionNeeded: a.decisionNeeded })),
    openContradictions: analysis.contradictions
      .filter((c) => !c.resolved)
      .map((c) => ({
        id: c.id,
        quoteA: c.quoteA.quote,
        quoteB: c.quoteB.quote,
        explanation: c.explanation,
      })),
    submittedClientAnswers: answersPayload,
  };

  return [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Reconcile the submitted client answers against the existing brief and return exact grounded delta patches.\n\n${JSON.stringify(contextPayload, null, 2)}`,
        },
      ],
    },
  ];
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, answers } = ClarifyRequestSchema.parse(body);

    const project = await getProjectById(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    if (!project.briefAnalysis) {
      return NextResponse.json(
        {
          error:
            "This project has not been audited by Agent 1 yet. Run Brief Audit first.",
        },
        { status: 400 }
      );
    }

    const validQuestionIds = new Set(
      project.clarificationQuestions.map((q) => q.id)
    );
    const validAnswers = answers.filter((a) =>
      validQuestionIds.has(a.questionId)
    );
    if (validAnswers.length === 0) {
      return NextResponse.json(
        { error: "None of the submitted question IDs match this project." },
        { status: 400 }
      );
    }

    const { data: rawAIOutput, meta } = await runStructuredWithFallback({
      schema: Agent2AIOutputSchema,
      system: AGENT_2_SYSTEM_PROMPT,
      requiresVision: false,
      timeoutMs: 25_000,
      buildMessages: () => buildAgent2Messages(project, validAnswers),
      fallback: () =>
        runHeuristicAgent2({
          project,
          submittedAnswers: validAnswers,
        }),
    });

    const verified = verifyAndApplyAgent2({
      project,
      submittedAnswers: validAnswers,
      output: rawAIOutput,
      meta,
    });

    const updatedProject = await updateProject(project.id, {
      status: verified.nextStatus,
      briefAnalysis: verified.briefAnalysis,
      clarificationQuestions: verified.clarificationQuestions,
      checklist: verified.checklist,
      logEvent: {
        actor: "agent_2",
        summary: verified.changeSummary,
      },
    });

    if (!updatedProject) {
      return NextResponse.json(
        { error: "Failed to persist clarification update." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        project: updatedProject,
        summary: verified.changeSummary,
        updatedFields: verified.updatedFields,
        resolvedAmbiguities: verified.resolvedAmbiguities,
        resolvedContradictions: verified.resolvedContradictions,
        addedChecklistItems: verified.addedChecklistItems,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Invalid clarification payload.",
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }
    console.error("[POST /api/clarify] Error:", error);
    return NextResponse.json(
      { error: "Failed to apply client answers." },
      { status: 500 }
    );
  }
}
