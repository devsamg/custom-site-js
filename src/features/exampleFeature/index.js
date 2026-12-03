import { gsap } from "gsap";
import { qsa, prefersReducedMotion } from "../../utils.js";
import { CONFIG } from "./config.js";

/**
 * Template feature — copy this folder when migrating a Slater function.
 * Rename the folder/selector, keep the init/guard/query pattern.
 */
export function initExampleFeature() {
  const elements = qsa(CONFIG.selector);
  if (!elements.length) return;

  elements.forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: prefersReducedMotion() ? 0 : 24,
      duration: CONFIG.duration,
      ease: CONFIG.ease,
    });
  });
}
