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

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
