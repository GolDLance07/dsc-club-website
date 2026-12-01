/**
 * DSC VIT Bhopal — Gallery Archive Firestore Service
 */

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { getFirebaseFirestore, FIRESTORE_COLLECTIONS } from "./firestore";
import { isFirebaseConfigured } from "./config";
import { logActivity, type ActivityActor } from "./activity";
import type { GalleryItemRecord } from "@/types/models";

const LOCAL_GALLERY_KEY = "dsc_gallery_items_v1";

function getLocalGallery(): GalleryItemRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_GALLERY_KEY);
    return raw ? (JSON.parse(raw) as GalleryItemRecord[]) : [];
  } catch {
    return [];
  }
}

export async function getGalleryItems(activeOnly = true): Promise<GalleryItemRecord[]> {
  let items: GalleryItemRecord[] = [];
  if (!isFirebaseConfigured()) {
    items = getLocalGallery();
  } else {
    const db = getFirebaseFirestore();
    if (!db) return [];
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.GALLERY_ITEMS),
      orderBy("displayOrder", "asc")
    );
    const snap = await getDocs(q);
    items = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as GalleryItemRecord);
  }
  return items.filter((i) => (activeOnly ? i.isActive !== false : true));
}

export async function saveGalleryItem(
  input: Omit<GalleryItemRecord, "id" | "createdAt"> & { id?: string },
  actor: ActivityActor
): Promise<GalleryItemRecord> {
  const id = input.id || `gal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: GalleryItemRecord = {
    id,
    title: input.title.trim(),
    category: input.category.trim().toUpperCase(),
    imageUrl: input.imageUrl.trim(),
    span: input.span || "col-span-1 md:col-span-1 md:row-span-1",
    displayOrder: Number(input.displayOrder) || 10,
    isActive: input.isActive !== false,
    createdAt: new Date().toISOString(),
  };

  if (!isFirebaseConfigured()) {
    const list = getLocalGallery();
    const idx = list.findIndex((i) => i.id === id);
    if (idx >= 0) list[idx] = record;
    else list.push(record);
    localStorage.setItem(LOCAL_GALLERY_KEY, JSON.stringify(list));
    return record;
  }

  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");
  await setDoc(doc(db, FIRESTORE_COLLECTIONS.GALLERY_ITEMS, id), record, { merge: true });
  await logActivity(actor, "SAVE_GALLERY_ITEM", "Gallery", `Saved gallery item "${record.title}".`, id);
  return record;
}

export async function deleteGalleryItem(id: string, actor: ActivityActor): Promise<void> {
  if (!isFirebaseConfigured()) {
    localStorage.setItem(
      LOCAL_GALLERY_KEY,
      JSON.stringify(getLocalGallery().filter((i) => i.id !== id))
    );
    return;
  }
  const db = getFirebaseFirestore();
  if (!db) throw new Error("Firestore not initialized.");
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.GALLERY_ITEMS, id));
  await logActivity(actor, "DELETE_GALLERY_ITEM", "Gallery", `Deleted gallery item ${id}.`, id);
}
