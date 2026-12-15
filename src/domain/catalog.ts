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

/** アイコンの日本語名（スクリーンリーダー・選択画面用） */
export const ICON_LABELS: Record<IconId, string> = {
  scissors: 'はさみ',
  tooth: '歯',
  'potted-plant': '鉢植え',
  'watering-can': 'じょうろ',
  battery: '電池',
  'no-smoking': '禁煙',
  bed: 'ベッド',
  toothbrush: '歯ブラシ',
  'air-conditioner': 'エアコン',
  stethoscope: '聴診器',
  car: '車',
  coffee: 'コーヒー',
  pill: '薬',
  glasses: 'メガネ',
  phone: '電話',
  house: '家',
  key: '鍵',
  lightbulb: '電球',
  filter: 'フィルター',
  'washing-machine': '洗濯機',
  cat: '肉球',
  dog: '犬',
  fish: '魚',
  shoe: '靴',
  book: '本',
  dumbbell: 'ダンベル',
  calendar: 'カレンダー',
  star: '星',
  heart: 'ハート',
  leaf: '葉',
  flame: '炎',
  droplet: 'しずく',
  clock: '時計',
  shirt: 'シャツ',
  trash: 'ゴミ箱',
  bicycle: '自転車',
  gift: 'ギフト',
  'wine-glass': 'グラス',
  syringe: '注射器',
  scale: '体重計',
};

/** 色の日本語名 */
export const COLOR_LABELS: Record<ColorId, string> = {
  gray: 'グレー',
  red: '赤',
  orange: 'オレンジ',
  yellow: '黄色',
  green: '緑',
  teal: '青緑',
  blue: '青',
  indigo: '藍色',
  purple: '紫',
  pink: 'ピンク',
};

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
