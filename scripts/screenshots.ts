/**
 * デザイン確認用のスクリーンショットを撮る（開発サーバーを起動してから実行）
 *   npm run dev &  →  node scripts/screenshots.ts <出力先ディレクトリ>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? 'screenshots';
const base = process.env.BASE_URL ?? 'http://localhost:5173';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
async function shot(
  name: string,
  opts: {
    dark?: boolean;
    demo?: boolean;
    record?: boolean;
    detail?: boolean;
    add?: boolean;
    edit?: boolean;
    drag?: boolean;
    swipe?: boolean;
    historySwipe?: boolean;
    settings?: boolean;
    ios?: boolean;
    scroll?: number;
  },
) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    colorScheme: opts.dark ? 'dark' : 'light',
    ...(opts.ios && {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    }),
  });
  const page = await context.newPage();
  await page.goto(opts.demo ? `${base}/?demo` : base);
  await page.getByRole('heading', { name: 'Since' }).waitFor();
  await page.waitForTimeout(300);
  if (opts.settings) {
    await page.getByRole('button', { name: '設定' }).tap();
    await page.waitForTimeout(600);
  }
  if (opts.drag) {
    // 1 枚目を長押しして、2 枚目と 3 枚目の間まで動かしたところ
    const cdp = await context.newCDPSession(page);
    const box = await page.locator('li').first().boundingBox();
    if (!box) throw new Error('カードがありません');
    const x = box.x + 100;
    const touchAt = (type: 'touchStart' | 'touchMove', y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y, id: 1 }] });
    const y0 = box.y + box.height / 2;
    await touchAt('touchStart', y0);
    await page.waitForTimeout(550);
    for (let i = 1; i <= 10; i++) {
      await touchAt('touchMove', y0 + 18 * i);
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(400);
  }
  if (opts.swipe) {
    // 2 枚目を左へスワイプして削除ボタンを出したところ
    const cdp = await context.newCDPSession(page);
    const box = await page.locator('li').nth(1).boundingBox();
    if (!box) throw new Error('カードがありません');
    const y = box.y + box.height / 2;
    const touchAt = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      });
    await touchAt('touchStart', box.x + 200);
    for (let i = 1; i <= 10; i++) {
      await touchAt('touchMove', box.x + 200 - 15 * i);
      await page.waitForTimeout(20);
    }
    await touchAt('touchEnd', box.x + 50);
    await page.waitForTimeout(500);
  }
  if (opts.record) {
    await page
      .getByRole('button', { name: /を記録$/ })
      .first()
      .tap();
    await page.waitForTimeout(250);
  }
  if (opts.detail || opts.add || opts.edit) {
    if (opts.add) await page.getByRole('button', { name: '項目を追加' }).tap();
    else await page.locator('.name').first().tap();
    let dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    if (opts.edit) {
      await dialog.getByRole('button', { name: '編集' }).tap();
      dialog = page.getByRole('dialog', { name: '項目を編集' });
      await dialog.waitFor();
      await page.waitForTimeout(800);
    }
    if (opts.scroll) {
      await dialog.locator('.content').evaluate((el, y) => el.scrollTo(0, y), opts.scroll);
    }
    if (opts.historySwipe) {
      // 履歴の 2 枚目を左へスワイプして削除ボタンを出したところ
      const cdp = await context.newCDPSession(page);
      const row = dialog.getByRole('list', { name: '履歴' }).getByRole('listitem').nth(1);
      const box = await row.boundingBox();
      if (!box) throw new Error('履歴がありません');
      const y = box.y + box.height / 2;
      const touchAt = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
        });
      await touchAt('touchStart', box.x + box.width - 40);
      for (let i = 1; i <= 10; i++) {
        await touchAt('touchMove', box.x + box.width - 40 - 15 * i);
        await page.waitForTimeout(20);
      }
      await touchAt('touchEnd', box.x + box.width - 190);
      await page.waitForTimeout(500);
    }
  } else if (opts.scroll) {
    await page.evaluate((y) => window.scrollTo(0, y), opts.scroll);
    await page.waitForTimeout(100);
  }
  await page.screenshot({ path: join(out, `${name}.png`) });
  await context.close();
}

await shot('list-light', { demo: true });
await shot('list-dark', { demo: true, dark: true });
await shot('record-toast', { demo: true, record: true });
await shot('empty', {});
await shot('detail-light', { demo: true, detail: true });
await shot('detail-light-scrolled', { demo: true, detail: true, scroll: 600 });
await shot('detail-dark', { demo: true, detail: true, dark: true });
await shot('detail-history-swipe', { demo: true, detail: true, scroll: 600, historySwipe: true });
await shot('detail-history-swipe-dark', {
  demo: true,
  detail: true,
  dark: true,
  scroll: 600,
  historySwipe: true,
});
await shot('drag-light', { demo: true, drag: true });
await shot('drag-dark', { demo: true, drag: true, dark: true });
await shot('swipe-light', { demo: true, swipe: true });
await shot('swipe-dark', { demo: true, swipe: true, dark: true });
await shot('install-ios', { demo: true, ios: true, scroll: 2000 });
await shot('settings-light', { demo: true, settings: true });
await shot('settings-dark', { demo: true, settings: true, dark: true });
await shot('add-light', { demo: true, add: true });
await shot('add-light-scrolled', { demo: true, add: true, scroll: 400 });
await shot('add-dark', { demo: true, add: true, dark: true, scroll: 400 });
await shot('edit-light', { demo: true, edit: true });
await shot('edit-light-scrolled', { demo: true, edit: true, scroll: 2000 });
await shot('edit-dark-scrolled', { demo: true, edit: true, dark: true, scroll: 2000 });
await browser.close();
console.log(`保存しました: ${out}`);
