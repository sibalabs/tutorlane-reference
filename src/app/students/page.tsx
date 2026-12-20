import Link from "next/link";
import { requireStaff } from "@/lib/viewer";
import { supabaseServer } from "@/lib/supabase/server";

export default async function StudentsPage() {
  const staff = await requireStaff();
  const supabase = await supabaseServer();
  // No center filter here on purpose: row-level security returns only what this person may see.
  // See db/tests/01_tenant_isolation.sql for the checks that prove it.
  const { data: students, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, grade")
    .order("last_name")
    .order("first_name");
  if (error) throw new Error("Could not load students.");

  return (
    <>
      <h1>Students</h1>
      <p className="muted">
        {staff.role === "center_admin" ? `Everyone at ${staff.center.name}.` : "The students assigned to you."}
      </p>
      {students.length === 0 ? (
        <p className="card">No students yet.{staff.role === "center_admin" && <> <Link href="/admin/import">Import a CSV</Link> to add them.</>}</p>
      ) : (
        <table className="card">
          <thead><tr><th>Name</th><th>Grade</th></tr></thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/students/${s.id}`}>{s.last_name}, {s.first_name}</Link></td>
                <td>{s.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
