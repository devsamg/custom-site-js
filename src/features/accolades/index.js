import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

/**
 * Accolades centered slider — LOOPED
 * ----------------------------------
 * - N items (7), 5 visible, centre item is active.
 * - Loop: clones the items on both sides → [clones | originals | clones].
 *   After each animation, silently hands the active state to the middle copy
 *   so we always have a full buffer of items to animate into.
 * - Active item has its own width (defined in CSS via the active class).
 *   Neighbours translate outward when the active grows, because we animate
 *   width + track translateX together.
 * - Inputs: swipe (pointer), click on a card, click on a bullet.
 * - N bullets (one per original item). Active bullet = current original index.
 *   Bullet clicks take the shortest path (through clones if it's faster).
 *
 * Positioning notes (why this isn't just `index * (width + gap)`):
 *   1. Spacing is MEASURED from the live DOM (`step`), not assumed, so a gap
 *      set in rem / % / a breakpoint override still works.
 *   2. The track's starting offset inside the wrapper is measured
 *      (`originOffset`), so wrapper padding / border / justify-content can't
 *      push everything sideways.
 *   3. Widths are read as border-box but written as inline `width`, which is
 *      CONTENT-box unless the card sets `box-sizing: border-box`. The
 *      `*Adjust` values compensate for that difference.
 *   4. Anything that reads a width must do so with CSS transitions disabled —
 *      otherwise the rect read right after adding the active class returns the
 *      PRE-transition value. See `withoutTransitions()`, and note that
 *      `calibrate()` deliberately uses the measured `activeWidth` rather than
 *      the live rect width for exactly this reason.
 *   5. `calibrate()` measures whatever residual error is left and folds it in,
 *      as a backstop for anything the arithmetic can't see (sub-pixel gaps,
 *      a scaled ancestor, scrollbar width...).
 *
 * DOM expectations (Webflow):
 *   [b-swiper-accolades]
 *     [b-swiper-accolades-wrapper]   ← viewport, overflow: hidden
 *       [b-swiper-accolades-list]    ← flex track, gap (GSAP translates this)
 *         [b-swiper-accolades-item] × N
 *     [b-swiper-accolades="control"]
 *       [data-centered-slider="bullets"]  ← bullet template (duplicated as siblings)
 */
export function initAccolades() {
  // ---- Config you might tweak ----------------------------------------------
  const ACTIVE_CLASS = "is-active";
  const BULLET_ACTIVE_CLASS = "is-active";
  const VISIBLE_COUNT = 5;
  const DURATION = prefersReducedMotion() ? 0 : 0.4;
  const EASE = "power2.inOut";
  const SWIPE_THRESHOLD = 40;
  const RESIZE_DEBOUNCE = 150;
  const OFFSET_X = 0; // manual nudge in px (+ right / - left)
  // --------------------------------------------------------------------------

  // ---- Pure DOM helpers (no slider state) ----------------------------------

  /**
   * Run `fn` with CSS transitions disabled on `target` (an element or array),
   * then commit the transition-free state and restore the previous values.
   * Anything that reads or writes a width mid-flight needs this.
   */
  function withoutTransitions(target, fn) {
    const els = Array.isArray(target) ? target : [target];
    const previous = els.map((el) => el.style.transition);
    els.forEach((el) => (el.style.transition = "none"));
    try {
      return fn();
    } finally {
      void els[0].offsetWidth; // commit before transitions come back
      els.forEach((el, i) => (el.style.transition = previous[i]));
    }
  }

  /**
   * How much wider the rendered border box is than the inline `width` we set.
   * Zero when the card uses border-box sizing (the sane case).
   */
  function boxAdjust(el) {
    const cs = getComputedStyle(el);
    if (cs.boxSizing === "border-box") return 0;
    return (
      (parseFloat(cs.paddingLeft) || 0) +
      (parseFloat(cs.paddingRight) || 0) +
      (parseFloat(cs.borderLeftWidth) || 0) +
      (parseFloat(cs.borderRightWidth) || 0)
    );
  }

  /** The inline width value that RENDERS as the given border-box width. */
  function inlineWidth(borderBoxWidth, adjust) {
    return Math.max(0, borderBoxWidth - adjust);
  }

  function setWidth(el, borderBoxWidth, adjust) {
    gsap.set(el, { width: inlineWidth(borderBoxWidth, adjust) });
  }

  /** Horizontal centre of a wrapper's content box, relative to its own left edge. */
  function contentCentre(el, rect) {
    const cs = getComputedStyle(el);
    const bL = parseFloat(cs.borderLeftWidth) || 0;
    const bR = parseFloat(cs.borderRightWidth) || 0;
    const pL = parseFloat(cs.paddingLeft) || 0;
    const pR = parseFloat(cs.paddingRight) || 0;
    return bL + pL + (rect.width - bL - bR - pL - pR) / 2;
  }

  // --------------------------------------------------------------------------

  function init() {
    const root =
      document.querySelector('[b-swiper-accolades=""]') ||
      Array.from(document.querySelectorAll("[b-swiper-accolades]")).find(
        (el) => el.getAttribute("b-swiper-accolades") !== "control"
      );
    if (!root) return;

    if (!gsap) {
      console.warn("[accolades-swiper] GSAP not found, aborting.");
      return;
    }

    const wrapper = root.querySelector("[b-swiper-accolades-wrapper]");
    const track = root.querySelector("[b-swiper-accolades-list]");
    const originals = Array.from(root.querySelectorAll("[b-swiper-accolades-item]"));
    const controls = root.querySelector('[b-swiper-accolades="control"]');
    const bulletTemplate = controls ? controls.querySelector('[data-centered-slider="bullets"]') : null;

    if (!wrapper || !track || originals.length < VISIBLE_COUNT) return;

    const N = originals.length;

    // --- Build extended track: [left clones | originals | right clones] ------

    function cloneRow() {
      return originals.map((el) => {
        const c = el.cloneNode(true);
        c.classList.remove(ACTIVE_CLASS);
        return c;
      });
    }

    function appendRow(row, before) {
      const frag = document.createDocumentFragment();
      row.forEach((el) => frag.appendChild(el));
      if (before) track.insertBefore(frag, track.firstChild);
      else track.appendChild(frag);
      return row;
    }

    // Extended items array, indices 0..3N-1. Originals occupy [N, 2N).
    const items = [...appendRow(cloneRow(), true), ...originals, ...appendRow(cloneRow(), false)];

    // --- State ---------------------------------------------------------------
    let activeIdx = N + Math.floor(N / 2); // start centred on the middle original
    let baseWidth = 0; // border-box width of an inactive card
    let activeWidth = 0; // border-box width of the active card
    let baseAdjust = 0; // px content-box adds on top of an inline width (inactive)
    let activeAdjust = 0; // ...same, for the active card
    let step = 0; // measured distance between card left edges (width + real gap)
    let originOffset = 0; // items[0].left relative to wrapper.left, at x = 0
    let calibration = 0; // residual correction measured from the live DOM
    let isAnimating = false;
    let swipeTriggered = false;
    const bullets = [];

    /** Map any extended index back to its original index. */
    function originalIdx(idx) {
      return ((idx % N) + N) % N;
    }

    /** The middle-copy index this one settles onto after an animation. */
    function settledIdx(idx) {
      if (idx < N) return idx + N;
      if (idx >= 2 * N) return idx - N;
      return idx;
    }

    // --- Measurement ---------------------------------------------------------

    /** Read widths, spacing and track origin from the live DOM. */
    function measure() {
      withoutTransitions(items, () => {
        // Natural geometry: no inline width, no active class, no flex shrink.
        items.forEach((el) => {
          el.style.width = "";
          el.style.flex = "0 0 auto";
          el.classList.remove(ACTIVE_CLASS);
        });
        void items[0].offsetWidth;

        baseWidth = items[0].getBoundingClientRect().width;
        baseAdjust = boxAdjust(items[0]);

        // Real spacing + track origin, with the translate zeroed out.
        const prevX = Number(gsap.getProperty(track, "x")) || 0;
        gsap.set(track, { x: 0 });
        const wRect = wrapper.getBoundingClientRect();
        const r0 = items[0].getBoundingClientRect();
        const r1 = items[1].getBoundingClientRect();
        originOffset = r0.left - wRect.left;
        step = r1.left - r0.left;
        gsap.set(track, { x: prevX });

        // Active geometry. Transitions are off, so this is the real target width.
        items[0].classList.add(ACTIVE_CLASS);
        void items[0].offsetWidth;
        activeWidth = items[0].getBoundingClientRect().width;
        activeAdjust = boxAdjust(items[0]);
        items[0].classList.remove(ACTIVE_CLASS);

        items.forEach((el) => (el.style.flex = ""));
      });

      if (activeWidth === baseWidth) {
        console.warn(
          "[accolades-swiper] Active width equals base width — " +
            `"${ACTIVE_CLASS}" does not appear to set a width in CSS.`
        );
      }
    }

    // --- Positioning ---------------------------------------------------------

    function trackX(idx) {
      const wRect = wrapper.getBoundingClientRect();
      const itemCentre = originOffset + idx * step + activeWidth / 2;
      return contentCentre(wrapper, wRect) - itemCentre + calibration;
    }

    /**
     * Place the track with the raw formula, measure how far off the active card
     * actually landed, and keep that residual as a permanent correction.
     */
    function calibrate() {
      calibration = 0;
      gsap.set(track, { x: trackX(activeIdx) });

      const wRect = wrapper.getBoundingClientRect();
      const rect = items[activeIdx].getBoundingClientRect();

      // Use the MEASURED activeWidth, not rect.width: if a CSS width transition
      // is mid-flight, rect.width is still the pre-transition value and the
      // error gets baked in permanently. rect.left is safe — it only depends on
      // the items before this one, which are all sitting at baseWidth.
      const actualCentre = rect.left - wRect.left + activeWidth / 2;

      calibration = contentCentre(wrapper, wRect) - actualCentre + OFFSET_X;
      gsap.set(track, { x: trackX(activeIdx) });
    }

    /** Apply widths + active class for the current state, then position the track. */
    function applyLayout() {
      items.forEach((el, i) => {
        gsap.set(el, { flexShrink: 0 });
        el.classList.toggle(ACTIVE_CLASS, i === activeIdx);
        if (i === activeIdx) setWidth(el, activeWidth, activeAdjust);
        else setWidth(el, baseWidth, baseAdjust);
      });
      gsap.set(track, { x: trackX(activeIdx) });
    }

    function refresh() {
      measure();
      applyLayout();
      calibrate();
    }

    // --- Bullets (duplicate the template as siblings) ------------------------

    function buildBullets() {
      if (!bulletTemplate) return;
      const parent = bulletTemplate.parentNode;

      function prepBullet(el, i) {
        el.classList.remove(BULLET_ACTIVE_CLASS);
        el.setAttribute("data-bullet-index", String(i));
        el.setAttribute("aria-label", `Go to slide ${i + 1}`);
        el.addEventListener("click", () => goToOriginal(i));
        bullets.push(el);
        return el;
      }

      let prev = prepBullet(bulletTemplate, 0);
      for (let i = 1; i < N; i++) {
        const bullet = prepBullet(bulletTemplate.cloneNode(false), i);
        parent.insertBefore(bullet, prev.nextSibling);
        prev = bullet;
      }
    }

    function updateBullets() {
      const current = originalIdx(activeIdx);
      bullets.forEach((b, i) => b.classList.toggle(BULLET_ACTIVE_CLASS, i === current));
    }

    // --- Navigation ----------------------------------------------------------

    /**
     * Put the active class on the settle target NOW, with transitions disabled,
     * so the silent hand-over later fires no transition. Its inline width is
     * corrected so it still RENDERS at baseWidth — an active class can change
     * padding, which would otherwise nudge everything after it mid-animation.
     */
    function primeSettleTarget(idx) {
      const el = items[idx];
      withoutTransitions(el, () => {
        el.classList.add(ACTIVE_CLASS);
        setWidth(el, baseWidth, activeAdjust);
      });
    }

    /**
     * Hand the active state from the clone we animated to over to the middle
     * copy. Clones render identical content, so the jump is invisible.
     */
    function settle(landed, settled) {
      if (settled !== landed) {
        // Strip the clone with transitions off, so its own deactivation
        // transition can't be glimpsed before the translate moves it off-screen.
        const clone = items[landed];
        withoutTransitions(clone, () => {
          setWidth(clone, baseWidth, baseAdjust);
          clone.classList.remove(ACTIVE_CLASS);
        });

        activeIdx = settled;
        setWidth(items[activeIdx], activeWidth, activeAdjust);
        gsap.set(track, { x: trackX(activeIdx) });
      }
      isAnimating = false;
    }

    function goTo(target) {
      if (isAnimating || target === activeIdx) return;
      if (target < 0 || target >= items.length) return;

      const from = activeIdx;
      const settled = settledIdx(target);
      activeIdx = target;

      items[from].classList.remove(ACTIVE_CLASS);
      items[target].classList.add(ACTIVE_CLASS);
      if (settled !== target) primeSettleTarget(settled);

      isAnimating = true;

      gsap
        .timeline({ onComplete: () => settle(target, settled) })
        .to(items[from], { width: inlineWidth(baseWidth, baseAdjust), duration: DURATION, ease: EASE }, 0)
        .to(items[target], { width: inlineWidth(activeWidth, activeAdjust), duration: DURATION, ease: EASE }, 0)
        .to(track, { x: trackX(target), duration: DURATION, ease: EASE }, 0);

      updateBullets();
    }

    /** Shortest-path navigation to an original index (through clones if closer). */
    function goToOriginal(idx) {
      const candidates = [idx, idx + N, idx + 2 * N];
      const best = candidates.reduce((a, b) => (Math.abs(activeIdx - b) < Math.abs(activeIdx - a) ? b : a));
      goTo(best);
    }

    const next = () => goTo(activeIdx + 1);
    const prev = () => goTo(activeIdx - 1);

    // --- Swipe ---------------------------------------------------------------

    let startX = null;
    let startY = null;

    function onPointerDown(e) {
      if (isAnimating) return;
      startX = e.clientX;
      startY = e.clientY;
      swipeTriggered = false;
    }

    function onPointerMove(e) {
      if (startX === null || swipeTriggered) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
        swipeTriggered = true;
        startX = null;
        if (dx < 0) next();
        else prev();
      }
    }

    function onPointerUp() {
      startX = null;
    }

    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", onPointerUp);
    root.addEventListener("pointercancel", onPointerUp);

    // --- Click a non-active card to centre it --------------------------------

    items.forEach((el, i) => {
      el.addEventListener("click", (e) => {
        if (swipeTriggered) return;
        if (e.target.closest("a, button")) return;
        if (i === activeIdx) return;
        goToOriginal(originalIdx(i));
      });
    });

    // --- Re-measure on resize / late font load -------------------------------

    let refreshTimer;
    function scheduleRefresh(delay = RESIZE_DEBOUNCE) {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        if (isAnimating) {
          scheduleRefresh(); // retry once the animation is done
          return;
        }
        refresh();
      }, delay);
    }

    let lastViewportWidth = window.innerWidth;

    window.addEventListener("resize", () => {
      if (window.innerWidth === lastViewportWidth) return; // height-only (address bar), ignore
      lastViewportWidth = window.innerWidth;
      scheduleRefresh();
    });

    // Web fonts landing after boot change card widths, and nothing else re-reads.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => scheduleRefresh(0));
    }

    // --- Boot ----------------------------------------------------------------

    buildBullets();
    refresh();
    updateBullets();
  }

  init();
}
