import React, { useRef, useState } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type Variants,
} from "motion/react";
import { Pause, Play } from "lucide-react";

/** Wraps v into [min, max) — used to loop the marquee seamlessly. */
const wrap = (min: number, max: number, v: number) => {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
};

/**
 * Shared editorial primitives for the public site (Home / Events / About).
 * Motion is restrained: short fades with a small y-offset, played once on entry.
 * <MotionConfig reducedMotion="user"> in the root layout drops transforms for users who
 * prefer reduced motion; opacity-only fades remain.
 */

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const revealVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
};

const staggerParent: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

type RevealTag = "div" | "section" | "header" | "li" | "ol" | "ul" | "article";

/** Fades content up once when it scrolls into view. */
export function Reveal({
  as = "div",
  stagger = false,
  className,
  children,
  ...rest
}: {
  as?: RevealTag;
  stagger?: boolean;
  className?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd">) {
  const Comp = motion[as] as React.ComponentType<Record<string, unknown>>;
  return (
    <Comp
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      variants={stagger ? staggerParent : revealVariants}
      className={className}
      {...rest}
    >
      {children}
    </Comp>
  );
}

/** Child item for a staggered <Reveal stagger>. */
export function RevealItem({
  as = "div",
  className,
  children,
  ...rest
}: {
  as?: RevealTag;
  className?: string;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd">) {
  const Comp = motion[as] as React.ComponentType<Record<string, unknown>>;
  return (
    <Comp variants={revealVariants} className={className} {...rest}>
      {children}
    </Comp>
  );
}

/** Small numbered section label: "01 ── PHILOSOPHY & HERITAGE". */
export function SectionLabel({ num, children, tone = "dark" }: { num: string; children: React.ReactNode; tone?: "dark" | "light" }) {
  return (
    <div
      className={`flex items-center gap-3 text-[11px] font-mono uppercase tracking-[0.2em] font-semibold ${
        tone === "light" ? "text-blue-300" : "text-wb-blue"
      }`}
    >
      <span>{num}</span>
      <span aria-hidden="true" className={`h-px w-8 ${tone === "light" ? "bg-blue-300" : "bg-wb-blue"}`} />
      <span>{children}</span>
    </div>
  );
}

/**
 * Horizontally scrolling text strip. Decorative duplicate copies are aria-hidden; a pause
 * control satisfies WCAG 2.2.2 (moving content longer than 5s). Static under reduced motion.
 */
export function Ticker({ items, label }: { items: string[]; label: string }) {
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const moving = !reduce && !paused;

  // Scroll-velocity marquee: base drift of 2.2%/s; scrolling adds speed and sets direction.
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const velocityFactor = useTransform(smoothVelocity, [0, 1000], [0, 4], { clamp: false });
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`);
  const direction = useRef(-1);

  useAnimationFrame((_, delta) => {
    if (!moving) return;
    const vf = velocityFactor.get();
    if (vf < 0) direction.current = 1;
    else if (vf > 0) direction.current = -1;
    const step = 2.2 * (delta / 1000);
    baseX.set(baseX.get() + direction.current * step * (1 + Math.min(Math.abs(vf), 6)));
  });

  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {items.map((item) => (
        <li key={item} className="flex items-center whitespace-nowrap">
          <span className="px-6 sm:px-8">{item}</span>
          <span aria-hidden="true" className="size-1.5 rotate-45 bg-wb-blue" />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="relative border-y-2 border-slate-900 bg-white" role="region" aria-label={label}>
      <div className="overflow-hidden py-4 sm:py-5 pr-14 text-sm sm:text-base font-display font-bold uppercase tracking-tight text-slate-900">
        {/* Frame-driven marquee: drifts on its own, speeds up and follows direction with scroll. */}
        <motion.div className="dsc-marquee flex w-max" style={{ x }}>
          {row(false)}
          {row(true)}
        </motion.div>
      </div>
      {!reduce && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play ticker" : "Pause ticker"}
          aria-pressed={paused}
          className="absolute right-0 inset-y-0 w-12 flex items-center justify-center border-l-2 border-slate-900 bg-white text-slate-900 hover:bg-slate-900 hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
