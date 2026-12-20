import { supabaseServer } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/viewer";

const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "medium" });
const LABELS: Record<string, string> = { students: "Student", progress_notes: "Note", tutor_assignments: "Assignment" };

function describe(oldRow: unknown, newRow: unknown): string {
  const before = (oldRow ?? {}) as Record<string, unknown>;
  const after = (newRow ?? {}) as Record<string, unknown>;
  const changed = Object.keys(after).filter((k) => k !== "updated_at" && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (!oldRow) return "created";
  if (!newRow) return "removed";
  return changed.length ? `changed ${changed.join(", ")}` : "saved with no changes";
}

export default async function AuditPage() {
  await requireStaff("center_admin");
  const supabase = await supabaseServer();
  const [{ data: entries }, { data: people }] = await Promise.all([
    supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(100),
    supabase.from("memberships").select("user_id, full_name"),
  ]);
  const names = new Map((people ?? []).map((p) => [p.user_id, p.full_name]));

  return (
    <>
      <h1>Audit log</h1>
      <p className="muted">The latest 100 changes at your center. This record can&apos;t be edited or deleted by anyone, including admins.</p>
      <table className="card">
        <thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
        <tbody>
          {(entries ?? []).map((e) => (
            <tr key={e.id}>
              <td>{when.format(new Date(e.at))}</td>
              <td>{e.actor_id ? names.get(e.actor_id) ?? "Former staff member" : "System"}</td>
              <td>{LABELS[e.table_name] ?? e.table_name} {describe(e.old_row, e.new_row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
