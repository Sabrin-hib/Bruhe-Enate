"use server";

import { redirect } from "next/navigation";
import { portalDestination } from "@/lib/portal-routes";

export async function continueToPortal(form: FormData) {
  redirect(portalDestination(form.get("role")) ?? "/?roleError=1#access");
}
