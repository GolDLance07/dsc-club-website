import type { CentralizedClubEvent, RegistrationRecord } from "@/types/models";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

function getBrevoConfig() {
  const apiKey = (import.meta.env["VITE_BREVO_API_KEY"] as string | undefined)?.trim() || "";
  const senderEmail =
    (import.meta.env["VITE_BREVO_SENDER_EMAIL"] as string | undefined)?.trim() ||
    "dsc.vitb@vitbhopal.ac.in";
  const senderName =
    (import.meta.env["VITE_BREVO_SENDER_NAME"] as string | undefined)?.trim() ||
    "DSC VIT Bhopal";
  return { apiKey, senderEmail, senderName };
}

export async function sendBrevoEmail(params: {
  toEmail: string;
  toName: string;
  subject: string;
  htmlContent: string;
}): Promise<{ sent: boolean; error?: string }> {
  const { apiKey, senderEmail, senderName } = getBrevoConfig();
  if (!apiKey || !params.toEmail?.trim()) {
    return { sent: false, error: "Brevo API key or recipient email missing." };
  }

  try {
    const res = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: params.toEmail.trim(), name: params.toName.trim() || params.toEmail.trim() }],
        subject: params.subject,
        htmlContent: params.htmlContent,
      }),
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
      const errMsg = errJson?.message || `HTTP ${res.status}`;
      console.warn("[DSC Brevo] Email send failed:", res.status, errMsg);
      return { sent: false, error: errMsg };
    }
    return { sent: true };
  } catch (err) {
    console.warn("[DSC Brevo] Email send error:", err);
    return { sent: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function sendRegistrationConfirmationEmail(
  reg: RegistrationRecord,
  event?: CentralizedClubEvent | null
): Promise<{ sent: boolean; error?: string }> {
  const statusLabel =
    reg.registrationStatus === "confirmed"
      ? "Confirmed"
      : reg.registrationStatus === "pending_payment"
      ? "Pending Payment Verification"
      : reg.registrationStatus.toUpperCase();

  const amountLabel = reg.paymentAmount > 0 ? `₹${reg.paymentAmount} (${reg.paymentStatus})` : "Free";
  const venue = event?.venue || "VIT Bhopal Campus";
  const timeDisplay = event?.timeDisplay || "TBA";

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #0052cc; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">Data Science Club — VIT Bhopal</h2>
        <p style="margin: 6px 0 0; font-size: 13px; opacity: 0.9;">Event Registration Confirmation</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
        <p>Hi <strong>${reg.fullName}</strong>,</p>
        <p>Your registration for <strong>${reg.eventTitle}</strong> has been recorded.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Registration ID</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">${reg.registrationId}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Status</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${statusLabel}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Type</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${reg.regType === "team" ? `Team (${reg.teamName || "Team"})` : "Individual"}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Amount</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${amountLabel}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Venue</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${venue}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #64748b;">Timing</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${timeDisplay}</td></tr>
        </table>
        <p style="font-size: 12px; color: #64748b;">Keep your Registration ID handy for check-in at the venue.</p>
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: reg.email,
    toName: reg.fullName,
    subject: `Registration ${statusLabel}: ${reg.eventTitle} [${reg.registrationId}]`,
    htmlContent,
  });
}

export async function sendMemberLifecycleEmail(params: {
  action: "added" | "updated" | "removed";
  fullName: string;
  email: string;
  teamName: string;
  position: string;
  title: string;
}): Promise<{ sent: boolean; error?: string }> {
  const subjectMap = {
    added: `Welcome to ${params.teamName} — DSC VIT Bhopal`,
    updated: `Role Updated in ${params.teamName} — DSC VIT Bhopal`,
    removed: `Team Roster Update (${params.teamName}) — DSC VIT Bhopal`,
  };

  const bodyMap = {
    added: `You have been added to <strong>${params.teamName}</strong> as <strong>${params.title}</strong> (${params.position}).`,
    updated: `Your role in <strong>${params.teamName}</strong> has been updated to <strong>${params.title}</strong> (${params.position}).`,
    removed: `Your membership record in <strong>${params.teamName}</strong> (${params.title}) has been removed from the active club roster.`,
  };

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background: #0052cc; color: #ffffff; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 20px;">Data Science Club — VIT Bhopal</h2>
        <p style="margin: 6px 0 0; font-size: 13px; opacity: 0.9;">Team &amp; Membership Notification</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
        <p>Hi <strong>${params.fullName}</strong>,</p>
        <p>${bodyMap[params.action]}</p>
        <p style="font-size: 12px; color: #64748b; margin-top: 20px;">If you have any questions, reach out to the DSC VIT Bhopal Executive Panel.</p>
      </div>
    </div>
  `;

  return sendBrevoEmail({
    toEmail: params.email,
    toName: params.fullName,
    subject: subjectMap[params.action],
    htmlContent,
  });
}
