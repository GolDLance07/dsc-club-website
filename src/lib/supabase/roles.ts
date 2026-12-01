import { getSupabaseClient } from "./client";
import type { LeadDomain, RoleType, UserRoleRecord } from "@/types/models";

interface SupabaseRoleRow {
  id: string;
  auth_user_id: string | null;
  email: string;
  full_name: string;
  role: RoleType;
  team_id: string | null;
  title: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  teams?: { id: string; name: string } | null;
}

export interface ExtendedUserRoleRecord extends UserRoleRecord {
  teamId?: string | undefined;
}

function mapRoleRow(row: SupabaseRoleRow): ExtendedUserRoleRecord {
  return {
    id: row.id,
    ...(row.auth_user_id ? { userId: row.auth_user_id } : {}),
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    title: row.title,
    leadDomain: (row.teams?.name as LeadDomain) || "None",
    ...(row.team_id ? { teamId: row.team_id } : {}),
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchSupabaseUserRoleByEmail(
  email: string
): Promise<ExtendedUserRoleRecord | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !email) return null;

  const { data, error } = await supabase
    .from("user_roles")
    .select("*, teams(id, name)")
    .ilike("email", email.trim())
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) return null;
  return mapRoleRow(data as SupabaseRoleRow);
}

export async function fetchSupabasePanelRoles(): Promise<ExtendedUserRoleRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("user_roles")
    .select("*, teams(id, name)")
    .eq("is_active", true)
    .neq("role", "member")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as SupabaseRoleRow[]).map(mapRoleRow);
}

export async function upsertSupabasePanelRole(input: {
  email: string;
  fullName: string;
  role: RoleType;
  teamId?: string | null;
  title: string;
}): Promise<ExtendedUserRoleRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const normalizedEmail = input.email.trim().toLowerCase();
  const payload = {
    email: normalizedEmail,
    full_name: input.fullName.trim() || normalizedEmail,
    role: input.role,
    team_id: input.role === "team_lead" ? input.teamId || null : null,
    title: input.title.trim() || input.role,
    is_active: input.role !== "member",
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("user_roles")
    .upsert(payload, { onConflict: "email" })
    .select("*, teams(id, name)")
    .single();

  if (error) throw new Error(error.message);
  return mapRoleRow(data as SupabaseRoleRow);
}
