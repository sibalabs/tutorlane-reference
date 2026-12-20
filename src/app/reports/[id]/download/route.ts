import { NextResponse, type NextRequest } from "next/server";
import { SIGNED_URL_SECONDS, isUuid } from "@/lib/reports/paths";
import { supabaseServer } from "@/lib/supabase/server";

// Review finding S-01: the old download route took any report id and streamed the file.
// Here the report row is read as the signed-in person, so row-level security decides whether
// it exists for them. Only then is a 60-second signed link created, and the storage policy
// checks access again when the link is used.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const notFound = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isUuid(id)) return notFound();

  const supabase = await supabaseServer();
  const { data: report } = await supabase.from("reports").select("storage_path").eq("id", id).maybeSingle();
  // 404 rather than 403, so a guessed id reveals nothing about whether the report exists.
  if (!report) return notFound();

  const { data, error } = await supabase.storage.from("reports").createSignedUrl(report.storage_path, SIGNED_URL_SECONDS, { download: true });
  if (error || !data) return notFound();
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { "Cache-Control": "no-store" } });
}
