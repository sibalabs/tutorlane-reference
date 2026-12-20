import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/reports/paths";
import { supabaseServer } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/viewer";
import { addNote, createReport } from "./actions";
import { InviteForm } from "./invite-form";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> };

const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

export default async function StudentPage({ params, searchParams }: Props) {
  const staff = await requireStaff();
  const { id } = await params;
  const { message } = await searchParams;
  if (!isUuid(id)) notFound();

  const supabase = await supabaseServer();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  // Another center's student, or one not assigned to this tutor, simply does not exist here.
  if (!student) notFound();

  const [{ data: notes }, { data: reports }] = await Promise.all([
    supabase.from("progress_notes").select("id, body, created_at, updated_at, author:memberships(full_name)").eq("student_id", id).order("created_at", { ascending: false }),
    supabase.from("reports").select("id, period_label, created_at").eq("student_id", id).order("created_at", { ascending: false }),
  ]);

  return (
    <>
      <p><Link href="/students">All students</Link></p>
      <h1>{student.first_name} {student.last_name}</h1>
      <p className="muted">Grade {student.grade}</p>
      {message && <p className="notice" role="status">{message}</p>}

      <form action={addNote} className="card stack">
        <h2>Add a session note</h2>
        <input type="hidden" name="studentId" value={student.id} />
        <label>What did you work on, and what&apos;s next?<textarea name="body" maxLength={4000} required /></label>
        <button type="submit">Save note</button>
      </form>

      <h2>Notes</h2>
      {notes?.length ? (
        <ul>
          {notes.map((n) => (
            <li key={n.id}>
              <strong>{when.format(new Date(n.created_at))}</strong>, {n.author?.full_name ?? "Tutor"}
              {n.updated_at !== n.created_at && <span className="muted"> (edited)</span>}
              <br />{n.body}
            </li>
          ))}
        </ul>
      ) : <p className="muted">No notes yet.</p>}

      <form action={createReport} className="card stack">
        <h2>Progress report</h2>
        <input type="hidden" name="studentId" value={student.id} />
        <label>Period<input name="period" placeholder="Fall 2026" maxLength={60} required /></label>
        <button type="submit">Create PDF report</button>
      </form>
      {reports?.length ? (
        <ul>
          {reports.map((r) => (
            <li key={r.id}>
              {/* A plain link to our own route, which checks access and hands out a 60-second signed URL. */}
              <a href={`/reports/${r.id}/download`}>{r.period_label}</a> <span className="muted">created {when.format(new Date(r.created_at))}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {staff.role === "center_admin" && <InviteForm studentId={student.id} defaultEmail={student.parent_email ?? ""} />}
    </>
  );
}
