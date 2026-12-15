import { gzipSync } from 'node:zlib';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith } from './seed';

test.describe('PWA・iOS 対応', () => {
  test('P-01 manifest の各項目とアイコン', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const res = await request.get(new URL(href ?? '', page.url()).toString());
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({
      name: 'Since',
      short_name: 'Since',
      display: 'standalone',
      lang: 'ja',
      start_url: './',
      theme_color: expect.stringMatching(/^#/),
      background_color: expect.stringMatching(/^#/),
    });
    const icons: { src: string; sizes: string; purpose?: string }[] = manifest.icons;
    expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(icons.some((i) => i.purpose?.includes('maskable'))).toBe(true);
    for (const icon of icons) {
      const r = await request.get(new URL(icon.src, res.url()).toString());
      expect(r.ok(), icon.src).toBe(true);
      expect(r.headers()['content-type']).toContain('image/png');
    }
  });

  test('P-03 iOS 用の設定（apple-touch-icon・ステータスバー・セーフエリア）', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    expect((await request.get(new URL(touchIcon ?? '', page.url()).toString())).ok()).toBe(true);
    await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveCount(1);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      'content',
      /viewport-fit=cover/,
    );
    const css = await page.evaluate(() =>
      [...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n'),
    );
    for (const side of ['top', 'bottom', 'left', 'right']) {
      expect(css).toContain(`safe-area-inset-${side}`);
    }
  });

  test('P-02 一度開いたら、オフラインでも起動して記録・追加できる', async ({ page, context }) => {
    await openWith(page, [makeItem('a', { name: '床屋', history: [NOW - 3 * DAY] })]);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // Service Worker の管理下で開き直す
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Since' })).toBeVisible();
    await page.getByRole('button', { name: '床屋を記録' }).tap();
    await expect(page.locator('li', { hasText: '床屋' })).toContainText('たった今');

    await page.getByRole('button', { name: '項目を追加' }).tap();
    const dialog = page.getByRole('dialog', { name: '項目を追加' });
    await dialog.getByLabel('名前').fill('水やり');
    await dialog.getByRole('button', { name: '追加する' }).tap();
    await expect(page.locator('li .name').first()).toHaveText('水やり');
    await context.setOffline(false);
  });

  test('N-04 初回表示で読み込む JS は gzip で 100KB 以下', async ({ page }) => {
    const scripts: Buffer[] = [];
    page.on('response', async (res) => {
      if (res.request().resourceType() === 'script') scripts.push(await res.body());
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Since' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const total = scripts.reduce((sum, b) => sum + gzipSync(b).length, 0);
    expect(scripts.length).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(100 * 1024);
  });

  test('F-ICON-04 カードのアイコンは選択色の淡い円形背景と選択色で表示する', async ({ page }) => {
    await openWith(page, [
      makeItem('a', { name: '床屋', icon: 'scissors', color: 'teal', history: [NOW - DAY] }),
    ]);
    const badge = page.locator('li [data-color="teal"]').first();
    const style = await badge.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        bg: s.backgroundColor,
        color: s.color,
        radius: s.borderRadius,
        w: el.clientWidth,
        h: el.clientHeight,
      };
    });
    expect(style.color).toBe('rgb(13, 148, 136)'); // teal（ライト）
    expect(style.bg).not.toBe(style.color);
    expect(style.bg).not.toBe('rgba(0, 0, 0, 0)');
    expect(style.w).toBe(style.h);
    expect(style.radius).toMatch(/50%|\d{2,}px/);
  });
});

test.describe('N-01 大きな画面', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('PC では内容が中央 560px 幅に収まる', async ({ page }) => {
    await openWith(page, [makeItem('a', { name: '床屋' })]);
    const box = await page.locator('main').boundingBox();
    expect(box?.width).toBeLessThanOrEqual(560);
    const center = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    expect(Math.abs(center - 640)).toBeLessThan(2);
    // ＋ ボタンも中央の列の右下に置く
    const fab = await page.getByRole('button', { name: '項目を追加' }).boundingBox();
    expect((fab?.x ?? 0) + (fab?.width ?? 0)).toBeLessThanOrEqual(
      (box?.x ?? 0) + (box?.width ?? 0),
    );
  });
});
