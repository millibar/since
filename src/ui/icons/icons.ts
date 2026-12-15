import type { IconId } from '../../domain/catalog';

/**
 * 同梱アイコン（F-ICON-01）。viewBox 0 0 24 24、描画範囲 2〜22（余白 2px）。
 *
 * - 1 つのアイコンはレイヤーの配列。各レイヤーは「塗り（fill）」から「抜き（cut）」を除いたもの
 * - 図形は SVG パス。stroke を指定すると、その太さの線（端・角は丸）として描く
 * - 抜きの線幅は 1.5 以上、線の太さは 1.8〜2.6 程度にそろえる
 * - 描画範囲と大きさは tests/e2e/icons.spec.ts で実際に描画して確認している
 */
export interface IconShape {
  d: string;
  /** 指定すると線として描く（塗らない） */
  stroke?: number;
}

export interface IconLayer {
  fill: IconShape[];
  cut?: IconShape[];
  /** レイヤー全体の変形（回転など） */
  transform?: string;
}

// --- 図形のヘルパー ---------------------------------------------------------

const n = (v: number) => Number(v.toFixed(3));

/** 円 */
function circle(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
}

/** 楕円 */
function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${n(cx - rx)} ${n(cy)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`;
}

/** 角丸四角形 */
function rect(x: number, y: number, w: number, h: number, r = 0): string {
  const rr = Math.min(r, w / 2, h / 2);
  if (rr === 0) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  return (
    `M${n(x + rr)} ${n(y)}h${n(w - 2 * rr)}a${n(rr)} ${n(rr)} 0 0 1 ${n(rr)} ${n(rr)}` +
    `v${n(h - 2 * rr)}a${n(rr)} ${n(rr)} 0 0 1 ${n(-rr)} ${n(rr)}h${n(-(w - 2 * rr))}` +
    `a${n(rr)} ${n(rr)} 0 0 1 ${n(-rr)} ${n(-rr)}v${n(-(h - 2 * rr))}a${n(rr)} ${n(rr)} 0 0 1 ${n(rr)} ${n(-rr)}Z`
  );
}

/** 線分 */
function line(x1: number, y1: number, x2: number, y2: number): string {
  return `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
}

const fill = (d: string): IconShape => ({ d });
const stroke = (d: string, width = 2): IconShape => ({ d, stroke: width });

// --- アイコン ---------------------------------------------------------------

export const ICONS: Record<IconId, IconLayer[]> = {
  scissors: [
    {
      fill: [
        stroke(circle(7, 17, 2.8), 2.4),
        stroke(circle(17, 17, 2.8), 2.4),
        stroke(line(8.9, 14.6, 16.6, 3.6), 2.6),
        stroke(line(15.1, 14.6, 7.4, 3.6), 2.6),
      ],
    },
  ],
  tooth: [
    {
      fill: [
        fill(
          'M7 3C4.5 3 3 5 3 7.5c0 2.5 1 4 1.6 6c.6 2 .9 7.5 2.9 7.5c1.8 0 1.9-5 4.5-5s2.7 5 4.5 5c2 0 2.3-5.5 2.9-7.5c.6-2 1.6-3.5 1.6-6C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3Z',
        ),
      ],
    },
  ],
  'potted-plant': [
    {
      fill: [
        fill('M5.5 12.5h13l-1.6 8a1.2 1.2 0 0 1-1.2 1H8.3a1.2 1.2 0 0 1-1.2-1Z'),
        fill('M11.3 11.5C11.3 7 8.3 4.5 4.3 4.5c0 4 2.5 7 7 7Z'),
        fill('M12.7 10.5c0-4.5 3-8 7.5-8c0 4.5-3 8-7.5 8Z'),
        stroke(line(12, 12, 12, 10), 1.8),
      ],
      cut: [stroke(line(5, 15, 19, 15), 1.5)],
    },
  ],
  'watering-can': [
    {
      fill: [
        fill(rect(4.5, 9, 11.5, 12, 2.2)),
        stroke(line(15.5, 13.5, 20.3, 7.6), 2.4),
        fill(circle(20.4, 7, 1.6)),
        stroke('M7.5 9V6.5A2.5 2.5 0 0 1 10 4h1a2.5 2.5 0 0 1 2.5 2.5V9', 2),
      ],
    },
  ],
  battery: [
    {
      fill: [fill(rect(2, 7, 17, 10, 2.5)), fill(rect(19.5, 10, 2.5, 4, 1))],
      cut: [fill('M11.8 8.6L7.5 12.8h3.1l-1 2.7l4.3-4.3h-3.1Z')],
    },
  ],
  'no-smoking': [
    {
      fill: [
        stroke(circle(12, 12, 8.8), 2.4),
        fill(rect(6, 11, 8.5, 3, 0.6)),
        fill(rect(15.5, 11, 2.5, 3, 0.6)),
      ],
      cut: [stroke(line(5.8, 5.8, 18.2, 18.2), 4)],
    },
    { fill: [stroke(line(5.8, 5.8, 18.2, 18.2), 2.4)] },
  ],
  bed: [
    {
      fill: [
        fill(rect(2, 6, 2.6, 13, 1.3)),
        fill(rect(2, 12, 20, 5, 1.5)),
        fill(rect(19.4, 15, 2.6, 4, 1.2)),
        fill(rect(5.8, 8.6, 5.4, 2.8, 1.4)),
      ],
    },
  ],
  toothbrush: [
    {
      transform: 'rotate(-45 12 12)',
      fill: [
        fill(rect(1.5, 13.4, 12.5, 3, 1.5)),
        fill(rect(12.5, 12.8, 9.5, 4, 2)),
        fill(rect(13.4, 8, 2, 4, 0.7)),
        fill(rect(16.4, 8, 2, 4, 0.7)),
        fill(rect(19.4, 8, 2, 4, 0.7)),
      ],
    },
  ],
  'air-conditioner': [
    {
      fill: [
        fill(rect(2, 3.5, 20, 10, 2.5)),
        stroke(line(8, 16.5, 6.8, 20.8), 2),
        stroke(line(12, 16.5, 12, 21), 2),
        stroke(line(16, 16.5, 17.2, 20.8), 2),
      ],
      cut: [stroke(line(6, 10.5, 18, 10.5), 1.6)],
    },
  ],
  stethoscope: [
    {
      fill: [
        stroke('M6 4v4a5 5 0 0 0 10 0V4', 2),
        stroke('M11 13v3a4 4 0 0 0 8 0v-2', 2),
        fill(circle(19, 11.5, 2.6)),
        fill(circle(6, 3.6, 1.4)),
        fill(circle(16, 3.6, 1.4)),
      ],
    },
  ],
  car: [
    {
      fill: [
        fill(
          'M3 16V13a2 2 0 0 1 1.4-1.9l2.1-.7l2.1-4a2 2 0 0 1 1.8-1.1h5.3a2 2 0 0 1 1.7 1l2.2 3.7l1.2.6A2 2 0 0 1 22 12.4V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z',
        ),
      ],
      cut: [
        fill('M9.6 10.2l1.4-2.7h3.1v2.7Z'),
        fill('M15.6 7.5h.9l1.6 2.7h-2.5Z'),
        fill(circle(7.5, 17.2, 3.8)),
        fill(circle(16.5, 17.2, 3.8)),
      ],
    },
    { fill: [fill(circle(7.5, 17.2, 2.5)), fill(circle(16.5, 17.2, 2.5))] },
  ],
  coffee: [
    {
      fill: [
        fill('M4 8.5h12V15a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z'),
        stroke(circle(17.4, 12.6, 2.4), 2),
        stroke(line(3, 21.2, 17, 21.2), 1.6),
        stroke('M8 3q-1 1.6 0 3.2', 1.6),
        stroke('M12 3q-1 1.6 0 3.2', 1.6),
      ],
    },
  ],
  pill: [
    {
      transform: 'rotate(45 12 12)',
      fill: [fill(rect(8.4, 2.2, 7.2, 19.6, 3.6))],
      cut: [stroke(line(7.5, 12, 16.5, 12), 1.6)],
    },
  ],
  glasses: [
    {
      fill: [
        fill(circle(6.5, 14, 4.3)),
        fill(circle(17.5, 14, 4.3)),
        stroke('M10.2 12.6q1.8-1.3 3.6 0', 1.8),
        stroke(line(2.9, 12, 5, 6.5), 1.6),
        stroke(line(21.1, 12, 19, 6.5), 1.6),
      ],
    },
  ],
  phone: [
    {
      fill: [fill(rect(6, 2, 12, 20, 3))],
      cut: [fill(rect(8, 5, 8, 12.4, 1)), stroke(line(10.6, 19.6, 13.4, 19.6), 1.5)],
    },
  ],
  house: [
    {
      fill: [
        fill(
          'M12 2.8L2.7 10.9a1 1 0 0 0 .7 1.8H5V20a1.5 1.5 0 0 0 1.5 1.5H10V16h4v5.5h3.5A1.5 1.5 0 0 0 19 20v-7.3h1.6a1 1 0 0 0 .7-1.8Z',
        ),
      ],
    },
  ],
  key: [
    {
      fill: [
        fill(circle(8, 8, 5.4)),
        stroke(line(11.6, 11.6, 20.4, 20.4), 3),
        stroke(line(16.6, 16.6, 19.2, 14), 2.6),
        stroke(line(13.9, 13.9, 15.9, 11.9), 2.6),
      ],
      cut: [fill(circle(6.8, 6.8, 1.9))],
    },
  ],
  lightbulb: [
    {
      fill: [
        fill(
          'M12 2.5a7 7 0 0 0-4.2 12.6c.8.6 1.2 1.4 1.2 2.4h6c0-1 .4-1.8 1.2-2.4A7 7 0 0 0 12 2.5Z',
        ),
        fill(rect(9, 18.4, 6, 1.6, 0.8)),
        fill(rect(10, 20.5, 4, 1.5, 0.75)),
      ],
      cut: [stroke('M8.9 9a3.2 3.2 0 0 1 3-2.9', 1.6)],
    },
  ],
  filter: [
    {
      fill: [
        fill(
          'M3 3h18a1 1 0 0 1 .8 1.6L14.5 13v6a1 1 0 0 1-.6.9l-3 1.3a.8.8 0 0 1-1.1-.7V13L2.2 4.6A1 1 0 0 1 3 3Z',
        ),
      ],
    },
  ],
  'washing-machine': [
    {
      fill: [fill(rect(3.5, 2, 17, 20, 3))],
      cut: [
        fill(circle(12, 13.5, 5.2)),
        stroke(line(6.6, 5.4, 8.8, 5.4), 1.6),
        fill(circle(16.6, 5.4, 1.1)),
      ],
    },
    { fill: [fill('M7.9 13.5a4.1 4.1 0 0 0 8.2 0q-2-1.4-4.1 0t-4.1 0Z')] },
  ],
  cat: [
    {
      // 肉球（ID は互換性のため cat のまま）
      fill: [
        fill(
          'M12 11.6c-2.7 0-5.8 3.5-5.8 6.2c0 2 1.5 3.2 3.3 3.2c1.1 0 1.7-.6 2.5-.6s1.4.6 2.5.6c1.8 0 3.3-1.2 3.3-3.2c0-2.7-3.1-6.2-5.8-6.2Z',
        ),
        fill(ellipse(4.6, 11, 2.1, 2.6)),
        fill(ellipse(9, 6.1, 2.2, 2.8)),
        fill(ellipse(15, 6.1, 2.2, 2.8)),
        fill(ellipse(19.4, 11, 2.1, 2.6)),
      ],
    },
  ],
  dog: [
    {
      fill: [
        fill(
          'M12 5c4 0 6.8 3 6.8 7.5c0 2.2-.6 3.9-1.6 5.2C15.9 19.4 14.2 20.5 12 20.5s-3.9-1.1-5.2-2.8C5.8 16.4 5.2 14.7 5.2 12.5C5.2 8 8 5 12 5Z',
        ),
      ],
      cut: [
        fill(circle(9.6, 11.6, 1.15)),
        fill(circle(14.4, 11.6, 1.15)),
        fill(ellipse(12, 15.4, 1.8, 1.4)),
        stroke('M7.6 5.6C5 4.7 2.6 6.4 2.7 9.8c.1 2.4 1.3 4.4 2.8 4.6c1.2.2 1.8-1.6 2.1-3.2Z', 1.6),
        stroke(
          'M16.4 5.6c2.6-.9 5 .8 4.9 4.2c-.1 2.4-1.3 4.4-2.8 4.6c-1.2.2-1.8-1.6-2.1-3.2Z',
          1.6,
        ),
      ],
    },
    {
      fill: [
        fill('M7.6 5.6C5 4.7 2.6 6.4 2.7 9.8c.1 2.4 1.3 4.4 2.8 4.6c1.2.2 1.8-1.6 2.1-3.2Z'),
        fill('M16.4 5.6c2.6-.9 5 .8 4.9 4.2c-.1 2.4-1.3 4.4-2.8 4.6c-1.2.2-1.8-1.6-2.1-3.2Z'),
      ],
    },
  ],
  fish: [
    {
      fill: [fill(ellipse(10.5, 12, 7.5, 5.6)), fill('M16.5 12l5.3-4.8v9.6Z')],
      cut: [fill(circle(6.9, 11, 1.15)), stroke('M10.6 8.6q1.5 3.4 0 6.8', 1.5)],
    },
  ],
  shoe: [
    {
      fill: [
        fill(
          'M2.5 17V9.5A1.5 1.5 0 0 1 4 8h2.3a1 1 0 0 1 1 .8c.3 1.4 1.2 2.2 2.7 2.2c1.4 0 2.3-.6 2.9-1.6l1.8.9c2.3 1.1 5.8 1.5 6.7 3.8c.3.7.4 1.6.4 2.4V17Z',
        ),
        fill(rect(2, 18.2, 20, 2.8, 1.4)),
      ],
      cut: [stroke(line(11.4, 12.6, 12.4, 14), 1.5), stroke(line(14.3, 11.8, 15.3, 13.2), 1.5)],
    },
  ],
  book: [
    {
      fill: [fill(rect(4, 2.5, 16, 19, 2))],
      cut: [stroke(line(7.6, 2, 7.6, 22), 1.6), fill(rect(10.5, 6, 6.5, 2.6, 0.8))],
    },
  ],
  dumbbell: [
    {
      fill: [
        stroke(line(7, 12, 17, 12), 2.4),
        fill(rect(4.4, 6.5, 3.4, 11, 1.2)),
        fill(rect(16.2, 6.5, 3.4, 11, 1.2)),
        fill(rect(2, 8.5, 2.8, 7, 1)),
        fill(rect(19.2, 8.5, 2.8, 7, 1)),
      ],
    },
  ],
  calendar: [
    {
      fill: [fill(rect(3, 4.5, 18, 17, 3))],
      cut: [
        stroke(line(2, 9.5, 22, 9.5), 1.6),
        fill(rect(6.5, 12.5, 3, 2.6, 0.8)),
        fill(rect(10.5, 12.5, 3, 2.6, 0.8)),
        fill(rect(14.5, 12.5, 3, 2.6, 0.8)),
        fill(rect(6.5, 16.3, 3, 2.6, 0.8)),
        fill(rect(10.5, 16.3, 3, 2.6, 0.8)),
        stroke(line(8, 2, 8, 7), 4),
        stroke(line(16, 2, 16, 7), 4),
      ],
    },
    { fill: [stroke(line(8, 3.2, 8, 6.6), 2.2), stroke(line(16, 3.2, 16, 6.6), 2.2)] },
  ],
  star: [
    {
      fill: [
        fill('M12 2.5l2.9 6.1l6.6.8l-4.9 4.6l1.3 6.6L12 17.3l-5.9 3.3l1.3-6.6L2.5 9.4l6.6-.8Z'),
      ],
    },
  ],
  heart: [
    {
      fill: [
        fill(
          'M12 20.5C10 19 2.5 14.5 2.5 8.8A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 9.5 2.1c0 5.7-7.5 10.2-9.5 11.7Z',
        ),
      ],
    },
  ],
  leaf: [
    {
      fill: [
        fill('M20.5 3.5C11 3.5 4 8 4 15.5c0 1.3.2 2.5.6 3.6C10.6 19 20.5 15 20.5 3.5Z'),
        stroke(line(4.8, 19, 3, 21), 1.8),
      ],
      cut: [stroke('M6.2 18.6C9 13.2 12.4 10.2 16 8', 1.5)],
    },
  ],
  flame: [
    {
      fill: [
        fill(
          'M12 2.5c.5 3.5 3 5 4.5 7c1.2 1.6 2 3.3 2 5.3a6.5 6.5 0 0 1-13 0c0-2.6 1.3-4.4 2.8-5.6c.2 1.9 1 3 2.2 3.4C9.6 9.7 10.3 5.4 12 2.5Z',
        ),
      ],
      cut: [
        fill(
          'M12 19.6a2.8 2.8 0 0 1-2.8-2.8c0-1.8 1.6-2.8 2.4-4.6c.9 1.3 3.2 2.6 3.2 4.6A2.8 2.8 0 0 1 12 19.6Z',
        ),
      ],
    },
  ],
  droplet: [
    {
      fill: [fill('M12 2.5C9 6.5 5 10.8 5 14.8a7 7 0 0 0 14 0C19 10.8 15 6.5 12 2.5Z')],
      cut: [stroke('M8.7 15a3.3 3.3 0 0 0 2.6 3.2', 1.6)],
    },
  ],
  clock: [
    {
      fill: [fill(circle(12, 12, 10))],
      cut: [stroke('M12 6.8V12l3.2 3.2', 2)],
    },
  ],
  shirt: [
    {
      fill: [
        fill(
          'M8.5 3h.3a3.2 3.2 0 0 0 6.4 0h.3l5.8 2.9a1 1 0 0 1 .5 1.2l-1.2 3.6a1 1 0 0 1-1.3.6L17 10.4V20a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20v-9.6l-2.3.9a1 1 0 0 1-1.3-.6L2.2 7.1a1 1 0 0 1 .5-1.2Z',
        ),
      ],
    },
  ],
  trash: [
    {
      fill: [
        fill(rect(3, 4.5, 18, 2.6, 1.3)),
        fill(rect(9.5, 2.3, 5, 2.6, 1)),
        fill('M5 8.6h14l-1.1 11.5a1.6 1.6 0 0 1-1.6 1.4H7.7a1.6 1.6 0 0 1-1.6-1.4Z'),
      ],
      cut: [
        stroke(line(9.3, 11.2, 9.6, 18.6), 1.6),
        stroke(line(12, 11.2, 12, 18.6), 1.6),
        stroke(line(14.7, 11.2, 14.4, 18.6), 1.6),
      ],
    },
  ],
  bicycle: [
    {
      fill: [
        stroke(circle(6.6, 15.6, 3.6), 2),
        stroke(circle(17.4, 15.6, 3.6), 2),
        stroke('M6.6 15.6L10 9h6l1.4 6.6M10 9l2.6 6.6L16 9', 1.8),
        stroke(line(9.6, 9, 9.1, 6.6), 1.8),
        stroke(line(7.8, 6.4, 10.6, 6.4), 2),
        stroke('M16 9l-.6-2.8h2.4', 1.8),
      ],
    },
  ],
  gift: [
    {
      fill: [
        fill(rect(4, 10, 16, 11.6, 1.5)),
        fill(rect(3, 6.8, 18, 3.8, 1.3)),
        stroke('M12 6.8C10.2 3.4 6.6 3.6 7.4 5.9C8 7 10.5 6.8 12 6.8Z', 1.8),
        stroke('M12 6.8c1.8-3.4 5.4-3.2 4.6-.9C16 7 13.5 6.8 12 6.8Z', 1.8),
      ],
      cut: [stroke(line(12, 7.6, 12, 22), 1.8), stroke(line(2, 10.6, 22, 10.6), 1.5)],
    },
  ],
  'wine-glass': [
    {
      fill: [
        fill('M6.5 2.5h11c.3 1.4.5 2.8.5 4a6 6 0 0 1-12 0c0-1.2.2-2.6.5-4Z'),
        stroke(line(12, 12.5, 12, 19.5), 2),
        fill(rect(7.5, 19.6, 9, 2.2, 1.1)),
      ],
      cut: [stroke(line(5.5, 6.6, 18.5, 6.6), 1.5)],
    },
  ],
  syringe: [
    {
      transform: 'rotate(-45 12 12)',
      fill: [
        fill(rect(6.5, 9.4, 9.5, 5.2, 1)),
        stroke(line(16, 12, 19.6, 12), 1.8),
        stroke(line(20.2, 9.6, 20.2, 14.4), 2),
        stroke(line(16, 8.6, 16, 15.4), 1.8),
        stroke(line(2.2, 12, 6.5, 12), 1.5),
      ],
      cut: [stroke(line(9.5, 9, 9.5, 11.6), 1.5), stroke(line(12.5, 9, 12.5, 11.6), 1.5)],
    },
  ],
  scale: [
    {
      fill: [fill(rect(3, 3, 18, 18, 4))],
      cut: [
        fill(rect(8, 5.8, 8, 4, 1.2)),
        fill(rect(6, 12.6, 4.6, 6, 2)),
        fill(rect(13.4, 12.6, 4.6, 6, 2)),
      ],
    },
  ],
};

// --- 描画 -------------------------------------------------------------------

function shapeMarkup(shape: IconShape, color: string): string {
  if (shape.stroke === undefined) return `<path d="${shape.d}" fill="${color}"/>`;
  return `<path d="${shape.d}" fill="none" stroke="${color}" stroke-width="${shape.stroke}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/**
 * アイコンの SVG 内部（<svg viewBox="0 0 24 24"> の中身）を作る。
 * uid はページ内で一意にする（マスクの id に使う）
 */
export function iconMarkup(id: IconId, uid: string): string {
  return ICONS[id]
    .map((layer, i) => {
      const transform = layer.transform ? ` transform="${layer.transform}"` : '';
      const fills = layer.fill.map((s) => shapeMarkup(s, 'currentColor')).join('');
      if (!layer.cut?.length) return `<g${transform}>${fills}</g>`;
      const maskId = `${uid}-${i}`;
      const cuts = layer.cut.map((s) => shapeMarkup(s, '#000')).join('');
      return (
        `<g${transform}><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-12" y="-12" width="48" height="48">` +
        `<rect x="-12" y="-12" width="48" height="48" fill="#fff"/>${cuts}</mask>` +
        `<g mask="url(#${maskId})">${fills}</g></g>`
      );
    })
    .join('');
}
