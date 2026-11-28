import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Navbar } from "@/components/sections/Navbar";
import { FooterSection } from "@/components/sections/FooterSection";
import { SiloEventModal } from "@/components/silo/SiloEventModal";
import {
  formatEventDate,
  getEventBadgeLabel,
} from "@/lib/shared/event-format";
import { usePublicEvents } from "@/hooks/usePublicEvents";
import type { CentralizedClubEvent } from "@/types/models";
import { DateBlock, StatusLabel } from "@/components/events/EventDisplay";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";
import { ScrollAway } from "@/components/site/scroll";
import {
  ArrowUpRight,
  Calendar,
  Clock,
  MapPin,
  Ticket,
  Users,
  AlertCircle,
  RefreshCw,
  Globe,
} from "lucide-react";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title: "Events — DSC Club VITB" },
      {
        name: "description",
        content:
          "Upcoming and archived events at DSC Club VITB: hackathons, PyTorch bootcamps, industry talks and datathons at VIT Bhopal.",
      },
      { property: "og:title", content: "Events — DSC Club VITB" },
      { property: "og:description", content: "Workshops, hackathons and tech talks by DSC VITB." },
    ],
  }),
  component: Events,
});

function Events() {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [selectedEvent, setSelectedEvent] = useState<CentralizedClubEvent | null>(null);
  const { publishedEvents, archivedEvents, loading, error, refetch } = usePublicEvents({
    includeArchived: true,
  });

  const displayList = tab === "upcoming" ? publishedEvents : archivedEvents;

  return (
    <div className="min-h-screen bg-transparent text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      <main className="relative pt-16 sm:pt-24 pb-20 px-4 sm:px-8 max-w-7xl mx-auto">
        {/* Page intro */}
        <header className="pb-8 sm:pb-10 border-b-2 border-slate-900">
          <SectionLabel num="03">CALENDAR &amp; SPRINTS</SectionLabel>

          <div className="mt-4 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <ScrollAway className="max-w-3xl">
              <h1 className="font-display text-[2.75rem] leading-[0.95] sm:text-7xl lg:text-8xl font-bold uppercase tracking-tighter text-slate-900">
                EVENTS &amp; HACKATHONS
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-xl leading-relaxed">
                From 36-hour hackathons to deep learning bootcamps — reserve seats or explore archived
                club sessions.
              </p>
            </ScrollAway>

            {/* Tab Selector Buttons */}
            <div
              role="group"
              aria-label="Event list"
              className="flex items-center gap-1 p-1 rounded-full border border-slate-300 bg-white self-start lg:self-auto"
            >
              <button
                type="button"
                aria-pressed={tab === "upcoming"}
                onClick={() => setTab("upcoming")}
                className={`px-4 sm:px-5 py-2 rounded-full text-xs font-mono uppercase tracking-wider transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  tab === "upcoming"
                    ? "bg-slate-900 text-white font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                UPCOMING ({publishedEvents.length})
              </button>
              <button
                type="button"
                aria-pressed={tab === "past"}
                onClick={() => setTab("past")}
                className={`px-4 sm:px-5 py-2 rounded-full text-xs font-mono uppercase tracking-wider transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  tab === "past"
                    ? "bg-slate-900 text-white font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ARCHIVE ({archivedEvents.length})
              </button>
            </div>
          </div>
        </header>

        {/* Content Area: Loading / Error / Empty / Events List */}
        <section aria-label={tab === "upcoming" ? "Upcoming events" : "Archived events"} aria-busy={loading} className="mb-16">
          {loading ? (
            <ul className="divide-y divide-slate-200 border-b border-slate-200" aria-hidden="true">
              {[0, 1, 2].map((skeletonIdx) => (
                <li
                  key={skeletonIdx}
                  className="py-8 grid grid-cols-[4.5rem_1fr] sm:grid-cols-[7rem_1fr_auto] gap-4 sm:gap-8 animate-pulse"
                >
                  <div className="h-16 rounded-lg bg-slate-100" />
                  <div className="space-y-3">
                    <div className="h-3 w-40 rounded bg-slate-100" />
                    <div className="h-8 w-3/4 rounded bg-slate-100" />
                    <div className="h-4 w-full max-w-lg rounded bg-slate-100" />
                  </div>
                  <div className="hidden sm:block h-7 w-36 rounded-full bg-slate-100" />
                </li>
              ))}
            </ul>
          ) : error ? (
            <div role="alert" className="mt-10 rounded-2xl border border-rose-200 bg-rose-50/90 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="size-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-bold text-rose-900">
                    Failed to fetch events directory
                  </h2>
                  <p className="text-xs font-mono text-rose-700 mt-1 wrap-break-word">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 text-xs font-mono font-bold uppercase cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : displayList.length === 0 ? (
            <div className="py-16 sm:py-20 text-center space-y-3 border-b border-slate-200">
              <Calendar className="size-10 text-wb-blue mx-auto opacity-80" aria-hidden="true" />
              <h2 className="text-xl sm:text-2xl font-black uppercase text-slate-900">
                {tab === "upcoming"
                  ? "No Upcoming Events Announced Yet"
                  : "No Archived Events Found"}
              </h2>
              <p className="text-xs sm:text-sm font-mono text-slate-600 max-w-md mx-auto">
                {tab === "upcoming"
                  ? "New workshops, talks, and hackathons will appear here immediately once published by the DSC Executive Board."
                  : "Completed club events moved to the archive will appear here for reference."}
              </p>
              {tab === "upcoming" && archivedEvents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTab("past")}
                  className="inline-flex items-center gap-2 rounded-full border border-blue-600 px-5 py-2 text-xs font-mono font-bold uppercase text-blue-700 hover:bg-wb-blue hover:text-white transition-colors mt-2 cursor-pointer"
                >
                  View {archivedEvents.length} Archived Event(s)
                </button>
              )}
            </div>
          ) : (
            <Reveal as="ol" stagger key={tab} className="divide-y divide-slate-200 border-b border-slate-200">
              {displayList.map((evt, idx) => {
                const badgeLabel = getEventBadgeLabel(evt);
                const isArchived = evt.status === "archived";
                const titleId = `event-row-${evt.id}`;
                return (
                  <RevealItem as="li" key={evt.id}>
                    <article
                      aria-labelledby={titleId}
                      className="group relative py-8 sm:py-10 grid grid-cols-[4.5rem_1fr] sm:grid-cols-[7rem_1fr] lg:grid-cols-[8rem_1fr_auto] gap-x-4 sm:gap-x-8 gap-y-4 transition-colors duration-200 hover:bg-blue-50/40 focus-within:bg-blue-50/40 sm:-mx-4 sm:px-4 rounded-xl"
                    >
                      {/* Date column */}
                      <div className="font-mono">
                        <span className="block text-[10px] text-slate-400 tracking-widest">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="mt-1">
                          <DateBlock iso={evt.startDate} />
                        </div>
                      </div>

                      {/* Main column */}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-slate-500">
                          <span className="text-wb-blue font-bold">{evt.category}</span>
                          <span aria-hidden="true">/</span>
                          <span>{evt.domainScope}</span>
                          <span aria-hidden="true">/</span>
                          <span className="inline-flex items-center gap-1">
                            <Globe className="size-3" aria-hidden="true" />
                            {evt.mode || "In-Person"}
                          </span>
                        </div>

                        <h2
                          id={titleId}
                          className="mt-2 font-display text-2xl sm:text-4xl font-bold uppercase tracking-tight leading-[1.05] text-slate-900 group-hover:text-wb-blue transition-colors wrap-break-word"
                        >
                          {evt.title}
                        </h2>

                        {evt.description && (
                          <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-2 max-w-2xl">
                            {evt.description}
                          </p>
                        )}

                        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[11px] sm:text-xs font-mono text-slate-700">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <dt className="sr-only">Time</dt>
                            <Clock className="size-3.5 text-wb-blue shrink-0" aria-hidden="true" />
                            <dd className="wrap-break-word">{evt.timeDisplay || "Time TBA"}</dd>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <dt className="sr-only">Venue</dt>
                            <MapPin className="size-3.5 text-wb-blue shrink-0" aria-hidden="true" />
                            <dd className="wrap-break-word">{evt.venue || "Venue TBA"}</dd>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <dt className="sr-only">Seats</dt>
                            <Users className="size-3.5 text-wb-blue shrink-0" aria-hidden="true" />
                            <dd>
                              {evt.currentRegistrations || 0} / {evt.maxCapacity} seats reserved
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {/* Status + action column */}
                      <div className="col-start-2 lg:col-start-3 flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-4">
                        <StatusLabel label={badgeLabel} archived={isArchived} />
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(evt)}
                          aria-label={`View details for ${evt.title} on ${formatEventDate(evt.startDate)}`}
                          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-slate-900 group-hover:text-wb-blue transition-colors cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 after:absolute after:inset-0 after:content-['']"
                        >
                          <span>View details</span>
                          <ArrowUpRight
                            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </article>
                  </RevealItem>
                );
              })}
            </Reveal>
          )}
        </section>

        {/* Quick Registration Callout */}
        <div className="rounded-3xl bg-slate-900 text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
              LOOKING TO SECURE YOUR ENTRY PASS?
            </h3>
            <p className="text-xs sm:text-sm font-mono text-slate-300 max-w-xl">
              Access individual and team RSVPs with cryptographic QR check-in passes on the official
              registration desk.
            </p>
          </div>

          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-full bg-wb-blue px-8 py-3.5 text-xs font-mono font-bold tracking-wider text-white uppercase hover:bg-blue-500 transition-colors duration-200 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
          >
            <Ticket className="size-4" aria-hidden="true" />
            <span>OPEN REGISTRATION DESK</span>
          </Link>
        </div>
      </main>

      <FooterSection />

      {/* Interactive Detail Modal */}
      <SiloEventModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
