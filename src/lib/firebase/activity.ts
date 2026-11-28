/**
 * DSC VIT Bhopal — Client-side audit logging into Firestore `/activity_logs`.
 *
 * Privileged lifecycle / RBAC / payment events are logged server-side by the Worker.
 * This helper records admin actions performed directly through the client SDK
 * (settings, finance, registration status edits). Rules allow authenticated creates only.
 */

import { collection, doc, setDoc } from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { getActivityLogsFromFirestore } from "./events";
import { dataEngine } from "@/lib/data-engine";
import type { ActivityLog, RoleType } from "@/types/models";

export interface ActivityActor {
  email: string;
  name?: string | undefined;
  role?: RoleType | undefined;
}

export async function logActivity(
  actor: ActivityActor,
  actionType: string,
  targetModule: ActivityLog["targetModule"],
  details: string,
  targetEntityId?: string
): Promise<void> {
  if (!isFirebaseConfigured()) {
    await dataEngine.logActivity(
      actor.email,
      actor.name || "Admin",
      actor.role || "super_admin",
      actionType,
      targetModule,
      details
    );
    return;
  }

  const db = getFirebaseFirestore();
  if (!db) return;

  const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const record: ActivityLog = {
    id,
    actorEmail: actor.email,
    actorName: actor.name || actor.email,
    actorRole: actor.role || "super_admin",
    actionType,
    targetModule,
    details,
    timestamp: new Date().toISOString(),
    ...(targetEntityId ? { targetEntityId } : {}),
  };

  try {
    await setDoc(doc(collection(db, FIRESTORE_COLLECTIONS.ACTIVITY_LOGS), id), record);
  } catch (err) {
    // Audit logging must never block the user's actual action.
    console.warn("[DSC Activity] Could not write activity log:", err);
  }
}

/** Latest audit records (Firestore when configured, local fallback otherwise). */
export async function getActivityLogs(maxLogs = 100): Promise<ActivityLog[]> {
  if (!isFirebaseConfigured()) {
    return (await dataEngine.getActivityLogs()).slice(0, maxLogs);
  }
  return getActivityLogsFromFirestore(maxLogs);
}
