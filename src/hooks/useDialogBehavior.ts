import { useEffect, useRef, type RefObject } from "react";

type LenisLike = { stop: () => void; start: () => void };

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface DialogBehaviorOptions {
  /** Called on Escape. */
  onClose: () => void;
  /** Element that receives focus on open; defaults to the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  /** When true, Escape is ignored (e.g. while a save is in flight). */
  closeDisabled?: boolean;
}

/**
 * Shared modal behaviour: Escape to close, Tab focus trap, background scroll lock
 * (native + Lenis), initial focus, and focus restore on close.
 *
 * Lenis ignores wheel events whose target is inside `[data-lenis-prevent]` before it checks
 * its stopped state, so stopping Lenis here blocks the page behind the overlay while the
 * overlay itself still scrolls natively.
 */
export function useDialogBehavior(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  { onClose, initialFocusRef, closeDisabled = false }: DialogBehaviorOptions
) {
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);
  onCloseRef.current = onClose;
  closeDisabledRef.current = closeDisabled;

  useEffect(() => {
    if (!open || typeof document === "undefined") return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
    lenis?.stop();

    const focusTimer = window.setTimeout(() => {
      const target =
        initialFocusRef?.current ??
        containerRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
        containerRef.current;
      target?.focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!closeDisabledRef.current) {
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }
      if (e.key !== "Tab" || !containerRef.current) return;
      const nodes = Array.from(containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => n.offsetParent !== null || n === document.activeElement
      );
      if (nodes.length === 0) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !containerRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !containerRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      html.style.overflow = prevOverflow;
      lenis?.start();
      previouslyFocused?.focus?.({ preventScroll: true });
    };
    // Only re-run when the dialog opens/closes; callbacks are read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}
