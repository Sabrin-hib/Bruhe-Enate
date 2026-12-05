"use server";

import { redirect } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { generateWorkshopDraft } from "@/lib/integrations/gemini";

export async function submitReport(form: FormData) {
  const { db, user } = await requireWorkspace("user");
  const raw = form.get("description");
  const description = typeof raw === "string" ? raw.trim() : "";
  if (!description || description.length > 4000) redirect("/survivor?status=invalid");
  const { error } = await db.from("reports").insert({ reporter_id: user.id, description });
  redirect(`/survivor?status=${error ? "failed" : "received"}`);
}

export async function draftWorkshop() {
  await requireWorkspace("administrator");
  try {
    return { text: await generateWorkshopDraft() };
  } catch {
    return { text: null };
  }
}


