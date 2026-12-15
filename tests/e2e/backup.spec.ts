import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, stored } from './seed';

const names = (page: Page) => page.locator('li .name').allTextContents();

const items = () => [
  makeItem('a', {
    name: '床屋',
    icon: 'scissors',
    color: 'teal',
    order: 0,
    history: [NOW - 3 * DAY, NOW - 40 * DAY],
  }),
  makeItem('b', {
    name: '歯医者',
    icon: 'tooth',
    color: 'blue',
    order: 1,
    history: [NOW - 30 * DAY],
    memo: '定期検診',
  }),
  makeItem('c', { name: 'エアコン掃除', order: 2 }),
];

async function openSettings(page: Page) {
  await page.getByRole('button', { name: '設定' }).tap();
  const dialog = page.getByRole('dialog', { name: '設定' });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  return dialog;
}

test.describe('設定・バックアップ', () => {
  test('F-LIST-02 並び順を変えると一覧が並び替わり、再読み込み後も保持される', async ({ page }) => {
    await openWith(page, items());
    const dialog = await openSettings(page);
    await dialog.getByText('経過が長い順').tap();
    await dialog.getByRole('button', { name: '閉じる' }).tap();
    await expect.poll(() => names(page)).toEqual(['歯医者', '床屋', 'エアコン掃除']);
    await expect.poll(async () => (await stored(page)).settings?.sort).toBe('elapsed-desc');
    await page.reload();
    await expect.poll(() => names(page)).toEqual(['歯医者', '床屋', 'エアコン掃除']);
  });

  test('F-DATA-02 F-DATA-03 書き出し → 全削除 → 復元で元どおりになる', async ({ page }) => {
    await openWith(page, items(), { sort: 'elapsed-desc' });
    let dialog = await openSettings(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'バックアップを書き出す' }).tap(),
    ]);
    expect(download.suggestedFilename()).toBe('since-backup-2026-12-15.json');
    const path = await download.path();
    const text = await readFile(path, 'utf8');
    expect(JSON.parse(text)).toMatchObject({ app: 'since', version: 1 });

    // 全削除（DB の中身を消して開き直す）
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open('since');
          req.onsuccess = () => {
            const tx = req.result.transaction(['items', 'meta'], 'readwrite');
            tx.objectStore('items').clear();
            tx.objectStore('meta').clear();
            tx.oncomplete = () => {
              req.result.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        }),
    );
    await page.reload();
    await expect(page.locator('li .name')).toHaveCount(0);

    dialog = await openSettings(page);
    await dialog.getByLabel('復元するファイル').setInputFiles(path);
    const confirm = dialog.getByRole('alertdialog', { name: 'バックアップから復元しますか？' });
    await expect(confirm).toContainText('3件');
    await confirm.getByRole('button', { name: '復元する' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('3件の項目を復元しました');
    await expect.poll(() => names(page)).toEqual(['歯医者', '床屋', 'エアコン掃除']);

    await page.reload();
    await expect.poll(() => names(page)).toEqual(['歯医者', '床屋', 'エアコン掃除']);
    await page.locator('.name', { hasText: '歯医者' }).tap();
    await expect(page.getByRole('dialog', { name: '歯医者' })).toContainText('定期検診');
  });

  test('F-DATA-03 不正なファイルではエラーを表示し、既存データが残る', async ({ page }) => {
    await openWith(page, items());
    const dialog = await openSettings(page);
    await dialog.getByLabel('復元するファイル').setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        '{"app":"since","version":1,"items":[{"id":1}],"settings":{"sort":"manual"}}',
      ),
    });
    await expect(dialog.getByRole('alert')).toContainText('復元できませんでした');
    await expect(dialog.getByRole('alertdialog')).toHaveCount(0);
    await page.reload();
    await expect.poll(() => names(page)).toEqual(['床屋', '歯医者', 'エアコン掃除']);
  });

  test('N-03 設定シートで axe の重大な違反がない', async ({ page }) => {
    await openWith(page, items());
    await openSettings(page);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
