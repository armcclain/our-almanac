import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `base: './'` + hash routing means the build works at any GitHub Pages path
// (user.github.io/<repo>/) without configuring the repo name.
export default defineConfig(({ mode }) => {
  const singlefile = mode === 'singlefile'; // self-contained preview build (no service worker)
  return {
    base: './',
    plugins: [
      react(),
      singlefile
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            workbox: {
              // cache Google Fonts and Drive cover thumbnails so they work offline after first view
              runtimeCaching: [
                { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i, handler: 'CacheFirst',
                  options: { cacheName: 'fonts', expiration: { maxEntries: 40, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } } },
                { urlPattern: /^https:\/\/drive\.google\.com\/thumbnail.*/i, handler: 'StaleWhileRevalidate',
                  options: { cacheName: 'covers', expiration: { maxEntries: 200 }, cacheableResponse: { statuses: [0, 200] } } },
              ],
            },
            includeAssets: ['icon.svg'],
            manifest: {
              name: 'Mt. Pleasant Seed Co.',
              short_name: 'Mt. Pleasant',
              description: 'Our seed packets, plantings and harvests.',
              theme_color: '#2f3a2c',
              background_color: '#f4efe4',
              display: 'standalone',
              start_url: './',
              icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
            },
          }),
    ],
    build: { outDir: singlefile ? 'dist-preview' : 'dist' },
  };
});
