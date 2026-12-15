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
  });
  const page = await context.newPage();
  await page.goto(opts.demo ? `${base}/?demo` : base);
  await page.getByRole('heading', { name: 'Since' }).waitFor();
  await page.waitForTimeout(300);
  if (opts.record) {
    await page
      .getByRole('button', { name: /を記録$/ })
      .first()
      .tap();
    await page.waitForTimeout(250);
  }
  if (opts.detail || opts.add) {
    if (opts.add) await page.getByRole('button', { name: '項目を追加' }).tap();
    else await page.locator('.name').first().tap();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    if (opts.scroll) {
      await dialog.locator('.content').evaluate((el, y) => el.scrollTo(0, y), opts.scroll);
    }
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
await shot('add-light', { demo: true, add: true });
await shot('add-light-scrolled', { demo: true, add: true, scroll: 400 });
await shot('add-dark', { demo: true, add: true, dark: true, scroll: 400 });
await browser.close();
console.log(`保存しました: ${out}`);
