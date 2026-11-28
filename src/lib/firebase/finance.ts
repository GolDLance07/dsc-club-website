/**
 * DSC VIT Bhopal — Finance & Treasury (Firestore `/finance_transactions`)
 *
 * - Transactions are the source of truth; sheet totals and the treasury summary are derived from them,
 *   so balances can never drift out of sync.
 * - Sheets = "General Club Treasury" + one per Firestore event (plus any sheet referenced by a transaction).
 * - Read: Super Admin & Faculty. Create/Delete: Super Admin. Updates are disabled (append-only ledger).
 * - Falls back to the local dataEngine store when Firebase is not configured (offline dev).
 */

import { collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { getEventsForAdmin } from "./events";
import { logActivity, type ActivityActor } from "./activity";
import { dataEngine } from "@/lib/data-engine";
import type { FinanceSheet, FinanceTransaction, RoleType } from "@/types/models";

export const GENERAL_TREASURY_SHEET_ID = "general_treasury";

/** Inline receipts are stored in the Firestore document (1 MiB limit), so cap their encoded size. */
export const MAX_INLINE_ATTACHMENT_CHARS = 900_000;

export interface FinanceSummary {
  totalTreasuryIncome: number;
  totalTreasuryExpense: number;
  overallClubReserves: number;
  sheetsCount: number;
  transactionsCount: number;
}

export async function getFinanceTransactions(sheetId?: string): Promise<FinanceTransaction[]> {
  if (!isFirebaseConfigured()) {
    return dataEngine.getFinanceTransactions(sheetId);
  }

  const db = getFirebaseFirestore();
  if (!db) return [];

  const snapshot = await getDocs(
    query(collection(db, FIRESTORE_COLLECTIONS.FINANCE_TRANSACTIONS), orderBy("createdAt", "desc"))
  );
  const all = snapshot.docs.map((d) => ({ ...(d.data() as FinanceTransaction), id: d.id }));
  return sheetId ? all.filter((t) => t.sheetId === sheetId || t.eventId === sheetId) : all;
}

function buildSheet(id: string, eventId: string, eventTitle: string, txns: FinanceTransaction[]): FinanceSheet {
  const own = txns.filter((t) => t.sheetId === id);
  const totalIncome = own.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpense = own.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);
  const lastUpdated = own.reduce((latest, t) => (t.createdAt > latest ? t.createdAt : latest), "");
  return {
    id,
    eventId,
    eventTitle,
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    lastUpdated: lastUpdated || new Date(0).toISOString(),
  };
}

/**
 * Derives finance sheets with live totals. Pass already-fetched transactions to avoid a second read.
 */
export async function getFinanceSheets(
  viewerRole: RoleType = "super_admin",
  txns?: FinanceTransaction[]
): Promise<FinanceSheet[]> {
  if (!isFirebaseConfigured()) {
    return dataEngine.getFinanceSheets();
  }

  const [transactions, events] = await Promise.all([
    txns ? Promise.resolve(txns) : getFinanceTransactions(),
    getEventsForAdmin(viewerRole, "None").catch(() => []),
  ]);

  const sheets: FinanceSheet[] = [
    buildSheet(GENERAL_TREASURY_SHEET_ID, GENERAL_TREASURY_SHEET_ID, "General Club Treasury", transactions),
  ];
  const seen = new Set<string>([GENERAL_TREASURY_SHEET_ID]);

  for (const evt of events) {
    const sheetId = `sheet-${evt.id}`;
    if (seen.has(sheetId)) continue;
    seen.add(sheetId);
    sheets.push(buildSheet(sheetId, evt.id, evt.title, transactions));
  }

  // Keep sheets for transactions whose event was deleted, so history is never hidden.
  for (const t of transactions) {
    if (seen.has(t.sheetId)) continue;
    seen.add(t.sheetId);
    sheets.push(buildSheet(t.sheetId, t.eventId, t.eventTitle, transactions));
  }

  return sheets;
}

export async function getFinanceSummary(viewerRole: RoleType = "super_admin"): Promise<FinanceSummary> {
  if (!isFirebaseConfigured()) {
    return dataEngine.getFinanceSummary();
  }
  const txns = await getFinanceTransactions();
  const sheets = await getFinanceSheets(viewerRole, txns);
  const totalTreasuryIncome = txns.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalTreasuryExpense = txns.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);
  return {
    totalTreasuryIncome,
    totalTreasuryExpense,
    overallClubReserves: totalTreasuryIncome - totalTreasuryExpense,
    sheetsCount: sheets.length,
    transactionsCount: txns.length,
  };
}

export async function addFinanceTransaction(
  data: Omit<FinanceTransaction, "id" | "createdAt">,
  actor: ActivityActor
): Promise<FinanceTransaction> {
  if (!isFirebaseConfigured()) {
    return dataEngine.addFinanceTransaction(data, actor.email);
  }

  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    throw new Error("Amount must be a positive number.");
  }
  if (data.billFileUrl && data.billFileUrl.length > MAX_INLINE_ATTACHMENT_CHARS) {
    throw new Error("Receipt file is too large to store (max ~650 KB). Upload a smaller image or a compressed PDF.");
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore instance unavailable.");

  const id = `txn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const record = Object.fromEntries(
    Object.entries({ ...data, id, createdAt: new Date().toISOString() }).filter(([, v]) => v !== undefined)
  ) as unknown as FinanceTransaction;

  await setDoc(doc(db, FIRESTORE_COLLECTIONS.FINANCE_TRANSACTIONS, id), record);

  await logActivity(
    actor,
    "ADD_FINANCE_TRANSACTION",
    "Finance",
    `Logged ${record.type.toUpperCase()} of ₹${record.amount} for "${record.eventTitle}" (${record.category}: ${record.description})`,
    id
  );

  return record;
}

export async function deleteFinanceTransaction(id: string, actor: ActivityActor): Promise<boolean> {
  if (!isFirebaseConfigured()) {
    return dataEngine.deleteFinanceTransaction(id, actor.email);
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore instance unavailable.");

  const ref = doc(db, FIRESTORE_COLLECTIONS.FINANCE_TRANSACTIONS, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return false;
  const target = snap.data() as FinanceTransaction;

  await deleteDoc(ref);
  await logActivity(
    actor,
    "DELETE_FINANCE_TRANSACTION",
    "Finance",
    `Deleted ${target.type} transaction #${id} of ₹${target.amount} for "${target.eventTitle}"`,
    id
  );
  return true;
}
