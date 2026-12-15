/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// テストは日本時間を基準にする（docs/test-plan.md 1 章）
process.env.TZ ??= 'Asia/Tokyo';

export default defineConfig({
  // GitHub Pages のサブパスで配信するときは BASE_PATH=/<repo>/ を渡す
  base: process.env.BASE_PATH ?? '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    svelte(),
    VitePWA({
      // P-05: 更新はトーストで知らせる（M9 で UI を実装）
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        name: 'Since',
        short_name: 'Since',
        lang: 'ja',
        display: 'standalone',
        start_url: '.',
        theme_color: '#f2f2f7',
        background_color: '#f2f2f7',
        icons: [],
      },
    }),
  ],
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/domain/**/*.ts'],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        extends: true,
        plugins: [svelteTesting()],
        test: {
          name: 'component',
          environment: 'jsdom',
          include: ['tests/component/**/*.test.ts'],
          setupFiles: ['tests/component/setup.ts'],
        },
      },
    ],
  },
});
