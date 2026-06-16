/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { readFileSync } from 'node:fs';

// Single source of truth for the app version: package.json (Major.Minor.Patch).
// Injected as a compile-time constant (`__APP_VERSION__`) so the UI can show it
// without importing package.json into the bundle. Bump with `pnpm version …`,
// which also creates the matching `vX.Y.Z` git tag that the release workflow
// builds from. See ADR 0013.
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8'),
) as { version: string };

// https://vitejs.dev/config/
export default defineConfig({
  // Public base path. Defaults to '/' (custom domains, local dev, e2e). The
  // GitHub Pages workflow sets VITE_BASE to '/<repo>/' so assets, the SPA
  // router (via import.meta.env.BASE_URL) and the service worker all resolve
  // under the project sub-path. See ADR 0014.
  base: process.env.VITE_BASE || '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'robots.txt', 'apple-touch-icon.png'],
      manifest: {
        name: 'Khorcha-Bhag — Track & Split',
        short_name: 'Khorcha-Bhag',
        description:
          'Offline-first personal finance & expense-splitting. Track your khorcha, split your bhag.',
        theme_color: '#0f766e',
        background_color: '#fffaf2',
        display: 'standalone',
        orientation: 'portrait',
        // Relative so the installed PWA works whether served from '/' or a
        // project sub-path like '/khorcha-bhag/' (GitHub Pages). See ADR 0014.
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split heavy, rarely-changing vendor code into its own cache-friendly
        // chunks (charts especially) so the app shell stays small.
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-charts': ['recharts'],
          'vendor-data': ['dexie', 'zustand'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    exclude: ['**/node_modules/**', '**/e2e/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/**/*.d.ts',
        'src/main.tsx',
        'src/**/types.ts',
      ],
    },
  },
});
