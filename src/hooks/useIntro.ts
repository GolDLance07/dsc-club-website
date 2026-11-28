import { useSyncExternalStore } from "react";

/* ─── Intro (preloader) state ──────────────────────────────────────────────
 * The intro plays once per browser session on public pages. Entrance animations
 * (e.g. the hero headline) wait for it so they play as the curtain lifts, not
 * hidden underneath it. */

const INTRO_KEY = "dsc-intro-seen";

function shouldPlayIntro(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (window.location.pathname.startsWith("/admin")) return false;
  try {
    return sessionStorage.getItem(INTRO_KEY) !== "1";
  } catch {
    return false;
  }
}

let introDone = !shouldPlayIntro();
const listeners = new Set<() => void>();

export function isIntroDone() {
  return introDone;
}

export function markIntroDone() {
  if (introDone) return;
  introDone = true;
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* storage unavailable: intro simply replays next load */
  }
  listeners.forEach((l) => l());
}

export function useIntroDone() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => introDone,
    () => true
  );
}
