import React from "react";
import { motion } from "motion/react";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";
import { useParallax } from "@/hooks/useParallax";

const stats = [
  { value: "1,500+", label: "Community Builders" },
  { value: "45+", label: "Labs & Sprints Hosted" },
  { value: "₹2.5L+", label: "Bounties & Hackathon Prizes" },
];

export const SiloOurStory: React.FC = () => {
  const year = useParallax<HTMLSpanElement>(60);
  return (
    <section
      id="about"
      aria-labelledby="story-title"
      className="w-full py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto scroll-mt-24"
    >
      <Reveal>
        <SectionLabel num="01">PHILOSOPHY &amp; HERITAGE</SectionLabel>
        <p className="mt-3 text-xs sm:text-sm font-mono text-slate-500 uppercase tracking-wider max-w-xl">
          The student engineering collective transforming central India&apos;s AI landscape.
        </p>
      </Reveal>

      <div className="mt-10 sm:mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
        {/* Year column */}
        <Reveal className="lg:col-span-4 lg:border-r lg:border-slate-200 lg:pr-10">
          <motion.span
            ref={year.ref}
            style={{ y: year.y }}
            className="block font-display font-bold tracking-tighter text-wb-blue leading-none text-[28vw] sm:text-[11rem] lg:text-[9rem] xl:text-[11rem]"
          >
            2019
          </motion.span>
          <span className="block mt-3 text-[11px] font-mono uppercase tracking-widest text-slate-500 font-bold">
            ESTABLISHED AT VIT BHOPAL
          </span>
        </Reveal>

        {/* Manifesto + narrative */}
        <div className="lg:col-span-8">
          <Reveal>
            <h2
              id="story-title"
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]"
            >
              DSC VIT Bhopal combines{" "}
              <span className="text-wb-blue underline decoration-2 underline-offset-[0.18em]">intelligence</span> and{" "}
              <span className="text-wb-blue underline decoration-2 underline-offset-[0.18em]">engineering</span> in a true
              technological experiment.
            </h2>
            <p className="mt-8 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Established in 2019 at VIT Bhopal University, the Data Science Club began with a bold
              mission: to bridge the divide between theoretical textbook algorithms and real-world,
              production-grade computational software. Today, we stand as a 1,500+ student ecosystem
              pushing the frontiers of neural networks, high-throughput distributed systems, and
              open-source technology.
            </p>
          </Reveal>

          <Reveal as="ul" stagger className="mt-12 grid grid-cols-1 sm:grid-cols-3 border-t-2 border-slate-900">
            {stats.map((s, i) => (
              <RevealItem
                as="li"
                key={s.label}
                className={`pt-5 pb-2 sm:pr-6 ${i > 0 ? "border-t sm:border-t-0 sm:border-l border-slate-200 sm:pl-6" : ""}`}
              >
                <span className="block font-mono text-[10px] text-slate-400 tracking-widest">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="block mt-1 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
                  {s.value}
                </span>
                <span className="block mt-1 text-xs font-mono uppercase tracking-wider text-slate-600">
                  {s.label}
                </span>
              </RevealItem>
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  );
};
