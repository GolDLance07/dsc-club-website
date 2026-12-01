import React from "react";
import { ArrowUp, MapPin, Terminal, Mail } from "lucide-react";

export const WhiteBlueFooter: React.FC = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="w-full bg-[#f8fafc] text-slate-900 border-t-2 border-slate-200 py-14 px-4 sm:px-8 select-none">
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Main Brand & Contact Row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="space-y-3 max-w-xl">
            <div className="flex items-center gap-3">
              <img
                src="/DSClogo.png"
                alt="DSC VIT Bhopal"
                className="h-11 w-auto object-contain"
              />
              <div>
                <span className="font-mono text-base font-black tracking-tight text-slate-900 block">
                  DATA SCIENCE CLUB
                </span>
                <span className="font-mono text-[11px] text-blue-600 font-bold tracking-wider block">
                  VIT BHOPAL UNIVERSITY
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 font-sans leading-relaxed">
              The official Data Science Club of VIT Bhopal University — workshops, hackathons,
              projects, and community initiatives across campus.
            </p>
          </div>

          <div className="font-mono text-xs text-slate-600 space-y-2">
            <div className="flex items-center gap-2">
              <MapPin className="size-3.5 text-blue-600 shrink-0" />
              <span>Bhopal-Indore Highway, Kothrikalan, Sehore, MP — 466114</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="size-3.5 text-blue-600 shrink-0" />
              <a
                href="mailto:dsc.vitb@vitbhopal.ac.in"
                className="hover:text-blue-600 transition-colors"
              >
                dsc.vitb@vitbhopal.ac.in
              </a>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <Terminal className="size-3.5 text-blue-600 shrink-0" />
              <span>CENTRAL INDIA&apos;S PREMIER STUDENT DATA SCIENCE SOCIETY // EST. 2019</span>
            </div>
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} DATA SCIENCE CLUB VIT BHOPAL. ALL RIGHTS RESERVED.
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-blue-600 font-bold hover:text-blue-800 transition-colors cursor-pointer"
          >
            <span>BACK TO TOP</span>
            <ArrowUp className="size-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
