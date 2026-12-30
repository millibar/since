import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, stored } from './seed';
import { touch } from './touch';

/** 名前が完全に一致するカード（「項目1」と「項目10」を区別する） */
const card = (page: Page, name: string) =>
  page.locator('li', { has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) });

const names = (page: Page) => page.locator('li .name').allTextContents();

const many = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    makeItem(`i${i}`, { name: `項目${i + 1}`, order: i, history: [NOW - (i + 1) * DAY] }),
  );

async function box(page: Page, name: string) {
  const b = await card(page, name).boundingBox();
  if (!b) throw new Error(`カードが見つかりません: ${name}`);
  return b;
}

/** カードの中ほど（記録ボタンを避けた位置）から横に dx だけスワイプする */
async function swipe(page: Page, name: string, dx: number, durationMs = 250) {
  const b = await box(page, name);
  const t = await touch(page);
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await t.down(x, y);
  await t.move(x + dx, y, { steps: 10, durationMs });
  await t.up();
}

const deleteButton = (page: Page, name: string) =>
  page.getByRole('button', { name: `${name}を削除` });

test.describe('スワイプで削除', () => {
  test('F-SWIPE-01 F-SWIPE-02 左へスワイプ → 削除 → 取り消すで元に戻る', async ({ page }) => {
    await openWith(page, many(3));
    await swipe(page, '項目2', -150);
    await expect(deleteButton(page, '項目2')).toBeVisible();
    // 削除ボタンはカードの右側に、画面内に収まって表示される
    const del = await deleteButton(page, '項目2').boundingBox();
    const viewport = page.viewportSize();
    expect(del && viewport && del.x + del.width <= viewport.width).toBe(true);

    await deleteButton(page, '項目2').tap();
    await expect.poll(() => names(page)).toEqual(['項目1', '項目3']);
    await expect.poll(async () => (await stored(page)).items.length).toBe(2);
    await page.getByRole('button', { name: '取り消す' }).tap();
    await expect.poll(() => names(page)).toEqual(['項目1', '項目2', '項目3']);
    await expect.poll(async () => (await stored(page)).items.length).toBe(3);
  });

  test('F-SWIPE-01 少しだけ動かして離すと元に戻り、右へスワイプすると閉じる', async ({ page }) => {
    await openWith(page, many(3));
    await swipe(page, '項目1', -20, 400);
    await page.waitForTimeout(400);
    await expect(deleteButton(page, '項目1')).toHaveCount(0);

    await swipe(page, '項目1', -150);
    await expect(deleteButton(page, '項目1')).toBeVisible();
    await swipe(page, '項目1', 150);
    await expect(deleteButton(page, '項目1')).toHaveCount(0);
  });

  test('F-SWIPE-03 開いたまま長押しドラッグすると並び替えでき、削除ボタンは閉じる', async ({
    page,
  }) => {
    await openWith(page, many(4));
    await swipe(page, '項目1', -150);
    await expect(deleteButton(page, '項目1')).toBeVisible();

    const from = await box(page, '項目1');
    const to = await box(page, '項目3');
    const t = await touch(page);
    const x = from.x + 60;
    await t.down(x, from.y + from.height / 2);
    await page.waitForTimeout(550);
    await expect(page.locator('li.lifted')).toHaveCount(1);
    await expect(deleteButton(page, '項目1')).toHaveCount(0);
    await t.move(x, to.y + to.height / 2 + 20, { steps: 12, durationMs: 300 });
    await t.up();
    await expect.poll(() => names(page)).toEqual(['項目2', '項目3', '項目1', '項目4']);
  });

  test('F-SWIPE-03 開いたまま記録ボタンを押すと記録され、削除ボタンは閉じる', async ({ page }) => {
    await openWith(page, many(3));
    await swipe(page, '項目2', -150);
    await page.getByRole('button', { name: '項目3を記録' }).tap();
    await expect(card(page, '項目3')).toContainText('たった今');
    await expect(deleteButton(page, '項目2')).toHaveCount(0);
  });

  test('F-SWIPE-05 縦にスワイプすると一覧がスクロールし、削除ボタンは出ない', async ({ page }) => {
    await openWith(page, many(14));
    const b = await box(page, '項目4');
    const t = await touch(page);
    const x = b.x + b.width / 2;
    await t.down(x, b.y + b.height / 2);
    await t.move(x - 30, b.y + b.height / 2 - 300, { steps: 10, durationMs: 150 });
    await t.up();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect(page.getByRole('button', { name: /を削除$/ })).toHaveCount(0);
  });
});
