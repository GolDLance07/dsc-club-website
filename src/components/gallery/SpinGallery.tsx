import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowLeft, ArrowRight, Move } from "lucide-react";

export interface SpinPhoto {
  img: string;
  tag: string;
  category: string;
}

type LenisLike = { scrollTo: (target: number, opts?: { duration?: number }) => void };

/** Panel width / cylinder sizing for the current viewport. */
function useRingSize() {
  const [w, setW] = useState(() => (typeof window === "undefined" ? 1280 : window.innerWidth));
  useEffect(() => {
    const onResize = () => setW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  if (w < 640) return { panelW: 210, panelH: 290, gap: 10, perspective: 1100 };
  if (w < 1024) return { panelW: 270, panelH: 360, gap: 12, perspective: 1500 };
  return { panelW: 330, panelH: 430, gap: 14, perspective: 1900 };
}

/**
 * Scroll-driven 3D photo cylinder. The section is pinned while you scroll through it; the
 * ring rotates so each photo comes to the front in turn. Horizontal drag adds rotation, and
 * Previous/Next buttons scroll to the neighbouring photo (keyboard accessible).
 */
export function SpinGallery({ photos, onOpen }: { photos: SpinPhoto[]; onOpen: (index: number) => void }) {
  const n = photos.length;
  // Small sets are repeated around the ring so the drum is wide with a gentle curve
  // (a ring of only ~8 panels curves too sharply to read as a cylinder).
  const repeats = Math.max(1, Math.ceil(16 / n));
  const panels = Array.from({ length: n * repeats }, (_, i) => ({ photo: photos[i % n]!, index: i % n }));
  const count = panels.length;
  const step = 360 / count;
  const { panelW, panelH, gap, perspective } = useRingSize();
  // Distance from cylinder axis to each panel so neighbouring panels just touch (+ gap).
  const radius = Math.round((panelW / 2 + gap) / Math.tan(Math.PI / count));

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });

  // Scroll covers one full step per photo (ends with the last photo at the front).
  const scrollRot = useTransform(scrollYProgress, [0, 1], [0, -step * (n - 1)]);
  const dragRot = useMotionValue(0);
  const rawRot = useTransform(() => scrollRot.get() + dragRot.get());
  const rotation = useSpring(rawRot, { stiffness: 90, damping: 22, mass: 0.6 });

  // Front panel (in the ring) and the photo it shows.
  const [frontPanel, setFrontPanel] = useState(0);
  useMotionValueEvent(rotation, "change", (deg) => {
    const idx = (((Math.round(-deg / step) % count) + count) % count);
    setFrontPanel((prev) => (prev === idx ? prev : idx));
  });
  const active = frontPanel % n;

  // Scroll the page so photo `index` lands at the front (drag offset is cleared).
  const goTo = (index: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(n - 1, index));
    dragRot.set(0);
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    const target = top + (travel * clamped) / (n - 1);
    const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
    if (lenis) lenis.scrollTo(target, { duration: 1 });
    else window.scrollTo({ top: target, behavior: "smooth" });
  };

  const current = photos[active]!;

  return (
    <section
      ref={sectionRef}
      aria-label="Photo carousel"
      className="relative"
      style={{ height: `${100 + n * 55}vh` }}
    >
      <div className="sticky top-0 h-dvh overflow-hidden flex items-center">
        {/* Fade behind the caption so rotating panels never reduce its legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 z-10 w-full sm:w-[45%] lg:w-[34%] pointer-events-none bg-gradient-to-t sm:bg-gradient-to-r from-white via-white/85 to-transparent [mask-image:linear-gradient(to_top,black_35%,transparent_60%)] sm:[mask-image:none]"
        />

        {/* Caption for the front photo */}
        <div className="absolute z-20 left-4 sm:left-8 bottom-8 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 max-w-[17rem] sm:max-w-xs pointer-events-none">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500" aria-live="polite">
            <span className="text-slate-900 font-bold">{String(active + 1).padStart(2, "0")}</span> /{" "}
            {String(n).padStart(2, "0")} — {current.category}
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={active}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
              className="mt-2 font-display text-3xl sm:text-5xl font-bold uppercase tracking-tight leading-[0.95] text-slate-900"
            >
              {current.tag}
            </motion.h2>
          </AnimatePresence>
          <div className="mt-6 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              disabled={active === 0}
              aria-label="Previous photo"
              className="size-11 inline-flex items-center justify-center rounded-full border-2 border-slate-900 bg-white text-slate-900 hover:bg-slate-900 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active === n - 1}
              aria-label="Next photo"
              className="size-11 inline-flex items-center justify-center rounded-full border-2 border-slate-900 bg-white text-slate-900 hover:bg-slate-900 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
            >
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="absolute z-20 right-4 sm:right-8 top-6 hidden sm:flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
          <Move className="size-3.5" aria-hidden="true" />
          Drag or scroll
        </p>

        {/* 3D stage */}
        <motion.div
          className="relative w-full h-full flex items-center justify-center sm:pl-[22rem] lg:pl-0 cursor-grab active:cursor-grabbing select-none"
          style={{ perspective, touchAction: "pan-y" }}
          onPan={(_, info) => dragRot.set(dragRot.get() + info.delta.x * 0.18)}
        >
          <motion.ul
            className="relative"
            style={{
              width: panelW,
              height: panelH,
              transformStyle: "preserve-3d",
              z: -radius,
              rotateY: rotation,
            }}
          >
            {panels.map(({ photo: p, index }, i) => (
              <li
                key={i}
                className="absolute inset-0"
                style={{
                  transform: `rotateY(${i * step}deg) translateZ(${radius}px)`,
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(index)}
                  tabIndex={i === frontPanel ? 0 : -1}
                  aria-label={`Open photo: ${p.tag}`}
                  className="group relative block w-full h-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.45)] cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-wb-blue"
                >
                  <img
                    src={p.img}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-slate-950/85 to-transparent text-left">
                    <span className="block font-mono text-[10px] uppercase tracking-widest text-blue-300">{p.category}</span>
                    <span className="block mt-1 text-sm font-semibold text-white">{p.tag}</span>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* Progress ticks */}
        <ol aria-hidden="true" className="absolute z-20 right-4 sm:right-8 bottom-8 flex gap-1.5">
          {photos.map((_, i) => (
            <li key={i} className={`h-1 rounded-full transition-all duration-300 ${i === active ? "w-6 bg-wb-blue" : "w-2 bg-slate-300"}`} />
          ))}
        </ol>
      </div>
    </section>
  );
}

export default SpinGallery;
