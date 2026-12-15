/** 同梱アイコンの ID（docs/plan.md 5.2）。SVG パスは M6 で src/ui/icons に定義する */
export const ICON_IDS = [
  'scissors',
  'tooth',
  'potted-plant',
  'watering-can',
  'battery',
  'no-smoking',
  'bed',
  'toothbrush',
  'air-conditioner',
  'stethoscope',
  'car',
  'coffee',
  'pill',
  'glasses',
  'phone',
  'house',
  'key',
  'lightbulb',
  'filter',
  'washing-machine',
  'cat',
  'dog',
  'fish',
  'shoe',
  'book',
  'dumbbell',
  'calendar',
  'star',
  'heart',
  'leaf',
  'flame',
  'droplet',
  'clock',
  'shirt',
  'trash',
  'bicycle',
  'gift',
  'wine-glass',
  'syringe',
  'scale',
] as const;

/** カラーパレットの ID（docs/plan.md 5.3） */
export const COLOR_IDS = [
  'gray',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'indigo',
  'purple',
  'pink',
] as const;

export type IconId = (typeof ICON_IDS)[number];
export type ColorId = (typeof COLOR_IDS)[number];

export const DEFAULT_ICON: IconId = 'clock';
export const DEFAULT_COLOR: ColorId = 'gray';

const iconSet: ReadonlySet<string> = new Set(ICON_IDS);
const colorSet: ReadonlySet<string> = new Set(COLOR_IDS);

export function isIconId(id: string): id is IconId {
  return iconSet.has(id);
}

export function isColorId(id: string): id is ColorId {
  return colorSet.has(id);
}

/** 表示用: 未知のアイコン ID は既定値にする（データは書き換えない） */
export function resolveIcon(id: string): IconId {
  return isIconId(id) ? id : DEFAULT_ICON;
}

/** 表示用: 未知の色 ID は既定値にする（データは書き換えない） */
export function resolveColor(id: string): ColorId {
  return isColorId(id) ? id : DEFAULT_COLOR;
}
