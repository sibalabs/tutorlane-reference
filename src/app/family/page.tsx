import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

export default async function FamilyPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/family");
  if (viewer.kind === "staff") redirect("/students");
  const { message } = await searchParams;

  const supabase = await supabaseServer();
  // Parents see only children they are linked to, and only reports, never tutors' notes.
  const [{ data: children }, { data: reports }] = await Promise.all([
    supabase.from("students").select("id, first_name, last_name, grade").order("first_name"),
    supabase.from("reports").select("id, student_id, period_label, created_at").order("created_at", { ascending: false }),
  ]);

  return (
    <>
      <h1>Your family</h1>
      {message && <p className="error" role="alert">{message}</p>}
      {!children?.length && <p className="card">No students are linked to this account yet. Open the invite link your center sent you.</p>}
      {children?.map((child) => (
        <section key={child.id} className="card">
          <h2>{child.first_name} {child.last_name}, grade {child.grade}</h2>
          <ul>
            {reports?.filter((r) => r.student_id === child.id).map((r) => (
              <li key={r.id}><a href={`/reports/${r.id}/download`}>{r.period_label} progress report</a></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
