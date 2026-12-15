import { describe, expect, it } from 'vitest';
import { COLOR_IDS, COLOR_LABELS, ICON_IDS, ICON_LABELS } from '../../../src/domain/catalog';
import { ICONS, iconMarkup } from '../../../src/ui/icons/icons';

describe('F-ICON-01 アイコン定義', () => {
  it('40 種すべてに定義がある（clock 以外も含む）', () => {
    expect(Object.keys(ICONS).sort()).toEqual([...ICON_IDS].sort());
  });

  it.each(ICON_IDS)('%s: 塗りの図形が 1 つ以上あり、パスが空でない', (id) => {
    const layers = ICONS[id];
    expect(layers.length).toBeGreaterThan(0);
    for (const layer of layers) {
      expect(layer.fill.length).toBeGreaterThan(0);
      for (const shape of [...layer.fill, ...(layer.cut ?? [])]) {
        expect(shape.d.trim()).not.toBe('');
      }
    }
  });

  it('抜き（cut）の線幅は 1.5 以上（docs/plan.md 5.2）', () => {
    for (const id of ICON_IDS) {
      for (const layer of ICONS[id]) {
        for (const shape of layer.cut ?? []) {
          if (shape.stroke !== undefined) expect(shape.stroke, id).toBeGreaterThanOrEqual(1.5);
        }
      }
    }
  });

  it('iconMarkup: マスクの id は uid ごとに一意で、currentColor で塗る', () => {
    const a = iconMarkup('washing-machine', 'u1');
    const b = iconMarkup('washing-machine', 'u2');
    expect(a).toContain('id="u1-0"');
    expect(b).toContain('id="u2-0"');
    expect(a).toContain('currentColor');
    expect(a).not.toContain('u2-');
  });
});

describe('アイコン・色の日本語名（スクリーンリーダー用）', () => {
  it('すべてのアイコンに名前がある', () => {
    for (const id of ICON_IDS) expect(ICON_LABELS[id]).toBeTruthy();
    expect(new Set(Object.values(ICON_LABELS)).size).toBe(ICON_IDS.length);
  });
  it('cat のアイコンは「肉球」', () => {
    expect(ICON_LABELS.cat).toBe('肉球');
  });
  it('すべての色に名前がある', () => {
    for (const id of COLOR_IDS) expect(COLOR_LABELS[id]).toBeTruthy();
  });
});
