/**
 * Flags the first [.c-spacing] element on the page so CSS can treat it
 * differently (e.g. no top margin right after the nav).
 */
export function initFirstSpacer() {
  document.querySelector(".c-spacing")?.classList.add("is-first-spacing");
}
