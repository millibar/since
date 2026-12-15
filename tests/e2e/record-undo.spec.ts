import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, storedItem } from './seed';

const card = (page: import('@playwright/test').Page, name: string) =>
  page.locator('li', { has: page.locator('.name', { hasText: name }) });

test.describe('記録と取り消し', () => {
  test('F-REC-01 F-REC-03 記録 → 取り消し → 再読み込みしても取り消した状態', async ({ page }) => {
    await openWith(page, [
      makeItem('a', { name: '床屋', icon: 'scissors', color: 'teal', history: [NOW - 23 * DAY] }),
    ]);
    const barber = card(page, '床屋');
    await expect(barber).toContainText('23日');

    await page.getByRole('button', { name: '床屋を記録' }).tap();
    await expect(barber).toContainText('たった今');
    await expect(page.getByRole('status')).toContainText('床屋を記録しました');

    await page.getByRole('button', { name: '取り消す' }).tap();
    await expect(barber).toContainText('23日');
    await expect.poll(async () => (await storedItem(page, 'a'))?.history.length).toBe(1);

    await page.reload();
    await expect(card(page, '床屋')).toContainText('23日');
  });

  test('F-DATA-01 記録は再読み込み後も残る', async ({ page }) => {
    await openWith(page, [makeItem('a', { name: '床屋', history: [NOW - 23 * DAY] })]);
    await page.getByRole('button', { name: '床屋を記録' }).tap();
    await expect(card(page, '床屋')).toContainText('たった今');
    await expect.poll(async () => (await storedItem(page, 'a'))?.history.length).toBe(2);
    await page.reload();
    await expect(card(page, '床屋')).toContainText('たった今');
  });

  test('F-REC-03 トーストは約 5 秒で消える', async ({ page }) => {
    await openWith(page, [makeItem('a', { name: '床屋', history: [NOW - 23 * DAY] })]);
    await page.getByRole('button', { name: '床屋を記録' }).tap();
    await expect(page.getByRole('status')).toContainText('床屋を記録しました');
    await page.clock.runFor(6_000);
    await expect(page.getByText('床屋を記録しました')).toHaveCount(0);
  });

  test('F-LIST-05 空状態からプリセットで項目を追加できる', async ({ page }) => {
    await openWith(page, []);
    await expect(page.getByText('まだ項目がありません')).toBeVisible();
    await page.getByRole('button', { name: '床屋' }).tap();
    const dialog = page.getByRole('dialog', { name: '項目を追加' });
    await expect(dialog.getByLabel('名前')).toHaveValue('床屋');
    await dialog.getByText('未記録', { exact: true }).tap();
    await dialog.getByRole('button', { name: '追加する' }).tap();
    await expect(card(page, '床屋')).toContainText('未記録');
  });
});
