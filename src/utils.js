/**
 * Shared helpers used across features. Keep this file framework-agnostic —
 * no GSAP/Lenis-specific code here, that belongs in src/lib/.
 */

export function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

export function qs(selector, root = document) {
  return root.querySelector(selector);
}

// One source of truth for prefers-reduced-motion. JS branches are evaluated
// at load (a changed OS setting applies on the next page load); the CSS
// safety net in src/lib/reducedMotionCss.js is live.
const reducedMotionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  return reducedMotionMQ.matches;
}
