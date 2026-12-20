import "server-only";
import { redirect } from "next/navigation";
import type { StaffRole, Tables } from "@/lib/database.types";
import { supabaseServer } from "@/lib/supabase/server";

export type Staff = { kind: "staff"; userId: string; email: string; role: StaffRole; fullName: string; center: Tables<"centers"> };
export type Parent = { kind: "parent"; userId: string; email: string };
export type Viewer = Staff | Parent;

/**
 * Who is signed in. Uses getUser(), which checks the session with Supabase Auth,
 * rather than trusting the cookie on its own.
 */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("memberships")
    .select("role, full_name, center_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) return { kind: "parent", userId: user.id, email: user.email ?? "" };

  const { data: center } = await supabase.from("centers").select("*").eq("id", membership.center_id).single();
  if (!center) return null;
  return { kind: "staff", userId: user.id, email: user.email ?? "", role: membership.role, fullName: membership.full_name, center };
}

export async function requireStaff(role?: StaffRole): Promise<Staff> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.kind !== "staff") redirect("/family");
  if (role && viewer.role !== role) redirect("/students");
  return viewer;
}
