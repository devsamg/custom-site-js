import { gsap } from "gsap";
import Lenis from "lenis";

/**
 * Lenis drives scroll; ScrollTrigger needs to stay in sync with it
 * or scroll-linked animations will read stale positions. ScrollTrigger
 * is loaded as its own <script> in Webflow and self-registers against
 * window.gsap, so it's read off window here rather than imported.
 */
export function initSmoothScroll() {
  const lenis = new Lenis();

  if (window.ScrollTrigger) {
    lenis.on("scroll", window.ScrollTrigger.update);
  }

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  return lenis;
}
