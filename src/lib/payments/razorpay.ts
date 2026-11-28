/**
 * DSC VIT Bhopal — Event Registration & Razorpay Checkout Client
 *
 * The browser never decides the price or the payment outcome:
 * - Registration + Razorpay order creation happen in the Cloudflare Worker (POST /api/registrations).
 * - Checkout success is verified server-side (POST /api/payments/verify); the Razorpay webhook is the backup.
 * - Only the public Razorpay Key ID reaches the browser (returned by the Worker with the order).
 */

import { getWorkerApiBase } from "@/lib/firebase/events";
import type { RegistrationRecord, TeamMember, RegistrationType, ResidenceType } from "@/types/models";

const CHECKOUT_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

export interface RegistrationRequest {
  eventId: string;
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

export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

async function workerRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getWorkerApiBase()}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      import.meta.env.DEV
        ? "Registration API is not reachable. For local development, run `npx wrangler dev` and set VITE_WORKER_API_URL=http://localhost:8787."
        : `Registration service returned an unexpected response (HTTP ${res.status}).`
    );
  }

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}.`);
  }
  return data;
}

/** Creates a registration. Paid events also return Razorpay checkout details. */
export function submitRegistration(
  payload: RegistrationRequest
): Promise<{ registration: RegistrationRecord; checkout?: CheckoutDetails }> {
  return workerRequest("/api/registrations", { method: "POST", body: JSON.stringify(payload) });
}

/** Sends the Checkout callback to the Worker for signature verification and confirmation. */
export function verifyRegistrationPayment(
  registrationId: string,
  response: RazorpaySuccessResponse
): Promise<{ registration: RegistrationRecord }> {
  return workerRequest("/api/payments/verify", {
    method: "POST",
    body: JSON.stringify({ registrationId, ...response }),
  });
}

export function fetchRegistrationStatus(registrationId: string): Promise<{ registration: RegistrationRecord }> {
  return workerRequest(`/api/registrations/${encodeURIComponent(registrationId)}`, { method: "GET" });
}

/**
 * Polls registration status until it leaves "pending_payment" (e.g. webhook confirmed it)
 * or the attempts run out. Returns the last known record.
 */
export async function waitForRegistrationConfirmation(
  registrationId: string,
  attempts = 6,
  intervalMs = 2500
): Promise<RegistrationRecord | null> {
  let last: RegistrationRecord | null = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const { registration } = await fetchRegistrationStatus(registrationId);
      last = registration;
      if (registration.registrationStatus !== "pending_payment") return registration;
    } catch {
      // Network hiccup — keep polling.
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return last;
}

let checkoutScriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Checkout requires a browser."));
  if (window.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;

  checkoutScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      checkoutScriptPromise = null;
      reject(new Error("Could not load Razorpay Checkout. Check your connection or disable script blockers."));
    };
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

export type CheckoutOutcome =
  | { status: "success"; response: RazorpaySuccessResponse }
  | { status: "dismissed" }
  | { status: "failed"; reason: string };

/**
 * Opens Razorpay Checkout and resolves once the payer completes, closes, or fails the payment.
 */
export async function openRazorpayCheckout(checkout: CheckoutDetails): Promise<CheckoutOutcome> {
  await loadRazorpayCheckout();
  const RazorpayCtor = window.Razorpay;
  if (!RazorpayCtor) throw new Error("Razorpay Checkout failed to initialise.");

  return new Promise<CheckoutOutcome>((resolve) => {
    let settled = false;
    let lastFailure = "";
    const settle = (outcome: CheckoutOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    const rzp = new RazorpayCtor({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: checkout.prefill,
      theme: { color: "#0052cc" },
      handler: (response: RazorpaySuccessResponse) => settle({ status: "success", response }),
      modal: {
        // Payers may retry within the same Checkout after a failure; only report on close.
        ondismiss: () => settle(lastFailure ? { status: "failed", reason: lastFailure } : { status: "dismissed" }),
      },
    });

    rzp.on("payment.failed", (resp) => {
      lastFailure = resp?.error?.description || "Payment failed.";
    });

    rzp.open();
  });
}
