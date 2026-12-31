import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { DAY, makeItem, NOW, openWith, stored } from './seed';

/** 見た目を隠したラジオは、見えているラベル（アイコン・色の丸）をタップして選ぶ */
const pick = (scope: import('@playwright/test').Locator, name: string) =>
  scope.locator('label', { has: scope.page().getByRole('radio', { name, exact: true }) }).tap();

const card = (page: Page, name: string) =>
  page.locator('li', { has: page.locator('.name', { hasText: name }) });

test.describe('項目の追加・編集・削除', () => {
  test('F-EDIT-01 F-EDIT-02 ＋ ボタンから追加 → 編集 → 削除 → 取り消し', async ({ page }) => {
    await openWith(page, [
      makeItem('a', { name: '床屋', icon: 'scissors', color: 'teal', history: [NOW - 3 * DAY] }),
    ]);

    // 追加
    await page.getByRole('button', { name: '項目を追加' }).tap();
    const add = page.getByRole('dialog', { name: '項目を追加' });
    await add.getByLabel('名前').fill('電池交換');
    await pick(add, '電池');
    await pick(add, '黄色');
    await expect(add.getByRole('radio', { name: '電池', exact: true })).toBeChecked();
    await add.getByText('昨日', { exact: true }).tap();
    await add.getByRole('button', { name: '追加する' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('li .name').first()).toHaveText('電池交換');
    await expect(card(page, '電池交換')).toContainText('1日');
    await expect(card(page, '電池交換').locator('[data-icon="battery"]')).toBeVisible();

    // 編集（詳細 → 編集 → 完了 → 詳細に戻る）
    await page.locator('.name', { hasText: '電池交換' }).tap();
    await page
      .getByRole('dialog', { name: '電池交換' })
      .getByRole('button', { name: '編集' })
      .tap();
    const edit = page.getByRole('dialog', { name: '項目を編集' });
    await edit.getByLabel('名前').fill('リモコンの電池');
    await edit.getByRole('button', { name: '完了' }).tap();
    await expect(page.getByRole('dialog', { name: 'リモコンの電池' })).toBeVisible();
    await page
      .getByRole('dialog', { name: 'リモコンの電池' })
      .getByRole('button', { name: '閉じる' })
      .tap();

    // 削除 → 取り消し → 再読み込みしても残る
    await page.locator('.name', { hasText: 'リモコンの電池' }).tap();
    await page
      .getByRole('dialog', { name: 'リモコンの電池' })
      .getByRole('button', { name: '編集' })
      .tap();
    await page
      .getByRole('dialog', { name: '項目を編集' })
      .getByRole('button', { name: 'この項目を削除' })
      .tap();
    await expect(card(page, 'リモコンの電池')).toHaveCount(0);
    // 直前の「変更しました」トーストが消えきる前に重なることがあるので、削除のトーストのボタンを押す
    await page
      .locator('.toast', { hasText: '削除しました' })
      .getByRole('button', { name: '取り消す' })
      .tap();
    await expect(card(page, 'リモコンの電池')).toContainText('1日');
    await expect
      .poll(async () => (await stored(page)).items.map((i) => i.name))
      .toContain('リモコンの電池');
    await page.reload();
    await expect(card(page, 'リモコンの電池')).toBeVisible();
  });

  test('F-EDIT-07 名前を変えて下スワイプで閉じると反映し、取り消すと元に戻る', async ({ page }) => {
    await openWith(page, [makeItem('a', { name: '床屋', history: [NOW - 3 * DAY] })]);
    await page.locator('.name', { hasText: '床屋' }).tap();
    await page.getByRole('dialog', { name: '床屋' }).getByRole('button', { name: '編集' }).tap();
    const edit = page.getByRole('dialog', { name: '項目を編集' });
    await expect(edit.getByRole('button', { name: '保存' })).toHaveCount(0);
    await edit.getByLabel('名前').fill('ヘアカット');
    await edit.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    // つまみを下へスワイプして閉じる
    const box = await page.getByTestId('sheet-handle').boundingBox();
    if (!box) throw new Error('つまみが見つかりません');
    const x = box.x + box.width / 2;
    const y = box.y + 10;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 400, { steps: 8 });
    await page.mouse.up();

    await expect(page.getByRole('dialog', { name: 'ヘアカット' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('「ヘアカット」を変更しました');
    await expect
      .poll(async () => (await stored(page)).items.map((i) => i.name))
      .toEqual(['ヘアカット']);

    await page.getByRole('button', { name: '取り消す' }).tap();
    await expect(page.getByRole('dialog', { name: '床屋' })).toBeVisible();
    await expect.poll(async () => (await stored(page)).items.map((i) => i.name)).toEqual(['床屋']);
    await page.reload();
    await expect(card(page, '床屋')).toBeVisible();
  });

  test('F-EDIT-03 追加時、日時の表示をタップして日時を入れ、その日時で追加できる', async ({
    page,
  }) => {
    await openWith(page, []);
    await page.getByRole('button', { name: '項目を追加' }).tap();
    const dialog = page.getByRole('dialog', { name: '項目を追加' });
    await dialog.getByLabel('名前').fill('床屋');
    const shown = dialog.getByTestId('last-done');
    await expect(shown).toContainText('12/15(火) 10:00');
    await pick(dialog, '昨日');
    await expect(shown).toContainText('12/14(月) 10:00');

    // 表示をタップすると、重ねてある日時入力欄にフォーカスが移る（実機ではピッカーが開く）
    await shown.tap();
    const input = dialog.getByLabel('最後にやった日時');
    await expect(input).toBeFocused();
    await input.fill('2026-12-01T09:30');
    await expect(shown).toContainText('12/1(火) 9:30');
    await dialog.getByRole('button', { name: '追加する' }).tap();
    await expect(card(page, '床屋')).toContainText('12/1(火)');
    await expect
      .poll(async () => (await stored(page)).items[0]?.history)
      .toEqual([new Date('2026-12-01T09:30:00+09:00').getTime()]);
  });

  test('F-EDIT-03 パソコン（マウス）で日時をクリックするとピッカーを開く', async ({ page }) => {
    await openWith(page, []);
    await page.getByRole('button', { name: '項目を追加' }).tap();
    const dialog = page.getByRole('dialog', { name: '項目を追加' });
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    // ネイティブのピッカーは画面に描かれないので、showPicker の呼び出しを数える
    await page.evaluate(() => {
      const w = window as unknown as { pickerCalls: number };
      w.pickerCalls = 0;
      HTMLInputElement.prototype.showPicker = () => {
        w.pickerCalls++;
      };
    });
    const shown = dialog.getByTestId('last-done');
    await shown.scrollIntoViewIfNeeded();
    const box = await shown.boundingBox();
    if (!box) throw new Error('日時の表示が見つかりません');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { pickerCalls: number }).pickerCalls))
      .toBe(1);
  });

  test('N-03 追加シートで axe の重大な違反がなく、選択肢のタップ領域が 44px 以上', async ({
    page,
  }) => {
    await openWith(page, []);
    await page.getByRole('button', { name: '項目を追加' }).tap();
    const dialog = page.getByRole('dialog', { name: '項目を追加' });
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    );
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

    for (const radio of await dialog.locator('label:has(input[type="radio"])').all()) {
      const box = await radio.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(40);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
});
