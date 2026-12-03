/**
 * Logo marquee driven by translate3d + rAF (not CSS @keyframes), so speed
 * can ease in/out on hover and pause when offscreen. Clones enough copies
 * of the list to always fill the container width + one loop.
 */
export function initCssMarquee() {
  const DEFAULT_SPEED = 30; // px per second
  const EASE_RATE = 8; // higher = snappier start/stop on hover
  const tabletMQ = window.matchMedia("(max-width: 991.98px)");
  const reducedMQ = window.matchMedia("(prefers-reduced-motion: reduce)");

  const instances = [];
  let rafId = null;
  let lastTime = 0;

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    let keepGoing = false;
    for (const m of instances) if (m.update(dt)) keepGoing = true;
    rafId = keepGoing ? requestAnimationFrame(tick) : null;
  }

  function wake() {
    if (rafId !== null) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  class Marquee {
    constructor(el) {
      this.el = el;
      this.mode = el.dataset.cssMarquee || "";
      this.originals = Array.from(el.querySelectorAll("[data-css-marquee-list]"));
      if (!this.originals.length) return;
      this.host = this.originals[0].parentElement; // lists may be nested; track goes where they live

      // Speed (px/s): list attribute wins, then the marquee element, then default.
      this.speed =
        parseFloat(this.originals[0].dataset.cssMarqueeSpeed) ||
        parseFloat(el.dataset.cssMarqueeSpeed) ||
        DEFAULT_SPEED;
      this.dir = el.dataset.cssMarqueeDirection === "right" ? 1 : -1;

      this.track = null;
      this.clones = [];
      this.loopWidth = 0;
      this.pos = 0;
      this.visible = false;
      this.factor = this.mode === "hover" ? 0 : 1; // current speed multiplier (eased)
      this.target = this.factor; // desired speed multiplier
      this.rebuildQueued = false;

      this.originals.forEach((list) => {
        list.style.animation = "none"; // disable any legacy CSS keyframe animation
        list.querySelectorAll('img[loading="lazy"]').forEach((img) => (img.loading = "eager"));
      });

      el.style.overflow = "hidden";

      // Rebuild whenever geometry changes.
      this.ro = new ResizeObserver(() => this.queueRebuild());
      this.ro.observe(el);
      this.originals.forEach((l) => this.ro.observe(l));

      // Pause when offscreen.
      this.io = new IntersectionObserver(
        (entries) => {
          this.visible = entries[entries.length - 1].isIntersecting;
          if (this.visible) wake();
        },
        { rootMargin: "100px" }
      );
      this.io.observe(el);

      if (this.mode === "hover") {
        el.addEventListener("mouseenter", () => {
          this.target = 1;
          wake();
        });
        el.addEventListener("mouseleave", () => {
          this.target = 0;
          wake();
        });
      }

      instances.push(this);
      this.build();
    }

    isEnabled() {
      if (reducedMQ.matches) return false;
      if (this.mode === "tablet" && !tabletMQ.matches) return false;
      return true;
    }

    queueRebuild() {
      if (this.rebuildQueued) return;
      this.rebuildQueued = true;
      requestAnimationFrame(() => {
        this.rebuildQueued = false;
        this.build();
      });
    }

    mount() {
      if (this.track) return;
      const track = document.createElement("div");
      const cs = getComputedStyle(this.host);
      const gap = cs.columnGap === "normal" ? "0px" : cs.columnGap;
      Object.assign(track.style, {
        display: "flex",
        flex: "none",
        flexWrap: "nowrap",
        width: "max-content",
        columnGap: gap,
        willChange: "transform",
        transform: "translate3d(0,0,0)",
      });
      this.host.insertBefore(track, this.originals[0]);
      this.originals.forEach((l) => {
        l.style.flexShrink = "0";
        track.appendChild(l);
      });
      this.track = track;
    }

    unmount() {
      this.clones.forEach((c) => c.remove());
      this.clones = [];
      if (this.track) {
        this.originals.forEach((l) => {
          l.style.flexShrink = "";
          this.host.insertBefore(l, this.track);
        });
        this.track.remove();
        this.track = null;
      }
      this.loopWidth = 0;
      this.pos = 0;
    }

    addCloneGroup() {
      const group = this.originals.map((l) => {
        const c = l.cloneNode(true);
        c.removeAttribute("data-css-marquee-list"); // clones are never re-queried as lists
        c.setAttribute("data-css-marquee-clone", "");
        c.setAttribute("aria-hidden", "true");
        c.setAttribute("inert", "");
        c.style.animation = "none";
        this.track.appendChild(c);
        this.clones.push(c);
        return c;
      });
      return group;
    }

    build() {
      if (!this.isEnabled()) {
        this.unmount();
        return;
      }

      this.mount();
      this.clones.forEach((c) => c.remove());
      this.clones = [];
      this.track.style.transform = "translate3d(0,0,0)";

      const containerWidth = this.el.getBoundingClientRect().width;
      if (!containerWidth) {
        this.loopWidth = 0;
        return;
      } // hidden; retried by ResizeObserver

      // Measure the true loop distance: original -> its clone, gaps included.
      const firstGroup = this.addCloneGroup();
      const loop = firstGroup[0].getBoundingClientRect().left - this.originals[0].getBoundingClientRect().left;
      if (loop < 1) {
        // nothing measurable yet (images not laid out)
        this.clones.forEach((c) => c.remove());
        this.clones = [];
        this.loopWidth = 0;
        return;
      }

      // Need total width >= loop + container so the viewport never runs out.
      const groupsNeeded = Math.ceil(containerWidth / loop) + 1;
      for (let i = 2; i < groupsNeeded; i++) this.addCloneGroup();

      this.loopWidth = loop;
      this.pos = this.pos % loop;
      this.apply();
      if (this.visible) wake();
    }

    apply() {
      const x = this.dir < 0 ? -this.pos : this.pos - this.loopWidth;
      this.track.style.transform = `translate3d(${x}px,0,0)`;
    }

    update(dt) {
      if (!this.visible || !this.track || !this.loopWidth || !this.isEnabled()) return false;

      const diff = this.target - this.factor;
      this.factor += diff * (1 - Math.exp(-dt * EASE_RATE));
      if (Math.abs(this.target - this.factor) < 0.001) this.factor = this.target;

      this.pos = (this.pos + this.speed * this.factor * dt) % this.loopWidth;
      this.apply();

      return this.target > 0 || this.factor > 0;
    }
  }

  document.querySelectorAll("[data-css-marquee]").forEach((el) => {
    if (el.dataset.cssMarqueeInit) return;
    el.dataset.cssMarqueeInit = "true";
    new Marquee(el);
  });

  if (!instances.length) return;

  const rebuildAll = () => instances.forEach((m) => m.queueRebuild());
  tabletMQ.addEventListener("change", () => {
    rebuildAll();
    wake();
  });
  reducedMQ.addEventListener("change", rebuildAll);
  window.addEventListener("load", rebuildAll); // final pass once all images are loaded
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuildAll);
}
