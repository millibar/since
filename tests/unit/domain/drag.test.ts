import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_SCROLL_EDGE,
  AUTO_SCROLL_MAX,
  autoScrollSpeed,
  createLongPress,
  dragOffsets,
  insertIndex,
  LONG_PRESS_MS,
  MOVE_TOLERANCE,
} from '../../../src/domain/drag';

/** 高さ 100、間隔 10 のカード n 枚（上端 0 から） */
const cards = (n: number, heights: number[] = []) => {
  const rects = [];
  let top = 0;
  for (let i = 0; i < n; i++) {
    const h = heights[i] ?? 100;
    rects.push({ top, bottom: top + h });
    top += h + 10;
  }
  return rects;
};

describe('F-SORT-01 F-SORT-05 長押しの判定', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('定数: 0.4 秒・8px', () => {
    expect(LONG_PRESS_MS).toBe(400);
    expect(MOVE_TOLERANCE).toBe(8);
  });

  it('400ms 静止するとドラッグが始まる。399ms ではまだ', () => {
    const onStart = vi.fn();
    const press = createLongPress(onStart);
    press.down(100, 100);
    vi.advanceTimersByTime(399);
    expect(onStart).not.toHaveBeenCalled();
    expect(press.state).toBe('pending');
    vi.advanceTimersByTime(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(press.state).toBe('drag');
    expect(press.up()).toBe('drag');
  });

  it('少しの揺れ（8px 未満）では取り消さない', () => {
    const onStart = vi.fn();
    const press = createLongPress(onStart);
    press.down(100, 100);
    press.move(105, 104);
    vi.advanceTimersByTime(400);
    expect(onStart).toHaveBeenCalled();
  });

  it('400ms 以内に 8px 以上動いたらスクロール扱いで取り消す', () => {
    const onStart = vi.fn();
    const press = createLongPress(onStart);
    press.down(100, 100);
    vi.advanceTimersByTime(200);
    expect(press.move(100, 108)).toBe('cancel');
    vi.advanceTimersByTime(1000);
    expect(onStart).not.toHaveBeenCalled();
    expect(press.up()).toBe('cancel');
  });

  it('ドラッグ開始後は大きく動いても取り消さない', () => {
    const press = createLongPress(() => {});
    press.down(100, 100);
    vi.advanceTimersByTime(400);
    expect(press.move(100, 400)).toBe('drag');
  });

  it('短いタップはタップとして扱う', () => {
    const onStart = vi.fn();
    const press = createLongPress(onStart);
    press.down(100, 100);
    vi.advanceTimersByTime(120);
    expect(press.up()).toBe('tap');
    vi.advanceTimersByTime(1000);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('cancel で待機中のタイマーを止める', () => {
    const onStart = vi.fn();
    const press = createLongPress(onStart);
    press.down(0, 0);
    press.cancel();
    vi.advanceTimersByTime(1000);
    expect(onStart).not.toHaveBeenCalled();
    expect(press.state).toBe('idle');
  });
});

describe('F-SORT-02 挿入位置 insertIndex', () => {
  const rects = cards(4); // 中心線: 50, 160, 270, 380

  it('動かしていなければ同じ位置', () => {
    expect(insertIndex(160, rects, 1)).toBe(1);
  });
  it('下のカードの中心線を越えると入れ替わる', () => {
    expect(insertIndex(269, rects, 1)).toBe(1);
    expect(insertIndex(271, rects, 1)).toBe(2);
    expect(insertIndex(381, rects, 1)).toBe(3);
  });
  it('上のカードの中心線を越えると入れ替わる', () => {
    expect(insertIndex(51, rects, 1)).toBe(1);
    expect(insertIndex(49, rects, 1)).toBe(0);
  });
  it('一覧の外まで動かしたら先頭・末尾', () => {
    expect(insertIndex(-500, rects, 2)).toBe(0);
    expect(insertIndex(5000, rects, 2)).toBe(3);
  });
});

describe('F-SORT-02 F-SORT-03 カードのずれ dragOffsets', () => {
  it('下へ動かすと、間のカードはドラッグ中のカードの高さ＋間隔だけ上へずれる', () => {
    const offsets = dragOffsets(cards(4), 0, 2);
    expect(offsets).toEqual([220, -110, -110, 0]);
  });
  it('上へ動かすと、間のカードは下へずれる', () => {
    const offsets = dragOffsets(cards(4), 3, 1);
    expect(offsets).toEqual([0, 110, 110, -220]);
  });
  it('高さが違うカードでも、ドラッグ中のカードは移動先にぴったり収まる', () => {
    const rects = cards(3, [100, 60, 100]); // top: 0, 110, 180
    // 0 番（高さ 100）を末尾へ: 他は 110 上へ、自分は 2 番の下端にそろう
    expect(dragOffsets(rects, 0, 2)).toEqual([180, -110, -110]);
    // 2 番（高さ 100）を先頭へ
    expect(dragOffsets(rects, 2, 0)).toEqual([110, 110, -180]);
  });
  it('範囲外の to は端に寄せる。範囲外の from はずれなし', () => {
    expect(dragOffsets(cards(3), 0, 9)).toEqual([220, -110, -110]);
    expect(dragOffsets(cards(3), 2, -4)).toEqual([110, 110, -220]);
    expect(dragOffsets(cards(3), 5, 0)).toEqual([0, 0, 0]);
  });
  it('同じ位置ならずれなし', () => {
    expect(dragOffsets(cards(3), 1, 1)).toEqual([0, 0, 0]);
  });
});

describe('F-SORT-03 自動スクロール autoScrollSpeed', () => {
  const H = 800;
  it('端から 60px より内側では 0', () => {
    expect(AUTO_SCROLL_EDGE).toBe(60);
    expect(autoScrollSpeed(400, H)).toBe(0);
    expect(autoScrollSpeed(60, H)).toBe(0);
    expect(autoScrollSpeed(740, H)).toBe(0);
  });
  it('下端に近づくと正（下へ）、上端では負（上へ）', () => {
    expect(autoScrollSpeed(770, H)).toBeGreaterThan(0);
    expect(autoScrollSpeed(30, H)).toBeLessThan(0);
  });
  it('端に近いほど速い', () => {
    expect(autoScrollSpeed(790, H)).toBeGreaterThan(autoScrollSpeed(760, H));
    expect(autoScrollSpeed(5, H)).toBeLessThan(autoScrollSpeed(40, H));
  });
  it('上限がある（画面の外でも上限まで）', () => {
    expect(autoScrollSpeed(H, H)).toBe(AUTO_SCROLL_MAX);
    expect(autoScrollSpeed(H + 300, H)).toBe(AUTO_SCROLL_MAX);
    expect(autoScrollSpeed(-300, H)).toBe(-AUTO_SCROLL_MAX);
  });
});
