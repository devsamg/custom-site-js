# custom-site-js

Custom JavaScript for the Webflow site. Replaces the old Slater.app script —
code lives here, builds to a single bundle, and gets served to Webflow via
jsDelivr.

## Structure

```
src/
  main.js                 entry point — imports and calls every feature's init()
  utils.js                small framework-agnostic helpers (qs, qsa, etc.)
  lib/
    smoothScroll.js        Lenis + ScrollTrigger sync
  features/
    exampleFeature/        template — copy this folder per migrated Slater function
      index.js             init*()/apply*() exports, the only file main.js imports from
      config.js            selector, durations, easing — tweakable constants
dist/
  main.js                  built bundle, committed to the repo, this is what jsDelivr serves
```

Each feature gets its own folder under `src/features/`. One Slater function
= one feature folder. Keep the folder self-contained (its own config, helpers,
etc.) and export a single `initX()` from `index.js` that `main.js` calls.

GSAP, its plugins (ScrollTrigger, etc.), and Lenis are **not** bundled —
they're loaded as separate `<script>` tags directly in Webflow (as they
already are), and this build treats `gsap`/`lenis` as externals that read
off `window.gsap` / `window.Lenis`. GSAP plugin scripts attach themselves
straight to `window` and self-register once `window.gsap` exists, so load
order in Webflow matters:

1. `gsap.min.js`
2. any GSAP plugins (`ScrollTrigger.min.js`, etc.)
3. `lenis.min.js`
4. this bundle's `<script>` tag, last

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

## Deploying to Webflow

`dist/main.js` is committed so jsDelivr can serve it straight from GitHub —
no npm publish or CI step needed.

In Webflow's site-wide custom code (before `</body>`):

```html
<script src="https://cdn.jsdelivr.net/gh/<user>/<repo>@<tag>/dist/main.js"></script>
```

Use a git tag (`v1.0.0`) or commit SHA in the URL, not `@main` — jsDelivr
caches aggressively per-version, so pinning to a tag and bumping it on
release is the only reliable way to push updates live.
