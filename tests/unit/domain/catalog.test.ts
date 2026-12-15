import { describe, expect, it } from 'vitest';
import {
  COLOR_IDS,
  DEFAULT_COLOR,
  DEFAULT_ICON,
  ICON_IDS,
  resolveColor,
  resolveIcon,
} from '../../../src/domain/catalog';

describe('F-ICON-02 アイコン ID（docs/plan.md 5.2 の 40 種）', () => {
  it('40 種で重複がない', () => {
    expect(ICON_IDS).toHaveLength(40);
    expect(new Set(ICON_IDS).size).toBe(40);
  });
  it('仕様の例をすべて含む', () => {
    for (const id of [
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
    ]) {
      expect(ICON_IDS).toContain(id);
    }
  });
});

describe('F-ICON-03 カラー ID', () => {
  it('10 色', () => {
    expect(COLOR_IDS).toEqual([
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
    ]);
  });
});

describe('未知の icon / color は既定値で表示する（spec 3 章）', () => {
  it('既定値は clock / gray', () => {
    expect(DEFAULT_ICON).toBe('clock');
    expect(DEFAULT_COLOR).toBe('gray');
  });
  it('既知の ID はそのまま', () => {
    expect(resolveIcon('scissors')).toBe('scissors');
    expect(resolveColor('teal')).toBe('teal');
  });
  it.each(['unknown', '', 'Scissors', '__proto__', 'toString'])('未知の ID %j → 既定値', (id) => {
    expect(resolveIcon(id)).toBe('clock');
    expect(resolveColor(id)).toBe('gray');
  });
});
