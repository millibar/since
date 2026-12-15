import { test as base, expect } from '@playwright/test';

/**
 * N-05: すべての E2E で localhost 以外へのリクエストを監視し、
 * 1 件でもあればテストを失敗させる。E2E は必ずこの test を使う。
 */
export const test = base.extend<{ externalRequests: string[] }>({
  externalRequests: [
    async ({ page }, use) => {
      const external: string[] = [];
      page.on('request', (req) => {
        const url = new URL(req.url());
        const local = ['localhost', '127.0.0.1'].includes(url.hostname);
        if (!local && !['data:', 'blob:'].includes(url.protocol)) external.push(req.url());
      });
      await use(external);
      expect(external, 'N-05 外部への通信が発生した').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
