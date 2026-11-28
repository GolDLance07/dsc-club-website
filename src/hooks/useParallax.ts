import { useRef } from "react";
import { useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";

type Offset = NonNullable<Parameters<typeof useScroll>[0]>["offset"];

/**
 * Scroll-linked vertical drift for an element: moves from +distance to -distance px
 * while it crosses the viewport. Returns 0 under reduced motion.
 */
export function useParallax<T extends HTMLElement>(
  distance: number,
  offset: Offset = ["start end", "end start"]
): { ref: React.RefObject<T | null>; y: MotionValue<number> } {
  const ref = useRef<T>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [distance, -distance]);
  return { ref, y };
}
