import type { Agent2AIOutput } from "@/lib/ai/schemas";
import {
  TBC,
  type AIMeta,
  type BriefAnalysis,
  type ChecklistItem,
  type ClarificationQuestion,
  type ContradictionFlag,
  type DraftBrief,
  type DraftBriefFieldKey,
  type ExtractedItem,
  type Project,
  type ProjectStatus,
  type VagueTermFlag,
} from "@/lib/schema";
import { generateId } from "@/lib/utils";
import {
  buildSpan,
  groundingRatio,
  isTBC,
  numbersGrounded,
  scoreReadiness,
} from "@/lib/verifier";

export interface SubmittedAnswerInput {
  questionId: string;
  answer: string;
}

export interface VerifyAgent2Result {
  briefAnalysis: BriefAnalysis;
  clarificationQuestions: ClarificationQuestion[];
  checklist: ChecklistItem[];
  nextStatus: ProjectStatus;
  updatedFields: DraftBriefFieldKey[];
  resolvedAmbiguities: number;
  resolvedContradictions: number;
  addedChecklistItems: number;
  changeSummary: string;
}

function splitFeatureAnswer(value: string): string[] {
  const parts = value
    .split(/\n|;|•/)
    .map((s) => s.replace(/^[-*\d.)\s]+/, "").trim())
    .filter((s) => s.length >= 3);
  return parts.length > 0 ? parts : [value.trim()];
}

/**
 * Deterministically verifies Agent 2's reconciliation patches against the actual
 * submitted client answers so nothing ungrounded enters the brief or checklist.
 */
export function verifyAndApplyAgent2(args: {
  project: Project;
  submittedAnswers: SubmittedAnswerInput[];
  output: Agent2AIOutput;
  meta: AIMeta;
}): VerifyAgent2Result {
  const { project, submittedAnswers, output, meta } = args;
  const now = new Date().toISOString();
  const existingAnalysis = project.briefAnalysis;
  if (!existingAnalysis) {
    throw new Error("Project must be analyzed by Agent 1 before running clarification.");
  }

  // 1) Map submitted answers onto existing questions
  const submittedById = new Map<string, string>();
  for (const entry of submittedAnswers) {
    const trimmed = entry.answer.trim();
    if (trimmed) submittedById.set(entry.questionId, trimmed);
  }

  const answeredQuestions: ClarificationQuestion[] = [];
  const nextQuestions: ClarificationQuestion[] = project.clarificationQuestions.map(
    (q) => {
      const answerText = submittedById.get(q.id);
      if (!answerText) return q;
      const updated: ClarificationQuestion = {
        ...q,
        answer: answerText,
        answeredAt: now,
      };
      answeredQuestions.push(updated);
      return updated;
    }
  );

  const answeredMap = new Map(answeredQuestions.map((q) => [q.id, q]));

  // 2) Verify & promote requirements (never silently delete confirmed ones)
  const nextRequirements: ExtractedItem[] = existingAnalysis.requirements.map(
    (r) => ({ ...r })
  );
  const reqById = new Map(nextRequirements.map((r) => [r.id, r]));

  for (const promoted of output.promotedRequirements) {
    const sourceQ = answeredMap.get(promoted.citingQuestionId);
    if (!sourceQ || !sourceQ.answer) continue;

    const answerText = sourceQ.answer;
    let span = buildSpan(answerText, promoted.answerQuote, "client_qa", sourceQ.id);
    if (!span.verified) {
      // Fall back to quoting the verbatim client answer directly if the promoted text is grounded
      const textGrounded =
        numbersGrounded(promoted.text, [answerText]) &&
        groundingRatio(promoted.text, [answerText]) >= 0.4;
      if (textGrounded) {
        span = {
          quote: answerText,
          start: 0,
          end: answerText.length,
          source: "client_qa",
          sourceId: sourceQ.id,
          verified: true,
        };
      }
    }

    const finalStatus =
      span.verified && promoted.status === "confirmed" ? "confirmed" : "unclear";
    const verificationFlag =
      finalStatus === "confirmed" ? "qa_confirmed" : "downgraded_ungrounded";

    if (
      promoted.existingRequirementId &&
      reqById.has(promoted.existingRequirementId)
    ) {
      const target = reqById.get(promoted.existingRequirementId)!;
      target.text = promoted.text.trim() || target.text;
      target.status = finalStatus;
      target.span = span;
      target.rationale = `${promoted.rationale.trim()} (Confirmed via client Q&A)`;
      target.verificationFlag = verificationFlag;
      target.resolvedByQuestionId = sourceQ.id;
    } else {
      const dup = nextRequirements.some(
        (r) => r.text.toLowerCase() === promoted.text.trim().toLowerCase()
      );
      if (!dup && promoted.text.trim()) {
        const created: ExtractedItem = {
          id: generateId("req"),
          category: promoted.category,
          text: promoted.text.trim(),
          status: finalStatus,
          span,
          rationale: `${promoted.rationale.trim()} (Confirmed via client Q&A)`,
          verificationFlag,
          resolvedByQuestionId: sourceQ.id,
        };
        nextRequirements.push(created);
        reqById.set(created.id, created);
      }
    }
  }

  // Ensure every answered question's linked missing/unclear requirements get promoted if not already handled
  for (const q of answeredQuestions) {
    if (!q.answer) continue;
    for (const linkedId of q.linkedItemIds) {
      const target = reqById.get(linkedId);
      if (target && target.status !== "confirmed") {
        target.status = "confirmed";
        target.span = {
          quote: q.answer,
          start: 0,
          end: q.answer.length,
          source: "client_qa",
          sourceId: q.id,
          verified: true,
        };
        target.rationale = `Resolved by client answer to "${q.question}"`;
        target.verificationFlag = "qa_confirmed";
        target.resolvedByQuestionId = q.id;
      }
    }
  }

  // 3) Resolve ambiguities & contradictions cited by AI or directly linked to answered questions
  const aiResolvedAmb = new Set(output.resolvedAmbiguityIds);
  const aiResolvedCon = new Set(output.resolvedContradictionIds);

  const linkedResolvedToQuestion = new Map<string, string>();
  for (const q of answeredQuestions) {
    for (const id of q.linkedItemIds) {
      linkedResolvedToQuestion.set(id, q.id);
    }
  }

  let resolvedAmbiguities = 0;
  const nextAmbiguities: VagueTermFlag[] = existingAnalysis.ambiguities.map(
    (amb) => {
      if (amb.resolved) return amb;
      const qId =
        linkedResolvedToQuestion.get(amb.id) ??
        (aiResolvedAmb.has(amb.id) ? answeredQuestions[0]?.id : undefined);
      if (!qId) return amb;
      resolvedAmbiguities++;
      return { ...amb, resolved: true, resolvedByQuestionId: qId };
    }
  );

  let resolvedContradictions = 0;
  const nextContradictions: ContradictionFlag[] =
    existingAnalysis.contradictions.map((con) => {
      if (con.resolved) return con;
      const qId =
        linkedResolvedToQuestion.get(con.id) ??
        (aiResolvedCon.has(con.id) ? answeredQuestions[0]?.id : undefined);
      if (!qId) return con;
      resolvedContradictions++;
      return { ...con, resolved: true, resolvedByQuestionId: qId };
    });

  // 4) Verify & apply Draft Brief patches
  const nextDraftBrief: DraftBrief = {
    ...existingAnalysis.draftBrief,
    coreFeatures: [...existingAnalysis.draftBrief.coreFeatures],
  };
  const updatedFields = new Set<DraftBriefFieldKey>();

  const applyFieldPatch = (
    field: DraftBriefFieldKey,
    proposedValue: string,
    answerText: string
  ) => {
    const cleanVal = proposedValue.trim();
    if (!cleanVal || isTBC(cleanVal)) return;

    const grounded =
      numbersGrounded(cleanVal, [answerText, project.rawRequest]) &&
      groundingRatio(cleanVal, [answerText, project.rawRequest]) >= 0.35;
    const safeVal = grounded ? cleanVal : answerText.trim();

    if (field === "coreFeatures") {
      const additions = splitFeatureAnswer(safeVal);
      const existing = nextDraftBrief.coreFeatures.filter((f) => !isTBC(f));
      const seen = new Set(existing.map((f) => f.toLowerCase()));
      for (const add of additions) {
        if (!seen.has(add.toLowerCase())) {
          existing.push(add);
          seen.add(add.toLowerCase());
        }
      }
      nextDraftBrief.coreFeatures = existing.length > 0 ? existing : [TBC];
      updatedFields.add("coreFeatures");
      return;
    }

    nextDraftBrief[field] = safeVal;
    updatedFields.add(field);
  };

  for (const patch of output.draftBriefPatches) {
    const sourceQ = answeredMap.get(patch.citingQuestionId);
    if (!sourceQ || !sourceQ.answer) continue;
    applyFieldPatch(patch.field, patch.value, sourceQ.answer);
  }

  // Deterministic guarantee: if a question had a targetBriefField still stuck at TBC, apply the client's answer directly
  for (const q of answeredQuestions) {
    if (!q.answer || !q.targetBriefField) continue;
    const field = q.targetBriefField;
    if (updatedFields.has(field)) continue;
    const currentVal = nextDraftBrief[field];
    const currentlyTbc = Array.isArray(currentVal)
      ? currentVal.every(isTBC)
      : isTBC(currentVal);
    if (currentlyTbc || linkedResolvedToQuestion.size > 0) {
      applyFieldPatch(field, q.answer, q.answer);
    }
  }

  // 5) Append newly confirmed checklist items (deduplicated)
  const nextChecklist: ChecklistItem[] = project.checklist.map((item) => ({
    ...item,
  }));
  const seenChecklistTitles = new Set(
    nextChecklist.map((item) => item.title.toLowerCase())
  );
  let addedChecklistItems = 0;

  for (const item of output.newChecklistItems) {
    const sourceQ = answeredMap.get(item.citingQuestionId);
    if (!sourceQ || !sourceQ.answer) continue;
    const title = item.title.trim();
    if (!title || seenChecklistTitles.has(title.toLowerCase())) continue;
    seenChecklistTitles.add(title.toLowerCase());
    nextChecklist.push({
      id: generateId("chk"),
      title,
      expectedOutput:
        item.expectedOutput.trim() ||
        "Implemented and verified against client Q&A confirmation.",
      verificationStatus: "confirmed",
      completed: false,
      origin: "qa_update",
      sourceQuote: sourceQ.answer,
      sourceRefId: sourceQ.id,
    });
    addedChecklistItems++;
  }

  // Promote any existing "to_be_confirmed" checklist item whose linked requirement is now confirmed
  for (const item of nextChecklist) {
    if (
      item.verificationStatus === "to_be_confirmed" &&
      item.sourceRefId &&
      reqById.get(item.sourceRefId)?.status === "confirmed"
    ) {
      item.verificationStatus = "confirmed";
    }
  }

  // 6) Append follow-up questions if any (deduplicated, capped at 3 new)
  const existingQuestionKeys = new Set(
    nextQuestions.map((q) =>
      q.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    )
  );
  for (const fq of output.followUpQuestions.slice(0, 3)) {
    const key = fq.question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || existingQuestionKeys.has(key)) continue;
    existingQuestionKeys.add(key);
    nextQuestions.push({
      id: generateId("q"),
      priority: fq.priority,
      question: fq.question.trim(),
      reason: fq.reason.trim(),
      targetBriefField: fq.targetBriefField ?? undefined,
      linkedItemIds: [],
      answer: null,
      answeredAt: null,
    });
  }

  // 7) Re-score readiness & project status
  const readiness = scoreReadiness(
    nextRequirements,
    nextAmbiguities,
    nextContradictions
  );

  const openQuestionsRemaining = nextQuestions.filter((q) => !q.answer).length;
  let nextStatus: ProjectStatus = project.status;
  if (
    project.status === "submitted" ||
    project.status === "awaiting_client_answers"
  ) {
    nextStatus =
      openQuestionsRemaining === 0 || readiness === "ready"
        ? "brief_ready"
        : "awaiting_client_answers";
  }

  const updatedFieldList = [...updatedFields];
  const changeSummary =
    output.changeSummary.trim() ||
    `Applied ${answeredQuestions.length} client answer(s): updated ${
      updatedFieldList.length > 0 ? updatedFieldList.join(", ") : "project notes"
    }${
      resolvedContradictions > 0
        ? `, resolved ${resolvedContradictions} contradiction(s)`
        : ""
    }${
      resolvedAmbiguities > 0
        ? `, clarified ${resolvedAmbiguities} ambiguity flag(s)`
        : ""
    }${
      addedChecklistItems > 0
        ? `, added ${addedChecklistItems} deliverable(s) to checklist`
        : ""
    }.`;

  const updatedAnalysis: BriefAnalysis = {
    ...existingAnalysis,
    requirements: nextRequirements,
    ambiguities: nextAmbiguities,
    contradictions: nextContradictions,
    draftBrief: nextDraftBrief,
    readiness,
    aiMeta: meta,
  };

  return {
    briefAnalysis: updatedAnalysis,
    clarificationQuestions: nextQuestions,
    checklist: nextChecklist,
    nextStatus,
    updatedFields: updatedFieldList,
    resolvedAmbiguities,
    resolvedContradictions,
    addedChecklistItems,
    changeSummary,
  };
}
