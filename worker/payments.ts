/**
 * DSC VIT Bhopal — Cloudflare Worker Event Registrations & Razorpay Payments
 *
 * Trusted server-side flow (the browser never decides price or payment status):
 * 1. POST /api/registrations       → validates input + event, reads the fee from Firestore,
 *                                     creates a Razorpay order for paid events, stores the registration.
 * 2. POST /api/payments/verify     → verifies the Checkout signature (HMAC-SHA256 with key secret),
 *                                     confirms the payment with Razorpay (capturing if only authorized),
 *                                     then confirms the registration.
 * 3. POST /api/payments/webhook    → verifies X-Razorpay-Signature (HMAC-SHA256 with webhook secret)
 *                                     and confirms the registration even if the browser never called verify.
 * 4. GET  /api/registrations/:id   → returns registration status (ids are unguessable 128-bit tokens).
 *
 * Confirmation is idempotent: verify + webhook may both arrive; the seat counter is incremented once,
 * guarded by a Firestore updateTime precondition inside an atomic commit.
 */

import {
  commitWrites,
  ConcurrencyError,
  documentName,
  getDocument,
  queryDocumentsByEquality,
  recordActivityLog,
  toFirestoreFields,
} from "./firestore.ts";
import { isValidRegistrationFee } from "../src/lib/shared/event-validation.ts";

export interface RazorpayConfig {
  keyId?: string | undefined;
  keySecret?: string | undefined;
  webhookSecret?: string | undefined;
}

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";
const REGISTRATIONS = "registrations";
const EVENTS = "events";
const MAX_COMMIT_ATTEMPTS = 3;
const REGISTRATION_DOC_ID_PATTERN = /^reg_[a-f0-9]{32}$/;

export class PaymentError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "PaymentError";
    this.statusCode = statusCode;
  }
}

// =========================================================================
// Types
// =========================================================================

type RegType = "individual" | "team";
type Residence = "Hosteller" | "Day Scholar";

export interface TeamMemberInput {
  fullName: string;
  regNumber: string;
  email: string;
  phone: string;
  branch: string;
  yearSemester: string;
  residenceType: Residence;
}

export interface RegistrationInput {
  eventId: string;
  regType: RegType;
  fullName: string;
  regNumber: string;
  email: string;
  phone: string;
  branch: string;
  yearSemester: string;
  department: string;
  residenceType: Residence;
  teamName?: string | undefined;
  teamSize: number;
  teamMembers?: TeamMemberInput[] | undefined;
}

export interface RegistrationDoc extends RegistrationInput {
  id: string;
  registrationId: string;
  eventTitle: string;
  paymentStatus: "free" | "pending" | "paid" | "failed";
  paymentAmount: number;
  paymentCurrency: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentMethod?: string;
  paidAt?: string;
  registrationStatus: "pending_payment" | "confirmed" | "waitlisted" | "cancelled";
  registeredAt: string;
  confirmedAt?: string;
}

interface EventDoc {
  title?: string;
  category?: string;
  status?: string;
  maxCapacity?: number;
  currentRegistrations?: number;
  registrationDeadline?: string;
  isRegistrationOpen?: boolean;
  registrationFee?: number;
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id?: string;
  amount: number;
  currency: string;
  status: string;
  method?: string;
}

export interface CheckoutDetails {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
}

// =========================================================================
// Crypto helpers (Web Crypto — runs in Workers and Node 22)
// =========================================================================

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time comparison so signature checks don't leak timing information. */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Razorpay Checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export async function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): Promise<boolean> {
  const expected = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
  return timingSafeEqualStr(expected, (signature || "").trim().toLowerCase());
}

/** Razorpay webhook signature: HMAC_SHA256(raw request body, webhook_secret). */
export async function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret: string
): Promise<boolean> {
  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  return timingSafeEqualStr(expected, (signature || "").trim().toLowerCase());
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// =========================================================================
// Input validation
// =========================================================================

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{10,15}$/;
const REG_NUMBER_PATTERN = /^[A-Z0-9/-]{4,20}$/;
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function requireString(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string") {
    throw new PaymentError(`${label} is required.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new PaymentError(`${label} must be between ${min} and ${max} characters.`, 400);
  }
  return trimmed;
}

function requireEmail(value: unknown, label: string): string {
  const email = requireString(value, label, 5, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new PaymentError(`${label} is not a valid email address.`, 400);
  return email;
}

function requirePhone(value: unknown, label: string): string {
  const phone = requireString(value, label, 10, 20).replace(/[\s-]/g, "");
  if (!PHONE_PATTERN.test(phone)) throw new PaymentError(`${label} must be a 10–15 digit phone number.`, 400);
  return phone;
}

function requireRegNumber(value: unknown, label: string): string {
  const reg = requireString(value, label, 4, 20).toUpperCase();
  if (!REG_NUMBER_PATTERN.test(reg)) throw new PaymentError(`${label} contains invalid characters.`, 400);
  return reg;
}

function requireResidence(value: unknown, label: string): Residence {
  if (value === "Hosteller" || value === "Day Scholar") return value;
  throw new PaymentError(`${label} must be "Hosteller" or "Day Scholar".`, 400);
}

export function sanitizeRegistrationInput(body: unknown): RegistrationInput {
  if (!body || typeof body !== "object") {
    throw new PaymentError("Request body must be a JSON object.", 400);
  }
  const b = body as Record<string, unknown>;

  const eventId = requireString(b["eventId"], "eventId", 1, 128);
  if (!EVENT_ID_PATTERN.test(eventId)) throw new PaymentError("eventId is invalid.", 400);

  const regType = b["regType"];
  if (regType !== "individual" && regType !== "team") {
    throw new PaymentError('regType must be "individual" or "team".', 400);
  }

  const input: RegistrationInput = {
    eventId,
    regType,
    fullName: requireString(b["fullName"], "Full name", 2, 120),
    regNumber: requireRegNumber(b["regNumber"], "Registration number"),
    email: requireEmail(b["email"], "Email"),
    phone: requirePhone(b["phone"], "Phone"),
    branch: requireString(b["branch"], "Branch", 1, 120),
    yearSemester: requireString(b["yearSemester"], "Year / semester", 1, 60),
    department: requireString(b["department"] ?? "SCSE", "Department", 1, 60),
    residenceType: requireResidence(b["residenceType"], "Residence type"),
    teamSize: 1,
  };

  if (regType === "team") {
    input.teamName = requireString(b["teamName"], "Team name", 2, 80);
    const size = b["teamSize"];
    if (typeof size !== "number" || !Number.isInteger(size) || size < 2 || size > 5) {
      throw new PaymentError("Team size must be a whole number between 2 and 5.", 400);
    }
    input.teamSize = size;

    const members = b["teamMembers"];
    if (!Array.isArray(members) || members.length !== size - 1) {
      throw new PaymentError(`Team of ${size} requires exactly ${size - 1} teammate entries.`, 400);
    }
    input.teamMembers = members.map((m: unknown, idx: number) => {
      const label = `Teammate #${idx + 2}`;
      const mm = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
      return {
        fullName: requireString(mm["fullName"], `${label} name`, 2, 120),
        regNumber: requireRegNumber(mm["regNumber"], `${label} registration number`),
        email: requireEmail(mm["email"], `${label} email`),
        phone: requirePhone(mm["phone"], `${label} phone`),
        branch: requireString(mm["branch"], `${label} branch`, 1, 120),
        yearSemester: requireString(mm["yearSemester"] ?? "N/A", `${label} year`, 1, 60),
        residenceType: requireResidence(mm["residenceType"], `${label} residence`),
      };
    });
  }

  return input;
}

// =========================================================================
// Razorpay REST API
// =========================================================================

function razorpayAuthHeader(cfg: RazorpayConfig): string {
  return `Basic ${btoa(`${cfg.keyId}:${cfg.keySecret}`)}`;
}

function requireRazorpayKeys(cfg: RazorpayConfig): Required<Pick<RazorpayConfig, "keyId" | "keySecret">> {
  if (!cfg.keyId || !cfg.keySecret) {
    throw new PaymentError(
      "Online payments are not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).",
      503
    );
  }
  return { keyId: cfg.keyId, keySecret: cfg.keySecret };
}

async function razorpayRequest<T>(
  cfg: RazorpayConfig,
  method: "GET" | "POST",
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: razorpayAuthHeader(cfg),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const errText = await res.text();
    // Do not echo Razorpay's raw response to the public client; log it server-side.
    console.error(`[Razorpay] ${method} ${path} failed (HTTP ${res.status}): ${errText}`);
    throw new PaymentError(`Payment gateway request failed (HTTP ${res.status}).`, 502);
  }
  return (await res.json()) as T;
}

export async function createRazorpayOrder(
  cfg: RazorpayConfig,
  params: { amountPaise: number; receipt: string; notes: Record<string, string> }
): Promise<{ id: string; amount: number; currency: string }> {
  requireRazorpayKeys(cfg);
  return razorpayRequest(cfg, "POST", "/orders", {
    amount: params.amountPaise,
    currency: "INR",
    receipt: params.receipt,
    notes: params.notes,
  });
}

async function fetchRazorpayPayment(cfg: RazorpayConfig, paymentId: string): Promise<RazorpayPaymentEntity> {
  return razorpayRequest(cfg, "GET", `/payments/${encodeURIComponent(paymentId)}`);
}

async function captureRazorpayPayment(
  cfg: RazorpayConfig,
  paymentId: string,
  amount: number,
  currency: string
): Promise<RazorpayPaymentEntity> {
  return razorpayRequest(cfg, "POST", `/payments/${encodeURIComponent(paymentId)}/capture`, {
    amount,
    currency,
  });
}

// =========================================================================
// Helpers
// =========================================================================

function buildRegistrationCode(category: string | undefined, regType: RegType): string {
  const tag = (category || "EVT").replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "EVT";
  const typeCode = regType === "team" ? "TEAM" : "IND";
  return `DSC-${tag}-${typeCode}-${randomHex(3).toUpperCase()}`;
}

function eventSeatIncrementWrite(projectId: string, eventId: string, eventUpdateTime?: string) {
  return {
    update: { name: documentName(projectId, EVENTS, eventId), fields: {} },
    updateMask: { fieldPaths: [] },
    updateTransforms: [{ fieldPath: "currentRegistrations", increment: { integerValue: "1" } }],
    currentDocument: eventUpdateTime ? { updateTime: eventUpdateTime } : { exists: true },
  };
}

// =========================================================================
// 1. Registration intake (free → confirmed immediately; paid → Razorpay order)
// =========================================================================

export async function executeRegistrationIntake(params: {
  projectId: string;
  firestoreAccessToken: string;
  razorpay: RazorpayConfig;
  body: unknown;
}): Promise<{ registration: RegistrationDoc; checkout?: CheckoutDetails }> {
  const { projectId, firestoreAccessToken, razorpay } = params;
  const input = sanitizeRegistrationInput(params.body);

  for (let attempt = 1; attempt <= MAX_COMMIT_ATTEMPTS; attempt++) {
    const eventDoc = await getDocument<EventDoc>(projectId, firestoreAccessToken, EVENTS, input.eventId);
    if (!eventDoc) throw new PaymentError("Event not found.", 404);

    const event = eventDoc.data;
    if (event.status !== "published") {
      throw new PaymentError("Registrations are only accepted for published events.", 409);
    }
    if (event.isRegistrationOpen === false) {
      throw new PaymentError("Registrations are closed for this event.", 409);
    }
    const deadlineMs = new Date(event.registrationDeadline || "").getTime();
    if (!isNaN(deadlineMs) && deadlineMs <= Date.now()) {
      throw new PaymentError("The registration deadline for this event has passed.", 409);
    }

    const fee = event.registrationFee ?? 0;
    if (!isValidRegistrationFee(fee)) {
      throw new PaymentError("This event has an invalid registration fee configured. Contact the organisers.", 500);
    }

    // Prevent duplicate (and double-charged) registrations for the same email.
    const existing = await queryDocumentsByEquality<RegistrationDoc>(
      projectId,
      firestoreAccessToken,
      REGISTRATIONS,
      { eventId: input.eventId, email: input.email }
    );
    if (existing.some((r) => r.data.registrationStatus === "confirmed" || r.data.registrationStatus === "waitlisted")) {
      throw new PaymentError("This email is already registered for this event.", 409);
    }

    const maxCapacity = typeof event.maxCapacity === "number" ? event.maxCapacity : 0;
    const current = typeof event.currentRegistrations === "number" ? event.currentRegistrations : 0;
    const isFull = maxCapacity > 0 && current >= maxCapacity;

    const docId = `reg_${randomHex(16)}`;
    const now = new Date().toISOString();
    const base: RegistrationDoc = {
      ...input,
      id: docId,
      registrationId: buildRegistrationCode(event.category, input.regType),
      eventTitle: event.title || input.eventId,
      paymentStatus: "free",
      paymentAmount: fee,
      paymentCurrency: "INR",
      registrationStatus: "confirmed",
      registeredAt: now,
    };

    // ---- Free event ----
    if (fee === 0) {
      const registration: RegistrationDoc = {
        ...base,
        registrationStatus: isFull ? "waitlisted" : "confirmed",
        ...(isFull ? {} : { confirmedAt: now }),
      };

      const writes: Array<Record<string, unknown>> = [
        {
          update: { name: documentName(projectId, REGISTRATIONS, docId), fields: toFirestoreFields({ ...registration }) },
          currentDocument: { exists: false },
        },
      ];
      if (!isFull) {
        // Precondition on the event's updateTime makes the capacity check race-safe.
        writes.push(eventSeatIncrementWrite(projectId, input.eventId, eventDoc.updateTime));
      }

      try {
        await commitWrites(projectId, firestoreAccessToken, writes);
      } catch (err) {
        if (err instanceof ConcurrencyError && attempt < MAX_COMMIT_ATTEMPTS) continue;
        throw err;
      }

      await recordActivityLog(projectId, firestoreAccessToken, {
        actorEmail: registration.email,
        actorName: registration.fullName,
        actorRole: "member",
        actionType: "REGISTRATION_CREATED",
        targetModule: "Registration",
        targetEntityId: docId,
        details: `${registration.fullName} registered for "${registration.eventTitle}" (${registration.registrationId}, ${registration.registrationStatus}, free).`,
      });

      return { registration };
    }

    // ---- Paid event ----
    if (isFull) {
      throw new PaymentError("This event is full. Paid registrations are closed.", 409);
    }

    const keys = requireRazorpayKeys(razorpay);
    const order = await createRazorpayOrder(razorpay, {
      amountPaise: fee * 100,
      receipt: docId,
      notes: {
        registrationDocId: docId,
        registrationId: base.registrationId,
        eventId: input.eventId,
      },
    });

    const registration: RegistrationDoc = {
      ...base,
      paymentStatus: "pending",
      registrationStatus: "pending_payment",
      razorpayOrderId: order.id,
    };

    await commitWrites(projectId, firestoreAccessToken, [
      {
        update: { name: documentName(projectId, REGISTRATIONS, docId), fields: toFirestoreFields({ ...registration }) },
        currentDocument: { exists: false },
      },
    ]);

    return {
      registration,
      checkout: {
        keyId: keys.keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        name: "Data Science Club VIT Bhopal",
        description: registration.eventTitle,
        prefill: { name: registration.fullName, email: registration.email, contact: registration.phone },
      },
    };
  }

  throw new PaymentError("The event is receiving many registrations right now. Please try again.", 409);
}

// =========================================================================
// 2. Idempotent paid-registration confirmation (shared by verify + webhook)
// =========================================================================

export async function confirmPaidRegistration(params: {
  projectId: string;
  firestoreAccessToken: string;
  registrationDocId: string;
  payment: RazorpayPaymentEntity;
  source: "checkout_verify" | "webhook";
}): Promise<{ registration: RegistrationDoc; alreadyConfirmed: boolean }> {
  const { projectId, firestoreAccessToken, registrationDocId, payment, source } = params;

  for (let attempt = 1; attempt <= MAX_COMMIT_ATTEMPTS; attempt++) {
    const regDoc = await getDocument<RegistrationDoc>(projectId, firestoreAccessToken, REGISTRATIONS, registrationDocId);
    if (!regDoc) throw new PaymentError("Registration not found.", 404);
    const reg = regDoc.data;

    if (reg.paymentStatus === "paid") {
      return { registration: reg, alreadyConfirmed: true };
    }
    if (reg.registrationStatus !== "pending_payment") {
      throw new PaymentError(`Registration is "${reg.registrationStatus}" and cannot accept a payment.`, 409);
    }
    if (payment.order_id && reg.razorpayOrderId && payment.order_id !== reg.razorpayOrderId) {
      throw new PaymentError("Payment does not belong to this registration's order.", 400);
    }
    if (payment.amount !== reg.paymentAmount * 100 || (payment.currency || "").toUpperCase() !== "INR") {
      throw new PaymentError("Payment amount does not match the registration fee.", 400);
    }

    const now = new Date().toISOString();
    const updates: Record<string, unknown> = {
      paymentStatus: "paid",
      registrationStatus: "confirmed",
      razorpayPaymentId: payment.id,
      paymentMethod: payment.method || "unknown",
      paidAt: now,
      confirmedAt: now,
    };

    const eventDoc = await getDocument<EventDoc>(projectId, firestoreAccessToken, EVENTS, reg.eventId);

    const writes: Array<Record<string, unknown>> = [
      {
        update: { name: documentName(projectId, REGISTRATIONS, registrationDocId), fields: toFirestoreFields(updates) },
        updateMask: { fieldPaths: Object.keys(updates) },
        // Guarantees only one of (verify, webhook) wins; the loser re-reads and sees "paid".
        currentDocument: { updateTime: regDoc.updateTime },
      },
    ];
    if (eventDoc) {
      // The payer already paid, so we confirm even if the last seat was taken concurrently (logged below).
      writes.push(eventSeatIncrementWrite(projectId, reg.eventId));
    }

    try {
      await commitWrites(projectId, firestoreAccessToken, writes);
    } catch (err) {
      if (err instanceof ConcurrencyError && attempt < MAX_COMMIT_ATTEMPTS) continue;
      throw err;
    }

    const event = eventDoc?.data;
    const overbooked =
      event && typeof event.maxCapacity === "number" && (event.currentRegistrations ?? 0) >= event.maxCapacity;

    await recordActivityLog(projectId, firestoreAccessToken, {
      actorEmail: reg.email,
      actorName: reg.fullName,
      actorRole: "member",
      actionType: "REGISTRATION_PAID",
      targetModule: "Registration",
      targetEntityId: registrationDocId,
      details:
        `Razorpay payment ${payment.id} (₹${reg.paymentAmount}) confirmed registration ${reg.registrationId} for "${reg.eventTitle}" via ${source}.` +
        (overbooked ? " WARNING: event capacity was already reached — review for refund/overbooking." : ""),
    });

    return { registration: { ...reg, ...(updates as Partial<RegistrationDoc>) }, alreadyConfirmed: false };
  }

  throw new PaymentError("Could not confirm the registration due to concurrent updates. Please retry.", 409);
}

// =========================================================================
// 3. Checkout callback verification
// =========================================================================

export async function executePaymentVerification(params: {
  projectId: string;
  firestoreAccessToken: string;
  razorpay: RazorpayConfig;
  body: unknown;
}): Promise<{ registration: RegistrationDoc }> {
  const { projectId, firestoreAccessToken, razorpay } = params;
  const keys = requireRazorpayKeys(razorpay);

  const b = (params.body && typeof params.body === "object" ? params.body : {}) as Record<string, unknown>;
  const registrationDocId = String(b["registrationId"] || "");
  const orderId = String(b["razorpay_order_id"] || "");
  const paymentId = String(b["razorpay_payment_id"] || "");
  const signature = String(b["razorpay_signature"] || "");

  if (!REGISTRATION_DOC_ID_PATTERN.test(registrationDocId)) {
    throw new PaymentError("Invalid registrationId.", 400);
  }
  if (!orderId || !paymentId || !signature) {
    throw new PaymentError("razorpay_order_id, razorpay_payment_id and razorpay_signature are required.", 400);
  }

  const signatureValid = await verifyCheckoutSignature(orderId, paymentId, signature, keys.keySecret);
  if (!signatureValid) {
    throw new PaymentError("Payment signature verification failed.", 400);
  }

  const regDoc = await getDocument<RegistrationDoc>(projectId, firestoreAccessToken, REGISTRATIONS, registrationDocId);
  if (!regDoc) throw new PaymentError("Registration not found.", 404);
  if (regDoc.data.razorpayOrderId !== orderId) {
    throw new PaymentError("Order does not match this registration.", 400);
  }
  if (regDoc.data.paymentStatus === "paid") {
    return { registration: regDoc.data };
  }

  // Confirm with Razorpay that money actually moved, capturing it if the account uses manual capture.
  let payment = await fetchRazorpayPayment(razorpay, paymentId);
  if (payment.order_id !== orderId) {
    throw new PaymentError("Payment does not belong to this order.", 400);
  }
  if (payment.status === "authorized") {
    payment = await captureRazorpayPayment(razorpay, paymentId, payment.amount, payment.currency);
  }
  if (payment.status !== "captured") {
    throw new PaymentError(`Payment is not complete (status: ${payment.status}).`, 402);
  }

  const { registration } = await confirmPaidRegistration({
    projectId,
    firestoreAccessToken,
    registrationDocId,
    payment,
    source: "checkout_verify",
  });
  return { registration };
}

// =========================================================================
// 4. Webhook
// =========================================================================

export async function executeRazorpayWebhook(params: {
  projectId: string;
  firestoreAccessToken: () => Promise<string>;
  razorpay: RazorpayConfig;
  rawBody: string;
  signature: string;
}): Promise<{ received: true; handled: boolean; detail: string }> {
  const { projectId, razorpay, rawBody, signature } = params;

  if (!razorpay.webhookSecret) {
    throw new PaymentError("Webhook secret is not configured on the server.", 503);
  }
  if (!signature) {
    throw new PaymentError("Missing X-Razorpay-Signature header.", 400);
  }
  const valid = await verifyWebhookSignature(rawBody, signature, razorpay.webhookSecret);
  if (!valid) {
    throw new PaymentError("Invalid webhook signature.", 400);
  }

  let payload: {
    event?: string;
    payload?: { payment?: { entity?: RazorpayPaymentEntity } };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    throw new PaymentError("Webhook body is not valid JSON.", 400);
  }

  const eventType = payload.event || "";
  const payment = payload.payload?.payment?.entity;
  const handledTypes = ["payment.captured", "order.paid", "payment.failed"];

  if (!handledTypes.includes(eventType) || !payment || !payment.order_id) {
    return { received: true, handled: false, detail: `Ignored event "${eventType}".` };
  }

  const accessToken = await params.firestoreAccessToken();
  const matches = await queryDocumentsByEquality<RegistrationDoc>(projectId, accessToken, REGISTRATIONS, {
    razorpayOrderId: payment.order_id,
  });
  const match = matches[0];
  if (!match) {
    // Not an order created by this site (e.g. a payment link); acknowledge so Razorpay stops retrying.
    return { received: true, handled: false, detail: `No registration for order ${payment.order_id}.` };
  }
  const registrationDocId = match.data.id || match.name.split("/").pop()!;

  if (eventType === "payment.failed") {
    if (match.data.paymentStatus === "pending") {
      await commitWrites(projectId, accessToken, [
        {
          update: {
            name: documentName(projectId, REGISTRATIONS, registrationDocId),
            fields: toFirestoreFields({ paymentStatus: "failed" }),
          },
          updateMask: { fieldPaths: ["paymentStatus"] },
          currentDocument: { updateTime: match.updateTime },
        },
      ]).catch((err) => {
        // A concurrent success wins; a stale "failed" marker is not worth retrying.
        if (!(err instanceof ConcurrencyError)) throw err;
      });
    }
    return { received: true, handled: true, detail: `Marked payment ${payment.id} as failed.` };
  }

  if (payment.status !== "captured") {
    return { received: true, handled: false, detail: `Payment ${payment.id} status is "${payment.status}".` };
  }

  const result = await confirmPaidRegistration({
    projectId,
    firestoreAccessToken: accessToken,
    registrationDocId,
    payment,
    source: "webhook",
  });
  return {
    received: true,
    handled: true,
    detail: result.alreadyConfirmed ? "Registration already confirmed." : "Registration confirmed.",
  };
}

// =========================================================================
// 5. Status lookup
// =========================================================================

export async function getRegistrationStatus(params: {
  projectId: string;
  firestoreAccessToken: string;
  registrationDocId: string;
}): Promise<{ registration: RegistrationDoc }> {
  if (!REGISTRATION_DOC_ID_PATTERN.test(params.registrationDocId)) {
    throw new PaymentError("Invalid registration id.", 400);
  }
  const regDoc = await getDocument<RegistrationDoc>(
    params.projectId,
    params.firestoreAccessToken,
    REGISTRATIONS,
    params.registrationDocId
  );
  if (!regDoc) throw new PaymentError("Registration not found.", 404);
  return { registration: regDoc.data };
}
