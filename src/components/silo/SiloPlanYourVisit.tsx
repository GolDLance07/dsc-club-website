import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Reveal, SectionLabel } from "@/components/site/Editorial";
import {
  Car,
  Building2,
  Briefcase,
  Ticket,
  HelpCircle,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

interface VisitTab {
  id: number;
  label: string;
  icon: React.ReactNode;
  title: string;
  badgeRight: string;
  mainLocation: string;
  subLocation: string;
  additionalInfo: string;
}

const visitTabs: VisitTab[] = [
  {
    id: 1,
    label: "Directions & Parking",
    icon: <Car className="size-5" />,
    title: "Campus Venue & Transit",
    badgeRight: "Complimentary designated parking available for verified attendees.",
    mainLocation: "Located along the Bhopal-Indore National Highway in central India.",
    subLocation: "VIT Bhopal University, Kothri Kalan, Sehore, Madhya Pradesh — 466114",
    additionalInfo:
      "Dedicated university shuttle services run regularly connecting Bhopal Junction, Habibganj (Rani Kamlapati Station), and the campus main gate. Registered hackathon attendees receive arrival parking clearances via email.",
  },
  {
    id: 2,
    label: "Accommodations",
    icon: <Building2 className="size-5" />,
    title: "Hackathon Stay & Dorms",
    badgeRight: "University guest house & dormitory arrangements for outstation cohorts.",
    mainLocation: "On-campus hostel accommodations provided for multi-day hackathon teams.",
    subLocation:
      "Over 8 vetted partner hotels situated along the highway corridor within 20 minutes.",
    additionalInfo:
      "All hackathon teams traveling from outside Madhya Pradesh receive dormitory lodging accommodations, hot water facilities, and designated 24/7 rest lounges inside the Innovation Center.",
  },
  {
    id: 3,
    label: "Hardware & Labs",
    icon: <Briefcase className="size-5" />,
    title: "Workstation Policies & Kit",
    badgeRight: "High-speed 1Gbps fiber drops & surge-protected power strips provided.",
    mainLocation: "Bring your development laptops, hardware microcontrollers, and chargers.",
    subLocation:
      "Prohibited: Unauthorized high-voltage equipment, soldering stations, or open flames.",
    additionalInfo:
      "Dedicated GPU computing clusters, high-speed campus Wi-Fi credentials, and extension boards will be provisioned directly upon registration badge collection.",
  },
  {
    id: 4,
    label: "Schedule & Check-in",
    icon: <Ticket className="size-5" />,
    title: "Arrival Protocols & Passes",
    badgeRight: "Digital QR gate passes issued through DSC registration portal.",
    mainLocation: "Check-in at Innovation Center Reception Desk Alpha 45 minutes prior.",
    subLocation: "Valid government or university student identification cards required.",
    additionalInfo:
      "Digital wallet passes and QR tickets generated on the registration portal will be scanned at security gate 1 and the lab reception kiosk for contactless badge printing.",
  },
  {
    id: 5,
    label: "Code of Conduct",
    icon: <ShieldCheck className="size-5" />,
    title: "Community Guidelines",
    badgeRight: "Zero-tolerance policy for harassment, discrimination, or intellectual theft.",
    mainLocation: "Inclusive, peer-driven engineering environment for all participants.",
    subLocation: "Open collaboration, responsible disclosure, and academic honesty expected.",
    additionalInfo:
      "Every attendee, speaker, sponsor, and volunteer is required to agree with our community code of conduct. Organizers will enforce these rules throughout all sprints and workshops.",
  },
  {
    id: 6,
    label: "FAQ & Inquiries",
    icon: <HelpCircle className="size-5" />,
    title: "Frequently Asked Questions",
    badgeRight: "Official support desk monitored by DSC core operations team.",
    mainLocation: "Have questions about eligibility, prerequisites, or team formation?",
    subLocation: "Reach out via our direct contact dispatch form or community Discord.",
    additionalInfo:
      "Whether you are a solo builder looking for a hackathon squad, an outstation attendee inquiring about travel reimbursements, or a beginner curious about workshops, we are here to assist.",
  },
];

export const SiloPlanYourVisit: React.FC = () => {
  const [activeTab, setActiveTab] = useState<number>(1);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedTab = visitTabs.find((t) => t.id === activeTab) ?? visitTabs[0]!;

  // WAI-ARIA tabs pattern: arrow keys / Home / End move between tabs (automatic activation).
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = visitTabs.length - 1;
    const next =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? index === last ? 0 : index + 1
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
        ? index === 0 ? last : index - 1
        : e.key === "Home"
        ? 0
        : e.key === "End"
        ? last
        : null;
    if (next === null) return;
    e.preventDefault();
    setActiveTab(visitTabs[next]!.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="visit" aria-labelledby="visit-title" className="w-full py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto scroll-mt-24">
      <Reveal className="pb-8 border-b-2 border-slate-900">
        <SectionLabel num="05">LOGISTICS &amp; PROTOCOLS</SectionLabel>
        <h2
          id="visit-title"
          className="mt-4 font-display text-4xl sm:text-6xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]"
        >
          PLAN YOUR VISIT
        </h2>
        <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-xl leading-relaxed">
          Everything you need to know about joining hackathons, attending hardware labs, transit,
          and campus guidelines.
        </p>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Tab list */}
        <div role="tablist" aria-orientation="vertical" aria-label="Visit information" className="lg:col-span-5 divide-y divide-slate-200 border-b border-slate-200">
          {visitTabs.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`visit-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="visit-panel"
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
                className={`group relative w-full min-h-16 text-left py-4 pl-5 pr-3 flex items-center justify-between gap-4 cursor-pointer transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-wb-blue ${
                  isActive ? "bg-blue-50/60" : "hover:bg-slate-50"
                }`}
              >
                {/* Active indicator bar slides between tabs */}
                {isActive && (
                  <motion.span
                    layoutId="visit-tab-indicator"
                    aria-hidden="true"
                    className="absolute left-0 inset-y-0 w-1 bg-wb-blue"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-xs font-bold text-slate-400 w-6 shrink-0">0{tab.id}</span>
                  <span className={`shrink-0 ${isActive ? "text-wb-blue" : "text-slate-500"}`} aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span className={`text-base font-semibold ${isActive ? "text-wb-blue" : "text-slate-900"}`}>{tab.label}</span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className={`size-4 shrink-0 transition-transform duration-200 ${isActive ? "text-wb-blue translate-x-0.5" : "text-slate-300 group-hover:text-slate-500"}`}
                />
              </button>
            );
          })}
        </div>

        {/* Tab panel */}
        <div
          id="visit-panel"
          role="tabpanel"
          aria-labelledby={`visit-tab-${selectedTab.id}`}
          tabIndex={0}
          className="lg:col-span-7 lg:pt-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-4 rounded-sm"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedTab.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="space-y-6"
            >
              <span className="block font-mono text-xs font-bold text-wb-blue uppercase tracking-wider">
                PROTOCOL 0{selectedTab.id}
              </span>
              <h3 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
                {selectedTab.title}
              </h3>

              <p className="pl-4 border-l-2 border-wb-blue text-sm sm:text-base text-slate-900 font-medium">
                {selectedTab.badgeRight}
              </p>

              <div className="space-y-2">
                <h4 className="text-base sm:text-lg font-semibold text-slate-900">{selectedTab.mainLocation}</h4>
                <p className="text-sm text-slate-600 font-mono leading-relaxed">{selectedTab.subLocation}</p>
              </div>

              <p className="text-sm sm:text-base text-slate-700 leading-relaxed pt-4 border-t border-slate-200">
                {selectedTab.additionalInfo}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};
