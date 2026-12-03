import Swiper from "swiper";
import { prefersReducedMotion } from "../../utils.js";

/**
 * Multi-instance card slider. Optional scrollbar, optional breakpoint gate
 * via [b-swiper-breakpoint="tablet"|"mobile"] on [b-swiper] (or
 * [b-swiper-cards]):
 *   tablet = swiper runs at 991px and below (tablet + mobile)
 *   mobile = swiper runs at 767px and below (mobile only)
 *   no attribute = swiper runs on every screen size
 */
export function initSwiperCards() {
  const SPACE_BETWEEN = 0;
  const SPEED = prefersReducedMotion() ? 0 : 600;

  const BREAKPOINTS = {
    tablet: "(max-width: 991px)",
    mobile: "(max-width: 767px)",
  };

  const refreshers = [];

  document.querySelectorAll("[b-swiper-cards]").forEach((root) => {
    const cardsContainer = root.querySelector("[b-swiper]");
    if (!cardsContainer || cardsContainer.swiper) return;

    const cardsPrevEl = root.querySelector("[b-swiper-prev]");
    const cardsNextEl = root.querySelector("[b-swiper-next]");
    const scrollbarEl = root.querySelector("[b-swiper-scrollbar]");
    const scrollbarThumb = scrollbarEl?.querySelector("[b-swiper-scrollbar-thumb]");
    const hoverEnabled = root.getAttribute("b-swiper-hover") !== "false";

    // Breakpoint (optional)
    const bpAttr = (cardsContainer.getAttribute("b-swiper-breakpoint") ?? root.getAttribute("b-swiper-breakpoint") ?? "")
      .trim()
      .toLowerCase();
    const mq = BREAKPOINTS[bpAttr] ? window.matchMedia(BREAKPOINTS[bpAttr]) : null; // null = always on

    // Swiper finds its thumb by class; reuse the Webflow element if there is one.
    scrollbarThumb?.classList.add("swiper-scrollbar-drag");

    let cardsSwiper = null;
    let hovering = false;

    const slideEls = () => [...cardsContainer.querySelectorAll(".swiper-slide")];

    function setActive(i) {
      slideEls().forEach((slide, n) => {
        const on = n === i;
        slide.classList.toggle("cc-active", on); // slide keeps it (awards etc.)
        slide.querySelectorAll("[b-swiper-active]").forEach((el) => el.classList.toggle("cc-active", on)); // circle gets it too
      });
    }

    // offsetWidth ignores margins — include the trailing one, or we reserve
    // too much room and Swiper gains a snap point past the last slide.
    function outerWidth(el) {
      const cs = getComputedStyle(el);
      return el.offsetWidth + parseFloat(cs.marginRight || 0);
    }

    function computeOffsetAfter() {
      const slides = slideEls();
      const lastSlide = slides[slides.length - 1];
      if (!lastSlide) return 0;
      return Math.max(cardsContainer.offsetWidth - outerWidth(lastSlide), 0);
    }

    // Every snap point is a real slide position, nothing in between or beyond.
    function lockSnapsToSlides() {
      if (cardsSwiper?.slidesGrid?.length) {
        cardsSwiper.snapGrid = cardsSwiper.slidesGrid.slice();
      }
    }

    function syncUI() {
      if (!cardsSwiper) return;
      const total = cardsSwiper.slides.length;
      if (!hovering) setActive(cardsSwiper.activeIndex);
      cardsPrevEl?.classList.toggle("swiper-button-disabled", cardsSwiper.activeIndex <= 0);
      cardsNextEl?.classList.toggle("swiper-button-disabled", cardsSwiper.activeIndex >= total - 1);
    }

    function refresh() {
      if (!cardsSwiper) return;
      cardsSwiper.params.slidesOffsetAfter = computeOffsetAfter();
      cardsSwiper.update(); // also re-sizes the scrollbar thumb
      lockSnapsToSlides();
      syncUI();
    }

    refreshers.push(refresh);

    // ---- Handlers (named so they can be removed on disable) ----
    const onNext = (e) => {
      e.preventDefault();
      cardsSwiper?.slideNext();
    };

    const onPrev = (e) => {
      e.preventDefault();
      cardsSwiper?.slidePrev();
    };

    const onOver = (e) => {
      if (!e.target.closest(".swiper-slide")) return;
      hovering = true;
      setActive(-1);
    };

    const onOut = (e) => {
      if (!e.target.closest(".swiper-slide")) return;
      if (e.relatedTarget?.closest?.(".swiper-slide")) return; // slide → slide
      hovering = false;
      if (cardsSwiper) setActive(cardsSwiper.activeIndex);
    };

    // ---- Enable ----
    function enable() {
      if (cardsSwiper) return;
      hovering = false;

      cardsSwiper = new Swiper(cardsContainer, {
        speed: SPEED,
        cssEase: "cubic-bezier(0.625, 0.05, 0, 1)",
        slidesPerView: "auto",
        spaceBetween: SPACE_BETWEEN,
        slidesOffsetAfter: computeOffsetAfter(),
        watchOverflow: true,
        observer: true,
        observeParents: true,
        scrollbar: scrollbarEl ? { el: scrollbarEl, draggable: true, snapOnRelease: true } : false,
        // no `navigation` — we handle the buttons ourselves
      });

      // Swiper rebuilds snapGrid inside update/resize, so re-lock it afterwards.
      cardsSwiper.on("update resize observerUpdate", lockSnapsToSlides);
      cardsSwiper.on("slideChange update resize observerUpdate transitionEnd", syncUI);

      cardsNextEl?.addEventListener("click", onNext);
      cardsPrevEl?.addEventListener("click", onPrev);

      if (hoverEnabled) {
        cardsContainer.addEventListener("mouseover", onOver);
        cardsContainer.addEventListener("mouseout", onOut);
      }

      refresh();
    }

    // ---- Disable ----
    function disable() {
      if (!cardsSwiper) return;

      cardsNextEl?.removeEventListener("click", onNext);
      cardsPrevEl?.removeEventListener("click", onPrev);
      cardsContainer.removeEventListener("mouseover", onOver);
      cardsContainer.removeEventListener("mouseout", onOut);

      // true, true = delete the instance + remove inline styles
      cardsSwiper.destroy(true, true);
      cardsSwiper = null;
      hovering = false;

      // Clear state classes + the thumb's inline size/transform
      slideEls().forEach((slide) => {
        slide.classList.remove("cc-active");
        slide.querySelectorAll("[b-swiper-active]").forEach((el) => el.classList.remove("cc-active"));
      });
      cardsPrevEl?.classList.remove("swiper-button-disabled");
      cardsNextEl?.classList.remove("swiper-button-disabled");
      scrollbarThumb?.removeAttribute("style");
    }

    // ---- Switch on breakpoint ----
    if (!mq) {
      enable(); // no breakpoint set: always on
    } else {
      const sync = () => (mq.matches ? enable() : disable());
      mq.addEventListener("change", sync);
      sync();
    }
  });

  // One shared load/resize listener for every instance on the page (refresh()
  // no-ops for disabled instances) instead of a listener per slider.
  if (refreshers.length) {
    const refreshAll = () => refreshers.forEach((refresh) => refresh());
    window.addEventListener("load", refreshAll);
    window.addEventListener("resize", () => requestAnimationFrame(refreshAll));
  }
}
