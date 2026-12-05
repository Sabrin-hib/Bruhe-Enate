import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireWorkspace("action-taker");
  const { id } = await params;
  const { data: record, error } = await db.from("survivor_case_evidence").select("object_path")
    .eq("id", id).maybeSingle();
  if (error || !record) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const { data, error: signingError } = await db.storage.from("survivor-case-evidence").createSignedUrl(record.object_path, 60);
  if (signingError || !data?.signedUrl) return new NextResponse("Evidence unavailable", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } });
}
