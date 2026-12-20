import { safeNextPath } from "@/lib/safe-redirect";
import { sendPasswordReset, sendSignInLink, signIn } from "./actions";

type Props = { searchParams: Promise<{ message?: string; next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { message, next } = await searchParams;
  const nextPath = safeNextPath(next);
  const isInvite = nextPath.startsWith("/invite/");

  return (
    <>
      <h1>Sign in</h1>
      {message && <p className="notice" role="status">{message}</p>}

      {!isInvite && (
        <form action={signIn} className="card stack">
          <h2>Center staff</h2>
          <input type="hidden" name="next" value={nextPath} />
          <label>Work email<input name="email" type="email" autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required minLength={12} /></label>
          <button type="submit">Sign in</button>
        </form>
      )}

      <form action={sendSignInLink} className="card stack">
        <h2>{isInvite ? "Accept your invite" : "Parents"}</h2>
        <p className="muted">Use the email address your center sent the invite to. We&apos;ll email you a one-time sign-in link.</p>
        <input type="hidden" name="next" value={isInvite ? nextPath : "/family"} />
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <button type="submit">Email me a sign-in link</button>
      </form>

      {!isInvite && (
        <form action={sendPasswordReset} className="card stack">
          <h2>Forgot your password?</h2>
          <label>Work email<input name="email" type="email" autoComplete="username" required /></label>
          <button type="submit">Send a reset link</button>
        </form>
      )}
    </>
  );
}
