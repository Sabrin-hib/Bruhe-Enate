import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db, user } = await requireWorkspace("user");
  const { id } = await params;
  const { data, error } = await db.from("survivor_case_evidence").select("object_path")
    .eq("id", id).eq("reporter_id", user.id).maybeSingle();
  if (error || !data) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const { data: signed, error: signedError } = await db.storage.from("survivor-case-evidence").createSignedUrl(data.object_path, 60);
  if (signedError || !signed?.signedUrl) return new NextResponse("Evidence is unavailable", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(signed.signedUrl, { status: 302, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } });
}
