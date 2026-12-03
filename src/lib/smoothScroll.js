import Lenis from "lenis";
import { prefersReducedMotion } from "../utils.js";

let lenis = null;
let resizeListenerAdded = false;

function updateLenis() {
  if (!Lenis) return;

  const enabled = window.innerWidth > 992 && !prefersReducedMotion();

  try {
    if (enabled && !lenis) {
      lenis = new Lenis({ autoRaf: true });
      window.lenis = lenis;
      if (window.ScrollTrigger) lenis.on("scroll", window.ScrollTrigger.update);
    } else if (!enabled && lenis) {
      lenis.destroy();
      lenis = null;
      window.lenis = null;
    }
  } catch (err) {
    console.error("[lenis] init failed, continuing without smooth scroll", err);
    lenis = null;
    window.lenis = null;
  }
}

/**
 * Lenis is disabled below 992px (no smooth-scroll hijacking on touch) and
 * under reduced motion. Re-checked on resize so crossing the breakpoint
 * mid-session toggles it, not just at load. ScrollTrigger is read off
 * window since it's loaded as its own <script> and isn't part of the gsap
 * import.
 */
export function initSmoothScroll() {
  updateLenis();

  if (!resizeListenerAdded) {
    resizeListenerAdded = true;
    window.addEventListener("resize", updateLenis);
  }
}
