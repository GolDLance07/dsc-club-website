/**
 * DSC VIT Bhopal — Firestore JSON Backup & (Partial) Restore (Super Admin)
 *
 * Export: snapshot of every collection the Super Admin can read.
 * Restore: only collections the client is allowed to write under firestore.rules —
 *   system settings (merged) and missing finance transactions (re-created by id).
 *   Events, registrations, roles and applications are protected by server-side rules / the Worker,
 *   so they are reported as skipped instead of silently overwritten.
 */

import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { getEventsForAdmin } from "./events";
import { getRegistrationsForAdmin } from "./registrations";
import { getRecruitmentApplications } from "./recruitment";
import { getPanelUserRoles } from "./roles";
import { getFinanceTransactions } from "./finance";
import { getActivityLogs, logActivity, type ActivityActor } from "./activity";
import { getSystemSettings, updateSystemSettings } from "./settings";
import { dataEngine } from "@/lib/data-engine";
import type { FinanceTransaction, SystemSettings } from "@/types/models";

export async function exportFullBackup(): Promise<string> {
  if (!isFirebaseConfigured()) {
    return dataEngine.exportFullDatabaseBackup();
  }

  const [systemSettings, userRoles, events, registrations, applications, financeTransactions, activityLogs] =
    await Promise.all([
      getSystemSettings(),
      getPanelUserRoles(),
      getEventsForAdmin("super_admin", "None"),
      getRegistrationsForAdmin(),
      getRecruitmentApplications("super_admin", "None"),
      getFinanceTransactions(),
      getActivityLogs(500),
    ]);

  return JSON.stringify(
    {
      version: "2.0.0-firestore",
      exportedAt: new Date().toISOString(),
      systemSettings,
      userRoles,
      events,
      registrations,
      applications,
      financeTransactions,
      activityLogs,
    },
    null,
    2
  );
}

export interface RestoreResult {
  settingsRestored: boolean;
  financeCreated: number;
  financeSkippedExisting: number;
  skippedCollections: string[];
}

export async function restoreFromBackup(jsonString: string, actor: ActivityActor): Promise<RestoreResult> {
  const data = JSON.parse(jsonString) as {
    exportedAt?: string;
    systemSettings?: Partial<SystemSettings>;
    financeTransactions?: FinanceTransaction[];
    [key: string]: unknown;
  };

  if (!data || typeof data !== "object" || !data.systemSettings) {
    throw new Error("Invalid backup format: missing systemSettings.");
  }

  if (!isFirebaseConfigured()) {
    const ok = await dataEngine.restoreDatabaseBackup(jsonString, actor.email);
    if (!ok) throw new Error("Invalid backup format.");
    return { settingsRestored: true, financeCreated: 0, financeSkippedExisting: 0, skippedCollections: [] };
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore instance unavailable.");

  const { lastBackupAt: _ignored, ...settings } = data.systemSettings;
  await updateSystemSettings(settings, actor);

  let financeCreated = 0;
  let financeSkippedExisting = 0;
  for (const txn of data.financeTransactions || []) {
    if (!txn?.id || !(Number(txn.amount) > 0) || (txn.type !== "income" && txn.type !== "expense")) continue;
    const ref = doc(db, FIRESTORE_COLLECTIONS.FINANCE_TRANSACTIONS, txn.id);
    if ((await getDoc(ref)).exists()) {
      financeSkippedExisting++;
      continue;
    }
    const { $id: _appwriteId, ...rest } = txn;
    await setDoc(
      ref,
      Object.fromEntries(Object.entries({ ...rest, amount: Number(txn.amount) }).filter(([, v]) => v !== undefined))
    );
    financeCreated++;
  }

  const skippedCollections = ["events", "registrations", "applications", "userRoles"].filter(
    (key) => Array.isArray(data[key]) && (data[key] as unknown[]).length > 0
  );

  await logActivity(
    actor,
    "DATABASE_RESTORED",
    "Settings",
    `Restored settings and ${financeCreated} finance transaction(s) from backup created at ${data.exportedAt || "unknown date"}.` +
      (skippedCollections.length ? ` Not restored (server-protected): ${skippedCollections.join(", ")}.` : "")
  );

  return { settingsRestored: true, financeCreated, financeSkippedExisting, skippedCollections };
}
