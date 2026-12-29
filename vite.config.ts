/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const base = process.env.BASE_PATH ?? '/'

/**
 * The invitation page of the online tip game (public/tipp/index.html) needs the full app address
 * for its preview picture in WhatsApp & Co.: SITE_URL, on GitHub https://<owner>.github.io<base>.
 */
function invitePage(): Plugin {
  let outDir = 'dist'
  return {
    name: 'tip-invite-page',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const owner = process.env.GITHUB_REPOSITORY_OWNER
      const site = process.env.SITE_URL ?? (owner ? `https://${owner.toLowerCase()}.github.io${base}` : '')
      for (const page of ['tipp', 'experte', 's', 's/einheit', 'schock']) {
        const file = `${outDir}/${page}/index.html`
        try {
          writeFileSync(file, readFileSync(file, 'utf8').replaceAll('__SITE__', site))
        } catch {
          // no such page in this build
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app below /<repository>/; the deploy workflow sets BASE_PATH.
  base,
  plugins: [
    react(),
    tailwindcss(),
    invitePage(),
    // Installable app that also works offline (e.g. on the training ground).
    VitePWA({
      // A new version is announced in the app instead of reloading by itself.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Trainingsplaner',
        short_name: 'Trainingsplaner',
        description: 'Fußballübungen zeichnen, animieren, planen und exportieren',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // The 32 MB MP4 converter, the PDF reader and the 3D figure view (three.js with the
        // figure model) are not downloaded up front; they are cached on first use (below).
        globIgnores: ['**/ffmpeg-core-*', '**/pdf-*.js', '**/pdf.worker*', '**/figuresStage-*'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // the invitation page of the online tip game is its own page, not the app
        navigateFallbackDenylist: [/\/tipp\//, /\/experte\//, /\/s\//, /\/schock\//],
        runtimeCaching: [
          {
            urlPattern: /ffmpeg-core-.*\.(js|wasm)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'ffmpeg-core', expiration: { maxEntries: 4 } },
          },
          {
            urlPattern: /\/pdf(\.worker\.min)?-[^/]*\.m?js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pdf-reader', expiration: { maxEntries: 6 } },
          },
          {
            // Realistic figures (src/assets/realfigures): each picture when it is first used
            urlPattern: /\/[A-Z]_[a-z0-9_]+_\d{3}-[^/]*\.webp$/,
            handler: 'CacheFirst',
            options: { cacheName: 'real-figures', expiration: { maxEntries: 500, purgeOnQuotaError: true } },
          },
          {
            // "3D-Figuren": three.js chunk, figure model and turf pictures (src/stage3d/assets)
            urlPattern: /\/(figuresStage-[^/]*\.js|(figures|skin|cloth|grass|grassn|tree0|tree1)-[^/]*\.(bin|jpg|webp))$/,
            handler: 'CacheFirst',
            options: { cacheName: 'figures-3d', expiration: { maxEntries: 16 } },
          },
        ],
      },
    }),
  ],
  // ffmpeg.wasm starts its own web worker and must not be pre-bundled (see ffmpeg.wasm docs).
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg'],
  },
  test: {
    include: ['src/**/*.test.ts'],
    // lightLook.test.ts reads the real file (Vitest hands out empty CSS otherwise)
    css: { include: [/src[\\/]index\.css/] },
  },
})
