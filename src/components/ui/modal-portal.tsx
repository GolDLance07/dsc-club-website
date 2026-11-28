import type React from "react";
import { createPortal } from "react-dom";

/**
 * Renders full-screen overlays at document.body.
 *
 * Admin tab content is wrapped in `.animate-fadeIn`, whose `forwards` fill leaves a `transform`
 * applied. A transformed ancestor becomes the containing block for `position: fixed` children and
 * traps their z-index in its stacking context, so in-place modals were confined to the tab area and
 * covered by the fixed site navbar (which intercepted clicks on the top form fields).
 */
export function ModalPortal({ children }: { children: React.ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
