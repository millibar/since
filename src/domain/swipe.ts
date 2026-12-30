/** F-SWIPE-01〜05: スワイプで削除ボタンを出すジェスチャーの判定（純粋関数） */
import { MOVE_TOLERANCE } from './drag';

/** 開いたときにカードがずれる量（削除ボタンの幅 + すき間） */
export const DELETE_WIDTH = 88;
/** これより速く払ったら、ずれ量にかかわらず払った向きに開閉する（px/ms） */
export const FLICK_VELOCITY = 0.5;
/** 速さを求めるのに使う直近の時間（ms） */
const VELOCITY_WINDOW = 100;
/** ボタン幅を超えて引いたときの抵抗（超えた分のうち進む割合） */
const OVERSHOOT = 0.25;

export type Gesture = 'pending' | 'swipe' | 'scroll';

/**
 * F-SWIPE-05: 押してからの移動量で、スワイプかスクロールかを決める。
 * 長押しの許容範囲内ならまだ決めない（長押しになりうる）
 */
export function classifyGesture(dx: number, dy: number, tolerance = MOVE_TOLERANCE): Gesture {
  if (Math.hypot(dx, dy) < tolerance) return 'pending';
  return Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll';
}

/**
 * F-SWIPE-01: カードのずれ量（0 = 閉じている、-width = 開いている）。
 * base はスワイプ開始時のずれ量、dx は指の横移動量
 */
export function swipeOffset(base: number, dx: number, width = DELETE_WIDTH): number {
  const raw = base + dx;
  if (raw > 0) return 0;
  if (raw < -width) return -width + (raw + width) * OVERSHOOT;
  return raw;
}

/** F-SWIPE-01: 指を離したとき開いたまま止めるか。velocity は横の速さ（px/ms、左が負） */
export function settleOpen(offset: number, velocity: number, width = DELETE_WIDTH): boolean {
  if (velocity <= -FLICK_VELOCITY) return true;
  if (velocity >= FLICK_VELOCITY) return false;
  return offset <= -width / 2;
}

/** 直近 VELOCITY_WINDOW ms の動きから横の速さを求める */
export function createVelocityTracker() {
  let samples: { x: number; t: number }[] = [];
  return {
    add(x: number, t: number) {
      samples.push({ x, t });
      samples = samples.filter((s) => t - s.t <= VELOCITY_WINDOW);
    },
    velocity(): number {
      const first = samples[0];
      const last = samples[samples.length - 1];
      if (!first || !last || last.t <= first.t) return 0;
      return (last.x - first.x) / (last.t - first.t);
    },
    reset() {
      samples = [];
    },
  };
}
