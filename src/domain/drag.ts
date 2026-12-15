/** F-SORT-01: 長押しとみなす時間 */
export const LONG_PRESS_MS = 400;
/** F-SORT-05: 長押しの前にこれ以上動いたらスクロールとして扱う */
export const MOVE_TOLERANCE = 8;
/** F-SORT-03: 自動スクロールを始める、画面端からの距離 */
export const AUTO_SCROLL_EDGE = 60;
/** F-SORT-03: 自動スクロールの最大速度（1 フレームあたりの px） */
export const AUTO_SCROLL_MAX = 14;

/** カードの縦方向の位置（ページ座標） */
export interface VRect {
  top: number;
  bottom: number;
}

export type PressState = 'idle' | 'pending' | 'drag' | 'cancel';

/**
 * F-SORT-01/05: 長押しの判定。
 * down から LONG_PRESS_MS 静止したら onStart を呼んでドラッグ状態にする。
 * それまでに MOVE_TOLERANCE 以上動いたら取り消す（スクロール扱い）。
 */
export function createLongPress(
  onStart: () => void,
  delay = LONG_PRESS_MS,
  tolerance = MOVE_TOLERANCE,
) {
  let state: PressState = 'idle';
  let x0 = 0;
  let y0 = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  return {
    get state() {
      return state;
    },
    down(x: number, y: number) {
      stop();
      state = 'pending';
      x0 = x;
      y0 = y;
      timer = setTimeout(() => {
        timer = undefined;
        state = 'drag';
        onStart();
      }, delay);
    },
    move(x: number, y: number): PressState {
      if (state === 'pending' && Math.hypot(x - x0, y - y0) >= tolerance) {
        stop();
        state = 'cancel';
      }
      return state;
    },
    /** 指を離したときの結果: 'tap'（短いタップ）/ 'drag' / 'cancel' */
    up(): 'tap' | 'drag' | 'cancel' {
      stop();
      const result = state === 'pending' ? 'tap' : state === 'drag' ? 'drag' : 'cancel';
      state = 'idle';
      return result;
    },
    cancel() {
      stop();
      state = 'idle';
    },
  };
}

const mid = (r: VRect) => (r.top + r.bottom) / 2;

/**
 * F-SORT-02: ドラッグ中のカード（from 番目）の中心 center から、挿入位置を求める。
 * ほかのカードの中心線を越えた枚数で決める
 */
export function insertIndex(center: number, rects: readonly VRect[], from: number): number {
  let index = 0;
  rects.forEach((r, i) => {
    if (i !== from && mid(r) < center) index++;
  });
  return index;
}

/**
 * F-SORT-02/03: from 番目を to 番目へ動かすときの各カードの縦のずれ。
 * ほかのカードは「ドラッグ中のカードの高さ＋間隔」だけ場所を空け、
 * ドラッグ中のカード自身は移動先にぴったり収まる位置（指を離したあとの着地点）
 */
export function dragOffsets(rects: readonly VRect[], from: number, to: number): number[] {
  const offsets = rects.map(() => 0);
  const last = rects.length - 1;
  const target = Math.max(0, Math.min(last, to));
  const self = rects[from];
  if (!self || from === target) return offsets;
  const down = target > from;
  // 隣のカードとの間隔（from !== target なので、動かす向きの隣は必ずある）
  const neighbor = rects[down ? from + 1 : from - 1] ?? self;
  const gap = down ? neighbor.top - self.bottom : self.top - neighbor.bottom;
  const pitch = self.bottom - self.top + gap;
  const dest = rects[target] ?? self;
  for (let i = Math.min(from + 1, target); i <= Math.max(from - 1, target); i++) {
    offsets[i] = down ? -pitch : pitch;
  }
  offsets[from] = down ? dest.bottom - self.bottom : dest.top - self.top;
  return offsets;
}

/**
 * F-SORT-03: 指の位置 y（画面座標）から自動スクロールの速度を求める。
 * 端から AUTO_SCROLL_EDGE 以内で、端に近いほど速い（上は負、下は正）
 */
export function autoScrollSpeed(y: number, viewportHeight: number): number {
  const ratio = (d: number) => Math.min(1, (AUTO_SCROLL_EDGE - d) / AUTO_SCROLL_EDGE);
  if (y < AUTO_SCROLL_EDGE) return -Math.round(AUTO_SCROLL_MAX * ratio(Math.max(0, y)));
  const fromBottom = viewportHeight - y;
  if (fromBottom < AUTO_SCROLL_EDGE) {
    return Math.round(AUTO_SCROLL_MAX * ratio(Math.max(0, fromBottom)));
  }
  return 0;
}
