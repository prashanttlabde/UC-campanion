import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "../index";
import { feedback } from "../schema";

/** One feedback row per case: answering again replaces the earlier answer. */
export async function upsertFeedback(v: {
  workspaceId: string;
  caseId: string;
  rightNextStep: boolean;
  reason: "wrong_issue_type" | "wrong_cover" | "not_useful" | "other" | null;
}) {
  await db()
    .delete(feedback)
    .where(and(eq(feedback.workspaceId, v.workspaceId), eq(feedback.caseId, v.caseId)));
  await db().insert(feedback).values(v);
}
