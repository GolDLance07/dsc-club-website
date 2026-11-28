#!/usr/bin/env node
/**
 * DSC VIT Bhopal — Razorpay Payments & Registration Test Suite
 *
 * Runs fully offline: Firestore REST and the Razorpay API are replaced with an in-memory fake `fetch`.
 * Verifies:
 * 1. Checkout + webhook HMAC signature verification.
 * 2. Server-side input validation.
 * 3. Free and paid registration flows, idempotent confirmation (verify + webhook), amount checks.
 * 4. Worker routing (public endpoints, webhook signature rejection).
 * 5. Firestore rules deny client-created registrations.
 */

import { test, describe, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  verifyCheckoutSignature,
  verifyWebhookSignature,
  sanitizeRegistrationInput,
  executeRegistrationIntake,
  executePaymentVerification,
  executeRazorpayWebhook,
  PaymentError,
} from "../worker/payments.ts";
import { jsToFirestoreValue, firestoreDocToJs } from "../worker/firestore.ts";
import workerHandler from "../worker/index.ts";

const PROJECT = "test-project";
const KEY_ID = "rzp_test_dummykey";
const KEY_SECRET = "test_key_secret_value";
const WEBHOOK_SECRET = "test_webhook_secret_value";
const razorpay = { keyId: KEY_ID, keySecret: KEY_SECRET, webhookSecret: WEBHOOK_SECRET };

const hmac = (secret, msg) => crypto.createHmac("sha256", secret).update(msg).digest("hex");

// =========================================================================
// In-memory fake for Firestore REST + Razorpay API
// =========================================================================

const DOC_PREFIX = `projects/${PROJECT}/databases/(default)/documents/`;
let store;
let clock;
let orderSeq;
let razorpayPayments;
let commitCount;
const realFetch = globalThis.fetch;

function nextUpdateTime() {
  clock += 1;
  return new Date(1_700_000_000_000 + clock).toISOString();
}

function putDoc(relPath, data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) fields[k] = jsToFirestoreValue(v);
  store.set(DOC_PREFIX + relPath, { fields, updateTime: nextUpdateTime() });
}

function readDoc(relPath) {
  const d = store.get(DOC_PREFIX + relPath);
  return d ? firestoreDocToJs({ fields: d.fields }) : null;
}

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function fakeFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
  const method = (init.method || "GET").toUpperCase();
  const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;

  if (url === "https://oauth2.googleapis.com/token") {
    return json(200, { access_token: "fake-access-token", expires_in: 3600 });
  }

  // ---- Razorpay ----
  if (url.startsWith("https://api.razorpay.com/v1/")) {
    const auth = init.headers?.Authorization || "";
    if (auth !== `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString("base64")}`) {
      return json(401, { error: { description: "bad auth" } });
    }
    const p = url.slice("https://api.razorpay.com/v1".length);
    if (p === "/orders" && method === "POST") {
      orderSeq += 1;
      return json(200, { id: `order_TEST${orderSeq}`, amount: body.amount, currency: body.currency, receipt: body.receipt });
    }
    const payMatch = p.match(/^\/payments\/([^/]+)(\/capture)?$/);
    if (payMatch) {
      const pay = razorpayPayments.get(payMatch[1]);
      if (!pay) return json(404, { error: { description: "not found" } });
      if (payMatch[2]) pay.status = "captured";
      return json(200, pay);
    }
    return json(404, {});
  }

  // ---- Firestore ----
  const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  if (!url.startsWith(base)) throw new Error(`Unexpected fetch: ${url}`);
  const rest = url.slice(base.length);

  if (rest === ":commit" && method === "POST") {
    // Validate all preconditions first (atomicity).
    for (const w of body.writes) {
      const existing = store.get(w.update.name);
      const pre = w.currentDocument;
      if (pre?.exists === false && existing) return json(409, { error: { status: "ALREADY_EXISTS" } });
      if (pre?.exists === true && !existing) return json(404, { error: { status: "NOT_FOUND" } });
      if (pre?.updateTime && (!existing || existing.updateTime !== pre.updateTime)) {
        return json(400, { error: { status: "FAILED_PRECONDITION" } });
      }
    }
    for (const w of body.writes) {
      const existing = store.get(w.update.name);
      let fields = existing ? { ...existing.fields } : {};
      if (w.updateMask) {
        for (const fp of w.updateMask.fieldPaths) fields[fp] = w.update.fields[fp];
      } else {
        fields = { ...w.update.fields };
      }
      for (const t of w.updateTransforms || []) {
        const cur = fields[t.fieldPath] ? Number(fields[t.fieldPath].integerValue || 0) : 0;
        fields[t.fieldPath] = { integerValue: String(cur + Number(t.increment.integerValue)) };
      }
      store.set(w.update.name, { fields, updateTime: nextUpdateTime() });
    }
    commitCount += 1;
    return json(200, { writeResults: [] });
  }

  if (rest === ":runQuery" && method === "POST") {
    const q = body.structuredQuery;
    const col = q.from[0].collectionId;
    const filters = q.where.compositeFilter ? q.where.compositeFilter.filters : [q.where];
    const rows = [];
    for (const [name, doc] of store) {
      if (!name.startsWith(`${DOC_PREFIX}${col}/`)) continue;
      const ok = filters.every(({ fieldFilter: f }) => {
        const v = doc.fields[f.field.fieldPath];
        return v && JSON.stringify(v) === JSON.stringify(f.value);
      });
      if (ok) rows.push({ document: { name, fields: doc.fields, updateTime: doc.updateTime } });
    }
    return json(200, rows.length ? rows : [{ readTime: "now" }]);
  }

  const [docPath, query = ""] = rest.slice(1).split("?");
  if (method === "GET") {
    const d = store.get(DOC_PREFIX + decodeURIComponent(docPath));
    if (!d) return json(404, { error: { status: "NOT_FOUND" } });
    return json(200, { name: DOC_PREFIX + docPath, fields: d.fields, updateTime: d.updateTime });
  }
  if (method === "POST" && docPath === "activity_logs") {
    const id = new URLSearchParams(query).get("documentId");
    store.set(`${DOC_PREFIX}activity_logs/${id}`, { fields: body.fields, updateTime: nextUpdateTime() });
    return json(200, {});
  }
  throw new Error(`Unhandled Firestore fake call: ${method} ${url}`);
}

function seedEvent(id, overrides = {}) {
  putDoc(`events/${id}`, {
    title: "Test Event Title",
    category: "WORKSHOP",
    status: "published",
    maxCapacity: 2,
    currentRegistrations: 0,
    registrationDeadline: new Date(Date.now() + 86_400_000).toISOString(),
    isRegistrationOpen: true,
    registrationFee: 0,
    ...overrides,
  });
}

const validBody = (eventId, overrides = {}) => ({
  eventId,
  regType: "individual",
  fullName: "Asha Verma",
  regNumber: "24BAI10042",
  email: "Asha.Verma@vitbhopal.ac.in",
  phone: "9876543210",
  branch: "CSE with Data Science",
  yearSemester: "2nd Year",
  department: "SCSE",
  residenceType: "Hosteller",
  ...overrides,
});

const ctx = () => ({ projectId: PROJECT, firestoreAccessToken: "fake-access-token", razorpay });

beforeEach(() => {
  store = new Map();
  clock = 0;
  orderSeq = 0;
  commitCount = 0;
  razorpayPayments = new Map();
  globalThis.fetch = fakeFetch;
});

after(() => {
  globalThis.fetch = realFetch;
});

// =========================================================================
// 1. Signatures
// =========================================================================
describe("1. Razorpay signature verification", () => {
  test("Accepts a valid Checkout signature and rejects tampered values", async () => {
    const sig = hmac(KEY_SECRET, "order_ABC|pay_XYZ");
    assert.equal(await verifyCheckoutSignature("order_ABC", "pay_XYZ", sig, KEY_SECRET), true);
    assert.equal(await verifyCheckoutSignature("order_ABC", "pay_OTHER", sig, KEY_SECRET), false);
    assert.equal(await verifyCheckoutSignature("order_ABC", "pay_XYZ", sig, "wrong_secret"), false);
    assert.equal(await verifyCheckoutSignature("order_ABC", "pay_XYZ", "", KEY_SECRET), false);
  });

  test("Webhook signature is computed over the exact raw body", async () => {
    const raw = '{"event":"payment.captured"}';
    const sig = hmac(WEBHOOK_SECRET, raw);
    assert.equal(await verifyWebhookSignature(raw, sig, WEBHOOK_SECRET), true);
    assert.equal(await verifyWebhookSignature(raw + " ", sig, WEBHOOK_SECRET), false);
  });
});

// =========================================================================
// 2. Input validation
// =========================================================================
describe("2. Registration input validation", () => {
  test("Normalises valid input (email lowercased, reg number uppercased)", () => {
    const input = sanitizeRegistrationInput(validBody("evt-1", { regNumber: "24bai10042" }));
    assert.equal(input.email, "asha.verma@vitbhopal.ac.in");
    assert.equal(input.regNumber, "24BAI10042");
    assert.equal(input.teamSize, 1);
  });

  test("Rejects bad email, phone, and team roster mismatches", () => {
    assert.throws(() => sanitizeRegistrationInput(validBody("evt-1", { email: "nope" })), PaymentError);
    assert.throws(() => sanitizeRegistrationInput(validBody("evt-1", { phone: "123" })), PaymentError);
    assert.throws(
      () =>
        sanitizeRegistrationInput(
          validBody("evt-1", { regType: "team", teamName: "Matrix", teamSize: 3, teamMembers: [] })
        ),
      /exactly 2 teammate/
    );
  });

  test("Ignores client-supplied payment fields (price comes only from Firestore)", () => {
    const input = sanitizeRegistrationInput(
      validBody("evt-1", { paymentAmount: 1, paymentStatus: "paid", registrationStatus: "confirmed" })
    );
    assert.equal("paymentAmount" in input, false);
    assert.equal("paymentStatus" in input, false);
    assert.equal("registrationStatus" in input, false);
  });
});

// =========================================================================
// 3. Registration + payment flows
// =========================================================================
describe("3. Registration & payment flows", () => {
  test("Free event: confirmed immediately and seat counter incremented", async () => {
    seedEvent("free-evt");
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("free-evt") });
    assert.equal(checkout, undefined);
    assert.equal(registration.registrationStatus, "confirmed");
    assert.equal(registration.paymentStatus, "free");
    assert.equal(readDoc("events/free-evt").currentRegistrations, 1);
  });

  test("Free event at capacity: waitlisted without consuming a seat", async () => {
    seedEvent("full-free", { maxCapacity: 1, currentRegistrations: 1 });
    const { registration } = await executeRegistrationIntake({ ...ctx(), body: validBody("full-free") });
    assert.equal(registration.registrationStatus, "waitlisted");
    assert.equal(readDoc("events/full-free").currentRegistrations, 1);
  });

  test("Rejects duplicate registration for the same email", async () => {
    seedEvent("dup-evt", { maxCapacity: 10 });
    await executeRegistrationIntake({ ...ctx(), body: validBody("dup-evt") });
    await assert.rejects(
      executeRegistrationIntake({ ...ctx(), body: validBody("dup-evt") }),
      (err) => err instanceof PaymentError && err.statusCode === 409
    );
  });

  test("Rejects draft events and passed deadlines", async () => {
    seedEvent("draft-evt", { status: "draft" });
    seedEvent("late-evt", { registrationDeadline: new Date(Date.now() - 1000).toISOString() });
    await assert.rejects(executeRegistrationIntake({ ...ctx(), body: validBody("draft-evt") }), /published/);
    await assert.rejects(executeRegistrationIntake({ ...ctx(), body: validBody("late-evt") }), /deadline/);
  });

  test("Paid event: creates order with server-side price, then verify confirms exactly once", async () => {
    seedEvent("paid-evt", { registrationFee: 299, maxCapacity: 5 });
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("paid-evt") });

    assert.equal(registration.registrationStatus, "pending_payment");
    assert.equal(registration.paymentStatus, "pending");
    assert.equal(checkout.amount, 29900);
    assert.equal(checkout.keyId, KEY_ID);
    assert.equal(readDoc("events/paid-evt").currentRegistrations, 0, "no seat until payment is verified");

    razorpayPayments.set("pay_OK1", {
      id: "pay_OK1",
      order_id: checkout.orderId,
      amount: 29900,
      currency: "INR",
      status: "captured",
      method: "upi",
    });

    const verifyBody = {
      registrationId: registration.id,
      razorpay_order_id: checkout.orderId,
      razorpay_payment_id: "pay_OK1",
      razorpay_signature: hmac(KEY_SECRET, `${checkout.orderId}|pay_OK1`),
    };

    const res1 = await executePaymentVerification({ ...ctx(), body: verifyBody });
    assert.equal(res1.registration.registrationStatus, "confirmed");
    assert.equal(res1.registration.paymentStatus, "paid");
    assert.equal(readDoc("events/paid-evt").currentRegistrations, 1);

    // Repeat verify is idempotent
    await executePaymentVerification({ ...ctx(), body: verifyBody });
    assert.equal(readDoc("events/paid-evt").currentRegistrations, 1);

    // Webhook arriving afterwards is also idempotent
    const raw = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: razorpayPayments.get("pay_OK1") } },
    });
    const wh = await executeRazorpayWebhook({
      projectId: PROJECT,
      firestoreAccessToken: async () => "fake-access-token",
      razorpay,
      rawBody: raw,
      signature: hmac(WEBHOOK_SECRET, raw),
    });
    assert.equal(wh.detail, "Registration already confirmed.");
    assert.equal(readDoc("events/paid-evt").currentRegistrations, 1);
  });

  test("Paid event: forged signature is rejected and nothing is confirmed", async () => {
    seedEvent("paid-evt2", { registrationFee: 100, maxCapacity: 5 });
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("paid-evt2") });
    await assert.rejects(
      executePaymentVerification({
        ...ctx(),
        body: {
          registrationId: registration.id,
          razorpay_order_id: checkout.orderId,
          razorpay_payment_id: "pay_FAKE",
          razorpay_signature: "deadbeef",
        },
      }),
      /signature verification failed/
    );
    assert.equal(readDoc(`registrations/${registration.id}`).registrationStatus, "pending_payment");
  });

  test("Authorized (not captured) payments are captured server-side during verify", async () => {
    seedEvent("paid-auth", { registrationFee: 50, maxCapacity: 5 });
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("paid-auth") });
    razorpayPayments.set("pay_AUTH", {
      id: "pay_AUTH", order_id: checkout.orderId, amount: 5000, currency: "INR", status: "authorized", method: "card",
    });
    const res = await executePaymentVerification({
      ...ctx(),
      body: {
        registrationId: registration.id,
        razorpay_order_id: checkout.orderId,
        razorpay_payment_id: "pay_AUTH",
        razorpay_signature: hmac(KEY_SECRET, `${checkout.orderId}|pay_AUTH`),
      },
    });
    assert.equal(res.registration.paymentStatus, "paid");
    assert.equal(razorpayPayments.get("pay_AUTH").status, "captured");
  });

  test("Webhook alone confirms the registration when the browser never called verify", async () => {
    seedEvent("paid-wh", { registrationFee: 199, maxCapacity: 5 });
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("paid-wh") });
    const raw = JSON.stringify({
      event: "order.paid",
      payload: {
        payment: { entity: { id: "pay_WH", order_id: checkout.orderId, amount: 19900, currency: "INR", status: "captured", method: "upi" } },
      },
    });
    const wh = await executeRazorpayWebhook({
      projectId: PROJECT,
      firestoreAccessToken: async () => "fake-access-token",
      razorpay,
      rawBody: raw,
      signature: hmac(WEBHOOK_SECRET, raw),
    });
    assert.equal(wh.detail, "Registration confirmed.");
    const stored = readDoc(`registrations/${registration.id}`);
    assert.equal(stored.registrationStatus, "confirmed");
    assert.equal(stored.razorpayPaymentId, "pay_WH");
    assert.equal(readDoc("events/paid-wh").currentRegistrations, 1);
  });

  test("Webhook with mismatched amount does not confirm", async () => {
    seedEvent("paid-amt", { registrationFee: 500, maxCapacity: 5 });
    const { registration, checkout } = await executeRegistrationIntake({ ...ctx(), body: validBody("paid-amt") });
    const raw = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_LOW", order_id: checkout.orderId, amount: 100, currency: "INR", status: "captured" } } },
    });
    await assert.rejects(
      executeRazorpayWebhook({
        projectId: PROJECT,
        firestoreAccessToken: async () => "fake-access-token",
        razorpay,
        rawBody: raw,
        signature: hmac(WEBHOOK_SECRET, raw),
      }),
      /amount does not match/
    );
    assert.equal(readDoc(`registrations/${registration.id}`).registrationStatus, "pending_payment");
  });

  test("Paid event at capacity rejects new paid registrations", async () => {
    seedEvent("paid-full", { registrationFee: 100, maxCapacity: 1, currentRegistrations: 1 });
    await assert.rejects(
      executeRegistrationIntake({ ...ctx(), body: validBody("paid-full") }),
      (err) => err instanceof PaymentError && err.statusCode === 409
    );
    assert.equal(orderSeq, 0, "no Razorpay order created");
  });

  test("Paid event without Razorpay keys returns 503", async () => {
    seedEvent("paid-nokeys", { registrationFee: 100, maxCapacity: 5 });
    await assert.rejects(
      executeRegistrationIntake({ ...ctx(), razorpay: {}, body: validBody("paid-nokeys") }),
      (err) => err instanceof PaymentError && err.statusCode === 503
    );
  });
});

// =========================================================================
// 4. Worker routing
// =========================================================================
describe("4. Worker routing", () => {
  const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const env = {
    FIREBASE_PROJECT_ID: PROJECT,
    FIREBASE_CLIENT_EMAIL: "svc@test.iam.gserviceaccount.com",
    FIREBASE_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
    ALLOWED_ORIGIN: "https://dsc-vitb.vercel.app",
    RAZORPAY_KEY_ID: KEY_ID,
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
  };

  test("POST /api/registrations works without auth and returns 201 with CORS", async () => {
    seedEvent("route-free");
    const res = await workerHandler.fetch(
      new Request("https://w.test/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://dsc-vitb.vercel.app" },
        body: JSON.stringify(validBody("route-free")),
      }),
      env,
      {}
    );
    assert.equal(res.status, 201);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://dsc-vitb.vercel.app");
    const data = await res.json();
    assert.equal(data.registration.registrationStatus, "confirmed");

    const status = await workerHandler.fetch(
      new Request(`https://w.test/api/registrations/${data.registration.id}`),
      env,
      {}
    );
    assert.equal(status.status, 200);
  });

  test("Webhook with invalid signature returns 400 and does not touch Firestore", async () => {
    const res = await workerHandler.fetch(
      new Request("https://w.test/api/payments/webhook", {
        method: "POST",
        headers: { "X-Razorpay-Signature": "bad" },
        body: '{"event":"payment.captured"}',
      }),
      env,
      {}
    );
    assert.equal(res.status, 400);
    assert.equal(commitCount, 0);
  });

  test("Unknown registration id format is rejected with 400", async () => {
    const res = await workerHandler.fetch(new Request("https://w.test/api/registrations/not-an-id"), env, {});
    assert.equal(res.status, 400);
  });
});

// =========================================================================
// 5. Firestore rules
// =========================================================================
describe("5. Firestore rules", () => {
  test("Clients cannot create registrations directly (Worker only)", () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf-8");
    const block = rules.split("match /registrations/{regId}")[1].split("match /activity_logs/{logId}")[0];
    assert(block.includes("allow create: if false;"));
  });
});
