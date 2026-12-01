import { getSupabaseClient } from "./client";
import type {
  PaymentStatus,
  RegistrationRecord,
  RegistrationStatus,
  RegistrationType,
  ResidenceType,
  TeamMember,
} from "@/types/models";

interface SupabaseRegistrationRow {
  id: string;
  event_id: string;
  registration_code: string;
  reg_type: RegistrationType;
  full_name: string;
  reg_number: string;
  email: string;
  phone: string;
  branch: string;
  year_semester: string;
  department: string;
  residence_type: ResidenceType;
  team_name: string | null;
  team_size: number | null;
  team_members: TeamMember[] | null;
  payment_status: PaymentStatus;
  payment_utr: string | null;
  payment_receipt_url: string | null;
  payment_amount: number;
  payment_currency: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  payment_method: string | null;
  paid_at: string | null;
  registration_status: RegistrationStatus;
  registered_at: string;
  confirmed_at: string | null;
  events?: { id: string; title: string; slug: string } | null;
}

function mapRegRow(row: SupabaseRegistrationRow): RegistrationRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    eventTitle: row.events?.title || "Club Event",
    registrationId: row.registration_code,
    regType: row.reg_type,
    fullName: row.full_name,
    regNumber: row.reg_number,
    email: row.email,
    phone: row.phone,
    branch: row.branch,
    yearSemester: row.year_semester,
    department: row.department,
    residenceType: row.residence_type,
    ...(row.team_name ? { teamName: row.team_name } : {}),
    ...(row.team_size ? { teamSize: row.team_size } : {}),
    ...(row.team_members ? { teamMembers: row.team_members } : {}),
    paymentStatus: row.payment_status,
    ...(row.payment_utr ? { paymentUtr: row.payment_utr } : {}),
    ...(row.payment_receipt_url ? { paymentReceiptUrl: row.payment_receipt_url } : {}),
    paymentAmount: row.payment_amount,
    ...(row.payment_currency ? { paymentCurrency: row.payment_currency } : {}),
    ...(row.razorpay_order_id ? { razorpayOrderId: row.razorpay_order_id } : {}),
    ...(row.razorpay_payment_id ? { razorpayPaymentId: row.razorpay_payment_id } : {}),
    ...(row.payment_method ? { paymentMethod: row.payment_method } : {}),
    ...(row.paid_at ? { paidAt: row.paid_at } : {}),
    registrationStatus: row.registration_status,
    registeredAt: row.registered_at,
    ...(row.confirmed_at ? { confirmedAt: row.confirmed_at } : {}),
  };
}

export async function submitSupabaseRegistration(input: {
  eventId: string;
  eventSlug: string;
  regType: RegistrationType;
  fullName: string;
  regNumber: string;
  email: string;
  phone: string;
  branch: string;
  yearSemester: string;
  department: string;
  residenceType: ResidenceType;
  teamName?: string | undefined;
  teamSize?: number | undefined;
  teamMembers?: TeamMember[] | undefined;
  paymentAmount: number;
  paymentUtr?: string | undefined;
  paymentReceiptUrl?: string | undefined;
}): Promise<RegistrationRecord> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data: evt, error: evtErr } = await supabase
    .from("events")
    .select("id, title, slug, max_capacity, current_registrations, registration_deadline, is_registration_open, registration_fee")
    .eq("id", input.eventId)
    .single();

  if (evtErr || !evt) throw new Error("Event not found.");

  const deadlineMs = new Date(evt.registration_deadline as string).getTime();
  if (!evt.is_registration_open) {
    throw new Error("Registration for this event is closed.");
  }
  if (Number.isFinite(deadlineMs) && Date.now() > deadlineMs) {
    throw new Error("Registration deadline for this event has passed.");
  }
  if ((evt.current_registrations as number) >= (evt.max_capacity as number)) {
    throw new Error("Maximum registration capacity has been reached for this event.");
  }

  const participantCount =
    input.regType === "team" ? Math.max(2, Number(input.teamSize) || 2) : 1;
  const totalFee = Number(evt.registration_fee || 0) * participantCount;
  const isPaid = totalFee > 0;
  if (isPaid && !input.paymentUtr?.trim() && !input.paymentReceiptUrl) {
    throw new Error("Please enter the UPI Transaction ID / UTR or attach your payment screenshot.");
  }

  const shortTag = (evt.slug || input.eventSlug || "EVT")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const hash = Math.random().toString(36).slice(2, 7).toUpperCase();
  const registrationCode = `DSC-${shortTag}-${input.regType === "team" ? "TEAM" : "IND"}-${hash}`;

  const payload = {
    event_id: evt.id,
    registration_code: registrationCode,
    reg_type: input.regType,
    full_name: input.fullName.trim(),
    reg_number: input.regNumber.trim().toUpperCase(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    branch: input.branch,
    year_semester: input.yearSemester,
    department: input.department || "",
    residence_type: input.residenceType,
    team_name: input.regType === "team" ? input.teamName?.trim() || null : null,
    team_size: input.regType === "team" ? input.teamSize || 1 : 1,
    team_members: input.regType === "team" ? input.teamMembers || [] : [],
    payment_status: isPaid ? "pending_verification" : "free",
    payment_utr: input.paymentUtr?.trim() || null,
    payment_receipt_url: input.paymentReceiptUrl || null,
    payment_amount: totalFee,
    payment_currency: "INR",
    payment_method: isPaid ? "UPI" : "Free",
    registration_status: isPaid ? "pending_payment" : "confirmed",
    confirmed_at: isPaid ? null : new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("registrations")
    .insert(payload)
    .select("*, events(id, title, slug)")
    .single();

  if (error) throw new Error(error.message);
  return mapRegRow(data as SupabaseRegistrationRow);
}

export async function fetchSupabaseRegistrations(): Promise<RegistrationRecord[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("registrations")
    .select("*, events(id, title, slug)")
    .order("registered_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as SupabaseRegistrationRow[]).map(mapRegRow);
}

export async function updateSupabaseRegistrationStatus(
  id: string,
  updates: Partial<Pick<RegistrationRecord, "registrationStatus" | "paymentStatus">>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const payload: Record<string, unknown> = {};
  if (updates.registrationStatus !== undefined) {
    payload["registration_status"] = updates.registrationStatus;
    if (updates.registrationStatus === "confirmed") {
      payload["confirmed_at"] = new Date().toISOString();
    }
  }
  if (updates.paymentStatus !== undefined) {
    payload["payment_status"] = updates.paymentStatus;
    if (updates.paymentStatus === "paid") {
      payload["paid_at"] = new Date().toISOString();
    }
  }

  const { error } = await supabase.from("registrations").update(payload).eq("id", id);
  if (error) throw new Error(error.message);
}
