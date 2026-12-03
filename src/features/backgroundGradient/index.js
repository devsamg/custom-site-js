import { gsap } from "gsap";

/**
 * Scroll-scrubbed background color transitions on [data-body], driven by
 * [data-gradient="one"] and [data-gradient="two"] trigger sections.
 */
export function initBackgroundGradient() {
  const body = document.querySelector("[data-body]");
  if (!body) return;

  const isMobile = window.innerWidth < 768;

  // First gradient: #000105 -> #07235A -> #fff
  const gradientOne = document.querySelector("[data-gradient='one']");
  if (gradientOne) {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: gradientOne,
        start: "top center",
        end: isMobile ? "bottom top" : "bottom 10%",
        scrub: 1,
      },
    });

    tl.to(body, {
      backgroundColor: "#07235A",
      duration: 0.5,
      ease: "none",
      immediateRender: false,
    }).to(body, {
      backgroundColor: "#fff",
      duration: 0.5,
      ease: "none",
      immediateRender: false,
    });
  }

  // Second gradient: #fff -> #EAF0FE
  const gradientTwo = document.querySelector("[data-gradient='two']");
  if (gradientTwo) {
    gsap.fromTo(
      body,
      { backgroundColor: "#fff" },
      {
        backgroundColor: "#EAF0FE",
        ease: "none",
        immediateRender: false,
        scrollTrigger: {
          trigger: gradientTwo,
          start: "top center",
          end: isMobile ? "bottom top" : "bottom center",
          scrub: 1,
        },
      }
    );
  }
}
