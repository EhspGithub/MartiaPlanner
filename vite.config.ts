import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

import {APP_VERSION, RELEASE_HISTORY} from './src/version.ts';

const updateInfo = JSON.stringify({
  version: APP_VERSION,
  changes: RELEASE_HISTORY.find(item => item.version === APP_VERSION)?.changes ?? [],
});

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'martia-web-version',
        configureServer(server) {
          server.middlewares.use('/martia-version.json', (_, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.end(updateInfo);
          });
        },
        generateBundle() {
          this.emitFile({type: 'asset', fileName: 'martia-version.json', source: updateInfo});
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        // A native installation must use the assets bundled with its own binary.
        disable: Boolean(process.env.TAURI_ENV_PLATFORM),
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-64x64.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: './',
          name: 'MartiaPlanner — سامانه مدیریت مطالعه دانش‌آموزی',
          short_name: 'MartiaPlan',
          description: 'اپلیکیشن هوشمند برنامه‌ریزی درسی، ثبت عملکرد واقعی و تحلیل مطالعه دانش‌آموزان متوسطه اول',
          theme_color: '#312E81',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait-primary',
          dir: 'rtl',
          lang: 'fa-IR',
          start_url: './',
          scope: './',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Enable local development updates unless explicitly disabled.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
