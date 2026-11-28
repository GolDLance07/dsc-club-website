import React from "react";
import { Link } from "@tanstack/react-router";
import { Cpu, Database, Layout, BarChart3, ArrowRight } from "lucide-react";
import { Reveal, RevealItem, SectionLabel } from "@/components/site/Editorial";

const domainList = [
  {
    num: "01",
    code: "DOMAIN // ML-01",
    title: "Machine Learning",
    icon: Cpu,
    tagline: "Neural Architectures & Generative AI",
    desc: "Building production deep learning models, fine-tuning transformers, computer vision pipelines, and deploying edge AI inference engines.",
    skills: ["PyTorch", "HuggingFace", "CUDA", "LLMs", "Vision Transformers"],
  },
  {
    num: "02",
    code: "DOMAIN // DE-02",
    title: "Data Engineering",
    icon: Database,
    tagline: "Distributed Pipelines & Big Data",
    desc: "Developing high-throughput ETL pipelines, vector search clusters, real-time streaming architectures, and resilient cloud data lakes.",
    skills: ["Apache Spark", "Kafka", "PostgreSQL", "Vector DBs", "Docker"],
  },
  {
    num: "03",
    code: "DOMAIN // DEV-03",
    title: "Interactive Dev",
    icon: Layout,
    tagline: "Next-Gen Web & Computational Interfaces",
    desc: "Crafting reactive frontend architectures, responsive 3D web platforms, performant APIs, and developer tools for the DSC community.",
    skills: ["React / Next.js", "TypeScript", "Tailwind CSS", "GSAP / Three.js", "REST/GraphQL"],
  },
  {
    num: "04",
    code: "DOMAIN // AD-04",
    title: "Analytics Depth",
    icon: BarChart3,
    tagline: "Statistical Inferences & Predictive Modeling",
    desc: "Unlocking empirical signals from high-dimensional datasets, hypothesis testing, quantitative research, and decision intelligence dashboards.",
    skills: ["Pandas / NumPy", "Scikit-Learn", "Tableau", "Bayesian Stats", "Forecasting"],
  },
];

export const SiloDomains: React.FC = () => {
  return (
    <section
      id="domains"
      aria-labelledby="domains-title"
      className="w-full py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto"
    >
      <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b-2 border-slate-900">
        <div>
          <SectionLabel num="02">RESEARCH DIVISIONS</SectionLabel>
          <h2
            id="domains-title"
            className="mt-4 font-display text-4xl sm:text-6xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]"
          >
            OUR CORE DOMAINS
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-xl leading-relaxed">
            Specialized engineering squads operating across deep learning, high-throughput systems,
            modern interactive frontends, and statistical modeling.
          </p>
        </div>

        <Link
          to="/about"
          className="group self-start lg:self-auto inline-flex items-center gap-2 min-h-11 rounded-full border-2 border-slate-900 px-6 text-xs font-mono font-bold tracking-wider text-slate-900 hover:bg-slate-900 hover:text-white transition-colors duration-200 uppercase cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
        >
          <span>LEARN OUR METHODOLOGY</span>
          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </Reveal>

      <Reveal as="ol" stagger className="divide-y divide-slate-200 border-b border-slate-200">
        {domainList.map((dom) => {
          const Icon = dom.icon;
          return (
            <RevealItem
              as="li"
              key={dom.num}
              className="py-8 sm:py-10 grid grid-cols-[3rem_1fr] md:grid-cols-[5rem_minmax(0,1.1fr)_minmax(0,1fr)] gap-x-4 sm:gap-x-8 gap-y-4"
            >
              <span className="font-mono text-2xl sm:text-4xl font-bold text-slate-300 leading-none">{dom.num}</span>

              <div className="min-w-0">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-wb-blue tracking-wider">
                  <Icon className="size-3.5" aria-hidden="true" />
                  {dom.code}
                </span>
                <h3 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                  {dom.title}
                </h3>
                <p className="mt-1 text-sm font-mono text-slate-500">{dom.tagline}</p>
              </div>

              <div className="col-start-2 md:col-start-3 min-w-0">
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{dom.desc}</p>
                <span className="sr-only">Core infrastructure:</span>
                <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-mono text-slate-700">
                  {dom.skills.map((skill) => (
                    <li key={skill} className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-1 bg-wb-blue" />
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            </RevealItem>
          );
        })}
      </Reveal>
    </section>
  );
};
