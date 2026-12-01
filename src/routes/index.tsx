import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Navbar } from "@/components/sections/Navbar";
import { SiloHero } from "@/components/silo/SiloHero";
import { SiloOurStory } from "@/components/silo/SiloOurStory";
import { SiloDomains } from "@/components/silo/SiloDomains";
import { SiloVectorPlayground } from "@/components/silo/SiloVectorPlayground";
import { SiloThisWeek } from "@/components/silo/SiloThisWeek";
import { SiloUpcomingEvents } from "@/components/silo/SiloUpcomingEvents";
import { SiloPlanYourVisit } from "@/components/silo/SiloPlanYourVisit";
import { SiloContact } from "@/components/silo/SiloContact";
import { FooterSection } from "@/components/sections/FooterSection";
import { SiloEventModal } from "@/components/silo/SiloEventModal";
import { usePublicEvents } from "@/hooks/usePublicEvents";
import type { CentralizedClubEvent } from "@/types/models";
import { ArrowRight } from "lucide-react";
import { Reveal, RevealItem, SectionLabel, Ticker } from "@/components/site/Editorial";

const TICKER_ITEMS = [
  "Machine Learning",
  "Data Engineering",
  "Interactive Dev",
  "Analytics Depth",
  "Hackathons",
  "Bootcamps",
  "Workshops",
  "Tech Talks",
  "Est. 2019",
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DSC Club VITB — Data Science Club of VIT Bhopal" },
      {
        name: "description",
        content:
          "Official Data Science Club of VIT Bhopal — workshops, hackathons, AI/ML projects, and a 1500+ strong builder community.",
      },
      { property: "og:title", content: "DSC Club VITB" },
      {
        property: "og:description",
        content: "Data Science Club of VIT Bhopal — Unlocking insights, driving innovation.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const [selectedEvent, setSelectedEvent] = useState<CentralizedClubEvent | null>(null);
  const { publishedEvents, loading, error, refetch } = usePublicEvents();

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* Redesigned White & Blue Navbar preserving original DSC logo */}
      <Navbar />

      <main className="relative">
        {/* 00 // Hero Section with Dynamic Scroll Scaling */}
        <SiloHero />

        {/* Restrained text strip (pausable; static under reduced motion) */}
        <Ticker items={TICKER_ITEMS} label="Club focus areas" />

        {/* 01 // About & Philosophy (Manifesto with intelligence & engineering pills) */}
        <SiloOurStory />

        {/* 02 // Sub-Domains Division (ML, Data Eng, Interactive Dev, Analytics) */}
        <SiloDomains />

        {/* 02B // Interactive Vector Space Playground */}
        <SiloVectorPlayground />

        {/* 03 // This Week Section (Featured Published Events) */}
        <SiloThisWeek
          events={publishedEvents}
          loading={loading}
          error={error}
          onRetry={refetch}
          onSelectEvent={(event) => setSelectedEvent(event)}
        />

        {/* 04 // Upcoming Events Grid */}
        <SiloUpcomingEvents
          events={publishedEvents}
          loading={loading}
          error={error}
          onSelectEvent={(event) => setSelectedEvent(event)}
        />

        {/* 05 // Plan Your Visit / Campus Logistics & Guidelines */}
        <SiloPlanYourVisit />

        {/* 06 // Community: Members dossier & Core team recruitment */}
        <section aria-labelledby="community-title" className="w-full py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto">
          <Reveal className="pb-8 border-b-2 border-slate-900">
            <SectionLabel num="06">COMMUNITY</SectionLabel>
            <h2
              id="community-title"
              className="mt-4 font-display text-4xl sm:text-6xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]"
            >
              Build with us
            </h2>
          </Reveal>

          <Reveal stagger className="grid grid-cols-1 md:grid-cols-2">
            {/* Members Dossier */}
            <RevealItem className="group py-10 md:pr-10 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between gap-10">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] font-semibold text-wb-blue">
                  CORE DOSSIER
                </span>
                <h3 className="mt-3 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900">
                  Meet the Team
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-4 max-w-md">
                  Discover the faculty mentors, presidents, domain leads, and machine learning
                  engineers orchestrating our campus hackathons and technical sprints.
                </p>
              </div>
              <Link
                to="/members"
                className="self-start inline-flex items-center gap-2 min-h-12 rounded-full border-2 border-slate-900 px-7 text-xs font-mono font-bold uppercase tracking-wider text-slate-900 hover:bg-slate-900 hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
              >
                <span>Explore Members</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </RevealItem>

            {/* Core Team Recruitment */}
            <RevealItem className="group py-10 md:pl-10 flex flex-col justify-between gap-10">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] font-semibold text-wb-blue">
                  APPLICATIONS ACTIVE
                </span>
                <h3 className="mt-3 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900">
                  Join Core Team
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-4 max-w-md">
                  Ready to shape AI/ML culture at VIT Bhopal? Submit your application for interview
                  rounds across technical development, research, design, and operations.
                </p>
              </div>
              <Link
                to="/join"
                className="self-start inline-flex items-center gap-2 min-h-12 rounded-full bg-wb-blue px-8 text-xs font-mono font-bold uppercase tracking-wider text-white hover:bg-slate-900 transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
              >
                <span>Apply Now</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </RevealItem>
          </Reveal>
        </section>

        {/* Contact Us Inquiry Section */}
        <SiloContact />
      </main>

      {/* Footer */}
      <FooterSection />

      {/* Interactive Event Detail Modal */}
      <SiloEventModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}

export default Index;
