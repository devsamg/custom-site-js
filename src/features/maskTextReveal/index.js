import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

const splitConfig = {
  lines: { duration: 0.8, stagger: 0.08 },
  words: { duration: 0.6, stagger: 0.06 },
};

/**
 * Line/word mask reveal for [b-split-heading]/[b-split-body]. Heading with
 * b-split-heading="hero" animates immediately on load (no scroll trigger);
 * everything else reveals on scroll. SplitText is read off window since
 * it's loaded as its own <script>, registered in registerGsapPlugins().
 */
export function initMaskTextReveal() {
  const headings = document.querySelectorAll("[b-split-heading]");
  const bodies = document.querySelectorAll("[b-split-body]");
  if (!headings.length && !bodies.length) return;

  // Reduced motion: no mask/slide reveal, just make sure the text is visible.
  if (prefersReducedMotion()) {
    gsap.set([...headings, ...bodies], { autoAlpha: 1 });
    return;
  }

  const SplitText = window.SplitText;

  headings.forEach((el) => {
    const isHero = el.getAttribute("b-split-heading") === "hero";
    SplitText.create(el, {
      type: "lines, words",
      mask: "lines",
      autoSplit: true,
      linesClass: "line",
      wordsClass: "word",
      onSplit: function (instance) {
        gsap.set(el, { autoAlpha: 1 });
        return gsap.from(instance.words, {
          yPercent: 110,
          duration: splitConfig.words.duration,
          stagger: splitConfig.words.stagger,
          ease: "expo.out",
          delay: isHero ? 0.1 : 0,
          ...(isHero
            ? {}
            : {
                scrollTrigger: {
                  trigger: el,
                  start: "clamp(top 80%)",
                  once: true,
                },
              }),
        });
      },
    });
  });

  bodies.forEach((el) => {
    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      autoSplit: true,
      linesClass: "line",
      onSplit: function (instance) {
        gsap.set(el, { autoAlpha: 1 });
        return gsap.from(instance.lines, {
          yPercent: 110,
          duration: splitConfig.lines.duration,
          stagger: splitConfig.lines.stagger,
          ease: "expo.out",
          scrollTrigger: {
            trigger: el,
            start: "clamp(top 80%)",
            once: true,
          },
        });
      },
    });
  });
}
