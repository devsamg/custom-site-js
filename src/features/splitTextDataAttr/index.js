import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

const splitConfigDataAttr = {
  heading: { type: "words", duration: 0.6, stagger: 0.06 },
  body: { type: "lines", duration: 0.8, stagger: 0.08 },
};

function animateSplitTextGSAP(el, config) {
  window.SplitText.create(el, {
    type: config.type,
    mask: config.type,
    autoSplit: true,
    linesClass: "line",
    wordsClass: "word",
    onSplit: function (instance) {
      gsap.set(el, { autoAlpha: 1 });
      const targets = config.type === "words" ? instance.words : instance.lines;
      return gsap.from(targets, {
        yPercent: 110,
        duration: config.duration,
        stagger: config.stagger,
        ease: "expo.out",
        scrollTrigger: {
          trigger: el,
          start: "top 80%",
          once: true,
        },
      });
    },
  });
}

/**
 * Same mask/reveal pattern as maskTextReveal, but for [data-split="heading"]
 * / [data-split="body"] markup instead of [b-split-heading]/[b-split-body].
 */
export function initSplitTextDataAttr() {
  const headings = document.querySelectorAll("[data-split='heading']");
  const bodies = document.querySelectorAll("[data-split='body']");
  if (!headings.length && !bodies.length) return;

  // Reduced motion: no mask/slide reveal, just make sure the text is visible.
  if (prefersReducedMotion()) {
    gsap.set([...headings, ...bodies], { autoAlpha: 1 });
    return;
  }

  headings.forEach((el) => animateSplitTextGSAP(el, splitConfigDataAttr.heading));
  bodies.forEach((el) => animateSplitTextGSAP(el, splitConfigDataAttr.body));
}
