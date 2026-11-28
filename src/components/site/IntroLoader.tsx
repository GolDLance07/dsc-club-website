import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { isIntroDone, markIntroDone } from "@/hooks/useIntro";

type LenisLike = { stop: () => void; start: () => void };
const lenis = () => (window as unknown as { __lenis?: LenisLike }).__lenis;

const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const;
const COUNT_EASE = [0.65, 0, 0.35, 1] as const;
const WORD = "DSC VIT BHOPAL";

/**
 * First-visit intro: a white panel with a 00→100 counter, the club name rising letter by
 * letter and a blue progress rule, then the panel lifts like a curtain to reveal the page.
 * ~2s total, once per session, skippable, and never shown under reduced motion or on /admin.
 */
export function IntroLoader() {
  const [visible, setVisible] = useState(() => !isIntroDone());
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => String(Math.round(v)).padStart(2, "0"));
  const progress = useTransform(count, [0, 100], [0, 1]);

  const finish = () => {
    if (!visible) return;
    markIntroDone(); // hero entrance starts while the curtain lifts
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    window.scrollTo(0, 0);
    lenis()?.stop();

    const controls = animate(count, 100, { duration: 1.5, ease: COUNT_EASE, delay: 0.25 });
    let timer = 0;
    controls.then(() => {
      timer = window.setTimeout(finish, 180);
    });

    return () => {
      controls.stop();
      window.clearTimeout(timer);
      html.style.overflow = prevOverflow;
      lenis()?.start();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="intro"
          role="status"
          aria-live="polite"
          aria-label="Loading DSC VIT Bhopal"
          className="fixed inset-0 z-[80] bg-white text-slate-900 flex flex-col justify-between px-4 sm:px-8 py-6 sm:py-10"
          initial={{ y: 0 }}
          exit={{ y: "-100%", transition: { duration: 0.85, ease: CURTAIN_EASE } }}
        >
          {/* Top row */}
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em]">
            <span className="font-bold text-wb-blue">DATA SCIENCE CLUB // VIT BHOPAL</span>
            <button
              type="button"
              onClick={finish}
              className="min-h-11 px-4 -mr-4 font-bold text-slate-500 hover:text-slate-900 transition-colors duration-200 cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue"
            >
              Skip intro
            </button>
          </div>

          {/* Name, rising letter by letter */}
          <div aria-hidden="true" className="font-display font-bold uppercase tracking-tighter leading-[0.9] text-[15vw] sm:text-[11vw]">
            <span className="flex flex-wrap overflow-hidden pb-[0.06em]">
              {WORD.split("").map((ch, i) => (
                <motion.span
                  key={i}
                  className={`inline-block ${i >= 8 ? "text-wb-blue" : ""}`}
                  initial={{ y: "110%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 + i * 0.035 }}
                >
                  {ch === " " ? " " : ch}
                </motion.span>
              ))}
            </span>
          </div>

          {/* Progress rule + counter */}
          <div>
            <div className="h-px w-full bg-slate-200 overflow-hidden">
              <motion.div className="h-full w-full origin-left bg-wb-blue" style={{ scaleX: progress }} />
            </div>
            <div className="mt-4 flex items-end justify-between">
              <span className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500">
                EST. 2019
              </span>
              <span className="font-mono font-bold tabular-nums leading-none text-6xl sm:text-8xl">
                <motion.span>{rounded}</motion.span>
                <span className="text-wb-blue">%</span>
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
