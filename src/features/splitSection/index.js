import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

/**
 * Accordion-style split section. ScrollTrigger opens the first item once
 * the wrapper hits 50% of the viewport. ScrollTrigger is read off window
 * since it's loaded as its own <script>.
 */
export function initSplitSection() {
  const wrappers = document.querySelectorAll("[b-split-wrapper]");
  if (!wrappers.length) return;

  wrappers.forEach((wrapper) => {
    const items = wrapper.querySelectorAll("[b-split-item]");
    if (!items.length) return;

    function closeItem(item) {
      const nav = item.querySelector("[b-split-nav]");
      const toggle = item.querySelector("[b-split-toggle]");
      const activeEls = item.querySelectorAll("[b-split-active]");
      if (nav) gsap.to(nav, { height: 0, duration: prefersReducedMotion() ? 0 : 0.3, ease: "power2.out" });
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      item.classList.remove("is-active");
      activeEls.forEach((el) => el.classList.remove("cc-active"));
    }

    function openItem(item) {
      const nav = item.querySelector("[b-split-nav]");
      const toggle = item.querySelector("[b-split-toggle]");
      const activeEls = item.querySelectorAll("[b-split-active]");
      if (!nav || !toggle) return;
      gsap.set(nav, { height: "auto" });
      const fullHeight = nav.scrollHeight;
      gsap.set(nav, { height: 0 });
      gsap.to(nav, { height: fullHeight, duration: prefersReducedMotion() ? 0 : 0.3, ease: "power2.out" });
      toggle.setAttribute("aria-expanded", "true");
      item.classList.add("is-active");
      activeEls.forEach((el) => el.classList.add("cc-active"));
    }

    // Set all closed initially
    items.forEach((item) => {
      const nav = item.querySelector("[b-split-nav]");
      const toggle = item.querySelector("[b-split-toggle]");
      if (nav) gsap.set(nav, { height: 0 });
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      toggle?.addEventListener("click", () => {
        if (item.classList.contains("is-active")) return;
        items.forEach((i) => i !== item && closeItem(i));
        openItem(item);
      });
    });

    // ScrollTrigger opens first item when wrapper hits 50% of viewport
    window.ScrollTrigger?.create({
      trigger: wrapper,
      start: "top 50%",
      once: true,
      onEnter: () => {
        items.forEach((i) => i !== items[0] && closeItem(i));
        openItem(items[0]);
      },
    });
  });
}
