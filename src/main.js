import { safe, onReady, afterGeo, whenReady } from "./lib/core.js";
import { checkDependencies } from "./lib/depCheck.js";
import { injectReducedMotionCss } from "./lib/reducedMotionCss.js";
import { registerGsapPlugins } from "./lib/registerGsapPlugins.js";
import { initSmoothScroll } from "./lib/smoothScroll.js";

import { initFirstSpacer } from "./features/firstSpacer/index.js";
import { initCmsFilter } from "./features/cmsFilter/index.js";
import { initLoadMore } from "./features/loadMore/index.js";
import { initCssMarquee } from "./features/cssMarquee/index.js";
import { initReportDemo } from "./features/reportDemo/index.js";
import { initSplitSection } from "./features/splitSection/index.js";
import { initMaskTextReveal } from "./features/maskTextReveal/index.js";
import { initSplitTextDataAttr } from "./features/splitTextDataAttr/index.js";
import { initBackgroundGradient } from "./features/backgroundGradient/index.js";
import { initHeroSwiper } from "./features/heroSwiper/index.js";
import { initSwiperCards } from "./features/swiperCards/index.js";
import { initAccolades } from "./features/accolades/index.js";

// Kept exactly as the old Slater script set it — the head failsafe checks
// this flag before falling back to showing everything.
window.__slaterRan = true;

// Webflow's native GSAP integration doesn't load like our other <script
// defer> libraries — it can still be mid-load after this bundle has already
// executed, so wait for it (and its plugins) instead of assuming it's ready.
whenReady(
  () =>
    typeof window.gsap !== "undefined" &&
    typeof window.ScrollTrigger !== "undefined" &&
    typeof window.SplitText !== "undefined",
  () => {
    checkDependencies();
    safe("register-gsap", registerGsapPlugins);
    safe("reduced-motion-css", injectReducedMotionCss);

    onReady(() => {
      safe("first-spacer", initFirstSpacer);
      safe("lenis", initSmoothScroll);
      safe("filter", initCmsFilter);
      safe("load-more", initLoadMore);
      safe("marquee", initCssMarquee);
      safe("report-demo", initReportDemo);
      safe("split-section", initSplitSection);
      safe("background-gradient", initBackgroundGradient);
      safe("hero-swiper", initHeroSwiper);
      safe("swiper-cards", initSwiperCards);
      safe("accolades", initAccolades);

      afterGeo(() => {
        safe("mask-text", initMaskTextReveal, { reveal: true });
        safe("split-text", initSplitTextDataAttr, { reveal: true });
      });
    });
  }
);
