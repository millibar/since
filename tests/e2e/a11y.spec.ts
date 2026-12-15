import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith } from './seed';

const items = [
  makeItem('a', { name: '床屋', icon: 'scissors', color: 'teal', history: [NOW - 23 * DAY] }),
  makeItem('b', { name: '歯医者', icon: 'tooth', color: 'blue', history: [NOW - 130 * DAY] }),
  makeItem('c', { name: '電池交換', icon: 'battery', color: 'yellow' }),
];

test.describe('N-03 アクセシビリティ', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`axe で重大な違反がない（${colorScheme}）`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await openWith(page, items);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      );
      expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }

  test('axe で重大な違反がない（空状態）', async ({ page }) => {
    await openWith(page, []);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test('ボタンのタップ領域が 44×44px 以上', async ({ page }) => {
    await openWith(page, items);
    await page.getByRole('button', { name: '床屋を記録' }).tap();
    for (const button of await page.getByRole('button').all()) {
      const box = await button.boundingBox();
      const label = (await button.getAttribute('aria-label')) ?? (await button.textContent());
      expect(box, `${label}`).not.toBeNull();
      expect(box?.width, `${label} の幅`).toBeGreaterThanOrEqual(44);
      expect(box?.height, `${label} の高さ`).toBeGreaterThanOrEqual(44);
    }
  });

  test('prefers-reduced-motion ではトランジションを抑制する', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWith(page, items);
    const duration = await page
      .getByRole('button', { name: '床屋を記録' })
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).transitionDuration));
    expect(duration).toBeLessThanOrEqual(0.001);
  });
});

test.describe('N-02 ライト / ダークモード', () => {
  test('OS の設定に追従して背景色・文字色が変わる', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openWith(page, items);
    const colors = () =>
      page.evaluate(() => {
        const s = getComputedStyle(document.body);
        return { bg: s.backgroundColor, fg: s.color };
      });
    expect(await colors()).toEqual({ bg: 'rgb(242, 242, 247)', fg: 'rgb(28, 28, 30)' });
    await page.emulateMedia({ colorScheme: 'dark' });
    expect(await colors()).toEqual({ bg: 'rgb(0, 0, 0)', fg: 'rgb(242, 242, 247)' });
  });
});

test.describe('N-01 画面幅', () => {
  test('PC では内容が中央 560px 幅に収まる', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openWith(page, items);
    const box = await page.locator('main').boundingBox();
    expect(box?.width).toBeLessThanOrEqual(560);
    expect(Math.round((box?.x ?? 0) + (box?.width ?? 0) / 2)).toBe(640);
  });
});
