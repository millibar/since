import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, storedItem } from './seed';
import { touch } from './touch';

/** 名前が完全に一致するカード（「項目1」と「項目10」を区別する） */
const card = (page: Page, name: string) =>
  page.locator('li', { has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) });

const names = (page: Page) => page.locator('li .name').allTextContents();

async function center(page: Page, name: string) {
  const box = await card(page, name).boundingBox();
  if (!box) throw new Error(`カードが見つかりません: ${name}`);
  return { x: box.x + box.width / 2 - 60, y: box.y + box.height / 2 };
}

const many = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    makeItem(`i${i}`, { name: `項目${i + 1}`, order: i, history: [NOW - (i + 1) * DAY] }),
  );

test.describe('長押しドラッグで並び替え', () => {
  test('F-SORT-01 F-SORT-02 F-SORT-03 長押しで浮き、ほかのカードが場所を空け、離すと保存される', async ({
    page,
  }) => {
    await openWith(page, many(4));
    const t = await touch(page);
    const start = await center(page, '項目1');
    const target = await center(page, '項目3');

    await t.down(start.x, start.y);
    await page.waitForTimeout(550);
    await expect(page.locator('li.lifted')).toHaveCount(1);
    await t.move(start.x, target.y + 20, { steps: 12, durationMs: 300 });

    // ドラッグ中、2 枚目は上へずれて場所を空けている
    const shifted = await card(page, '項目2').evaluate((el) => getComputedStyle(el).transform);
    expect(shifted).not.toBe('none');

    await t.up();
    await expect.poll(() => names(page)).toEqual(['項目2', '項目3', '項目1', '項目4']);
    await expect.poll(async () => (await storedItem(page, 'i0'))?.order).toBe(2);
    await page.reload();
    await expect.poll(() => names(page)).toEqual(['項目2', '項目3', '項目1', '項目4']);
  });

  test('F-SORT-03 画面の下端に留めると一覧が自動スクロールする', async ({ page }) => {
    await openWith(page, many(14));
    const t = await touch(page);
    const start = await center(page, '項目1');
    const height = await page.evaluate(() => window.innerHeight);

    await t.down(start.x, start.y);
    await page.waitForTimeout(550);
    await t.move(start.x, height - 8, { steps: 15, durationMs: 300 });
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 })
      .toBeGreaterThan(300);
    await t.up();
    await expect.poll(async () => (await names(page)).indexOf('項目1')).toBeGreaterThan(4);
  });

  test('F-SORT-05 すぐに指を動かすとスクロールになり、ドラッグにならない。タップで詳細が開く', async ({
    page,
  }) => {
    await openWith(page, many(14));
    const t = await touch(page);
    const start = await center(page, '項目4');

    await t.down(start.x, start.y);
    await t.move(start.x, start.y - 300, { steps: 10, durationMs: 150 });
    await page.waitForTimeout(500);
    await expect(page.locator('li.lifted')).toHaveCount(0);
    await t.up();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    expect((await names(page)).slice(0, 4)).toEqual(['項目1', '項目2', '項目3', '項目4']);

    await card(page, '項目5').locator('.name').tap();
    await expect(page.getByRole('dialog', { name: '項目5' })).toBeVisible();
  });

  test('F-SORT-04 経過順で並べているときにドラッグすると手動に切り替わる', async ({ page }) => {
    await openWith(page, many(3), { sort: 'elapsed-desc' });
    await expect.poll(() => names(page)).toEqual(['項目3', '項目2', '項目1']);
    const t = await touch(page);
    const start = await center(page, '項目3');
    const target = await center(page, '項目1');
    await t.down(start.x, start.y);
    await page.waitForTimeout(550);
    await t.move(start.x, target.y + 30);
    await t.up();
    await expect(page.getByRole('status')).toContainText('並び順を「手動」に切り替えました');
    await expect.poll(() => names(page)).toEqual(['項目2', '項目1', '項目3']);
  });
});
