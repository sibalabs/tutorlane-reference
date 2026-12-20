"use client";

import { useActionState } from "react";
import { inviteParent, type InviteState } from "./actions";

// The invite link comes back in the action's response, not in the URL, so it never lands in
// browser history or server logs. In production the app would email it; here the admin copies it.
export function InviteForm({ studentId, defaultEmail }: { studentId: string; defaultEmail: string }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteParent, {});
  return (
    <form action={action} className="card stack">
      <h2>Invite a parent</h2>
      <input type="hidden" name="studentId" value={studentId} />
      <label>Parent email<input name="email" type="email" defaultValue={defaultEmail} required /></label>
      <button type="submit" disabled={pending}>{pending ? "Creating…" : "Create invite link"}</button>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.link && (
        <div role="status">
          <p>Send this link to the parent. It works once, only for that email, and expires in 72 hours. It won&apos;t be shown again.</p>
          <p className="token">{state.link}</p>
        </div>
      )}
    </form>
  );
}
