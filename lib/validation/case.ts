import { z } from "zod";
import { CoverStatusSchema, IssueTypeSchema } from "./enums";

export const TOOL_NAMES = [
  "check_cover",
  "get_service_history",
  "lookup_public_policy",
  "plan_for_today",
] as const;
export const ToolNameSchema = z.enum(TOOL_NAMES);
export type ToolName = z.infer<typeof ToolNameSchema>;

export const REFUSE_REASONS = ["book_or_contact", "recommendation", "pricing", "other"] as const;

export const PlannerOutputSchema = z.object({
  issue_type: IssueTypeSchema,
  confidence: z.number().min(0).max(1).catch(0.5),
  tools: z.array(z.string()).max(8).catch([]),
  refuse: z.boolean().catch(false),
  refuse_reason: z.enum(REFUSE_REASONS).nullish().catch(null),
});
export type PlannerOutput = z.infer<typeof PlannerOutputSchema>;

export const WriterOutputSchema = z.object({
  next_steps: z.array(z.string().trim().min(3).max(300)).min(3).max(6),
  same_pro_step: z.string().trim().max(300).nullish(),
  case_summary: z.string().trim().min(20).max(1200),
});
export type WriterOutput = z.infer<typeof WriterOutputSchema>;

export const AgentRequestSchema = z.object({
  serviceId: z.uuid().nullish(),
  text: z
    .string()
    .trim()
    .min(3, "Tell us what went wrong.")
    .max(1000, "Keep it under 1,000 characters."),
  urgent: z.boolean().default(false),
});

export const CASE_MODES = ["llm", "rules", "sample"] as const;

export const SourceItemSchema = z.object({
  key: z.string(),
  url: z.string(),
  checkedOn: z.string(),
  caveat: z.string(),
});

/** What the UI renders, and what is stored (next_steps jsonb holds the structured parts). */
export const CaseResultSchema = z.object({
  id: z.string(),
  issueType: IssueTypeSchema,
  coverStatus: CoverStatusSchema,
  coverDaysLeft: z.number().int().nullable(),
  coverEndsOn: z.string().nullable(),
  urgent: z.boolean(),
  refused: z.boolean(),
  refuseReason: z.string().nullable(),
  steps: z.array(z.string()),
  samePro: z.object({ name: z.string(), step: z.string() }).nullable(),
  safetySteps: z.array(z.string()).nullable(),
  caseSummary: z.string(),
  sources: z.array(SourceItemSchema),
  mode: z.enum(CASE_MODES),
  serviceLabel: z.string().nullable(),
  createdAt: z.string(),
  resolved: z.enum(["yes", "partly", "no"]).nullable(),
  resolvedAt: z.string().nullable(),
});
export type CaseResult = z.infer<typeof CaseResultSchema>;
export type SourceItem = z.infer<typeof SourceItemSchema>;

export const FeedbackInputSchema = z.object({
  caseId: z.uuid(),
  rightNextStep: z.boolean(),
  reason: z.enum(["wrong_issue_type", "wrong_cover", "not_useful", "other"]).optional(),
});

export const DraftServiceSchema = z.object({
  category: z.string().optional(),
  serviceDate: z.string().optional(),
  workDone: z.string().optional(),
  warrantyDays: z.number().int().optional(),
  amountPaid: z.number().optional(),
});
export type DraftService = z.infer<typeof DraftServiceSchema>;

export const ExtractRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Paste some text first.")
    .max(2000, "Keep it under 2,000 characters."),
});
