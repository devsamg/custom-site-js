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
