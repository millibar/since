import { ICON_IDS } from '../../src/domain/catalog';
import { iconMarkup } from '../../src/ui/icons/icons';
import { expect, test } from './fixtures';

/**
 * F-ICON-01: アイコンを 240px（1 単位 = 10px）で実際に描画し、
 * 塗られた範囲が余白 2px の内側に収まり、大きさがそろっていることを確認する
 */
test('F-ICON-01 全アイコンの描画範囲が 2〜22 に収まり、長い辺が 15〜20', async ({ page }) => {
  await page.goto('/');
  const markups = ICON_IDS.map((id) => ({ id, svg: iconMarkup(id, `t-${id}`) }));
  const results = await page.evaluate(async (list) => {
    const SIZE = 240;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas');
    const out: { id: string; minX: number; minY: number; maxX: number; maxY: number }[] = [];
    for (const { id, svg } of list) {
      const src = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${SIZE}" height="${SIZE}" style="color:#000">${svg}</svg>`;
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
      await img.decode();
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
      let minX = SIZE;
      let minY = SIZE;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if ((data[(y * SIZE + x) * 4 + 3] ?? 0) > 64) {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x + 1);
            maxY = Math.max(maxY, y + 1);
          }
        }
      }
      out.push({ id, minX: minX / 10, minY: minY / 10, maxX: maxX / 10, maxY: maxY / 10 });
    }
    return out;
  }, markups);

  const problems: string[] = [];
  for (const r of results) {
    const w = r.maxX - r.minX;
    const h = r.maxY - r.minY;
    if (r.minX < 1.9 || r.minY < 1.9 || r.maxX > 22.1 || r.maxY > 22.1) {
      problems.push(`${r.id}: 範囲外 x ${r.minX}〜${r.maxX}, y ${r.minY}〜${r.maxY}`);
    }
    if (Math.max(w, h) < 15 || Math.max(w, h) > 20.2) {
      problems.push(`${r.id}: 大きさ ${w.toFixed(1)}×${h.toFixed(1)}`);
    }
  }
  expect(problems).toEqual([]);
});
