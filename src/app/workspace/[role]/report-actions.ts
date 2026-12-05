"use server";

import { requireWorkspace } from "@/lib/session";

export async function assignSurvivorCase(caseId: string, actionTakerId: string) {
  const { db } = await requireWorkspace("administrator");
  if (!/^[0-9a-f-]{36}$/i.test(caseId) || !/^[0-9a-f-]{36}$/i.test(actionTakerId)) return { ok: false as const, message: "Select a valid case and approved action taker." };
  const { data: queue } = await db.rpc("list_tilla_unassigned_cases");
  const reference = Array.isArray(queue) ? queue.find(row => row.id === caseId)?.case_reference : null;
  if (typeof reference !== "string") return { ok: false as const, message: "This case is no longer waiting for assignment." };
  const { data, error } = await db.rpc("assign_tilla_case", { p_case: caseId, p_action_taker: actionTakerId });
  if (error || data !== true) return { ok: false as const, message: "The case was not assigned. Check the selected action taker and try again." };
  return { ok: true as const, reference };
}
