import { notFound, redirect } from "next/navigation";
import { INVITE_TOKEN } from "@/lib/safe-redirect";
import { supabaseServer } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

async function accept(form: FormData) {
  "use server";
  const token = String(form.get("token") ?? "");
  if (!INVITE_TOKEN.test(token)) redirect("/family");
  const supabase = await supabaseServer();
  // The database checks the hash, the email, the expiry and single use, all in one statement.
  const { error } = await supabase.rpc("accept_parent_invite", { p_token: token });
  redirect(error ? `/family?${new URLSearchParams({ message: "This invite link is invalid, already used or expired. Ask the center for a new one." })}` : "/family");
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!INVITE_TOKEN.test(token)) notFound();
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);

  // Accepting is a deliberate button press (a POST), so link scanners in email clients can't use up the invite.
  return (
    <>
      <h1>You&apos;ve been invited</h1>
      <p>Signed in as <strong>{viewer.email}</strong>. Accept to see your child&apos;s progress reports.</p>
      <form action={accept} className="card stack">
        <input type="hidden" name="token" value={token} />
        <button type="submit">Accept invite</button>
      </form>
    </>
  );
}
