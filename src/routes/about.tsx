import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/sections/Navbar";
import { FooterSection } from "@/components/sections/FooterSection";
import { Code2, Trophy, Mic, BookOpen, ArrowRight, ShieldCheck, Layers } from "lucide-react";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";
import { ScrollAway } from "@/components/site/scroll";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — DSC Club VITB" },
      {
        name: "description",
        content:
          "Mission, vision and focus areas of DSC Club VITB: AI/ML, data engineering, analytics and competitive programming at VIT Bhopal.",
      },
      { property: "og:title", content: "About — DSC Club VITB" },
      {
        property: "og:description",
        content: "What the Data Science Club of VIT Bhopal builds, teaches and ships.",
      },
    ],
  }),
  component: About,
});

const activities = [
  {
    num: "01",
    title: "Skills Workshops",
    icon: BookOpen,
    desc: "Weekly hands-on laboratory sessions ranging from exploratory data analysis and statistical inference in Pandas to fine-tuning multimodal vision-language models.",
    tag: "CURRICULUM",
  },
  {
    num: "02",
    title: "Industry Sprints",
    icon: Mic,
    desc: "Direct masterclasses and telemetry breakdowns with production ML platform engineers, distributed cloud architects, and research scientists.",
    tag: "TELEMETRY",
  },
  {
    num: "03",
    title: "Competitive Datathons",
    icon: Trophy,
    desc: "36-hour hackathon sprints, Kaggle benchmark challenges, and university-wide algorithmic tournaments with cash bounties and compute grants.",
    tag: "HACKATHONS",
  },
  {
    num: "04",
    title: "Open Source Lab",
    icon: Code2,
    desc: "Building production developer tooling, open campus platforms, low-latency APIs, and mentoring students into Google Summer of Code and major open repositories.",
    tag: "SOFTWARE",
  },
];

const purpose = [
  {
    num: "01",
    label: "OUR MISSION",
    title: "Cultivating ML Competency",
    icon: ShieldCheck,
    body: "Make computational engineering accessible to every developer at VIT Bhopal. We pair structured algorithmic fundamentals with project-driven telemetry, creating a platform where builders gather to design the future of technology.",
    foot: "Production-grade telemetry & code reviews",
  },
  {
    num: "02",
    label: "OUR VISION",
    title: "Central India Technology Hub",
    icon: Layers,
    body: "To serve as central India's premier student hub for ML research, software architecture, and distributed data pipelines. We aim to establish a self-sustaining system of developer contributions that scale far beyond campus boundaries.",
    foot: "1,500+ builders shaping campus tech culture",
  },
];

const technologies = [
  "Python",
  "PyTorch",
  "TensorFlow",
  "CUDA",
  "HuggingFace",
  "Docker",
  "Apache Spark",
  "Kafka",
  "PostgreSQL",
  "FastAPI",
  "React",
  "TypeScript",
  "Tailwind CSS",
  "Scikit-Learn",
];

const sectionHeading =
  "mt-4 font-display text-4xl sm:text-6xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]";

function About() {
  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      <main className="relative pt-16 sm:pt-24 pb-20 px-4 sm:px-8 max-w-7xl mx-auto">
        {/* Opening statement */}
        <Reveal as="header" className="pb-10 sm:pb-14 border-b-2 border-slate-900">
          <SectionLabel num="01">PHILOSOPHY &amp; CAPABILITY</SectionLabel>
          <ScrollAway>
          <h1 className="mt-4 font-display font-bold uppercase tracking-tighter text-slate-900 leading-[0.9] text-[13vw] sm:text-8xl lg:text-[9rem]">
            ABOUT DSC <span className="text-wb-blue">VIT BHOPAL</span>
          </h1>
          </ScrollAway>
          <p className="mt-6 text-lg sm:text-2xl text-slate-700 leading-snug max-w-3xl">
            The student engineering collective bridging textbook mathematics and production-grade
            computational software at VIT Bhopal University.
          </p>
        </Reveal>

        {/* Manifesto */}
        <Reveal as="section" aria-label="Manifesto" className="py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <p className="lg:col-span-9 font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            DSC VIT Bhopal combines{" "}
            <span className="text-wb-blue underline decoration-2 underline-offset-[0.18em]">intelligence</span> and{" "}
            <span className="text-wb-blue underline decoration-2 underline-offset-[0.18em]">engineering</span> in a true
            technological experiment.
          </p>
          <p className="lg:col-span-3 lg:pt-3 text-sm text-slate-600 leading-relaxed lg:border-l lg:border-slate-200 lg:pl-6">
            We operate like a modern technology startup — pairing algorithmic research with
            low-latency infrastructure and high-throughput deployment.
          </p>
        </Reveal>

        {/* 02 Purpose: mission & vision */}
        <section aria-labelledby="purpose-title" className="pb-20 sm:pb-28">
          <Reveal className="pb-8 border-b-2 border-slate-900">
            <SectionLabel num="02">PURPOSE</SectionLabel>
            <h2 id="purpose-title" className={sectionHeading}>
              Mission &amp; Vision
            </h2>
          </Reveal>
          <Reveal stagger className="grid grid-cols-1 md:grid-cols-2">
            {purpose.map((p, i) => {
              const Icon = p.icon;
              return (
                <RevealItem
                  as="article"
                  key={p.label}
                  className={`py-10 flex flex-col justify-between gap-8 ${
                    i === 0 ? "md:pr-10 border-b md:border-b-0 md:border-r border-slate-200" : "md:pl-10"
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-mono text-xs font-bold text-wb-blue uppercase tracking-widest">{p.label}</span>
                      <span className="font-mono text-4xl font-bold text-slate-200" aria-hidden="true">
                        {p.num}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                      {p.title}
                    </h3>
                    <p className="mt-4 text-base text-slate-600 leading-relaxed">{p.body}</p>
                  </div>
                  <p className="pt-4 border-t border-slate-200 flex items-center gap-2 text-xs font-mono text-slate-600">
                    <Icon className="size-4 text-wb-blue" aria-hidden="true" />
                    {p.foot}
                  </p>
                </RevealItem>
              );
            })}
          </Reveal>
        </section>

        {/* 03 Activities */}
        <section aria-labelledby="craft-title" className="pb-20 sm:pb-28">
          <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b-2 border-slate-900">
            <div>
              <SectionLabel num="03">CURRICULAR TRACKS</SectionLabel>
              <h2 id="craft-title" className={sectionHeading}>
                WHAT WE CRAFT
              </h2>
            </div>
            <p className="text-sm sm:text-base text-slate-600 max-w-sm leading-relaxed">
              We structure our initiatives across 4 active operational tracks to match individual
              engineering goals.
            </p>
          </Reveal>

          <Reveal as="ol" stagger className="divide-y divide-slate-200 border-b border-slate-200">
            {activities.map((act) => {
              const Icon = act.icon;
              return (
                <RevealItem
                  as="li"
                  key={act.title}
                  className="py-8 sm:py-10 grid grid-cols-[3rem_1fr] md:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-4 sm:gap-x-8 gap-y-3"
                >
                  <span className="font-mono text-2xl sm:text-4xl font-bold text-slate-300 leading-none">{act.num}</span>
                  <div>
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-wb-blue tracking-wider">
                      <Icon className="size-3.5" aria-hidden="true" />
                      {act.tag}
                    </span>
                    <h3 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                      {act.title}
                    </h3>
                  </div>
                  <p className="col-start-2 md:col-start-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {act.desc}
                  </p>
                </RevealItem>
              );
            })}
          </Reveal>
        </section>

        {/* 04 Stack */}
        <Reveal as="section" aria-labelledby="stack-title" className="pb-20 sm:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4">
            <SectionLabel num="04">DEVELOPMENT ENVIRONMENT</SectionLabel>
            <h2 id="stack-title" className="mt-4 font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-slate-900 leading-tight">
              TOOLS &amp; COMPUTATIONAL STACK
            </h2>
          </div>
          <ul className="lg:col-span-8 flex flex-wrap gap-x-2 gap-y-3 lg:pt-8 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {technologies.map((tech, i) => (
              <li key={tech} className="flex items-center">
                {tech}
                {i < technologies.length - 1 && (
                  <span aria-hidden="true" className="ml-2 text-wb-blue">
                    /
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Reveal>

        {/* Join CTA */}
        <Reveal className="rounded-3xl bg-slate-900 text-white p-8 sm:p-14 flex flex-col md:flex-row items-start md:items-end justify-between gap-8">
          <div className="space-y-3">
            <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight leading-none">
              READY TO BUILD WITH US?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Apply to join the DSC VIT Bhopal Core Team for our upcoming project sprint and
              hackathon execution rounds.
            </p>
          </div>

          <Link
            to="/join"
            className="group inline-flex items-center gap-2 min-h-12 rounded-full bg-wb-blue px-8 text-xs font-mono font-bold tracking-wider text-white uppercase hover:bg-white hover:text-slate-900 transition-colors duration-200 cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
          >
            <span>JOIN CORE TEAM</span>
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </Reveal>
      </main>

      <FooterSection />
    </div>
  );
}
