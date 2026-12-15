import type { CDPSession, Page } from '@playwright/test';

/**
 * 本物のタッチ操作を送る（Chromium の CDP）。
 * page.touchscreen は tap しかないため、長押し・ドラッグ・スワイプはこちらで再現する
 */
export async function touch(page: Page) {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  let last = { x: 0, y: 0 };
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }],
    });

  return {
    async down(x: number, y: number) {
      last = { x, y };
      await send('touchStart', x, y);
    },
    /** 現在位置から (x, y) まで、steps 回に分けて durationMs かけて動かす */
    async move(x: number, y: number, { steps = 10, durationMs = 200 } = {}) {
      const from = last;
      for (let i = 1; i <= steps; i++) {
        const px = from.x + ((x - from.x) * i) / steps;
        const py = from.y + ((y - from.y) * i) / steps;
        await send('touchMove', px, py);
        await page.waitForTimeout(durationMs / steps);
      }
      last = { x, y };
    },
    async up() {
      await send('touchEnd', last.x, last.y);
    },
  };
}
