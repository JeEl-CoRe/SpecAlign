import { z } from "zod";

/**
 * Exact sentinel string enforced by the Deterministic Grounding Verifier
 * whenever a brief field is missing, ungrounded, or actively contradicted.
 */
export const TBC = "To be confirmed" as const;

// -----------------------------------------------------------------------------
// AI Metadata & Grounding Primitives
// -----------------------------------------------------------------------------

export const AIProviderIdSchema = z.enum(["google", "groq", "ollama", "heuristic"]);
export type AIProviderId = z.infer<typeof AIProviderIdSchema>;

export const AIMetaSchema = z.object({
  provider: AIProviderIdSchema,
  modelId: z.string(),
  mode: z.enum(["ai", "heuristic_fallback"]),
  visionUsed: z.boolean(),
  fallbackReason: z.string().optional(),
  generatedAt: z.string(),
});
export type AIMeta = z.infer<typeof AIMetaSchema>;

export const SourceSpanSchema = z.object({
  quote: z.string(),
  start: z.number().int(), // -1 when quote cannot be located verbatim
  end: z.number().int(), // -1 when quote cannot be located verbatim
  source: z.enum(["raw_request", "client_qa", "reference_image"]),
  sourceId: z.string().optional(),
  verified: z.boolean(),
});
export type SourceSpan = z.infer<typeof SourceSpanSchema>;

export const DraftBriefFieldKeySchema = z.enum([
  "projectTitle",
  "summary",
  "targetAudience",
  "pagesAndScope",
  "coreFeatures",
  "designDirection",
  "timeline",
  "budget",
  "contentOwnership",
  "definitionOfDone",
]);
export type DraftBriefFieldKey = z.infer<typeof DraftBriefFieldKeySchema>;

// -----------------------------------------------------------------------------
// Reference Images (Multimodal Input)
// -----------------------------------------------------------------------------

export const ImageObservationSchema = z.object({
  category: z.enum(["style", "layout", "colors", "components", "note"]),
  observation: z.string(),
  confirmationStatus: z.literal("reference_inspiration_confirm_with_client"),
});
export type ImageObservation = z.infer<typeof ImageObservationSchema>;

export const ReferenceImageSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  dataUrl: z.string(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  aiObservations: z.array(ImageObservationSchema).default([]),
});
export type ReferenceImage = z.infer<typeof ReferenceImageSchema>;

// -----------------------------------------------------------------------------
// Agent 1: Brief & Requirement Extraction Analysis
// -----------------------------------------------------------------------------

export const RequirementCategorySchema = z.enum([
  "deliverable",
  "feature",
  "constraint",
  "timeline",
  "budget",
  "responsibility",
  "design",
  "other",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const ExtractedItemSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema,
  text: z.string(),
  status: z.enum(["confirmed", "unclear", "missing"]),
  span: SourceSpanSchema.nullable(),
  rationale: z.string(),
  verificationFlag: z.enum([
    "verified",
    "downgraded_ungrounded",
    "missing_info",
    "qa_confirmed",
  ]),
  resolvedByQuestionId: z.string().optional(),
});
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

export const VagueTermFlagSchema = z.object({
  id: z.string(),
  term: z.string(),
  span: SourceSpanSchema,
  whyAmbiguous: z.string(),
  decisionNeeded: z.string(),
  resolved: z.boolean().default(false),
  resolvedByQuestionId: z.string().optional(),
});
export type VagueTermFlag = z.infer<typeof VagueTermFlagSchema>;

export const ContradictionFlagSchema = z.object({
  id: z.string(),
  quoteA: SourceSpanSchema,
  quoteB: SourceSpanSchema,
  explanation: z.string(),
  severity: z.enum(["high", "medium"]),
  resolved: z.boolean().default(false),
  resolvedByQuestionId: z.string().optional(),
});
export type ContradictionFlag = z.infer<typeof ContradictionFlagSchema>;

export const DraftBriefSchema = z.object({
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
});
export type DraftBrief = z.infer<typeof DraftBriefSchema>;

export const ReadinessStatusSchema = z.enum([
  "not_ready",
  "needs_clarification",
  "ready",
]);
export type ReadinessStatus = z.infer<typeof ReadinessStatusSchema>;

export const VerifierReportSchema = z.object({
  quotesChecked: z.number().int(),
  quotesVerified: z.number().int(),
  downgradedClaims: z.number().int(),
  droppedUngroundedItems: z.number().int(),
  backstopAmbiguitiesAdded: z.number().int(),
  backstopContradictionsAdded: z.number().int(),
  tbcFieldsEnforced: z.array(DraftBriefFieldKeySchema),
  notes: z.array(z.string()),
});
export type VerifierReport = z.infer<typeof VerifierReportSchema>;

export const BriefAnalysisSchema = z.object({
  requirements: z.array(ExtractedItemSchema),
  ambiguities: z.array(VagueTermFlagSchema),
  contradictions: z.array(ContradictionFlagSchema),
  draftBrief: DraftBriefSchema,
  readiness: ReadinessStatusSchema,
  aiMeta: AIMetaSchema.optional(),
  verifierReport: VerifierReportSchema.optional(),
});
export type BriefAnalysis = z.infer<typeof BriefAnalysisSchema>;

// -----------------------------------------------------------------------------
// Agent 2: Clarification Q&A & Freelancer Checklist
// -----------------------------------------------------------------------------

export const ClarificationQuestionSchema = z.object({
  id: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  question: z.string(),
  reason: z.string(),
  targetBriefField: DraftBriefFieldKeySchema.optional(),
  linkedItemIds: z.array(z.string()).default([]),
  answer: z.string().nullable().default(null),
  answeredAt: z.string().nullable().default(null),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  expectedOutput: z.string(),
  verificationStatus: z.enum(["confirmed", "to_be_confirmed"]),
  completed: z.boolean().default(false),
  origin: z.enum(["initial", "qa_update", "canvas_revision", "manual"]),
  sourceQuote: z.string().optional(),
  sourceRefId: z.string().optional(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const UpdateEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  actor: z.enum(["client", "freelancer", "agent_1", "agent_2", "agent_3", "system"]),
  summary: z.string(),
});
export type UpdateEvent = z.infer<typeof UpdateEventSchema>;

// -----------------------------------------------------------------------------
// Agent 3 & Phase 5: Prototype-to-Canvas & Revision Diffs
// -----------------------------------------------------------------------------

export const CanvasSectionTypeSchema = z.enum([
  "navbar",
  "hero",
  "features",
  "content",
  "pricing",
  "cta",
  "form",
  "footer",
]);
export type CanvasSectionType = z.infer<typeof CanvasSectionTypeSchema>;

export const CanvasSectionItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  badge: z.string().nullable(),
  price: z.string().nullable(),
  href: z.string().nullable(),
});
export type CanvasSectionItem = z.infer<typeof CanvasSectionItemSchema>;

export const CanvasSectionSchema = z.object({
  id: z.string(),
  type: CanvasSectionTypeSchema,
  label: z.string(),
  visible: z.boolean(),
  order: z.number().int(),
  content: z.object({
    eyebrow: z.string().nullable(),
    heading: z.string().nullable(),
    subheading: z.string().nullable(),
    body: z.string().nullable(),
    ctaLabel: z.string().nullable(),
    ctaHref: z.string().nullable(),
    secondaryCtaLabel: z.string().nullable(),
    items: z.array(CanvasSectionItemSchema),
  }),
  style: z.object({
    backgroundColor: z.string(),
    textColor: z.string(),
    accentColor: z.string(),
    alignment: z.enum(["left", "center", "right"]),
    paddingY: z.enum(["sm", "md", "lg"]),
  }),
});
export type CanvasSection = z.infer<typeof CanvasSectionSchema>;

export const CanvasPageSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  sourceUrl: z.string().optional(),
  sections: z.array(CanvasSectionSchema),
});
export type CanvasPage = z.infer<typeof CanvasPageSchema>;

export const CanvasThemeSchema = z.object({
  primaryColor: z.string(),
  secondaryColor: z.string(),
  backgroundColor: z.string(),
  textColor: z.string(),
  fontFamily: z.string(),
});
export type CanvasTheme = z.infer<typeof CanvasThemeSchema>;

export const CanvasAnnotationSchema = z.object({
  id: z.string(),
  pageId: z.string(),
  sectionId: z.string(),
  note: z.string(),
  author: z.enum(["client", "freelancer"]),
  createdAt: z.string(),
  resolved: z.boolean().default(false),
});
export type CanvasAnnotation = z.infer<typeof CanvasAnnotationSchema>;

export const CanvasDiffItemSchema = z.object({
  id: z.string(),
  pageId: z.string(),
  pageTitle: z.string(),
  sectionId: z.string(),
  sectionLabel: z.string(),
  category: z.enum([
    "text",
    "style",
    "layout",
    "visibility",
    "order",
    "added",
    "removed",
    "annotation",
  ]),
  fieldPath: z.string(),
  label: z.string(),
  before: z.string(),
  after: z.string(),
});
export type CanvasDiffItem = z.infer<typeof CanvasDiffItemSchema>;

export const CanvasRevisionSubmissionSchema = z.object({
  id: z.string(),
  submittedAt: z.string(),
  clientNote: z.string(),
  diffs: z.array(CanvasDiffItemSchema),
  aiSummary: z.string().optional(),
  appliedByFreelancer: z.boolean().default(false),
  appliedAt: z.string().nullable().default(null),
});
export type CanvasRevisionSubmission = z.infer<typeof CanvasRevisionSubmissionSchema>;

export const PrototypeCanvasSchema = z.object({
  sourceUrl: z.string(),
  sourceMode: z.enum(["url", "html", "demo"]),
  generatedAt: z.string(),
  theme: CanvasThemeSchema,
  originalPages: z.array(CanvasPageSchema),
  currentPages: z.array(CanvasPageSchema),
  annotations: z.array(CanvasAnnotationSchema).default([]),
  submittedRevisions: z.array(CanvasRevisionSubmissionSchema).default([]),
  aiMeta: AIMetaSchema.optional(),
});
export type PrototypeCanvas = z.infer<typeof PrototypeCanvasSchema>;

// -----------------------------------------------------------------------------
// Project Aggregate & API Request Schemas
// -----------------------------------------------------------------------------

export const ProjectStatusSchema = z.enum([
  "submitted",
  "awaiting_client_answers",
  "brief_ready",
  "in_progress",
  "prototype_in_review",
  "revisions_requested",
  "completed",
]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ProjectSchema = z.object({
  id: z.string(),
  freelancerId: z.string(),
  clientName: z.string().min(1),
  projectName: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: ProjectStatusSchema,
  rawRequest: z.string().min(1),
  referenceImages: z.array(ReferenceImageSchema).default([]),
  briefAnalysis: BriefAnalysisSchema.nullable().default(null),
  clarificationQuestions: z.array(ClarificationQuestionSchema).default([]),
  checklist: z.array(ChecklistItemSchema).default([]),
  revisionLog: z.array(UpdateEventSchema).default([]),
  prototypeCanvas: PrototypeCanvasSchema.nullable().default(null),
});
export type Project = z.infer<typeof ProjectSchema>;

export const CreateProjectInputSchema = z.object({
  freelancerId: z.string().min(1, "Please select a freelancer."),
  clientName: z.string().trim().min(1, "Please enter your name.").max(120),
  projectName: z.string().trim().max(120).optional(),
  rawRequest: z
    .string()
    .trim()
    .min(10, "Please describe your project in at least 10 characters.")
    .max(12000),
  referenceImages: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1).max(200),
        mimeType: z.string().min(1).max(100),
        dataUrl: z.string().startsWith("data:image/"),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
        sizeBytes: z.number().int().nonnegative().optional(),
      })
    )
    .max(6, "You can attach up to 6 reference images.")
    .default([]),
});
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>;

export const PatchProjectInputSchema = z.object({
  status: ProjectStatusSchema.optional(),
  projectName: z.string().trim().min(1).max(120).optional(),
  rawRequest: z.string().trim().min(10).max(12000).optional(),
  referenceImages: z.array(ReferenceImageSchema).max(6).optional(),
  briefAnalysis: BriefAnalysisSchema.nullable().optional(),
  clarificationQuestions: z.array(ClarificationQuestionSchema).optional(),
  checklist: z.array(ChecklistItemSchema).optional(),
  prototypeCanvas: PrototypeCanvasSchema.nullable().optional(),
  logEvent: z
    .object({
      actor: UpdateEventSchema.shape.actor,
      summary: z.string().min(1).max(500),
    })
    .optional(),
});
export type PatchProjectInput = z.infer<typeof PatchProjectInputSchema>;

export const AnalyzeRequestSchema = z.object({
  projectId: z.string().min(1),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const ClarifyRequestSchema = z.object({
  projectId: z.string().min(1),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().trim().min(1, "Answer cannot be empty.").max(4000),
      })
    )
    .min(1, "Please answer at least one question."),
});
export type ClarifyRequest = z.infer<typeof ClarifyRequestSchema>;

export const PrototypeCanvasRequestSchema = z.object({
  projectId: z.string().min(1),
  mode: z.enum(["url", "html", "demo"]),
  url: z.string().trim().max(2000).optional(),
  rawHtml: z.string().max(400_000).optional(),
  demoPreset: z.enum(["bakery", "saas", "agency"]).optional(),
});
export type PrototypeCanvasRequest = z.infer<
  typeof PrototypeCanvasRequestSchema
>;

export const CanvasRevisionSubmitSchema = z.object({
  projectId: z.string().min(1),
  currentPages: z.array(CanvasPageSchema).min(1),
  annotations: z.array(CanvasAnnotationSchema).default([]),
  clientNote: z.string().trim().max(2000).default(""),
});
export type CanvasRevisionSubmitInput = z.infer<
  typeof CanvasRevisionSubmitSchema
>;

export const DRAFT_BRIEF_FIELDS: Array<{
  key: DraftBriefFieldKey;
  label: string;
  hint: string;
  multiline: boolean;
}> = [
  { key: "projectTitle", label: "Project Title", hint: "Short name for the engagement", multiline: false },
  { key: "summary", label: "Summary", hint: "What the client asked for, grounded in their wording", multiline: true },
  { key: "targetAudience", label: "Target Audience", hint: "Who the product is for", multiline: true },
  { key: "pagesAndScope", label: "Pages & Scope", hint: "Pages, sections, and scope boundaries", multiline: true },
  { key: "coreFeatures", label: "Core Features", hint: "One confirmed feature per line", multiline: true },
  { key: "designDirection", label: "Design Direction", hint: "Confirmed visual/brand direction", multiline: true },
  { key: "timeline", label: "Timeline", hint: "Concrete launch date or deadline", multiline: false },
  { key: "budget", label: "Budget", hint: "Concrete budget figure or range", multiline: false },
  { key: "contentOwnership", label: "Content Ownership", hint: "Who supplies copy, images, logo", multiline: true },
  { key: "definitionOfDone", label: "Definition of Done", hint: "Acceptance criteria for handoff", multiline: true },
];

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; tone: "slate" | "amber" | "emerald" | "indigo" | "sky" | "rose" }
> = {
  submitted: { label: "Submitted", tone: "slate" },
  awaiting_client_answers: { label: "Awaiting Client Q&A", tone: "amber" },
  brief_ready: { label: "Brief Ready", tone: "emerald" },
  in_progress: { label: "In Progress", tone: "indigo" },
  prototype_in_review: { label: "Prototype in Review", tone: "sky" },
  revisions_requested: { label: "Canvas Revisions Sent", tone: "rose" },
  completed: { label: "Completed", tone: "emerald" },
};
