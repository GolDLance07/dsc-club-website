import React, { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";

/* ─── Scroll helpers ─────────────────────────────────────────────────────── */

/** Thin page-scroll progress bar pinned to the top of the viewport. */
export function ScrollProgress() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[57] h-[3px] origin-left bg-wb-blue pointer-events-none"
      style={{ scaleX: reduce ? scrollYProgress : smooth }}
    />
  );
}

/**
 * Wrapper that grows from a slightly smaller scale to 1 as it scrolls into view.
 * Owns its ref so it works for content that mounts late (e.g. after data loads).
 */
export function ScaleIn({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 45%"] });
  const scale = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0.93, 1]);
  return (
    <motion.div ref={ref} style={{ scale }} className={className}>
      {children}
    </motion.div>
  );
}

/** For top-of-page titles: drifts up and softly fades as it scrolls off the top. */
export function ScrollAway({ children, distance = 80, className }: { children: React.ReactNode; distance?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -distance]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 0.25]);
  return (
    <motion.div ref={ref} style={{ y, opacity }} className={className}>
      {children}
    </motion.div>
  );
}
