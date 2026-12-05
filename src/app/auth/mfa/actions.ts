"use server";

import { redirect } from "next/navigation";
import { dashboards, loginPages } from "@/lib/auth-routing";
import { isFactorId } from "@/lib/identifier";
import { requireStaffMfa, staffRole } from "@/lib/staff-session";

export async function verifyFactor(form: FormData) {
  const role = staffRole(form.get("portal"));
  const enrollment = form.get("enrollment") === "1";
  const { db } = await requireStaffMfa(role, enrollment);
  const factorId = form.get("factor");
  const code = form.get("code");
  const returnPath = enrollment ? "/auth/enroll" : "/auth/mfa";
  const errorPath = `${returnPath}?portal=${role}&error=1`;
  if (!isFactorId(factorId) || typeof code !== "string" || !/^\d{6}$/.test(code)) redirect(errorPath);
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) redirect(errorPath);
  if (enrollment) {
    const { data, error: bindingError } = await db.rpc("tilla_confirm_staff_mfa", { p_factor: factorId });
    if (bindingError || data !== true) redirect(errorPath);
  }
  redirect(enrollment ? `${loginPages[role]}?ready=1` : dashboards[role]);
}

