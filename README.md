# custom-site-js

Custom JavaScript for the Webflow site. Replaces the old Slater.app script —
code lives here, builds to a single bundle, and gets served to Webflow via
jsDelivr.

## Structure

```
src/
  main.js                     entry point — registers GSAP plugins, then onReady()-wraps every feature's init() in safe()
  utils.js                    framework-agnostic helpers: qs, qsa, prefersReducedMotion
  lib/
    core.js                    safe() error boundary, onReady(), afterGeo()
    depCheck.js                 reports missing gsap/ScrollTrigger/SplitText/Swiper/lottie
    reducedMotionCss.js         injects the prefers-reduced-motion CSS safety net
    registerGsapPlugins.js       registers SplitText/ScrollTrigger with gsap
    smoothScroll.js             Lenis init (disabled <992px or reduced motion)
  features/
    exampleFeature/             template for any future migration — copy this per new function
    firstSpacer/                flags the first .c-spacing element
    cmsFilter/                  CMS filtering (multi-group, single/multi target+name match)
    loadMore/                   CMS load-more, paired with cmsFilter
    cssMarquee/                 rAF-driven logo marquee (hover ease, offscreen pause)
    reportDemo/                 fade-out-and-hide demo gate
    splitSection/                accordion split section, ScrollTrigger auto-opens first item
    maskTextReveal/              line/word mask reveal for [b-split-heading]/[b-split-body]
    splitTextDataAttr/           same reveal pattern for [data-split="heading"|"body"]
    backgroundGradient/          scroll-scrubbed background color transitions
    heroSwiper/                  hero slider: thumbs, progress bars, GSAP line-reveal + image wipe
    swiperCards/                 multi-instance card slider, optional scrollbar/breakpoint gate
    accolades/                  ⚠️ partially migrated — see TODO in index.js, needs the rest of the Slater source
dist/
  main.js                      built bundle, committed to the repo, this is what jsDelivr serves
```

Each feature gets its own folder under `src/features/`. Keep the folder
self-contained (its own config, helpers, etc.) and export a single
`initX()` from `index.js` that `main.js` calls — `main.js` is the only
place that wraps calls in `safe()`/`onReady()`, feature modules stay plain.

GSAP, its plugins (ScrollTrigger, etc.), Lenis, and Swiper are **not**
bundled — they're loaded as separate `<script>` tags directly in Webflow
(as they already are), and this build treats `gsap`/`lenis`/`swiper` as
externals that read off `window.gsap` / `window.Lenis` / `window.Swiper`.
GSAP plugin scripts attach themselves straight to `window` and self-register
once `window.gsap` exists, so load order in Webflow matters:

1. `gsap.min.js`
2. any GSAP plugins (`ScrollTrigger.min.js`, etc.)
3. `lenis.min.js`
4. `swiper-bundle.min.js`
5. this bundle's `<script>` tag, last

## Migrating a Slater function

1. Copy `src/features/exampleFeature/` to `src/features/{name}/`.
2. Port the Slater code into `index.js`, move any tunable values into `config.js`.
3. Import and call `init{Name}()` from `src/main.js`.
4. `npm run build`, check `dist/main.js`, commit.

## Build

```
npm install
npm run build       # writes dist/main.js (+ sourcemap)
npm run dev          # rebuilds on file change, for local iteration
```

## Environments & branches

- **`main`** → staging (the `*.webflow.io` domain). Build and iterate here.
- **`production`** → live site (`bvnk.com`). Merge `main` into it only once
  a change has been checked on staging.

`dist/main.js` is committed on both branches so jsDelivr can serve it
straight from GitHub — no npm publish or CI build step needed.

```
git checkout production
git merge main
git push
```

A GitHub Action (`.github/workflows/purge-jsdelivr.yml`) purges jsDelivr's
cache for `dist/main.js` automatically whenever `dist/` changes on `main` or
`production`, so both script tags below pick up a push within seconds
instead of waiting out jsDelivr's normal cache window.

## Deploying to Webflow

Each environment's Webflow site has its own custom code (Site Settings →
Custom Code → before `</body>`), pointing at its own branch:

**Staging** (`*.webflow.io`, site custom code on the staging site):

```html
<script defer src="https://cdn.jsdelivr.net/gh/devsamg/custom-site-js@main/dist/main.js"
  onerror="window.__animFail && window.__animFail('custom_js_error')"></script>
```

**Production** (`bvnk.com`):

```html
<script defer src="https://cdn.jsdelivr.net/gh/devsamg/custom-site-js@production/dist/main.js"
  onerror="window.__animFail && window.__animFail('custom_js_error')"></script>
```

This replaces the old Slater tag:

```html
<script defer src="https://slater.app/19353/57206.js"
  onerror="window.__animFail && window.__animFail('slater_error')"></script>
```

Branch-pinned jsDelivr URLs (`@main`, `@production`) are mutable by design —
each push updates what they serve (after the purge Action runs), unlike a
tag-pinned URL (`@v1.0.0`) which jsDelivr caches as immutable forever. That's
the right tradeoff for staging/production tracking a branch; if you ever
need a frozen, permanent reference to one exact build, tag a commit and use
`@<tag>` instead.
