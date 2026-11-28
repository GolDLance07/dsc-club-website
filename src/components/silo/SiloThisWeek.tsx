import React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Calendar, MapPin, Clock, AlertCircle, RefreshCw, Users, Globe } from "lucide-react";
import type { CentralizedClubEvent } from "@/types/models";
import { formatEventDate, getEventBadgeLabel } from "@/lib/shared/event-format";
import { DateBlock, StatusLabel } from "@/components/events/EventDisplay";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";
import { ScaleIn } from "@/components/site/scroll";

interface SiloThisWeekProps {
  events: CentralizedClubEvent[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelectEvent: (event: CentralizedClubEvent) => void;
}

const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2";

export const SiloThisWeek: React.FC<SiloThisWeekProps> = ({
  events,
  loading = false,
  error = null,
  onRetry,
  onSelectEvent,
}) => {
  const featuredEvents = events.slice(0, 3);
  const [lead, ...rest] = featuredEvents;

  return (
    <section
      id="events"
      aria-labelledby="this-week-title"
      className="w-full py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto scroll-mt-24"
    >
      <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b-2 border-slate-900">
        <div>
          <SectionLabel num="03">FEATURED EVENTS</SectionLabel>
          <h2
            id="this-week-title"
            className="mt-4 font-display text-4xl sm:text-6xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]"
          >
            This week at DSC
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-xl leading-relaxed">
            Flagship bootcamps, hackathons, and technical deep-dives live from our club calendar.
          </p>
        </div>

        <Link
          to="/events"
          className={`group self-start lg:self-auto inline-flex items-center gap-2 min-h-11 rounded-full border-2 border-slate-900 px-6 text-xs font-mono font-bold tracking-wider text-slate-900 hover:bg-slate-900 hover:text-white transition-colors duration-200 uppercase cursor-pointer ${focusRing}`}
        >
          <span>VIEW ALL SPRINTS</span>
          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </Reveal>

      <div className="mt-10" aria-busy={loading}>
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse" aria-hidden="true">
            <div className="lg:col-span-7 h-96 rounded-3xl bg-slate-100" />
            <div className="lg:col-span-5 space-y-6">
              <div className="h-40 rounded-xl bg-slate-100" />
              <div className="h-40 rounded-xl bg-slate-100" />
            </div>
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="size-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-rose-900">Unable to load published events</h3>
                <p className="text-xs font-mono text-rose-700 mt-1 wrap-break-word">{error}</p>
              </div>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 min-h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-5 text-xs font-mono font-bold uppercase cursor-pointer"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        ) : !lead ? (
          <div className="py-14 text-center space-y-3 border-b border-slate-200">
            <Calendar className="size-8 text-wb-blue mx-auto" aria-hidden="true" />
            <h3 className="font-display text-xl font-bold text-slate-900">No upcoming events published yet</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              New workshops and hackathons will appear here as soon as they are approved and published.
              You can browse past club milestones in the archive.
            </p>
            <Link
              to="/events"
              className={`inline-flex items-center gap-2 min-h-11 rounded-full border-2 border-wb-blue px-6 text-xs font-mono font-bold text-wb-blue hover:bg-wb-blue hover:text-white transition-colors duration-200 uppercase mt-2 ${focusRing}`}
            >
              <span>Explore Events Archive</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Featured (lead) event */}
            <ScaleIn className="lg:col-span-7 origin-bottom">
            <Reveal as="article" aria-labelledby={`feat-${lead.id}`} className="group relative h-full rounded-3xl bg-slate-900 text-white p-6 sm:p-10 flex flex-col justify-between min-h-[24rem]">
              <div className="flex items-start justify-between gap-4">
                <DateBlock iso={lead.startDate} tone="light" />
                <StatusLabel label={getEventBadgeLabel(lead)} archived={lead.status === "archived"} tone="light" />
              </div>

              <div className="mt-10">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  <span className="text-blue-300 font-bold">{lead.category}</span>
                  <span aria-hidden="true">/</span>
                  <span>{lead.domainScope}</span>
                  <span aria-hidden="true">/</span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="size-3" aria-hidden="true" />
                    {lead.mode || "In-Person"}
                  </span>
                </div>
                <h3
                  id={`feat-${lead.id}`}
                  className="mt-3 font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight leading-[1.02] wrap-break-word"
                >
                  {lead.title}
                </h3>
                {lead.description && (
                  <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed line-clamp-3 max-w-xl">
                    {lead.description}
                  </p>
                )}

                <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs font-mono text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <dt className="sr-only">Time</dt>
                    <Clock className="size-3.5 text-blue-300" aria-hidden="true" />
                    <dd>{lead.timeDisplay || "Time TBA"}</dd>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <dt className="sr-only">Venue</dt>
                    <MapPin className="size-3.5 text-blue-300 shrink-0" aria-hidden="true" />
                    <dd className="wrap-break-word">{lead.venue || "Venue TBA"}</dd>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <dt className="sr-only">Seats</dt>
                    <Users className="size-3.5 text-blue-300" aria-hidden="true" />
                    <dd>
                      {lead.currentRegistrations || 0}/{lead.maxCapacity} Seats
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => onSelectEvent(lead)}
                  aria-label={`View details for ${lead.title} on ${formatEventDate(lead.startDate)}`}
                  className="mt-8 inline-flex items-center gap-2 min-h-12 rounded-full bg-white px-7 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-slate-900 group-hover:bg-wb-blue group-hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 after:absolute after:inset-0 after:rounded-3xl after:content-['']"
                >
                  <span>View details</span>
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </Reveal>
            </ScaleIn>

            {/* Next two events */}
            <Reveal as="ol" stagger className="lg:col-span-5 divide-y divide-slate-200 border-y border-slate-200 self-start w-full">
              {rest.length === 0 && (
                <li className="py-8 text-sm text-slate-600">
                  More sessions will be listed here as they are published.{" "}
                  <Link to="/events" className="font-semibold text-wb-blue underline underline-offset-2">
                    Browse all events
                  </Link>
                  .
                </li>
              )}
              {rest.map((evt) => (
                <RevealItem as="li" key={evt.id}>
                  <article
                    aria-labelledby={`tw-${evt.id}`}
                    className="group relative py-7 grid grid-cols-[4rem_1fr] gap-4 sm:gap-6 hover:bg-blue-50/40 focus-within:bg-blue-50/40 transition-colors duration-200 sm:px-3 rounded-lg"
                  >
                    <DateBlock iso={evt.startDate} size="md" />
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-wb-blue font-bold">{evt.category}</span>
                      <h3
                        id={`tw-${evt.id}`}
                        className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 group-hover:text-wb-blue transition-colors leading-snug wrap-break-word"
                      >
                        {evt.title}
                      </h3>
                      <p className="mt-2 text-xs font-mono text-slate-500 wrap-break-word">
                        {evt.timeDisplay || "Time TBA"} · {evt.venue || "Venue TBA"}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <StatusLabel label={getEventBadgeLabel(evt)} archived={evt.status === "archived"} />
                        <button
                          type="button"
                          onClick={() => onSelectEvent(evt)}
                          aria-label={`View details for ${evt.title}`}
                          className={`inline-flex items-center gap-1 text-xs font-mono font-bold uppercase text-slate-900 group-hover:text-wb-blue cursor-pointer rounded ${focusRing} after:absolute after:inset-0 after:content-['']`}
                        >
                          Details
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                </RevealItem>
              ))}
            </Reveal>
          </div>
        )}
      </div>
    </section>
  );
};
