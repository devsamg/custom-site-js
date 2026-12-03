import { gsap } from "gsap";

/**
 * SplitText and ScrollTrigger are loaded as separate <script> tags and
 * attach themselves to window; this just registers whichever are present
 * with gsap. Must run before any feature that uses SplitText/ScrollTrigger.
 */
export function registerGsapPlugins() {
  const plugins = [];
  if (typeof window.SplitText !== "undefined") plugins.push(window.SplitText);
  if (typeof window.ScrollTrigger !== "undefined") plugins.push(window.ScrollTrigger);
  if (plugins.length) gsap.registerPlugin(...plugins);
}
