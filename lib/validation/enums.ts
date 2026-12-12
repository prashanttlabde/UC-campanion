import { z } from "zod";

export const CATEGORIES = [
  "ac",
  "appliance",
  "water_purifier",
  "plumbing",
  "electrical",
  "cleaning",
  "salon",
  "other",
] as const;
export const CategorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_LABELS: Record<Category, string> = {
  ac: "AC",
  appliance: "Appliance repair",
  water_purifier: "Water purifier",
  plumbing: "Plumbing",
  electrical: "Electrical",
  cleaning: "Cleaning",
  salon: "Salon",
  other: "Other",
};

export const ISSUE_TYPES = [
  "cancellation_or_no_show",
  "incomplete_or_poor_work",
  "fault_came_back",
  "damage",
  "charge_or_price_question",
  "other",
] as const;
export const IssueTypeSchema = z.enum(ISSUE_TYPES);
export type IssueType = z.infer<typeof IssueTypeSchema>;

export const COVER_STATUSES = ["inside", "outside", "unknown"] as const;
export const CoverStatusSchema = z.enum(COVER_STATUSES);
export type CoverStatus = z.infer<typeof CoverStatusSchema>;

export const FEEDBACK_REASONS = ["wrong_issue_type", "wrong_cover", "not_useful", "other"] as const;
export const EVENT_NAMES = [
  "workspace_created",
  "service_logged",
  "paste_extracted",
  "cover_viewed",
  "home_show_opened",
  "case_created",
  "case_resolved",
  "confidence_before",
  "confidence_after",
  "recovery_used",
  "data_deleted",
  "nudge_blocked",
] as const;
export const RESOLUTIONS = ["yes", "partly", "no"] as const;

export const ISSUE_LABELS: Record<(typeof ISSUE_TYPES)[number], string> = {
  cancellation_or_no_show: "Cancellation or no-show",
  incomplete_or_poor_work: "Incomplete or poor work",
  fault_came_back: "Fault came back",
  damage: "Damage",
  charge_or_price_question: "Charge or price question",
  other: "Something else",
};
