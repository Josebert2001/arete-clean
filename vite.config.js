import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// See manualChunks below.
const REGISTRY_FILES = new Set(['index', 'banks', 'bankCounts', 'explained', 'simplified']);

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      // A new deploy reaches an installed app without anyone tapping anything.
      // It used to be 'prompt' (a "Reload" banner), and students kept running
      // old versions for days after dismissing or never seeing it. When the
      // page reloads onto the new build is decided in src/utils/appUpdate.js,
      // so a half-finished quiz is not thrown away.
      registerType: 'autoUpdate',
      injectRegister: false,        // registration lives in PWAUpdatePrompt.jsx
      manifest: false,              // keep hand-written public/manifest.webmanifest
      // Oversized assets are the design here, not an accident — see the note on
      // maximumFileSizeToCacheInBytes below. Without this the plugin fails the
      // build over the two chunks we intend to leave out; with it they are
      // listed as a warning, which is the reporting we actually want.
      showMaximumFileSizeToCacheInBytesWarning: true,
      workbox: {
        // Put Workbox inside sw.js instead of a second file it pulls in with
        // importScripts(): the CSP's Trusted Types rule refuses that call.
        inlineWorkboxRuntime: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // `assets/notes-*.js` is all of src/data/lectureNotes/ — the notes and
        // their question banks (named by the manualChunks rule below). They
        // MUST be excluded by name, not left to the size cap: split per course
        // they are individually small, so most now fall UNDER the cap and would
        // be precached, putting every note file back on every student's first
        // visit — the exact cost the split removed. The /assets rule below
        // still caches each one permanently the first time it is opened.
        //
        // The same goes for the other data chunks, which the split made small
        // enough to slip under the size cap below: both department catalogues
        // (~110 kB each — a student only ever opens their own), the four track
        // module files (~350 kB together), KaTeX (~250 kB, needed only by the
        // maths notes) and the pre-generated code walkthroughs
        // (`<key>.explained`, ~160 kB for one course). In December 2026 they
        // were ~1 MB of the 2.1 MB precache. Each is cached by the /assets rule
        // the first time a student opens something that needs it, and "Save
        // this course for offline" fetches a whole course's set on request.
        globIgnores: [
          'og-image.png', 'lecture-notes/**', 'install/**',
          'assets/notes-*.js',
          'assets/courses-*.js', 'assets/dataScienceCourses-*.js',
          'assets/modules-*.js', 'assets/pythonModules-*.js', 'assets/cModules-*.js', 'assets/securityModules-*.js',
          'assets/katex-*.js',
          'assets/*.explained-*.js',
          // The Linux Lab's emulator (~350 kB) is fetched when a student
          // presses Start, and cached by the /assets rule after that. The
          // browser-external stub stands in for v86's Node-only `fs` import;
          // only libv86 imports it, and only when run under Node.
          'assets/libv86-*.js', 'assets/__vite-browser-external-*.js',
        ],
        /*
         * Precache the shell, not the syllabus. Every build artefact under this
         * cap and not named in globIgnores is precached — index.html, the CSS,
         * the icons, the app chunk and the small route chunks — which is
         * everything needed to open the app offline. The data chunks are kept
         * out by name in globIgnores (once split, most of them fit under the
         * cap); this cap is the backstop for a large chunk nobody listed, which
         * the build then names in a warning. Those are picked up instead by the
         * same-origin /assets rule below, on the first visit that needs them —
         * so a student pays for what they open, not for every department's.
         *
         * The cap has to stay ABOVE the app chunk (assets/index-*.js, 345 kB in
         * November 2026). At 300 kB that chunk had quietly outgrown it: the
         * build only warns, index.html was precached but the script it loads
         * was not, and an installed app opened offline to a blank page. If the
         * build warning ever names index-*.js again, raise this or split the
         * entry — do not leave it.
         */
        maximumFileSizeToCacheInBytes: 450 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//, /\/[^/?]+\.[a-z0-9]+(?:\?|$)/i],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,          // autoUpdate: a new version takes over on install
        runtimeCaching: [
          {
            /*
             * Both font rules make the service worker re-issue the request as a
             * fetch(), so they answer to `connect-src` — not the `style-src` /
             * `font-src` a plain page load would use. vercel.json must list
             * both font origins in all three, or the SW's fetch is refused and
             * the document's <link> resolves to a network error: no fonts at
             * all, and only on deployed builds where a SW is installed.
             */
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-stylesheets' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            /*
             * The catalogue and lecture-note chunks the precache skipped. Once
             * a student opens a course, its whole department catalogue is on
             * the device and every course in it works offline.
             *
             * CacheFirst is safe here despite never revalidating: these
             * filenames carry Vite's content hash, so a URL's bytes can never
             * change — a rebuilt chunk is a different filename, which misses
             * the cache and is fetched fresh. maxEntries evicts the chunks
             * older deploys left behind.
             */
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'course-data',
              cacheableResponse: { statuses: [0, 200] },
              // Room for a catalogue, the track files and many courses'
              // notes, banks and walkthroughs — all of which now arrive here
              // rather than through the precache — plus the chunks of the
              // previous release until they age out. A build has ~160 chunks.
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 180 },
            },
          },
          {
            /*
             * The Linux Lab: v86's WebAssembly core (hashed, under /assets/)
             * and the BIOS + Linux image in /linux-lab/ (not hashed, so they
             * revalidate). Cached on first Start, so the lab then boots
             * offline. Never precached: ~5 MB a student may never use.
             */
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && (url.pathname.startsWith('/linux-lab/') ||
                (url.pathname.startsWith('/assets/') && url.pathname.endsWith('.wasm'))),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'linux-lab',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 180 },
            },
          },
          {
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname.startsWith('/lecture-notes/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'lecture-notes',
              // Room for every figure in the notes (236, ~28 MB, in December
              // 2026; CYB 312 alone has 73). At 200 a student saving two or
              // three figure-heavy courses silently evicted an earlier one.
              // SaveOfflineButton re-checks the cache, so an eviction now
              // shows as "Save" again rather than a false "Saved".
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
      devOptions: { enabled: false },  // npm run dev untouched; test via build+preview
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        /*
         * Everything in src/data/lectureNotes/ is course content, not app
         * shell: the transcribed notes plus the question banks that go with
         * them. Giving them all a stable `notes-` prefix lets the service
         * worker exclude them by name (see globIgnores above) — without it
         * they are named after whichever module rolldown happens to pick,
         * which is not something a glob can rely on.
         */
        //
        // The registries are app shell, not content: index.js (note loaders +
        // topic counts), banks.js (bank loaders), bankCounts.js, explained.js
        // and simplified.js (lookups over the generated bundles, which stay
        // lazy). The entry chunk and the course page import them statically,
        // so a `notes-` name dropped them from the precache — explained.js
        // was missing from it until December 2026 — and an installed app
        // opened offline to a blank page.
        manualChunks(id) {
          const match = id.match(/[\\/]src[\\/]data[\\/]lectureNotes[\\/]([^\\/]+)\.js$/);
          if (!match || REGISTRY_FILES.has(match[1])) return undefined;
          return `notes-${match[1]}`;
        },
      },
    },
  },
  server: { port: 5173, open: true },
})
