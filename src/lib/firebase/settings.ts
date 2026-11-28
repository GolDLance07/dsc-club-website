/**
 * DSC VIT Bhopal — Global System Settings (Firestore `/system_settings/global`)
 *
 * Public read (announcement banner, hiring open/closed); writes are Super Admin only (firestore.rules).
 * Falls back to the local dataEngine store when Firebase is not configured (offline dev).
 */

import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { logActivity, type ActivityActor } from "./activity";
import { dataEngine } from "@/lib/data-engine";
import type { SystemSettings } from "@/types/models";

export const SYSTEM_SETTINGS_DOC_ID = "global";

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  isHiringOpen: false,
  hiringDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  announcementHeadline: "",
  showAnnouncement: false,
  defaultUpiId: "",
  defaultUpiPayeeName: "Data Science Club VIT Bhopal",
  contactEmail: "",
};

/** Event name dispatched after settings change so mounted views (e.g. the banner) can refresh. */
export const SETTINGS_CHANGED_EVENT = "dsc_settings_changed";

export async function getSystemSettings(): Promise<SystemSettings> {
  if (!isFirebaseConfigured()) {
    return dataEngine.getSystemSettings();
  }

  const db = getFirebaseFirestore();
  if (!db) return { ...DEFAULT_SYSTEM_SETTINGS };

  const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.SYSTEM_SETTINGS, SYSTEM_SETTINGS_DOC_ID));
  return { ...DEFAULT_SYSTEM_SETTINGS, ...(snap.exists() ? (snap.data() as Partial<SystemSettings>) : {}) };
}

export async function updateSystemSettings(
  updates: Partial<SystemSettings>,
  actor: ActivityActor
): Promise<SystemSettings> {
  if (!isFirebaseConfigured()) {
    const updated = await dataEngine.updateSystemSettings(updates, actor.email);
    window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
    return updated;
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore instance unavailable.");

  const clean = Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined));
  await setDoc(doc(db, FIRESTORE_COLLECTIONS.SYSTEM_SETTINGS, SYSTEM_SETTINGS_DOC_ID), clean, { merge: true });

  const updated = await getSystemSettings();
  await logActivity(
    actor,
    "UPDATE_SETTINGS",
    "Settings",
    `Updated platform settings (${Object.keys(clean).join(", ")}): Hiring ${updated.isHiringOpen ? "OPEN" : "CLOSED"}, Announcement ${updated.showAnnouncement ? "ON" : "OFF"}.`
  );

  window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
  return updated;
}
