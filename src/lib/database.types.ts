// Database types in the shape `supabase gen types typescript` produces.
// Regenerate after changing a migration:
//   npx supabase gen types typescript --project-id <your-project-ref> --schema public > src/lib/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      centers: {
        Row: { id: string; name: string; brand_color: string; created_at: string };
        Insert: { id?: string; name: string; brand_color?: string; created_at?: string };
        Update: { name?: string; brand_color?: string };
        Relationships: [];
      };
      memberships: {
        Row: { user_id: string; center_id: string; role: Database["public"]["Enums"]["staff_role"]; full_name: string; created_at: string };
        Insert: { user_id: string; center_id: string; role: Database["public"]["Enums"]["staff_role"]; full_name: string; created_at?: string };
        Update: { full_name?: string };
        Relationships: [];
      };
      students: {
        Row: { id: string; center_id: string; first_name: string; last_name: string; grade: number; parent_email: string | null; created_at: string };
        Insert: { id?: string; center_id?: string; first_name: string; last_name: string; grade: number; parent_email?: string | null; created_at?: string };
        Update: { first_name?: string; last_name?: string; grade?: number; parent_email?: string | null };
        Relationships: [];
      };
      tutor_assignments: {
        Row: { center_id: string; tutor_id: string; student_id: string };
        Insert: { center_id: string; tutor_id: string; student_id: string };
        Update: never;
        Relationships: [];
      };
      progress_notes: {
        Row: { id: string; center_id: string; student_id: string; author_id: string; body: string; created_at: string; updated_at: string };
        Insert: { student_id: string; body: string };
        Update: { body?: string };
        Relationships: [
          { foreignKeyName: "progress_notes_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "memberships"; referencedColumns: ["user_id"] },
        ];
      };
      reports: {
        Row: { id: string; center_id: string; student_id: string; period_label: string; storage_path: string; created_by: string; created_at: string };
        Insert: { id: string; student_id: string; period_label: string; storage_path: string };
        Update: never;
        Relationships: [];
      };
      parent_links: {
        Row: { parent_id: string; student_id: string; center_id: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      parent_invites: {
        Row: { id: string; center_id: string; student_id: string; email: string; expires_at: string; used_at: string | null; used_by: string | null; created_by: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      audit_log: {
        Row: { id: number; center_id: string; actor_id: string | null; table_name: string; row_id: string; action: "insert" | "update" | "delete"; old_row: Json | null; new_row: Json | null; at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_parent_invite: { Args: { p_student: string; p_email: string; p_valid_for?: string }; Returns: string };
      accept_parent_invite: { Args: { p_token: string }; Returns: string };
    };
    Enums: { staff_role: "center_admin" | "tutor" };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type StaffRole = Database["public"]["Enums"]["staff_role"];
