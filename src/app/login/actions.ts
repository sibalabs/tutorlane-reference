"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/safe-redirect";
import { SITE_URL } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function back(message: string, next: string): never {
  redirect(`/login?${new URLSearchParams({ message, next })}`);
}

export async function signIn(form: FormData) {
  const next = safeNextPath(field(form, "next"));
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email: field(form, "email"), password: String(form.get("password") ?? "") });
  // One message for every failure, so the form never reveals which emails have accounts.
  if (error) back("That email and password don't match.", next);
  redirect(next);
}

/** Parents sign in with a one-time email link instead of a password. */
export async function sendSignInLink(form: FormData) {
  const next = safeNextPath(field(form, "next"), "/family");
  const supabase = await supabaseServer();
  await supabase.auth.signInWithOtp({
    email: field(form, "email"),
    options: { emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  back("If that address can sign in, a link is on its way. It expires in one hour.", next);
}

export async function sendPasswordReset(form: FormData) {
  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(field(form, "email"), {
    redirectTo: `${SITE_URL}/auth/callback?next=/account/password`,
  });
  back("If that address has an account, a reset link is on its way. It expires in one hour and works once.", "/students");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
