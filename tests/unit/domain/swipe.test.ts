import { describe, expect, it } from 'vitest';
import { MOVE_TOLERANCE } from '../../../src/domain/drag';
import {
  classifyGesture,
  createVelocityTracker,
  DELETE_WIDTH,
  FLICK_VELOCITY,
  settleOpen,
  swipeOffset,
} from '../../../src/domain/swipe';

const W = DELETE_WIDTH;

describe('F-SWIPE-05 横スワイプ・縦スクロールの判定', () => {
  it('長押しの許容範囲内の動きはまだ決めない', () => {
    expect(classifyGesture(0, 0)).toBe('pending');
    expect(classifyGesture(-(MOVE_TOLERANCE - 1), 0)).toBe('pending');
    expect(classifyGesture(3, -3)).toBe('pending');
  });
  it('横の移動が縦より大きければスワイプ（左右どちらでも）', () => {
    expect(classifyGesture(-MOVE_TOLERANCE, 0)).toBe('swipe');
    expect(classifyGesture(-20, 12)).toBe('swipe');
    expect(classifyGesture(15, -4)).toBe('swipe');
  });
  it('縦の移動が横と同じか大きければスクロール', () => {
    expect(classifyGesture(0, MOVE_TOLERANCE)).toBe('scroll');
    expect(classifyGesture(-10, 10)).toBe('scroll');
    expect(classifyGesture(5, -30)).toBe('scroll');
  });
});

describe('F-SWIPE-01 指への追従（ずれ量）', () => {
  it('閉じた状態から左へ動かした分だけずれる', () => {
    expect(swipeOffset(0, -30)).toBe(-30);
    expect(swipeOffset(0, -W)).toBe(-W);
  });
  it('右へはずれない（0 で止まる）', () => {
    expect(swipeOffset(0, 40)).toBe(0);
  });
  it('ボタン幅を超えて引くと抵抗がつき、少しだけ進む', () => {
    const over = swipeOffset(0, -W - 60);
    expect(over).toBeLessThan(-W);
    expect(over).toBeGreaterThan(-W - 60);
  });
  it('開いた状態から右へ動かすと閉じる方向へずれる', () => {
    expect(swipeOffset(-W, 30)).toBe(-W + 30);
    expect(swipeOffset(-W, W + 50)).toBe(0);
  });
});

describe('F-SWIPE-01 離したとき開くか戻るか', () => {
  it('ボタン幅の半分以上ずれていれば開く、未満なら戻る', () => {
    expect(settleOpen(-W / 2, 0)).toBe(true);
    expect(settleOpen(-W / 2 + 1, 0)).toBe(false);
    expect(settleOpen(-W, 0)).toBe(true);
    expect(settleOpen(0, 0)).toBe(false);
  });
  it('素早く左へ払えば、ずれが小さくても開く', () => {
    expect(settleOpen(-10, -FLICK_VELOCITY)).toBe(true);
  });
  it('素早く右へ払えば、ずれが大きくても閉じる', () => {
    expect(settleOpen(-W + 10, FLICK_VELOCITY)).toBe(false);
  });
  it('F-SWIPE-05 大きく引ききって離しても「開く」だけ（削除はしない）', () => {
    expect(settleOpen(swipeOffset(0, -400), 0)).toBe(true);
  });
});

describe('F-SWIPE-01 払う速さ', () => {
  it('直近の動きから速さ（px/ms）を求める', () => {
    const v = createVelocityTracker();
    v.add(100, 0);
    v.add(90, 10);
    v.add(70, 20);
    expect(v.velocity()).toBeCloseTo(-1.5, 5);
  });
  it('古い動き（100ms より前）は使わない', () => {
    const v = createVelocityTracker();
    v.add(300, 0);
    v.add(100, 50);
    v.add(100, 500);
    v.add(95, 550);
    expect(v.velocity()).toBeCloseTo(-0.1, 5);
  });
  it('記録が 1 件以下・時間差 0 なら 0', () => {
    const v = createVelocityTracker();
    expect(v.velocity()).toBe(0);
    v.add(10, 5);
    expect(v.velocity()).toBe(0);
    v.add(0, 5);
    expect(v.velocity()).toBe(0);
  });
  it('reset で記録を消す', () => {
    const v = createVelocityTracker();
    v.add(100, 0);
    v.add(0, 10);
    v.reset();
    expect(v.velocity()).toBe(0);
  });
});
