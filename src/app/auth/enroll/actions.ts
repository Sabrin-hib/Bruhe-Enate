"use server";

import { requireStaffMfa, staffRole } from "@/lib/staff-session";

export async function startEnrollment(portal: string) {
  const role = staffRole(portal);
  const { db } = await requireStaffMfa(role, true);
  const { data: factors, error: listError } = await db.auth.mfa.listFactors();
  if (listError || !factors || factors.totp.length) return null;
  for (const factor of factors.all) {
    if (factor.factor_type !== "totp" || factor.status !== "unverified") continue;
    const { error } = await db.auth.mfa.unenroll({ factorId: factor.id });
    if (error) return null;
  }
  const { data, error } = await db.auth.mfa.enroll({
    factorType: "totp", friendlyName: "Tilla authenticator",
  });
  if (error || !data) return null;
  return { id: data.id, secret: data.totp.secret };
}
