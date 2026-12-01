import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import imageCompression from "browser-image-compression";
import type { CentralizedClubEvent, EventStatus, EventTag, LeadDomain, RoleType } from "@/types/models";
import {
  getEventsForAdmin,
  createEventDraft,
  updateEventDraft,
  publishEvent,
  unpublishEvent,
  archiveEvent,
  deleteEvent,
  validatePublishEvent,
  isWorkerConfigured,
} from "@/lib/firebase/events";
import { isValidRegistrationFee, MAX_REGISTRATION_FEE_INR } from "@/lib/shared/event-validation";
import {
  isSupabaseConfigured,
  fetchSupabaseTeams,
  fetchSupabaseAdminEvents,
  createSupabaseEventDraft,
  updateSupabaseEventDraft,
  transitionSupabaseEventStatus,
  deleteSupabaseEvent,
} from "@/lib/supabase";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  Plus,
  Edit3,
  Globe,
  Archive,
  EyeOff,
  Trash2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import { ModalPortal } from "@/components/ui/modal-portal";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { formatEventDate } from "@/lib/shared/event-format";

interface EventsAdminViewProps {
  userRole: RoleType;
  leadDomain: LeadDomain;
  actorEmail: string;
  actorUid?: string;
  actorName?: string;
}

const CATEGORIES: string[] = [
  "Technical",
  "Non-Technical",
  "Tech + Non-Tech",
  "HACKATHON",
  "BOOTCAMP",
  "WORKSHOP",
  "TECH TALK",
  "MEETUP",
];

const DOMAINS: LeadDomain[] = [
  "Technical",
  "AI & Data Science",
  "Design & Media",
  "Content & Editorial",
  "Management & PR",
];

/**
 * Converts a stored ISO timestamp to a `datetime-local` value in the browser's local time.
 * (`iso.slice(0, 16)` yields UTC wall-clock time, which `new Date(value)` then re-reads as
 * local time — shifting the event by the UTC offset, e.g. -5:30 in IST, on every save.)
 */
function toLocalInputValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Parses a `datetime-local` value (local time) to ISO, or "" when empty/invalid. */
function localInputToIso(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "" : d.toISOString();
}

const INPUT_CLS =
  "w-full bg-slate-950 border border-white/20 text-white rounded-xl px-3.5 py-2.5 text-base sm:text-xs placeholder:text-slate-500 [color-scheme:dark] focus:border-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 disabled:opacity-60 disabled:cursor-not-allowed";
const LABEL_CLS = "text-[11px] font-mono text-slate-300 block mb-1";

export const EventsAdminView: React.FC<EventsAdminViewProps> = ({
  userRole,
  leadDomain,
  actorEmail,
  actorUid = "admin-uid",
  actorName = "Admin",
}) => {
  const [events, setEvents] = useState<CentralizedClubEvent[]>([]);
  const [domainOptions, setDomainOptions] = useState<LeadDomain[]>(DOMAINS);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [domainFilter, setDomainFilter] = useState<string>(
    userRole === "team_lead" && leadDomain !== "None" ? leadDomain : "All"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingEvent, setEditingEvent] = useState<CentralizedClubEvent | null>(null);
  const [actionError, setActionError] = useState<string>("");
  const [actionSuccess, setActionSuccess] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [operatingEventId, setOperatingEventId] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState<string>("");
  const [formSlug, setFormSlug] = useState<string>("");
  const [formCategory, setFormCategory] = useState<string>("WORKSHOP");
  const [formDomain, setFormDomain] = useState<LeadDomain>(
    userRole === "team_lead" && leadDomain !== "None" ? leadDomain : "Technical"
  );
  const [formVenue, setFormVenue] = useState<string>("");
  const [formMode, setFormMode] = useState<string>("In-Person");
  const [formSpeaker, setFormSpeaker] = useState<string>("");
  const [formTimeDisplay, setFormTimeDisplay] = useState<string>("");
  const [formStartDate, setFormStartDate] = useState<string>("");
  const [formEndDate, setFormEndDate] = useState<string>("");
  const [formDeadline, setFormDeadline] = useState<string>("");
  const [formMaxCapacity, setFormMaxCapacity] = useState<string>("100");
  // Kept as a string so the field can be cleared and retyped without coercing "" to 0.
  const [formRegistrationFee, setFormRegistrationFee] = useState<string>("0");
  const [formDescription, setFormDescription] = useState<string>("");
  const [formLongBio, setFormLongBio] = useState<string>("");
  const [formPosterUrl, setFormPosterUrl] = useState<string>("");

  const isSuperAdmin = userRole === "super_admin";
  const isFaculty = userRole === "faculty_coordinator";
  const isTeamLead = userRole === "team_lead";

  const dialogRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  // Pending auto-close after a successful save; cleared so it can't close a re-opened modal.
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const closeModal = () => {
    clearCloseTimer();
    setIsModalOpen(false);
  };

  useEffect(() => clearCloseTimer, []);

  useDialogBehavior(isModalOpen, dialogRef, {
    onClose: closeModal,
    initialFocusRef: isFaculty ? undefined : titleInputRef,
    closeDisabled: saving,
  });

  // Live publish-readiness check of the form values (informational; saving a draft is not blocked).
  const formReadiness = useMemo(() => {
    if (!isModalOpen) return null;
    return validatePublishEvent({
      title: formTitle,
      description: formDescription,
      longBio: formLongBio,
      venue: formVenue,
      timeDisplay: formTimeDisplay,
      domainScope: isTeamLead ? leadDomain : formDomain,
      startDate: localInputToIso(formStartDate),
      endDate: localInputToIso(formEndDate),
      registrationDeadline: localInputToIso(formDeadline),
      registrationFee: formRegistrationFee.trim() === "" ? 0 : Number(formRegistrationFee),
    });
  }, [
    isModalOpen,
    formTitle,
    formDescription,
    formLongBio,
    formVenue,
    formTimeDisplay,
    isTeamLead,
    leadDomain,
    formDomain,
    formStartDate,
    formEndDate,
    formDeadline,
    formRegistrationFee,
  ]);

  // Load events
  const fetchEvents = useCallback(async () => {
    try {
      const useSupabase = isSupabaseConfigured();
      const [data, teamList] = await Promise.all([
        useSupabase
          ? fetchSupabaseAdminEvents(userRole, leadDomain)
          : getEventsForAdmin(userRole, leadDomain),
        useSupabase ? fetchSupabaseTeams({ activeOnly: true }) : Promise.resolve([]),
      ]);
      // Copy: the offline fallback returns the same (mutated) array, which React would skip re-rendering.
      setEvents([...data]);
      if (teamList.length > 0) {
        const names = teamList.map((t) => t.name as LeadDomain);
        setDomainOptions(names);
        if (!isTeamLead && !names.includes(formDomain)) {
          const firstTeam = names[0];
          if (firstTeam) setFormDomain(firstTeam);
        }
      }
    } catch (err: unknown) {
      console.error("[DSC EventsAdminView] Error loading events:", err);
      const msg = err instanceof Error ? err.message : "Failed to load events.";
      setActionError(msg);
    } finally {
      setLoading(false);
    }
  }, [userRole, leadDomain]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    clearCloseTimer();
    setActionError("");
    setActionSuccess("");
    setEditingEvent(null);
    setFormTitle("");
    setFormSlug("");
    setFormCategory("WORKSHOP");
    setFormDomain(
      userRole === "team_lead" && leadDomain !== "None"
        ? leadDomain
        : domainOptions[0] || "Panel"
    );
    setFormVenue("");
    setFormMode("In-Person");
    setFormSpeaker("");
    setFormTimeDisplay("");

    const now = new Date();
    const future = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const deadline = new Date(future.getTime() - 24 * 60 * 60 * 1000);

    setFormStartDate(toLocalInputValue(future.toISOString()));
    setFormEndDate(toLocalInputValue(new Date(future.getTime() + 4 * 60 * 60 * 1000).toISOString()));
    setFormDeadline(toLocalInputValue(deadline.toISOString()));
    setFormMaxCapacity("150");
    setFormRegistrationFee("0");
    setFormDescription("");
    setFormLongBio("");
    setFormPosterUrl("");
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (event: CentralizedClubEvent) => {
    clearCloseTimer();
    setActionError("");
    setActionSuccess("");
    setEditingEvent(event);
    setFormTitle(event.title);
    setFormSlug(event.slug);
    setFormCategory(event.category);
    setFormDomain(event.domainScope);
    setFormVenue(event.venue);
    setFormMode(event.mode || "In-Person");
    setFormSpeaker(event.speaker || "");
    setFormTimeDisplay(event.timeDisplay);
    setFormStartDate(toLocalInputValue(event.startDate));
    setFormEndDate(toLocalInputValue(event.endDate));
    setFormDeadline(toLocalInputValue(event.registrationDeadline));
    setFormMaxCapacity(String(event.maxCapacity || 100));
    setFormRegistrationFee(String(event.registrationFee ?? 0));
    setFormDescription(event.description || "");
    setFormLongBio(event.longBio || "");
    setFormPosterUrl(event.posterUrl || "");
    setIsModalOpen(true);
  };

  // Auto-generate slug from title
  const handleTitleChange = (val: string) => {
    setFormTitle(val);
    if (!editingEvent) {
      setFormSlug(val.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"));
    }
  };

  // Save Event Draft
  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError("");
    setActionSuccess("");
    setSaving(true);

    if (!formTitle.trim()) {
      setActionError("Event title is required.");
      setSaving(false);
      return;
    }

    const registrationFee = formRegistrationFee.trim() === "" ? 0 : Number(formRegistrationFee);
    if (!isValidRegistrationFee(registrationFee)) {
      setActionError(`Registration fee must be a whole number of rupees between 0 and ${MAX_REGISTRATION_FEE_INR}.`);
      setSaving(false);
      return;
    }

    const startIso = localInputToIso(formStartDate);
    const endIso = localInputToIso(formEndDate);
    const deadlineIso = localInputToIso(formDeadline);
    if (!startIso || !endIso || !deadlineIso) {
      // new Date("").toISOString() throws a RangeError, which previously escaped and left "saving" stuck.
      setActionError("Start, end, and registration deadline must all be complete dates and times.");
      setSaving(false);
      return;
    }

    const payload = {
      title: formTitle.trim(),
      slug: formSlug.trim() || formTitle.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"),
      category: formCategory,
      domainScope: isTeamLead ? leadDomain : formDomain,
      venue: formVenue.trim(),
      mode: formMode,
      speaker: formSpeaker.trim(),
      timeDisplay: formTimeDisplay.trim(),
      startDate: startIso,
      endDate: endIso,
      registrationDeadline: deadlineIso,
      maxCapacity: Number(formMaxCapacity) || 100,
      registrationFee,
      description: formDescription.trim(),
      longBio: formLongBio.trim(),
      posterUrl: formPosterUrl || undefined,
      isRegistrationOpen: true,
    };

    try {
      const useSupabase = isSupabaseConfigured();
      if (editingEvent) {
        if (useSupabase) {
          await updateSupabaseEventDraft(editingEvent.id, payload);
        } else {
          await updateEventDraft(editingEvent.id, payload, userRole, leadDomain);
        }
        setActionSuccess(`Successfully updated draft for "${payload.title}".`);
      } else {
        if (useSupabase) {
          await createSupabaseEventDraft({
            ...payload,
            createdBy: { uid: actorUid, email: actorEmail, name: actorName },
          });
        } else {
          await createEventDraft(
            payload,
            { uid: actorUid, email: actorEmail, name: actorName },
            userRole,
            leadDomain
          );
        }
        setActionSuccess(`Successfully created draft for "${payload.title}".`);
      }

      await fetchEvents();
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setIsModalOpen(false);
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg || "Failed to save event draft.");
    } finally {
      setSaving(false);
    }
  };

  // Publish Event (Super Admin Only via Trusted Backend)
  const handlePublish = async (eventId: string, eventTitle: string) => {
    if (!isSuperAdmin) {
      setActionError("Only Super Admin can publish events.");
      return;
    }
    if (!confirm(`Are you sure you want to publish "${eventTitle}"? It will appear immediately on the public website.`)) {
      return;
    }

    setOperatingEventId(eventId);
    setActionError("");
    setActionSuccess("");

    try {
      if (isSupabaseConfigured()) {
        await transitionSupabaseEventStatus(eventId, "published");
        setActionSuccess(`Event "${eventTitle}" is now LIVE on the public website.`);
      } else {
        const res = await publishEvent(eventId, userRole);
        setActionSuccess(res.message || `Event "${eventTitle}" is now LIVE on the public website.`);
      }
      await fetchEvents();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg || "Failed to publish event.");
    } finally {
      setOperatingEventId(null);
    }
  };

  // Unpublish Event (Super Admin Only via Trusted Backend)
  const handleUnpublish = async (eventId: string, eventTitle: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(`Unpublish "${eventTitle}"? It will be hidden from the public website and reverted to draft status.`)) {
      return;
    }

    setOperatingEventId(eventId);
    setActionError("");
    setActionSuccess("");

    try {
      if (isSupabaseConfigured()) {
        await transitionSupabaseEventStatus(eventId, "draft");
        setActionSuccess(`"${eventTitle}" has been unpublished back to draft.`);
      } else {
        const res = await unpublishEvent(eventId, userRole);
        setActionSuccess(res.message || `"${eventTitle}" has been unpublished back to draft.`);
      }
      await fetchEvents();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg || "Failed to unpublish event.");
    } finally {
      setOperatingEventId(null);
    }
  };

  // Archive Event (Super Admin Only via Trusted Backend)
  const handleArchive = async (eventId: string, eventTitle: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(`Archive "${eventTitle}"? It will be moved to the completed event archive.`)) {
      return;
    }

    setOperatingEventId(eventId);
    setActionError("");
    setActionSuccess("");

    try {
      if (isSupabaseConfigured()) {
        await transitionSupabaseEventStatus(eventId, "archived");
        setActionSuccess(`"${eventTitle}" has been archived.`);
      } else {
        const res = await archiveEvent(eventId, userRole);
        setActionSuccess(res.message || `"${eventTitle}" has been archived.`);
      }
      await fetchEvents();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg || "Failed to archive event.");
    } finally {
      setOperatingEventId(null);
    }
  };

  // Delete Event (Super Admin Only)
  const handleDelete = async (eventId: string, eventTitle: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(`PERMANENT ACTION: Delete event "${eventTitle}"?`)) {
      return;
    }

    setOperatingEventId(eventId);
    setActionError("");
    setActionSuccess("");

    try {
      if (isSupabaseConfigured()) {
        await deleteSupabaseEvent(eventId);
      } else {
        await deleteEvent(eventId, userRole);
      }
      setActionSuccess(`Event "${eventTitle}" deleted.`);
      await fetchEvents();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionError(msg || "Failed to delete event.");
    } finally {
      setOperatingEventId(null);
    }
  };

  // Filtered Events List
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const matchesSearch =
        e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.venue.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "All" || e.status === statusFilter.toLowerCase();

      const matchesDomain =
        domainFilter === "All" || e.domainScope === domainFilter;

      return matchesSearch && matchesStatus && matchesDomain;
    });
  }, [events, searchQuery, statusFilter, domainFilter]);

  return (
    <div className="space-y-6 text-left">
      {/* Top Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <Calendar className="size-5 text-cyan-400" />
            Centralized Event Management
          </h3>
          <p className="text-xs text-slate-400">
            Create drafts, manage event metadata & capacities, and control publishing.
          </p>
        </div>

        {/* Create Button (Super Admin & Team Lead) */}
        {(isSuperAdmin || isTeamLead) && (
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs hover:brightness-110 transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/20 cursor-pointer self-start md:self-auto"
          >
            <Plus className="size-4" />
            <span>Create Event Draft</span>
          </button>
        )}
      </div>

      {!isSupabaseConfigured() && !isWorkerConfigured() && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-3">
          <ShieldAlert className="size-5 shrink-0 text-amber-400 mt-0.5" />
          <div className="space-y-1">
            <strong className="font-semibold block text-amber-200">
              Cloudflare Worker API Configuration Required (VITE_WORKER_API_URL)
            </strong>
            <p className="text-amber-300/90 leading-relaxed">
              The public Cloudflare Worker API URL is not configured. Event lifecycle operations (publish, unpublish, archive, delete) are disabled until <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-amber-200">VITE_WORKER_API_URL</code> is set in your deployment environment settings.
            </p>
          </div>
        </div>
      )}

      {actionSuccess && !isModalOpen && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && !isModalOpen && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="size-4 shrink-0 text-rose-400" />
          <span className="flex-1 wrap-break-word">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError("")}
            aria-label="Dismiss error"
            className="p-0.5 rounded text-rose-300/80 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search events by title, venue, category, or slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-white/10 text-white rounded-xl pl-9 pr-4 py-2 text-base sm:text-xs focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div role="group" aria-label="Filter by status" className="flex items-center gap-1 bg-slate-950 border border-white/10 rounded-xl p-1 overflow-x-auto">
            {["All", "Draft", "Published", "Archived"].map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg font-mono text-[11px] font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                  statusFilter === st
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Domain Filter (Super Admin & Faculty only) */}
          {(isSuperAdmin || isFaculty) && (
            <select
              aria-label="Filter by domain"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="bg-slate-950 border border-white/10 text-slate-300 rounded-xl px-3 py-2 text-xs focus:border-cyan-400 focus:outline-none font-mono"
            >
              <option value="All">All Teams / Domains</option>
              {domainOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={fetchEvents}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
            title="Refresh events list"
            aria-label="Refresh events list"
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Events Table / Card Grid */}
      {loading ? (
        <div className="flex min-h-[250px] items-center justify-center">
          <div className="flex items-center gap-3 text-cyan-400 font-mono text-xs">
            <RefreshCw className="size-4 animate-spin" />
            <span>Loading Events Directory...</span>
          </div>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-white/10 text-slate-400 text-xs">
          <Calendar className="size-8 mx-auto text-slate-500 mb-2" />
          <p className="font-semibold text-white mb-1">No events found matching your filter.</p>
          <p className="text-[11px]">
            {isTeamLead
              ? `You are scoped to "${leadDomain}". Click "Create Event Draft" to begin drafting.`
              : "Try adjusting your search criteria or create a new event draft."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.map((event) => {
            const validation = validatePublishEvent(event);
            const canEdit =
              isSuperAdmin || (isTeamLead && event.domainScope === leadDomain && event.status === "draft");
            const showBlockers = event.status === "draft" && !validation.valid && (isSuperAdmin || canEdit);

            return (
              <article
                key={event.id}
                aria-labelledby={`evt-title-${event.id}`}
                className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 hover:border-white/20 transition-all flex flex-col justify-between min-w-0"
              >
                <div>
                  {/* Event Metadata & Status Header */}
                  <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-950 text-[9px] font-mono text-cyan-300 border border-white/10">
                        {event.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-950 text-[9px] font-mono text-slate-300 border border-white/10">
                        {event.domainScope}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                        event.status === "published"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : event.status === "draft"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-slate-500/20 text-slate-300 border border-slate-500/40"
                      }`}
                    >
                      {event.status}
                    </span>
                  </div>

                  {/* Title & Timing */}
                  <h4 id={`evt-title-${event.id}`} className="text-sm font-bold text-white mb-1 line-clamp-2 wrap-break-word">
                    {event.title}
                  </h4>
                  <p className="text-xs text-slate-400 mb-3 line-clamp-2 leading-relaxed">
                    {event.description}
                  </p>

                  <div className="space-y-1.5 text-[11px] text-slate-300 mb-4">
                    <div className="flex items-center gap-1.5">
                      <Clock className="size-3 text-cyan-400 shrink-0" />
                      <span className="truncate">{event.timeDisplay || "Time TBA"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="size-3 text-cyan-400 shrink-0" />
                      <span className="truncate">{event.venue || "Venue TBA"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="size-3 text-cyan-400 shrink-0" />
                      <span>
                        Capacity: <strong>{event.currentRegistrations || 0}</strong> / {event.maxCapacity} attendees
                        {(event.registrationFee ?? 0) > 0 ? ` • ₹${event.registrationFee}` : " • Free"}
                      </span>
                    </div>
                  </div>

                  {showBlockers && (
                    <details className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/5 text-[11px] text-amber-200">
                      <summary className="cursor-pointer select-none px-3 py-2 font-mono font-semibold rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50">
                        Not ready to publish · {validation.errors.length} issue{validation.errors.length === 1 ? "" : "s"}
                      </summary>
                      <ul className="px-3 pb-2.5 space-y-1 list-disc list-inside text-amber-200/90">
                        {validation.errors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] font-mono text-slate-400">
                    {formatEventDate(event.startDate)}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Copy Unique Registration Link (Published Events) */}
                    {event.status === "published" && (
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/register/${event.slug || event.id}`;
                          navigator.clipboard.writeText(url);
                          setActionSuccess(`Copied registration link: ${url}`);
                          setTimeout(() => setActionSuccess(""), 3000);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        title="Copy shareable registration portal link"
                      >
                        <Globe className="size-3" />
                        <span>Copy Reg Link</span>
                      </button>
                    )}

                    {/* Edit Draft */}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(event)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <Edit3 className="size-3" />
                        <span>Edit</span>
                      </button>
                    )}

                    {/* Read-only view for Faculty */}
                    {isFaculty && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(event)}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        View Details
                      </button>
                    )}

                    {/* Publish (Super Admin Only via Trusted Backend) */}
                    {isSuperAdmin && event.status === "draft" && (
                      <button
                        type="button"
                        onClick={() => handlePublish(event.id, event.title)}
                        disabled={!validation.valid || operatingEventId === event.id}
                        title={
                          validation.valid
                            ? "Publish to live website"
                            : `Cannot Publish:\n- ${validation.errors.join("\n- ")}`
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {operatingEventId === event.id ? (
                          <>
                            <Loader2 className="size-3 animate-spin" />
                            <span>Publishing...</span>
                          </>
                        ) : (
                          <>
                            <Globe className="size-3" />
                            <span>Publish</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Unpublish (Super Admin Only via Trusted Backend) */}
                    {isSuperAdmin && event.status === "published" && (
                      <button
                        type="button"
                        onClick={() => handleUnpublish(event.id, event.title)}
                        disabled={operatingEventId === event.id}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        title="Unpublish event back to draft"
                      >
                        {operatingEventId === event.id ? (
                          <>
                            <Loader2 className="size-3 animate-spin" />
                            <span>Unpublishing...</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="size-3" />
                            <span>Unpublish</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Archive (Super Admin Only via Trusted Backend) */}
                    {isSuperAdmin && event.status === "published" && (
                      <button
                        type="button"
                        onClick={() => handleArchive(event.id, event.title)}
                        disabled={operatingEventId === event.id}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        title="Archive completed event"
                      >
                        {operatingEventId === event.id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Archive className="size-3" />
                        )}
                      </button>
                    )}

                    {/* Delete (Super Admin Only) */}
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(event.id, event.title)}
                        disabled={operatingEventId === event.id}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        title="Delete event record"
                        aria-label={`Delete ${event.title}`}
                      >
                        {operatingEventId === event.id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Trash2 className="size-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal Dialog */}
      {isModalOpen && (
        <ModalPortal>
        <div
          data-lenis-prevent
          className="fixed inset-0 z-[60] text-slate-100 font-sans bg-slate-950/80 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4 overscroll-contain"
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-modal-title"
            aria-describedby="event-modal-desc"
            tabIndex={-1}
            className="w-full max-w-3xl flex flex-col max-h-dvh sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl bg-slate-900 border-white/15 sm:border shadow-2xl relative text-left focus:outline-none"
          >
            {/* Modal Header (stays visible while the form scrolls) */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-8 sm:py-5">
              <div className="min-w-0">
                <h3 id="event-modal-title" className="text-base sm:text-lg font-display font-bold text-white flex items-start gap-2">
                  <Calendar className="size-4 text-cyan-400 shrink-0 mt-1" />
                  <span className="wrap-break-word">
                    {isFaculty
                      ? `Audit Event: ${editingEvent?.title}`
                      : editingEvent
                      ? `Edit Event: ${editingEvent.title}`
                      : "Create New Event Draft"}
                  </span>
                </h3>
                <p id="event-modal-desc" className="text-xs text-slate-400 mt-0.5">
                  {isFaculty
                    ? "Read-only inspection for institutional oversight."
                    : "Fill out the required event details and save as a draft."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
                className="shrink-0 p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDraft} className="flex flex-col flex-1 min-h-0 text-xs">
              {/* Scrollable body */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-8 sm:py-6 space-y-6">
                {actionError && (
                  <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="size-4 shrink-0 text-rose-400" />
                    <span className="wrap-break-word">{actionError}</span>
                  </div>
                )}

                {actionSuccess && (
                  <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                    <span>{actionSuccess}</span>
                  </div>
                )}

                {/* Basics */}
                <fieldset className="space-y-4">
                  <legend className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">01 · Basics</legend>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label htmlFor="evt-title" className={LABEL_CLS}>
                        Event Title *
                      </label>
                      <input
                        id="evt-title"
                        ref={titleInputRef}
                        type="text"
                        required
                        disabled={isFaculty}
                        placeholder="e.g. Zenith 2.0 Hackathon"
                        value={formTitle}
                        onChange={(e) => handleTitleChange(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-slug" className={LABEL_CLS}>
                        Slug (URL Key) *
                      </label>
                      <input
                        id="evt-slug"
                        type="text"
                        required
                        disabled={isFaculty || Boolean(editingEvent)}
                        placeholder="zenith-2-0"
                        value={formSlug}
                        onChange={(e) => setFormSlug(e.target.value)}
                        aria-describedby={editingEvent ? "evt-slug-hint" : undefined}
                        className={`${INPUT_CLS} font-mono`}
                      />
                      {editingEvent && !isFaculty && (
                        <span id="evt-slug-hint" className="text-[10px] text-slate-500 block mt-1">
                          Locked after creation.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label htmlFor="evt-category" className={LABEL_CLS}>
                        Category *
                      </label>
                      <select
                        id="evt-category"
                        disabled={isFaculty}
                        value={CATEGORIES.includes(formCategory) ? formCategory : "__custom__"}
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            setFormCategory("");
                          } else {
                            setFormCategory(e.target.value);
                          }
                        }}
                        className={`${INPUT_CLS} font-mono`}
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__custom__">Custom Category...</option>
                      </select>
                      {!CATEGORIES.includes(formCategory) && (
                        <input
                          type="text"
                          required
                          disabled={isFaculty}
                          placeholder="Type custom category..."
                          value={formCategory}
                          onChange={(e) => setFormCategory(e.target.value)}
                          className={`${INPUT_CLS} font-mono mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label htmlFor="evt-domain" className={LABEL_CLS}>
                        Domain Scope *
                      </label>
                      <select
                        id="evt-domain"
                        disabled={isFaculty || isTeamLead}
                        value={formDomain}
                        onChange={(e) => setFormDomain(e.target.value as LeadDomain)}
                        className={`${INPUT_CLS} font-mono`}
                      >
                        {domainOptions.map((dom) => (
                          <option key={dom} value={dom}>
                            {dom}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="evt-capacity" className={LABEL_CLS}>
                        Max Capacity Ceiling *
                      </label>
                      <input
                        id="evt-capacity"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        disabled={isFaculty}
                        value={formMaxCapacity}
                        onChange={(e) => setFormMaxCapacity(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-fee" className={LABEL_CLS}>
                        Registration Fee (₹)
                      </label>
                      <input
                        id="evt-fee"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_REGISTRATION_FEE_INR}
                        step={1}
                        disabled={isFaculty}
                        value={formRegistrationFee}
                        onChange={(e) => setFormRegistrationFee(e.target.value)}
                        aria-describedby="evt-fee-hint"
                        className={INPUT_CLS}
                      />
                      <span id="evt-fee-hint" className="text-[10px] text-slate-500 block mt-1">0 = free. Paid via Razorpay.</span>
                    </div>
                  </div>
                </fieldset>

                {/* Schedule */}
                <fieldset className="space-y-4">
                  <legend className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">02 · Schedule</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="evt-start" className={LABEL_CLS}>
                        Start Date & Time *
                      </label>
                      <input
                        id="evt-start"
                        type="datetime-local"
                        required
                        disabled={isFaculty}
                        value={formStartDate}
                        onChange={(e) => setFormStartDate(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-end" className={LABEL_CLS}>
                        End Date & Time *
                      </label>
                      <input
                        id="evt-end"
                        type="datetime-local"
                        required
                        disabled={isFaculty}
                        value={formEndDate}
                        onChange={(e) => setFormEndDate(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-deadline" className={LABEL_CLS}>
                        Registration Deadline *
                      </label>
                      <input
                        id="evt-deadline"
                        type="datetime-local"
                        required
                        disabled={isFaculty}
                        value={formDeadline}
                        onChange={(e) => setFormDeadline(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="evt-time-display" className={LABEL_CLS}>
                        Time Display Label *
                      </label>
                      <input
                        id="evt-time-display"
                        type="text"
                        required
                        disabled={isFaculty}
                        placeholder="e.g. 10:00 AM - 4:00 PM IST"
                        value={formTimeDisplay}
                        onChange={(e) => setFormTimeDisplay(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-mode" className={LABEL_CLS}>
                        Event Mode *
                      </label>
                      <select
                        id="evt-mode"
                        disabled={isFaculty}
                        value={formMode}
                        onChange={(e) => setFormMode(e.target.value)}
                        className={`${INPUT_CLS} font-mono`}
                      >
                        <option value="In-Person">In-Person</option>
                        <option value="Online">Online</option>
                        <option value="Hybrid">Hybrid</option>
                      </select>
                    </div>
                  </div>
                </fieldset>

                {/* Location & host */}
                <fieldset className="space-y-4">
                  <legend className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">03 · Location &amp; Host</legend>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="evt-venue" className={LABEL_CLS}>
                        Venue / Location *
                      </label>
                      <input
                        id="evt-venue"
                        type="text"
                        required
                        disabled={isFaculty}
                        placeholder="e.g. Lab Complex 3 // AB-1 High-Perf Lab"
                        value={formVenue}
                        onChange={(e) => setFormVenue(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>

                    <div>
                      <label htmlFor="evt-speaker" className={LABEL_CLS}>
                        Speaker / Host (Optional)
                      </label>
                      <input
                        id="evt-speaker"
                        type="text"
                        disabled={isFaculty}
                        placeholder="e.g. Dr. Arvind Rao / DSC Core Team"
                        value={formSpeaker}
                        onChange={(e) => setFormSpeaker(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                </fieldset>

                {/* Descriptions */}
                <fieldset className="space-y-4">
                  <legend className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500 mb-3">04 · Description</legend>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="evt-description" className={LABEL_CLS}>
                        Short Overview Summary (min 20 chars) *
                      </label>
                      <span
                        className={`text-[10px] font-mono ${formDescription.trim().length >= 20 ? "text-emerald-400" : "text-slate-500"}`}
                        aria-hidden="true"
                      >
                        {formDescription.trim().length}/20
                      </span>
                    </div>
                    <textarea
                      id="evt-description"
                      rows={3}
                      required
                      disabled={isFaculty}
                      placeholder="Brief 2-3 sentence overview displayed on event cards."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className={`${INPUT_CLS} resize-y min-h-[4.5rem]`}
                    />
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="evt-longbio" className={LABEL_CLS}>
                        Detailed Briefing & Schedule Bio (min 50 chars) *
                      </label>
                      <span
                        className={`text-[10px] font-mono ${formLongBio.trim().length >= 50 ? "text-emerald-400" : "text-slate-500"}`}
                        aria-hidden="true"
                      >
                        {formLongBio.trim().length}/50
                      </span>
                    </div>
                    <textarea
                      id="evt-longbio"
                      rows={5}
                      required
                      disabled={isFaculty}
                      placeholder="Comprehensive description displayed in the event details modal."
                      value={formLongBio}
                      onChange={(e) => setFormLongBio(e.target.value)}
                      className={`${INPUT_CLS} resize-y min-h-[7rem]`}
                    />
                  </div>

                  <div>
                    <label htmlFor="evt-poster" className={LABEL_CLS}>
                      Event Poster (Optional — shown on event details &amp; website)
                    </label>
                    <input
                      id="evt-poster"
                      type="file"
                      accept="image/*"
                      disabled={isFaculty}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const compressed = await imageCompression(file, {
                            maxSizeMB: 0.3,
                            maxWidthOrHeight: 1400,
                            useWebWorker: true,
                          });
                          const reader = new FileReader();
                          reader.onload = () => setFormPosterUrl(reader.result as string);
                          reader.readAsDataURL(compressed);
                        } catch {
                          setActionError("Could not process poster image.");
                        }
                      }}
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#0052cc] hover:file:bg-blue-100 cursor-pointer"
                    />
                    {formPosterUrl && (
                      <div className="mt-3 relative inline-block rounded-xl border border-slate-200 bg-slate-50 p-2">
                        <img
                          src={formPosterUrl}
                          alt="Event poster preview"
                          className="max-h-48 w-auto object-contain rounded-lg"
                        />
                        {!isFaculty && (
                          <button
                            type="button"
                            onClick={() => setFormPosterUrl("")}
                            className="mt-2 text-[11px] font-mono text-rose-600 hover:underline block cursor-pointer"
                          >
                            Remove poster
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </fieldset>

                {/* Publish readiness (informational) */}
                {formReadiness && (
                  <div
                    className={`rounded-2xl border p-4 text-[11px] ${
                      formReadiness.valid
                        ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200"
                        : "border-amber-500/25 bg-amber-500/5 text-amber-200"
                    }`}
                  >
                    <p className="font-mono font-semibold flex items-center gap-2">
                      {formReadiness.valid ? (
                        <CheckCircle2 className="size-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="size-3.5 shrink-0" />
                      )}
                      {formReadiness.valid
                        ? "Ready to publish once saved."
                        : `Draft can be saved — ${formReadiness.errors.length} item${formReadiness.errors.length === 1 ? "" : "s"} must be fixed before publishing:`}
                    </p>
                    {!formReadiness.valid && (
                      <ul className="mt-2 space-y-1 list-disc list-inside text-amber-200/90">
                        {formReadiness.errors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Modal Action Buttons (always reachable) */}
              <div className="shrink-0 px-5 py-4 sm:px-8 border-t border-white/10 bg-slate-900 sm:rounded-b-3xl flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
                >
                  {isFaculty ? "Close" : "Cancel"}
                </button>

                {!isFaculty && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs hover:brightness-110 transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/20 disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                  >
                    {saving && <RefreshCw className="size-3.5 animate-spin" />}
                    <span>{saving ? "Saving…" : editingEvent ? "Save Event Changes" : "Save as Draft"}</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
