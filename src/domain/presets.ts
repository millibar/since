import type { ColorId, IconId } from './catalog';

export interface Preset {
  name: string;
  icon: IconId;
  color: ColorId;
}

/** F-EDIT-04: プリセット */
export const PRESETS: readonly Preset[] = [
  { name: '床屋', icon: 'scissors', color: 'teal' },
  { name: '歯医者', icon: 'tooth', color: 'blue' },
  { name: '観葉植物の水やり', icon: 'watering-can', color: 'green' },
  { name: '電池交換', icon: 'battery', color: 'yellow' },
  { name: '禁煙', icon: 'no-smoking', color: 'red' },
  { name: 'シーツ交換', icon: 'bed', color: 'indigo' },
  { name: '歯ブラシ交換', icon: 'toothbrush', color: 'pink' },
  { name: 'エアコン掃除', icon: 'air-conditioner', color: 'gray' },
  { name: '健康診断', icon: 'stethoscope', color: 'purple' },
  { name: '禁酒', icon: 'wine-glass', color: 'orange' },
];
