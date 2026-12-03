import { initSmoothScroll } from "./lib/smoothScroll.js";
import { initExampleFeature } from "./features/exampleFeature/index.js";

function init() {
  initSmoothScroll();
  initExampleFeature();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
