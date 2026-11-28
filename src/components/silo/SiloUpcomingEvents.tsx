import React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { CentralizedClubEvent } from "@/types/models";
import { getEventBadgeLabel } from "@/lib/shared/event-format";
import { DateBlock, StatusLabel } from "@/components/events/EventDisplay";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";

interface SiloUpcomingEventsProps {
  events: CentralizedClubEvent[];
  loading?: boolean;
  error?: string | null;
  onSelectEvent: (event: CentralizedClubEvent) => void;
}

export const SiloUpcomingEvents: React.FC<SiloUpcomingEventsProps> = ({
  events,
  loading = false,
  error = null,
  onSelectEvent,
}) => {
  // Show published events beyond the top 3 featured highlights to avoid duplicate cards on homepage
  const additionalEvents = events.slice(3, 11);

  return (
    <section
      id="upcoming-events"
      aria-labelledby="upcoming-title"
      className="w-full py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto scroll-mt-24 relative z-10"
    >
      <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-300">
        <div>
          <SectionLabel num="04">CURRICULAR SPRINTS &amp; LABS</SectionLabel>
          <h2
            id="upcoming-title"
            className="mt-4 font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-slate-900"
          >
            UPCOMING LAB SESSIONS
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-xl">
            Explore upcoming engineering labs, agentic AI workshops, and competitive tracks.
          </p>
        </div>

        <Link
          to="/events"
          className="group inline-flex items-center gap-2 min-h-11 text-xs font-mono font-bold text-wb-blue hover:text-slate-900 uppercase rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
        >
          <span>Full Calendar &amp; Archive</span>
          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </Reveal>

      <div className="mt-2" aria-busy={loading}>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 animate-pulse" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="py-6 border-b border-slate-200 flex gap-4">
                <div className="h-12 w-12 rounded bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-slate-100" />
                  <div className="h-5 w-3/4 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <p className="py-6 text-sm font-mono text-slate-600">
            Upcoming lab schedule is temporarily unavailable ({error}).
          </p>
        ) : events.length === 0 ? (
          <p className="py-8 text-sm text-slate-600">
            Additional workshops and lab sessions will populate automatically once published in the Club Management Panel.
          </p>
        ) : additionalEvents.length === 0 ? (
          <div className="py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                All {events.length} active session{events.length === 1 ? " is" : "s are"} featured above
              </h3>
              <p className="text-sm text-slate-600">
                Inspect any featured session above for timings &amp; registration, or view past club events in our archive.
              </p>
            </div>
            <Link
              to="/events"
              className="inline-flex items-center gap-2 min-h-11 rounded-full bg-wb-blue px-6 text-xs font-mono font-bold text-white uppercase hover:bg-slate-900 transition-colors duration-200 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
            >
              <span>Open Events Directory</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <Reveal as="ul" stagger className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
            {additionalEvents.map((evt) => (
              <RevealItem as="li" key={evt.id} className="border-b border-slate-200">
                <article
                  aria-labelledby={`up-${evt.id}`}
                  className="group relative py-6 grid grid-cols-[3.5rem_1fr_auto] items-start gap-4 hover:bg-blue-50/40 focus-within:bg-blue-50/40 transition-colors duration-200 rounded-lg sm:px-2"
                >
                  <DateBlock iso={evt.startDate} size="md" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-wb-blue font-bold">
                      {evt.category} · {evt.mode || "In-Person"}
                    </span>
                    <h3
                      id={`up-${evt.id}`}
                      className="mt-1 font-display text-lg font-bold tracking-tight text-slate-900 group-hover:text-wb-blue transition-colors leading-snug line-clamp-2"
                    >
                      {evt.title}
                    </h3>
                    <div className="mt-2">
                      <StatusLabel label={getEventBadgeLabel(evt)} archived={evt.status === "archived"} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    aria-label={`View details for ${evt.title}`}
                    className="mt-1 size-11 inline-flex items-center justify-center rounded-full border border-slate-300 text-slate-900 group-hover:border-wb-blue group-hover:text-wb-blue transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue after:absolute after:inset-0 after:content-['']"
                  >
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </button>
                </article>
              </RevealItem>
            ))}
          </Reveal>
        )}
      </div>
    </section>
  );
};
