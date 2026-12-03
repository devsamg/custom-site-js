import { defineConfig } from "vite";
import { resolve } from "path";

// GSAP, Lenis, and Swiper are loaded as separate <script> tags in Webflow,
// so they stay external and are read off window at runtime instead
// of being bundled into main.js.
export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/main.js"),
      name: "Site",
      formats: ["umd"],
      fileName: () => "main.js",
    },
    rollupOptions: {
      // Only gsap's core and Lenis are real, single globals when loaded via
      // <script> tag. GSAP plugins (ScrollTrigger, etc.) attach themselves
      // directly to window and self-register against window.gsap — see
      // src/lib/smoothScroll.js, which reads window.ScrollTrigger rather
      // than importing it as a module.
      external: ["gsap", "lenis", "swiper"],
      output: {
        globals: {
          gsap: "gsap",
          lenis: "Lenis",
          swiper: "Swiper",
        },
      },
    },
    minify: "esbuild",
    sourcemap: true,
  },
});
