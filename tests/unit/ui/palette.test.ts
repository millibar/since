import { describe, expect, it } from 'vitest';
import { COLOR_IDS } from '../../../src/domain/catalog';
import {
  contrastRatio,
  mixHex,
  PALETTE,
  paletteCss,
  SURFACE,
  TINT_RATIO,
} from '../../../src/ui/palette';

describe('contrastRatio / mixHex', () => {
  it('白と黒のコントラスト比は 21', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });
  it('同じ色は 1', () => expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5));
  it('mixHex は sRGB で線形に混ぜる（color-mix(in srgb) と同じ）', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#ff0000', '#ffffff', 0)).toBe('#ffffff');
  });
});

describe('F-ICON-03 カラーパレット', () => {
  it('10 色すべてにライト / ダークの値がある', () => {
    expect(Object.keys(PALETTE)).toEqual([...COLOR_IDS]);
  });

  describe.each(['light', 'dark'] as const)('%s モード', (mode) => {
    it.each(COLOR_IDS)('%s: アイコン色と淡い背景のコントラスト比が 3:1 以上', (id) => {
      const fg = PALETTE[id][mode];
      const bg = mixHex(fg, SURFACE[mode], TINT_RATIO);
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(3);
    });
  });

  it('paletteCss は各色の CSS 変数をライト / ダーク（prefers-color-scheme）で出力する', () => {
    const css = paletteCss();
    expect(css).toContain(`--color-teal: ${PALETTE.teal.light};`);
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(`--color-teal: ${PALETTE.teal.dark};`);
  });
});
