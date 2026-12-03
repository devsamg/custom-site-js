import { gsap } from "gsap";
import Swiper from "swiper";
import { prefersReducedMotion } from "../../utils.js";

/**
 * Hero slider with thumbnail nav, progress bars, and a GSAP line-reveal +
 * image clip-path wipe on slide change. SplitText is read off window since
 * it's loaded as its own <script>.
 */
export function initHeroSwiper() {
  const wrapper = document.querySelector("[b-swiper-wrapper]");
  const slides = document.querySelectorAll("[b-swiper-wrapper] [b-swiper] .swiper-slide:not(.swiper-slide-duplicate)");
  if (!wrapper || !slides.length) return;

  const SplitText = window.SplitText;

  const thumbs = document.querySelectorAll("[b-swiper-thumb-item]");
  const bars = document.querySelectorAll("[b-swiper-bar]");
  const prevEl = document.querySelector("[b-swiper-wrapper] [b-swiper-prev]");
  const nextEl = document.querySelector("[b-swiper-wrapper] [b-swiper-next]");
  const controls = document.querySelector("[b-swiper-controls]");
  const thumbWrapper = document.querySelector("[b-swiper-thumb-wrapper]");
  const durationAttr = wrapper.getAttribute("b-swiper-duration");
  const parsedDuration = Number(durationAttr);
  // `|| 3000` would also catch an explicit duration of 0 — check for that
  // rather than falling back on any falsy value.
  const duration = durationAttr !== null && !Number.isNaN(parsedDuration) ? parsedDuration * 1000 : 3000;

  const swiperEl = document.querySelector("[b-swiper-wrapper] [b-swiper]");
  // Reduced motion: no auto-advancing slides (prev/next, thumbs and swipe still work).
  const autoplayEnabled = swiperEl?.getAttribute("b-swiper-autoplay") !== "false" && !prefersReducedMotion();

  // Auto height is opt-in: add [b-swiper-auto-height] to the swiper or wrapper
  const autoHeightAttr = swiperEl?.getAttribute("b-swiper-auto-height") ?? wrapper.getAttribute("b-swiper-auto-height");
  const autoHeightEnabled = autoHeightAttr !== null && autoHeightAttr !== "false";

  const reduceMotion = prefersReducedMotion();

  const slideData = Array.from(slides).map((slide, i) => ({
    slide,
    image: slide.querySelector("[b-swiper-img]"),
    splitInstances: [],
    getLines() {
      return this.splitInstances.flatMap((s) => s.lines);
    },
  }));

  slideData.forEach((data, i) => {
    const textEls = Array.from(data.slide.querySelectorAll("[b-swiper-text]"));
    data.splitInstances = textEls.map((el) =>
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "text-line",
        autoSplit: true,
        onSplit(self) {
          if (reduceMotion) return;
          gsap.set(self.lines, { yPercent: i === 0 ? 0 : 110 });
          if (data.image) {
            gsap.set(data.image, {
              clipPath: i === 0 ? "inset(0% round 0px)" : "inset(50% round 0px)",
            });
          }
        },
      })
    );
  });

  // Get all slide elements for a given realIndex — originals AND clones
  function getAllSlideEls(swiper, realIndex) {
    return Array.from(swiper.slides).filter((s) => parseInt(s.getAttribute("data-swiper-slide-index")) === realIndex);
  }

  function resetAllSlides(swiper) {
    if (reduceMotion) return;
    Array.from(swiper.slides).forEach((slideEl) => {
      const lines = Array.from(slideEl.querySelectorAll(".text-line"));
      const image = slideEl.querySelector("[b-swiper-img]");
      gsap.killTweensOf(lines);
      if (image) gsap.killTweensOf(image);
      gsap.set(lines, { yPercent: 110 });
      if (image) gsap.set(image, { clipPath: "inset(50% round 0px)" });
    });
  }

  function revealSlideEls(slideEls) {
    if (reduceMotion) return;
    slideEls.forEach((slideEl) => {
      const lines = Array.from(slideEl.querySelectorAll(".text-line"));
      const image = slideEl.querySelector("[b-swiper-img]");

      gsap.killTweensOf(lines);
      if (image) gsap.killTweensOf(image);

      // Force hidden before animating in
      gsap.set(lines, { yPercent: 110 });
      if (image) gsap.set(image, { clipPath: "inset(50% round 0px)" });

      const tl = gsap.timeline();

      tl.to(
        lines,
        {
          yPercent: 0,
          duration: 0.45,
          ease: "power3.inOut",
          stagger: { amount: 0.15 },
        },
        0
      );

      if (image) {
        tl.to(
          image,
          {
            clipPath: "inset(0% round 0px)",
            duration: 0.5,
            ease: "power3.inOut",
          },
          0
        );
      }
    });
  }

  if (slides.length <= 1) {
    if (thumbWrapper) thumbWrapper.style.display = "none";
    if (controls) controls.style.display = "none";
    new Swiper("[b-swiper-wrapper] [b-swiper]", { enabled: false });
    return;
  }

  const mainSwiper = new Swiper("[b-swiper-wrapper] [b-swiper]", {
    loop: true,
    speed: 1,
    autoHeight: autoHeightEnabled,
    autoplay: autoplayEnabled
      ? {
          delay: duration,
          disableOnInteraction: false,
        }
      : false,
    navigation: {
      prevEl: prevEl,
      nextEl: nextEl,
    },
    on: {
      slideChangeTransitionEnd() {
        const toIndex = this.realIndex;
        resetAllSlides(this);
        const activeEls = getAllSlideEls(this, toIndex);
        revealSlideEls(activeEls);
        setActiveThumb(toIndex);
      },
      autoplayResume() {
        if (autoplayEnabled) animateBar(mainSwiper.realIndex);
      },
      autoplayPause() {
        if (autoplayEnabled) pauseBar(mainSwiper.realIndex);
      },
    },
  });

  if (autoHeightEnabled) {
    const ro = new ResizeObserver(() => mainSwiper.updateAutoHeight(0));
    mainSwiper.slides.forEach((s) => ro.observe(s));
    document.fonts.ready.then(() => mainSwiper.updateAutoHeight(0));
  }

  thumbs.forEach((thumb, index) => {
    thumb.addEventListener("click", () => {
      if (index === mainSwiper.realIndex) return;
      mainSwiper.slideToLoop(index);
    });
  });

  const mqMobile = window.matchMedia("(max-width: 767px)");

  // The wrapper isn't always the element that actually scrolls (Webflow
  // often puts overflow on an inner div), so walk up and find the real one.
  function getScroller(el) {
    let node = el;
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX + style.overflow) && node.scrollWidth > node.clientWidth) return node;
      node = node.parentElement;
    }
    return null;
  }

  function scrollThumbIntoView(index) {
    if (!mqMobile.matches) return;
    const thumb = thumbs[index];
    if (!thumb) return;

    const scroller = getScroller(thumbWrapper || thumb.parentElement);
    if (!scroller) return;

    const thumbRect = thumb.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();

    const GUTTER = 0; // px of breathing room on the left, bump to 16 if flush looks tight

    // align thumb's left edge with scroller's left edge
    const delta = thumbRect.left - scrollerRect.left - GUTTER;

    const max = scroller.scrollWidth - scroller.clientWidth;
    const left = Math.max(0, Math.min(scroller.scrollLeft + delta, max));

    scroller.scrollTo({ left, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function setActiveThumb(index) {
    thumbs.forEach((t, i) => t.classList.toggle("cc-active", i === index));
    scrollThumbIntoView(index);
    resetBars();
    if (autoplayEnabled) animateBar(index);
  }

  function resetBars() {
    bars.forEach((bar) => {
      bar.style.transition = "none";
      bar.style.width = "0%";
    });
  }

  function animateBar(index) {
    const bar = bars[index];
    if (!bar) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bar.style.transition = `width ${duration}ms linear`;
        bar.style.width = "100%";
      });
    });
  }

  function pauseBar(index) {
    const bar = bars[index];
    if (!bar) return;
    const computed = getComputedStyle(bar).width;
    bar.style.transition = "none";
    bar.style.width = computed;
  }

  setActiveThumb(0);
}
