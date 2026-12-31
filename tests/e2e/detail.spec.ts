import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, storedItem } from './seed';
import { touch } from './touch';

const barber = () =>
  makeItem('a', {
    name: '床屋',
    icon: 'scissors',
    color: 'teal',
    memo: '駅前の店',
    history: [NOW - 23 * DAY, NOW - 60 * DAY, NOW - 100 * DAY],
  });

const card = (page: Page, name: string) =>
  page.locator('li', { has: page.locator('.name', { hasText: name }) });

async function openDetail(page: Page, name: string) {
  await page.locator('.name', { hasText: name }).tap();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  // せり上がるアニメーションが終わるのを待つ
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  return dialog;
}

/** つまみ（シート上部）を dy だけ下へドラッグする。holdMs だけ止まってから離す */
async function dragHandle(page: Page, dy: number, holdMs = 0) {
  const box = await page.getByTestId('sheet-handle').boundingBox();
  if (!box) throw new Error('つまみが見つかりません');
  const x = box.x + box.width / 2;
  const y = box.y + 10;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 8 });
  if (holdMs) await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

test.describe('詳細画面', () => {
  test('F-DETAIL-05 カードで記録 → 履歴で昨日に直すと、一覧の経過が「1日」になる', async ({
    page,
  }) => {
    await openWith(page, [barber()]);
    await page.getByRole('button', { name: '床屋を記録' }).tap();
    await expect(card(page, '床屋')).toContainText('たった今');
    const dialog = await openDetail(page, '床屋');
    const input = dialog.getByLabel('2026/12/15(火) 10:00 の日時', { exact: true });
    await input.fill('2026-12-14T10:00');
    await input.blur();
    await expect(page.getByRole('status')).toContainText('記録の日時を変更しました');
    await expect(dialog.getByTestId('record').first()).toContainText('2026/12/14(月) 10:00');
    await dialog.getByRole('button', { name: '閉じる' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(card(page, '床屋')).toContainText('1日');
    await expect(card(page, '床屋')).toContainText('昨日 10:00');
  });

  test('F-DETAIL-05 履歴の日時を変更すると並べ直され、取り消すと元に戻る', async ({ page }) => {
    await openWith(page, [barber()]);
    const dialog = await openDetail(page, '床屋');
    const records = dialog.getByTestId('record');
    const input = dialog.getByLabel('2026/11/22(日) 10:00 の日時', { exact: true });
    await input.fill('2026-08-01T09:00');
    await input.blur();
    await expect(records.last()).toContainText('2026/8/1(土) 9:00');
    await expect(records.first()).toContainText('2026/10/16(金) 10:00');
    await expect.poll(async () => (await storedItem(page, 'a'))?.history[0]).toBe(NOW - 60 * DAY);
    await page.getByRole('button', { name: '取り消す' }).tap();
    await expect(records.first()).toContainText('2026/11/22(日) 10:00');
    await expect.poll(async () => (await storedItem(page, 'a'))?.history[0]).toBe(NOW - 23 * DAY);
  });

  test('F-DETAIL-06 履歴のカードを左スワイプ → 削除 → 取り消しで元に戻り、再読み込み後も残る', async ({
    page,
  }) => {
    await openWith(page, [barber()]);
    const dialog = await openDetail(page, '床屋');
    const history = dialog.getByRole('list', { name: '履歴' });
    await expect(history.getByRole('listitem')).toHaveCount(3);
    const row = history.getByRole('listitem').first();
    const box = await row.boundingBox();
    if (!box) throw new Error('履歴のカードが見つかりません');
    const t = await touch(page);
    const y = box.y + box.height / 2;
    await t.down(box.x + box.width - 40, y);
    await t.move(box.x + box.width - 190, y, { steps: 10, durationMs: 250 });
    await t.up();
    const del = dialog.getByRole('button', { name: '2026/11/22(日) 10:00 の記録を削除' });
    await expect(del).toBeInViewport();
    await del.tap();
    await expect(history.getByRole('listitem')).toHaveCount(2);
    await page.getByRole('button', { name: '取り消す' }).tap();
    await expect(history.getByRole('listitem')).toHaveCount(3);
    await expect.poll(async () => (await storedItem(page, 'a'))?.history.length).toBe(3);
    await page.reload();
    const reopened = await openDetail(page, '床屋');
    await expect(reopened.getByRole('list', { name: '履歴' }).getByRole('listitem')).toHaveCount(3);
  });

  test('F-DETAIL-04 つまみを下へスワイプすると閉じる', async ({ page }) => {
    await openWith(page, [barber()]);
    await openDetail(page, '床屋');
    await dragHandle(page, 400);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('F-DETAIL-04 少しだけスワイプして離すと元の位置に戻る', async ({ page }) => {
    await openWith(page, [barber()]);
    const dialog = await openDetail(page, '床屋');
    const before = await dialog.boundingBox();
    await dragHandle(page, 40, 300);
    await page.waitForTimeout(400);
    await expect(dialog).toBeVisible();
    expect((await dialog.boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
  });

  test('F-DETAIL-04 背景をタップすると閉じる', async ({ page }) => {
    await openWith(page, [barber()]);
    await openDetail(page, '床屋');
    await page.mouse.click(195, 20);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('N-03 詳細シートを開いた状態で axe の重大な違反がない', async ({ page }) => {
    await openWith(page, [barber()]);
    await openDetail(page, '床屋');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test('N-03 詳細シートのボタンのタップ領域が 44×44px 以上', async ({ page }) => {
    await openWith(page, [barber()]);
    const dialog = await openDetail(page, '床屋');
    for (const button of await dialog.getByRole('button').all()) {
      const box = await button.boundingBox();
      const label = (await button.getAttribute('aria-label')) ?? (await button.textContent());
      expect(box?.height, `${label} の高さ`).toBeGreaterThanOrEqual(44);
      expect(box?.width, `${label} の幅`).toBeGreaterThanOrEqual(44);
    }
  });
});
