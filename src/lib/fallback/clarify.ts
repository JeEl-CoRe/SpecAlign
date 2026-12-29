import type { Agent2AIOutput } from "@/lib/ai/schemas";
import type {
  DraftBriefFieldKey,
  Project,
  RequirementCategory,
} from "@/lib/schema";
import type { SubmittedAnswerInput } from "@/lib/verifier/clarify";

const FIELD_TO_CATEGORY: Record<DraftBriefFieldKey, RequirementCategory> = {
  projectTitle: "other",
  summary: "other",
  targetAudience: "other",
  pagesAndScope: "deliverable",
  coreFeatures: "feature",
  designDirection: "design",
  timeline: "timeline",
  budget: "budget",
  contentOwnership: "responsibility",
  definitionOfDone: "constraint",
};

const FIELD_CHECKLIST_LABEL: Partial<Record<DraftBriefFieldKey, string>> = {
  pagesAndScope: "Confirmed Scope & Pages",
  coreFeatures: "Confirmed Feature",
  designDirection: "Apply Confirmed Design Direction",
  contentOwnership: "Content & Asset Handoff",
  definitionOfDone: "Launch & Acceptance Verification",
};

function shorten(text: string, max = 72): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trim()}…` : clean;
}

/**
 * Deterministic Zero-Key / 429 fallback for Agent 2.
 * Uses each answered question's `targetBriefField` and `linkedItemIds` to produce
 * grounded brief patches, requirement promotions, conflict resolutions, and checklist tasks.
 */
export function runHeuristicAgent2(args: {
  project: Project;
  submittedAnswers: SubmittedAnswerInput[];
}): Agent2AIOutput {
  const { project, submittedAnswers } = args;
  const analysis = project.briefAnalysis;
  const questionById = new Map(
    project.clarificationQuestions.map((q) => [q.id, q])
  );
  const reqById = new Map(
    (analysis?.requirements ?? []).map((r) => [r.id, r])
  );
  const ambIds = new Set((analysis?.ambiguities ?? []).map((a) => a.id));
  const conIds = new Set((analysis?.contradictions ?? []).map((c) => c.id));

  const promotedRequirements: Agent2AIOutput["promotedRequirements"] = [];
  const resolvedAmbiguityIds: string[] = [];
  const resolvedContradictionIds: string[] = [];
  const draftBriefPatches: Agent2AIOutput["draftBriefPatches"] = [];
  const newChecklistItems: Agent2AIOutput["newChecklistItems"] = [];

  for (const entry of submittedAnswers) {
    const q = questionById.get(entry.questionId);
    const answer = entry.answer.trim();
    if (!q || !answer) continue;

    const field = q.targetBriefField;
    const category: RequirementCategory = field
      ? FIELD_TO_CATEGORY[field]
      : "other";

    // Patch the targeted draft brief field
    if (field) {
      draftBriefPatches.push({
        field,
        value: answer,
        citingQuestionId: q.id,
        answerQuote: answer,
      });
    }

    // Resolve linked ambiguities, contradictions, and unclear/missing requirements
    let promotedExisting = false;
    for (const linkedId of q.linkedItemIds) {
      if (ambIds.has(linkedId)) {
        resolvedAmbiguityIds.push(linkedId);
      } else if (conIds.has(linkedId)) {
        resolvedContradictionIds.push(linkedId);
      } else if (reqById.has(linkedId)) {
        const existingReq = reqById.get(linkedId)!;
        promotedRequirements.push({
          existingRequirementId: existingReq.id,
          category: existingReq.category,
          text: `${field ? `${field}: ` : ""}${shorten(answer, 140)}`,
          status: "confirmed",
          citingQuestionId: q.id,
          answerQuote: answer,
          rationale: `Client clarified "${q.question}".`,
        });
        promotedExisting = true;
      }
    }

    if (!promotedExisting) {
      promotedRequirements.push({
        existingRequirementId: null,
        category,
        text: shorten(answer, 150),
        status: "confirmed",
        citingQuestionId: q.id,
        answerQuote: answer,
        rationale: `Confirmed by client answer to "${q.question}".`,
      });
    }

    // Add a checklist deliverable when the confirmed answer specifies buildable scope
    if (field && FIELD_CHECKLIST_LABEL[field]) {
      newChecklistItems.push({
        title: `${FIELD_CHECKLIST_LABEL[field]}: ${shorten(answer, 64)}`,
        expectedOutput: `Matches client Q&A confirmation: "${shorten(answer, 110)}"`,
        citingQuestionId: q.id,
      });
    }
  }

  const patchedFields = [...new Set(draftBriefPatches.map((p) => p.field))];
  const summaryParts = [
    `Reconciled ${submittedAnswers.length} client answer(s)`,
  ];
  if (patchedFields.length > 0) {
    summaryParts.push(`updated brief fields (${patchedFields.join(", ")})`);
  }
  if (resolvedContradictionIds.length > 0) {
    summaryParts.push(
      `resolved ${resolvedContradictionIds.length} contradiction(s)`
    );
  }
  if (resolvedAmbiguityIds.length > 0) {
    summaryParts.push(`clarified ${resolvedAmbiguityIds.length} ambiguity flag(s)`);
  }
  if (newChecklistItems.length > 0) {
    summaryParts.push(
      `added ${newChecklistItems.length} task(s) to the freelancer checklist`
    );
  }

  return {
    promotedRequirements,
    resolvedAmbiguityIds,
    resolvedContradictionIds,
    draftBriefPatches,
    newChecklistItems,
    followUpQuestions: [],
    changeSummary: `${summaryParts.join("; ")}.`,
  };
}
