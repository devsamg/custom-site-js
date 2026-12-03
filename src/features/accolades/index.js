import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

/**
 * ============================================================================
 * INCOMPLETE — migration in progress.
 *
 * The Slater source for this module was pasted mid-migration and got cut off
 * inside measure(), right after:
 *   items[0].classList.add(ACTIVE_CLA...
 *
 * Everything below this point is a faithful port of what was received.
 * Still needed from the Slater source (same module, continuing from
 * measure()):
 *   - the rest of measure() (activeWidth, activeAdjust, calibration)
 *   - calibrate(), positionAt()/apply()-equivalent, goTo()/slideTo()
 *   - bullet creation + click handling
 *   - swipe/pointer handlers
 *   - resize handling (debounced, per RESIZE_DEBOUNCE)
 *   - the init()/mq wiring that actually calls init() (not visible yet either)
 *
 * Paste the remainder of this "accolades" safe() block and I'll finish
 * wiring it up.
 * ============================================================================
 *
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
 *
 * Requires GSAP 3 (already loaded on the page).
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
        // TODO: migration cut off here — paste the rest of measure() onward.
      });
    }

    // init() is incomplete below this point too — not wired up yet.
  }

  console.warn("[accolades] feature is only partially migrated — not initialized yet.");
}
