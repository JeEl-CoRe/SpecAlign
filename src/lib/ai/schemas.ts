import { z } from "zod";
import {
  CanvasSectionTypeSchema,
  DraftBriefFieldKeySchema,
  RequirementCategorySchema,
} from "@/lib/schema";

/**
 * Provider-safe flat Zod schemas used exclusively with AI SDK `Output.object()`.
 * Rules:
 * - No `z.record()`, no `.default()`, no `.transform()`, no recursive types.
 * - IDs, timestamps, verification flags, and character offsets are computed
 *   deterministically in TypeScript after parsing.
 */

export const Agent1AIOutputSchema = z.object({
  requirements: z.array(
    z.object({
      category: RequirementCategorySchema,
      text: z.string().describe("Concise requirement statement."),
      status: z.enum(["confirmed", "unclear", "missing"]),
      verbatimQuote: z
        .string()
        .nullable()
        .describe(
          "Exact verbatim substring copied from the client request for confirmed/unclear items; null only when status is missing."
        ),
      rationale: z.string().describe("Why this requirement has this status."),
    })
  ),
  ambiguities: z.array(
    z.object({
      term: z.string().describe("Exact vague or subjective word/phrase from the request."),
      verbatimQuote: z.string().describe("Exact surrounding verbatim substring from the request."),
      whyAmbiguous: z.string(),
      decisionNeeded: z.string(),
    })
  ),
  contradictions: z.array(
    z.object({
      quoteA: z.string().describe("Exact verbatim substring of the first conflicting statement."),
      quoteB: z.string().describe("Exact verbatim substring of the second conflicting statement."),
      explanation: z.string(),
      severity: z.enum(["high", "medium"]),
    })
  ),
  draftBrief: z.object({
    projectTitle: z.string(),
    summary: z.string(),
    targetAudience: z.string(),
    pagesAndScope: z.string(),
    coreFeatures: z.array(z.string()),
    designDirection: z.string(),
    timeline: z.string(),
    budget: z.string(),
    contentOwnership: z.string(),
    definitionOfDone: z.string(),
  }),
  initialChecklist: z.array(
    z.object({
      title: z.string(),
      expectedOutput: z.string(),
      verificationStatus: z.enum(["confirmed", "to_be_confirmed"]),
      sourceQuote: z.string().nullable(),
    })
  ),
  clarificationQuestions: z.array(
    z.object({
      priority: z.enum(["high", "medium", "low"]),
      question: z.string(),
      reason: z.string(),
      targetBriefField: DraftBriefFieldKeySchema.nullable(),
    })
  ),
  imageObservations: z.array(
    z.object({
      imageIndex: z.number().int(),
      category: z.enum(["style", "layout", "colors", "components", "note"]),
      observation: z.string(),
    })
  ),
});
export type Agent1AIOutput = z.infer<typeof Agent1AIOutputSchema>;

export const Agent2AIOutputSchema = z.object({
  promotedRequirements: z.array(
    z.object({
      existingRequirementId: z.string().nullable(),
      category: RequirementCategorySchema,
      text: z.string(),
      status: z.enum(["confirmed", "unclear"]),
      citingQuestionId: z.string(),
      answerQuote: z.string(),
      rationale: z.string(),
    })
  ),
  resolvedAmbiguityIds: z.array(z.string()),
  resolvedContradictionIds: z.array(z.string()),
  draftBriefPatches: z.array(
    z.object({
      field: DraftBriefFieldKeySchema,
      value: z.string(),
      citingQuestionId: z.string(),
      answerQuote: z.string(),
    })
  ),
  newChecklistItems: z.array(
    z.object({
      title: z.string(),
      expectedOutput: z.string(),
      citingQuestionId: z.string(),
    })
  ),
  followUpQuestions: z.array(
    z.object({
      priority: z.enum(["high", "medium", "low"]),
      question: z.string(),
      reason: z.string(),
      targetBriefField: DraftBriefFieldKeySchema.nullable(),
    })
  ),
  changeSummary: z.string(),
});
export type Agent2AIOutput = z.infer<typeof Agent2AIOutputSchema>;

export const Agent3AIOutputSchema = z.object({
  theme: z.object({
    primaryColor: z.string(),
    secondaryColor: z.string(),
    backgroundColor: z.string(),
    textColor: z.string(),
    fontFamily: z.string(),
  }),
  pages: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      sections: z.array(
        z.object({
          type: CanvasSectionTypeSchema,
          label: z.string(),
          content: z.object({
            eyebrow: z.string().nullable(),
            heading: z.string().nullable(),
            subheading: z.string().nullable(),
            body: z.string().nullable(),
            ctaLabel: z.string().nullable(),
            ctaHref: z.string().nullable(),
            secondaryCtaLabel: z.string().nullable(),
            items: z.array(
              z.object({
                title: z.string(),
                description: z.string(),
                badge: z.string().nullable(),
                price: z.string().nullable(),
                href: z.string().nullable(),
              })
            ),
          }),
          style: z.object({
            backgroundColor: z.string(),
            textColor: z.string(),
            accentColor: z.string(),
            alignment: z.enum(["left", "center", "right"]),
            paddingY: z.enum(["sm", "md", "lg"]),
          }),
        })
      ),
    })
  ),
});
export type Agent3AIOutput = z.infer<typeof Agent3AIOutputSchema>;
