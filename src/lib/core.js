/**
 * Shared lifecycle helpers, ported 1:1 from the Slater file.
 *
 * safe(): a module that throws only takes itself down; the rest keeps
 * running. Failures go to console + dataLayer (event name kept as
 * "slater_module_failed" since existing GTM triggers key off it).
 *
 * onReady(): runs fn now if the DOM is already parsed, otherwise on
 * DOMContentLoaded.
 *
 * afterGeo(): runs fn once the geo script has revealed the page
 * (immediately if it never hid it), with a 3s backup timeout.
 *
 * whenReady(): polls until check() is true, then runs fn (with a backup
 * timeout so a dependency that never shows up doesn't hang everything
 * forever). Needed because Webflow's native GSAP integration doesn't load
 * like a plain ordered <script defer> — it can still be loading after our
 * bundle's own defer script has already executed, so "defer means it's
 * ready" doesn't hold for it the way it does for our other libraries.
 */

const reportedFailures = new Set();

export function safe(name, fn, opts) {
  try {
    return fn();
  } catch (err) {
    console.error("[site] module failed:", name, err);
    if (!reportedFailures.has(name)) {
      reportedFailures.add(name);
      (window.dataLayer = window.dataLayer || []).push({
        event: "slater_module_failed",
        module: name,
        message: String((err && err.message) || err),
      });
    }
    // A reveal module failing means content could stay hidden: show everything.
    if (opts && opts.reveal && window.__animFail) window.__animFail("module:" + name);
  }
}

export function onReady(fn) {
  const d = document;
  return d.readyState === "loading"
    ? d.addEventListener("DOMContentLoaded", fn, { once: true })
    : fn();
}

export function afterGeo(fn) {
  let ran = false;
  const go = () => {
    if (!ran) {
      ran = true;
      fn();
    }
  };
  if (!document.documentElement.classList.contains("geo-hiding") || window.__geoShown) return go();
  window.addEventListener("geo:shown", go, { once: true });
  setTimeout(go, 3000); // backup in case the event never comes
}

export function whenReady(check, fn, { timeout = 5000, interval = 30 } = {}) {
  const start = Date.now();
  (function poll() {
    if (check()) return fn();
    if (Date.now() - start >= timeout) return fn(); // give up; checkDependencies() reports what's still missing
    setTimeout(poll, interval);
  })();
}
