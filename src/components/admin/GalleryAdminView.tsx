import React, { useState, useEffect, useCallback } from "react";
import imageCompression from "browser-image-compression";
import {
  isSupabaseConfigured,
  fetchSupabaseGalleryItems,
  saveSupabaseGalleryItem,
  deleteSupabaseGalleryItem,
  fetchSupabaseAdminEvents,
} from "@/lib/supabase";
import type { CentralizedClubEvent, GalleryItemRecord, RoleType } from "@/types/models";
import { Camera, Plus, Trash2, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";

interface GalleryAdminViewProps {
  userRole: RoleType;
  leadDomain?: string;
}

export const GalleryAdminView: React.FC<GalleryAdminViewProps> = ({ userRole, leadDomain = "" }) => {
  const isSuperAdmin = userRole === "super_admin";
  const isPhotographyLead =
    userRole === "team_lead" && String(leadDomain).toLowerCase().includes("photography");
  const canManagePhotos = isSuperAdmin || isPhotographyLead;
  const supabaseEnabled = isSupabaseConfigured();

  const [items, setItems] = useState<GalleryItemRecord[]>([]);
  const [events, setEvents] = useState<CentralizedClubEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("HACKATHON");
  const [imageUrl, setImageUrl] = useState("");
  const [fileName, setFileName] = useState("");

  const loadData = useCallback(async () => {
    if (!supabaseEnabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [galList, evtList] = await Promise.all([
        fetchSupabaseGalleryItems(false),
        fetchSupabaseAdminEvents("super_admin", "None"),
      ]);
      setItems(galList);
      setEvents(evtList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load gallery items.");
    } finally {
      setLoading(false);
    }
  }, [supabaseEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.35,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
      });
      const reader = new FileReader();
      reader.onload = () => {
        setImageUrl(reader.result as string);
        setFileName(file.name);
      };
      reader.readAsDataURL(compressed);
    } catch {
      setErrorMsg("Failed to compress image. Please try another photo.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePhotos) return;
    setErrorMsg("");
    setSuccessMsg("");

    if (!title.trim() || !imageUrl.trim()) {
      setErrorMsg("Photo title/caption and image are required.");
      return;
    }

    setSubmitting(true);
    try {
      await saveSupabaseGalleryItem({
        title: title.trim(),
        category: category.trim() || "EVENT",
        imageUrl: imageUrl.trim(),
        displayOrder: items.length + 1,
        isActive: true,
      });
      setSuccessMsg(`Published "${title.trim()}" to the website Gallery!`);
      setTitle("");
      setImageUrl("");
      setFileName("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload photo.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: GalleryItemRecord) => {
    if (!canManagePhotos) return;
    if (!confirm(`Remove "${item.title}" from website Gallery?`)) return;
    try {
      await deleteSupabaseGalleryItem(item.id);
      setSuccessMsg(`Removed "${item.title}" from Gallery.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete photo.");
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="p-5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
        <Camera className="size-5 text-cyan-400 mt-0.5" />
        <div>
          <h3 className="text-sm font-bold text-white mb-1">
            Post-Event Photos &amp; Website Gallery
          </h3>
          <p className="text-xs text-slate-400">
            Upload event photos after an event concludes. All active photos here appear directly on the public{" "}
            <code className="text-cyan-300">/gallery</code> page.
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {canManagePhotos && (
        <form onSubmit={handleSave} className="p-6 rounded-2xl bg-slate-900/80 border border-white/10 space-y-4">
          <h4 className="text-xs font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-2">
            <Plus className="size-4" /> Upload Event Photo to Website
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Photo Caption / Event Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Zenith '26 Opening Keynote"
                required
                className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Category / Event Tag</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 text-white rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none"
              >
                <option value="HACKATHON">HACKATHON</option>
                <option value="WORKSHOP">WORKSHOP</option>
                <option value="TECH TALK">TECH TALK</option>
                <option value="BOOTCAMP">BOOTCAMP</option>
                <option value="TEAM">TEAM</option>
                {events.map((evt) => (
                  <option key={evt.id} value={evt.title.toUpperCase()}>
                    {evt.title.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Upload Photo *</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30 cursor-pointer"
              />
              {fileName && <p className="text-[10px] text-emerald-400 mt-1 font-mono">✓ {fileName}</p>}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {submitting && <RefreshCw className="size-3.5 animate-spin" />}
              <span>{submitting ? "Uploading..." : "Publish Photo to Website"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full p-8 text-center text-slate-400 text-xs font-mono">
            Loading gallery...
          </div>
        ) : items.length === 0 ? (
          <div className="col-span-full p-8 text-center text-slate-400 text-xs font-mono rounded-2xl border border-white/10 bg-slate-950/60">
            No custom event photos uploaded yet. Upload your first post-event photo above!
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-white/10 bg-slate-950/80 overflow-hidden flex flex-col justify-between"
            >
              <div className="bg-slate-50 border-b border-slate-100 flex items-center justify-center p-2">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full max-h-60 object-contain rounded-lg"
                />
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono text-cyan-400 block">{item.category}</span>
                  <h4 className="text-xs font-bold text-white truncate">{item.title}</h4>
                </div>
                {canManagePhotos && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer shrink-0"
                    title="Delete photo"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
