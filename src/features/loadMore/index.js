import { prefersReducedMotion } from "../../utils.js";

/**
 * CMS load-more, paired with cmsFilter — shares [data-filter-group] /
 * [data-filter-name] / [data-filter-status]. transitionDelay must stay in
 * sync with cmsFilter's (and the CSS transition it matches).
 */
export function initLoadMore() {
  const transitionDelay = prefersReducedMotion() ? 0 : 300;
  const groups = [...document.querySelectorAll("[data-filter-group]")];

  groups.forEach((group) => {
    const perLoad = parseInt(group.getAttribute("b-loadmore-item"), 10) || 0;
    if (!perLoad) return; // no load-more configured on this group

    const btn = group.querySelector("[b-loadmore-btn]");
    const items = [...group.querySelectorAll("[data-filter-name]")];
    if (!items.length) return;

    let visibleCount = perLoad;

    // Items eligible to show = matched by the filter (or not-yet-filtered on first paint)
    const eligible = () =>
      items.filter((el) => {
        const s = el.getAttribute("data-filter-status");
        return s === "active" || s === null || s === "";
      });

    const apply = () => {
      const list = eligible();
      list.forEach((el, i) => {
        const show = i < visibleCount;
        el.setAttribute("b-loadmore-visible", show ? "true" : "false");

        // Prime shown items so their first filter click fades.
        // Only when the filter hasn't assigned a status yet — the filter
        // owns data-filter-status once it runs, and this becomes a no-op.
        const s = el.getAttribute("data-filter-status");
        if (show && (s === null || s === "")) {
          el.setAttribute("data-filter-status", "active");
          el.setAttribute("aria-hidden", "false");
        }
      });
      if (btn) btn.style.display = list.length > visibleCount ? "" : "none";
    };

    // Load more → reveal the next batch
    if (btn) {
      btn.addEventListener("click", () => {
        visibleCount += perLoad;
        apply();
      });
    }

    // Filter changed → reset to first batch, re-apply once the filter transition settles
    group.addEventListener("click", (e) => {
      const filterBtn = e.target.closest("[data-filter-target]");
      if (!filterBtn || !group.contains(filterBtn)) return;
      visibleCount = perLoad; // ← delete this line to keep the count across filters
      setTimeout(apply, transitionDelay + 40);
    });

    apply(); // initial cap (prevents a flash of all items)
    setTimeout(apply, transitionDelay + 40); // re-cap after the filter's own init paint('all')
  });
}
