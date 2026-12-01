import { getSupabaseClient } from "./client";
import type {
  ExpenseCategory,
  FinanceSheet,
  FinanceTransaction,
  IncomeCategory,
  PaymentMode,
} from "@/types/models";

interface SupabaseFinanceRow {
  id: string;
  event_id: string | null;
  event_title: string;
  tx_type: "inflow" | "expenditure";
  category: string;
  amount: number;
  description: string;
  party_name: string | null;
  tx_date: string;
  receipt_url: string | null;
  recorded_by_email: string;
  created_at: string;
}

interface ParsedMeta {
  paymentMode?: PaymentMode;
  transactionRef?: string;
  billFileName?: string;
}

function parseMeta(raw: string | null): ParsedMeta {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as ParsedMeta;
  } catch {
    return {};
  }
}

function mapFinanceRow(row: SupabaseFinanceRow): FinanceTransaction {
  const meta = parseMeta(row.party_name);
  const sheetId = row.event_id || "general_treasury";
  return {
    id: row.id,
    sheetId,
    eventId: sheetId,
    eventTitle: row.event_title || "General Club Fund",
    type: row.tx_type === "inflow" ? "income" : "expense",
    category: row.category as IncomeCategory | ExpenseCategory,
    amount: Number(row.amount),
    description: row.description,
    billFileName: meta.billFileName,
    billFileUrl: row.receipt_url ?? undefined,
    paymentMode: meta.paymentMode || "UPI",
    transactionRef: meta.transactionRef,
    transactionDate: row.tx_date,
    addedByEmail: row.recorded_by_email,
    createdAt: row.created_at,
  };
}

export async function fetchSupabaseFinanceTransactions(
  sheetId?: string
): Promise<FinanceTransaction[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  let q = supabase
    .from("finance_transactions")
    .select("*")
    .order("tx_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (sheetId === "general_treasury") {
    q = q.is("event_id", null);
  } else if (sheetId && sheetId !== "all") {
    q = q.eq("event_id", sheetId);
  }

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as SupabaseFinanceRow[]).map(mapFinanceRow);
}

/**
 * Automatically builds an event-wise Finance Sheet (hisab ledger) for every
 * event in `public.events` plus the General Club Treasury.
 */
export async function fetchSupabaseFinanceSheets(): Promise<FinanceSheet[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [eventsRes, txList] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, updated_at")
      .order("created_at", { ascending: false }),
    fetchSupabaseFinanceTransactions(),
  ]);

  if (eventsRes.error) throw new Error(eventsRes.error.message);

  const sheetMap = new Map<string, FinanceSheet>();

  sheetMap.set("general_treasury", {
    id: "general_treasury",
    eventId: "general_treasury",
    eventTitle: "General Club Treasury",
    totalIncome: 0,
    totalExpense: 0,
    netBalance: 0,
    lastUpdated: new Date().toISOString(),
  });

  for (const evt of eventsRes.data as Array<{ id: string; title: string; updated_at: string }>) {
    sheetMap.set(evt.id, {
      id: evt.id,
      eventId: evt.id,
      eventTitle: evt.title,
      totalIncome: 0,
      totalExpense: 0,
      netBalance: 0,
      lastUpdated: evt.updated_at || new Date().toISOString(),
    });
  }

  for (const tx of txList) {
    const key = tx.sheetId || "general_treasury";
    let sheet = sheetMap.get(key);
    if (!sheet) {
      sheet = {
        id: key,
        eventId: key,
        eventTitle: tx.eventTitle,
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        lastUpdated: tx.createdAt,
      };
      sheetMap.set(key, sheet);
    }
    if (tx.type === "income") {
      sheet.totalIncome += tx.amount;
    } else {
      sheet.totalExpense += tx.amount;
    }
    sheet.netBalance = sheet.totalIncome - sheet.totalExpense;
    if (tx.createdAt > sheet.lastUpdated) {
      sheet.lastUpdated = tx.createdAt;
    }
  }

  return Array.from(sheetMap.values());
}

export async function addSupabaseFinanceTransaction(
  input: Omit<FinanceTransaction, "id" | "createdAt">
): Promise<FinanceTransaction> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");

  const isGeneral = !input.eventId || input.eventId === "general_treasury";
  const meta: ParsedMeta = {
    paymentMode: input.paymentMode,
    ...(input.transactionRef ? { transactionRef: input.transactionRef } : {}),
    ...(input.billFileName ? { billFileName: input.billFileName } : {}),
  };

  const payload = {
    event_id: isGeneral ? null : input.eventId,
    event_title: input.eventTitle || "General Club Treasury",
    tx_type: input.type === "income" ? "inflow" : "expenditure",
    category: input.category,
    amount: input.amount,
    description: input.description.trim(),
    party_name: JSON.stringify(meta),
    tx_date: input.transactionDate.slice(0, 10),
    receipt_url: input.billFileUrl || null,
    recorded_by_email: input.addedByEmail,
  };

  const { data, error } = await supabase
    .from("finance_transactions")
    .insert(payload)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapFinanceRow(data as SupabaseFinanceRow);
}

export async function deleteSupabaseFinanceTransaction(txId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("finance_transactions").delete().eq("id", txId);
  if (error) throw new Error(error.message);
}
