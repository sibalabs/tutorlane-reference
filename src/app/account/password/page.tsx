import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import { supabaseServer } from "@/lib/supabase/server";

const MIN_LENGTH = 12;

async function setPassword(form: FormData) {
  "use server";
  const password = String(form.get("password") ?? "");
  if (password.length < MIN_LENGTH || password !== String(form.get("confirm") ?? "")) {
    redirect(`/account/password?${new URLSearchParams({ message: `Use at least ${MIN_LENGTH} characters, typed the same twice.` })}`);
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(`/account/password?${new URLSearchParams({ message: "That password was not accepted. Try a longer one." })}`);
  redirect("/students");
}

export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!(await getViewer())) redirect("/login");
  const { message } = await searchParams;
  return (
    <>
      <h1>Choose a new password</h1>
      {message && <p className="error" role="alert">{message}</p>}
      <form action={setPassword} className="card stack">
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={MIN_LENGTH} required /></label>
        <label>Type it again<input name="confirm" type="password" autoComplete="new-password" minLength={MIN_LENGTH} required /></label>
        <button type="submit">Save password</button>
      </form>
    </>
  );
}
