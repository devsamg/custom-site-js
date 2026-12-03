/**
 * CSS safety net for Webflow-authored transitions/keyframes. Durations are
 * ~0 rather than `none` so transitionend/animationend still fire.
 */
export function injectReducedMotionCss() {
  const style = document.createElement("style");
  style.id = "reduced-motion-style";
  style.textContent =
    "@media (prefers-reduced-motion: reduce){" +
    "*,*::before,*::after{" +
    "animation-duration:0.01ms!important;" +
    "animation-delay:0s!important;" +
    "animation-iteration-count:1!important;" +
    "transition-duration:0.01ms!important;" +
    "transition-delay:0s!important;" +
    "scroll-behavior:auto!important;" +
    "}" +
    "}";
  (document.head || document.documentElement).appendChild(style);
}
