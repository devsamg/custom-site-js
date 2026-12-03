/**
 * Report missing libraries. Without GSAP/ScrollTrigger/SplitText nothing can
 * reveal, so fail fast via window.__animFail instead of waiting for the
 * head failsafe. gsap/ScrollTrigger/SplitText/Swiper/Lenis/lottie are all
 * loaded as separate <script> tags in Webflow, so checked off window
 * rather than imported.
 */
export function checkDependencies() {
  const present = {
    gsap: typeof window.gsap !== "undefined",
    ScrollTrigger: typeof window.ScrollTrigger !== "undefined",
    SplitText: typeof window.SplitText !== "undefined",
    Swiper: typeof window.Swiper !== "undefined",
    lottie: typeof window.lottie !== "undefined",
  };
  const missing = Object.keys(present).filter((k) => !present[k]);
  if (!missing.length) return;

  console.error("[site] missing dependencies:", missing.join(", "));
  (window.dataLayer = window.dataLayer || []).push({
    event: "slater_missing_deps",
    deps: missing.join(","),
  });

  if (!present.gsap || !present.ScrollTrigger || !present.SplitText) {
    if (window.__animFail) window.__animFail("missing:" + missing.join(","));
  }
}
