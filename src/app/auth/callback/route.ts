import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/safe-redirect";
import { supabaseServer } from "@/lib/supabase/server";

// Email links (sign-in, password reset) land here with a one-time code.
// The code is exchanged for a session, then the person continues to a same-site page only.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const supabase = await supabaseServer();

  if (!code || (await supabase.auth.exchangeCodeForSession(code)).error) {
    const url = new URL("/login", request.url);
    url.searchParams.set("message", "That link has expired or was already used. Request a new one.");
    return NextResponse.redirect(url);
  }
  return NextResponse.redirect(new URL(next, request.url));
}
