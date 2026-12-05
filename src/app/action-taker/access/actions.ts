"use server";

import { redirect } from "next/navigation";
import { requirePasscode, requireWorkspace } from "@/lib/session";
import { isFactorId } from "@/lib/identifier";

export async function requestMembership(form: FormData) {
  const { db } = await requirePasscode("action-taker");
  const organization = form.get("organization");
  if (typeof organization !== "string" || organization.trim().length < 2 || organization.length > 120) redirect("/action-taker/access?error=1");
  const { data, error } = await db.rpc("request_tilla_membership", { p_organization: organization.trim() });
  redirect(!error && data === true ? "/action-taker/access" : "/action-taker/access?error=1");
}

export async function approveMembership(form: FormData) {
  const { db } = await requireWorkspace("administrator");
  const id = form.get("applicant");
  if (!isFactorId(id) || form.get("verified") !== "yes") redirect("/admin/dashboard?review=error#membership-review");
  const { data, error } = await db.rpc("approve_tilla_membership", { p_user: id });
  redirect(`/admin/dashboard?review=${!error && data === true ? "approved" : "error"}#membership-review`);
}
