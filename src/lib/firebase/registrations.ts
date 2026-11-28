/**
 * DSC VIT Bhopal — Event Registrations (Firestore, admin side)
 *
 * Registrations are created only by the Cloudflare Worker. Admin reads are allowed for
 * Super Admin & Faculty by firestore.rules; manual status edits are Super Admin only.
 */

import { collection, doc, getDocs, orderBy, query, updateDoc } from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import type { RegistrationRecord } from "@/types/models";

export async function getRegistrationsForAdmin(): Promise<RegistrationRecord[]> {
  const db = getFirebaseFirestore();
  if (!db) return [];

  const q = query(collection(db, FIRESTORE_COLLECTIONS.REGISTRATIONS), orderBy("registeredAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ ...(d.data() as RegistrationRecord), id: d.id }));
}

export async function updateRegistrationStatusAdmin(
  id: string,
  updates: Partial<Pick<RegistrationRecord, "registrationStatus" | "paymentStatus">>
): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore instance unavailable.");
  await updateDoc(doc(db, FIRESTORE_COLLECTIONS.REGISTRATIONS, id), updates);
}
