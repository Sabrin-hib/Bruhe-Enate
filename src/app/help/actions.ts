"use server";

import { database } from "@/lib/supabase/server";
import { isDemoArea, isEmergencyId, type EmergencyReceipt } from "@/lib/emergency";

type Result = { receipt: EmergencyReceipt | null; error?: string };

export async function sandboxRequest(id: string, secret: string, demoArea?: string): Promise<Result> {
  if (!isEmergencyId(id) || !isEmergencyId(secret) || id === secret ||
      (demoArea !== undefined && !isDemoArea(demoArea))) {
    return { receipt: null, error: "The sandbox request could not be validated." };
  }
  const db = await database();
  if (!db || process.env.EMERGENCY_SANDBOX_ENABLED !== "true") {
    return { receipt: null, error: "Sandbox submission is unavailable. Use a call option above for real assistance." };
  }
  let saved: EmergencyReceipt | null = null;
  if (demoArea) {
    const { data, error } = await db.rpc("sandbox_emergency_request", {
      p_id: id, p_secret: secret, p_area: demoArea,
    }).maybeSingle<EmergencyReceipt>();
    if (error || !data) return { receipt: null, error: "The sandbox did not confirm a new request. You can retry here." };
    saved = data;
  }
  const { data, error } = await db.rpc("sandbox_emergency_request", {
    p_id: id, p_secret: secret, p_submit: Boolean(demoArea),
  }).maybeSingle<EmergencyReceipt>();
  return error || !data ? { receipt: saved, error: "The sandbox could not confirm the status. You can retry here." } : { receipt: data };
}

