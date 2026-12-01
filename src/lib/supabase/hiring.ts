import { getSupabaseClient } from "./client";
import type { ApplicationRecord, ApplicationStatus, LeadDomain } from "@/types/models";

interface SupabaseHiringRow {
  id: string;
  full_name: string;
  registration_number: string;
  email: string;
  phone: string;
  branch: string;
  year_of_study: string;
  primary_team_id: string;
  secondary_team_id: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  why_join: string;
  resume_file_url: string | null;
  domain_answers: Record<string, string> | null;
  status: ApplicationStatus;
  reviewer_notes: string | null;
  promoted_member_id: string | null;
  submitted_at: string;
  updated_at: string;
  primary_team?: { id: string; name: string } | null;
  secondary_team?: { id: string; name: string } | null;
}

export interface ExtendedApplicationRecord extends ApplicationRecord {
  primaryTeamId?: string;
  secondaryTeamId?: string | undefined;
  promotedMemberId?: string | undefined;
}

function mapHiringRow(row: SupabaseHiringRow): ExtendedApplicationRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    registrationNumber: row.registration_number,
    email: row.email,
    phone: row.phone,
    branch: row.branch,
    year: row.year_of_study,
    primaryTeam: (row.primary_team?.name as LeadDomain) || "Technical Team",
    secondaryTeam: (row.secondary_team?.name as LeadDomain) || undefined,
    primaryTeamId: row.primary_team_id,
    secondaryTeamId: row.secondary_team_id ?? undefined,
    githubUrl: row.github_url ?? undefined,
    linkedinUrl: row.linkedin_url ?? undefined,
    portfolioUrl: row.portfolio_url ?? undefined,
    whyJoin: row.why_join,
    resumeFileUrl: row.resume_file_url ?? undefined,
    domainAnswers: row.domain_answers || {},
    status: row.status,
    reviewerNotes: row.reviewer_notes ?? undefined,
    promotedMemberId: row.promoted_member_id ?? undefined,
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
  };
}

export async function submitSupabaseHiringApplication(input: {
  fullName: string;
  registrationNumber: string;
  email: string;
  phone: string;
  branch: string;
  year: string;
  primaryTeamId: string;
  secondaryTeamId?: string | null | undefined;
  githubUrl?: string | undefined;
  linkedinUrl?: string | undefined;
  portfolioUrl?: string | undefined;
  whyJoin: string;
  resumeFileUrl?: string | undefined;
  domainAnswers: Record<string, string>;
}): Promise<ExtendedApplicationRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data, error } = await supabase
    .from("hiring_applications")
    .insert({
      full_name: input.fullName.trim(),
      registration_number: input.registrationNumber.trim().toUpperCase(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      branch: input.branch,
      year_of_study: input.year,
      primary_team_id: input.primaryTeamId,
      secondary_team_id: input.secondaryTeamId || null,
      github_url: input.githubUrl?.trim() || null,
      linkedin_url: input.linkedinUrl?.trim() || null,
      portfolio_url: input.portfolioUrl?.trim() || null,
      why_join: input.whyJoin.trim(),
      resume_file_url: input.resumeFileUrl || null,
      domain_answers: input.domainAnswers || {},
      status: "applied",
    })
    .select(
      "*, primary_team:teams!hiring_applications_primary_team_id_fkey(id, name), secondary_team:teams!hiring_applications_secondary_team_id_fkey(id, name)"
    )
    .single();

  if (error) throw new Error(error.message);
  return mapHiringRow(data as SupabaseHiringRow);
}

export async function fetchSupabaseHiringApplications(): Promise<ExtendedApplicationRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("hiring_applications")
    .select(
      "*, primary_team:teams!hiring_applications_primary_team_id_fkey(id, name), secondary_team:teams!hiring_applications_secondary_team_id_fkey(id, name)"
    )
    .order("submitted_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as SupabaseHiringRow[]).map(mapHiringRow);
}

export async function updateSupabaseHiringEvaluation(
  appId: string,
  updates: {
    status?: ApplicationStatus;
    reviewerNotes?: string;
    promotedMemberId?: string;
  }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.status !== undefined) payload["status"] = updates.status;
  if (updates.reviewerNotes !== undefined) payload["reviewer_notes"] = updates.reviewerNotes;
  if (updates.promotedMemberId !== undefined) payload["promoted_member_id"] = updates.promotedMemberId;

  const { error } = await supabase
    .from("hiring_applications")
    .update(payload)
    .eq("id", appId);

  if (error) throw new Error(error.message);
}
