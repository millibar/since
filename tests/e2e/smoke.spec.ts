import { expect, test } from './fixtures';

// M1 の雛形確認用。N-05（外部通信なし）は fixtures で全テストに適用される
test('N-05 雛形のアプリが起動し、外部通信が発生しない', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Since');
  await expect(page.getByRole('heading', { level: 1, name: 'Since' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});
