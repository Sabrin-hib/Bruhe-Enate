"use server";

import { redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { isEmergencyId } from "@/lib/emergency";

export async function advanceSandbox(form: FormData) {
  const { db } = await requireWorkspace("action-taker");
  const id = form.get("id");
  const next = form.get("next");
  const target = "/action-taker/dashboard";
  if (process.env.EMERGENCY_SANDBOX_ENABLED !== "true" || !isEmergencyId(id) ||
      typeof next !== "string" || !["delivered", "acknowledged", "in-progress", "failed"].includes(next)) {
    redirect(`${target}?sandbox=error#emergency-queue`);
  }
  const { data, error } = await db.rpc("advance_sandbox_emergency", { p_id: id, p_status: next });
  redirect(`${target}?sandbox=${error || !data ? "error" : "updated"}#emergency-queue`);
}

