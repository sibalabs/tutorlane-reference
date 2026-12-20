"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildReportModel } from "@/lib/reports/model";
import { renderReportPdf } from "@/lib/reports/pdf";
import { isUuid, reportPath } from "@/lib/reports/paths";
import { SITE_URL } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/viewer";

function studentIdFrom(form: FormData): string {
  const id = String(form.get("studentId") ?? "");
  if (!isUuid(id)) redirect("/students");
  return id;
}

function done(studentId: string, message: string): never {
  revalidatePath(`/students/${studentId}`);
  redirect(`/students/${studentId}?${new URLSearchParams({ message })}`);
}

export async function addNote(form: FormData) {
  await requireStaff();
  const studentId = studentIdFrom(form);
  const body = String(form.get("body") ?? "").trim();
  if (!body || body.length > 4000) done(studentId, "A note needs between 1 and 4,000 characters.");

  const supabase = await supabaseServer();
  const { error } = await supabase.from("progress_notes").insert({ student_id: studentId, body });
  done(studentId, error ? "That note could not be saved. You may not be assigned to this student." : "Note saved.");
}

export async function createReport(form: FormData) {
  const staff = await requireStaff();
  const studentId = studentIdFrom(form);
  const periodLabel = String(form.get("period") ?? "").trim().slice(0, 60);
  if (!periodLabel) done(studentId, "Name the period first, for example \"Fall 2026\".");

  const supabase = await supabaseServer();
  const [{ data: student }, { data: notes }] = await Promise.all([
    supabase.from("students").select("id, center_id, first_name, last_name, grade").eq("id", studentId).maybeSingle(),
    supabase.from("progress_notes").select("body, created_at, author:memberships(full_name)").eq("student_id", studentId),
  ]);
  if (!student) done(studentId, "You can't create a report for this student.");

  const model = buildReportModel({
    center: { name: staff.center.name, brandColor: staff.center.brand_color },
    student: { firstName: student.first_name, lastName: student.last_name, grade: student.grade },
    periodLabel,
    notes: (notes ?? []).map((n) => ({ body: n.body, createdAt: n.created_at, authorName: n.author?.full_name ?? "Tutor" })),
    generatedAt: new Date(),
  });
  const pdf = await renderReportPdf(model);

  // Upload first, then record it. The storage policy checks the folder; the reports table checks
  // that its path matches its own center and student, so the two can never disagree.
  const reportId = randomUUID();
  const path = reportPath(student.center_id, student.id, reportId);
  const upload = await supabase.storage.from("reports").upload(path, pdf, { contentType: "application/pdf", upsert: false });
  if (upload.error) done(studentId, "The report could not be stored. Try again.");

  const { error } = await supabase.from("reports").insert({ id: reportId, student_id: studentId, period_label: periodLabel, storage_path: path });
  done(studentId, error ? "The report was stored but could not be recorded. Try again." : "Report created.");
}

export type InviteState = { link?: string; error?: string };

/** Center admins only (the database enforces this too). Returns the link once; it is never stored. */
export async function inviteParent(_previous: InviteState, form: FormData): Promise<InviteState> {
  await requireStaff("center_admin");
  const studentId = studentIdFrom(form);
  const email = String(form.get("email") ?? "").trim();
  const supabase = await supabaseServer();
  const { data: token, error } = await supabase.rpc("create_parent_invite", { p_student: studentId, p_email: email });
  if (error || !token) return { error: "The invite could not be created. Check the email address." };
  return { link: `${SITE_URL}/invite/${token}` };
}
