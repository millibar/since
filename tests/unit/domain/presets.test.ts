import { describe, expect, it } from 'vitest';
import { isColorId, isIconId } from '../../../src/domain/catalog';
import { PRESETS } from '../../../src/domain/presets';
import { validateName } from '../../../src/domain/validate';

describe('F-EDIT-04 プリセット', () => {
  it('仕様の 10 件がこの順でそろっている', () => {
    expect(PRESETS.map((p) => p.name)).toEqual([
      '床屋',
      '歯医者',
      '観葉植物の水やり',
      '電池交換',
      '禁煙',
      'シーツ交換',
      '歯ブラシ交換',
      'エアコン掃除',
      '健康診断',
      '禁酒',
    ]);
  });
  it.each(PRESETS)('$name: 有効なアイコン・色・名前を持つ', (p) => {
    expect(isIconId(p.icon)).toBe(true);
    expect(isColorId(p.color)).toBe(true);
    expect(validateName(p.name).ok).toBe(true);
  });
});
