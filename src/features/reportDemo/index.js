import { gsap } from "gsap";
import { prefersReducedMotion } from "../../utils.js";

export function initReportDemo() {
  const instances = document.querySelectorAll("[b-demo-component]");

  instances.forEach((instance) => {
    const button = instance.querySelector("[b-demo-button]");
    const wrapper = instance.querySelector("[b-demo-wrapper]");

    if (!button || !wrapper) return;

    button.addEventListener("click", () => {
      gsap.to(wrapper, {
        opacity: 0,
        duration: prefersReducedMotion() ? 0 : 0.5, // tweak for how noticeable you want it
        ease: "power1.out",
        onComplete: () => {
          wrapper.style.display = "none";
        },
      });
    });
  });
}
