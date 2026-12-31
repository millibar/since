/**
 * F-SWIPE-01〜05 / F-DETAIL-06: スワイプで削除ボタンを出す動きの状態（一覧と履歴で共通）。
 * ジェスチャーの判定は src/domain/swipe.ts の純粋関数。
 * 指の追跡（pointerdown〜up）は使う側が行い、横スワイプと判定したら begin → move → end を呼ぶ。
 * コンポーネントの初期化中に呼ぶこと（内部で $effect を使う）。
 */
import { createVelocityTracker, DELETE_WIDTH, settleOpen, swipeOffset } from '../domain/swipe';

export interface SwipeOptions {
  /** スワイプできる行を含む要素。開いた行の判定に使う */
  root: () => HTMLElement | undefined;
  /** click を無視している間（スワイプ直後など）は、click で閉じない */
  isClickSuppressed?: () => boolean;
}

/** 行の要素（SwipeRow）が持つ属性 */
export const ROW_ATTR = 'data-swipe-id';

export function createSwipe(options: SwipeOptions) {
  /** 削除ボタンを出している行（同時に 1 つだけ: F-SWIPE-04） */
  let openId = $state<string | null>(null);
  /** スワイプ中の行と、そのずれ量 */
  let active = $state.raw<{ id: string; base: number; offset: number } | null>(null);
  const velocity = createVelocityTracker();

  function rowIdOf(target: EventTarget | null): string | null {
    const root = options.root();
    const row = (target as Element | null)?.closest?.(`[${ROW_ATTR}]`);
    if (!root || !row || !root.contains(row)) return null;
    return row.getAttribute(ROW_ATTR);
  }

  // F-SWIPE-03: 削除ボタンを出している間に、削除ボタン以外の操作が行われたら閉じる。
  // 操作そのものは止めない（モードレス）
  $effect(() => {
    if (openId === null) return;
    const isDelete = (target: EventTarget | null) =>
      Boolean((target as Element | null)?.closest?.('.delete'));
    // 開いた行自身を触ったときは、タップ・スワイプ・長押しのどれになるか決まってから閉じる
    const onDown = (e: PointerEvent) => {
      if (rowIdOf(e.target) !== openId) openId = null;
    };
    const onClick = (e: MouseEvent) => {
      if (!options.isClickSuppressed?.() && !isDelete(e.target)) openId = null;
    };
    // F-DETAIL-06: キーボードでほかの行・場所へフォーカスが移ったら閉じる
    const onFocus = (e: FocusEvent) => {
      if (rowIdOf(e.target) !== openId) openId = null;
    };
    // ページ・シートのどちらのスクロールでも閉じる（scroll は伝わらないので capture で受ける）
    const onScroll = () => {
      if (!active) openId = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') openId = null;
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('focusin', onFocus);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKey);
    };
  });

  return {
    get openId() {
      return openId;
    },
    /** スワイプ中か（id を渡すとその行がスワイプ中か） */
    swiping(id?: string): boolean {
      return active !== null && (id === undefined || active.id === id);
    },
    /** 行のずれ量（0 = 閉じている、-DELETE_WIDTH = 開いている） */
    x(id: string): number {
      if (active?.id === id) return active.offset;
      return openId === id ? -DELETE_WIDTH : 0;
    },
    /** 横スワイプと判定したときに呼ぶ。dx は押した位置からの横移動量 */
    begin(id: string, dx: number, clientX: number, time: number) {
      const base = openId === id ? -DELETE_WIDTH : 0;
      openId = null;
      active = { id, base, offset: swipeOffset(base, dx) };
      velocity.reset();
      velocity.add(clientX, time);
    },
    move(dx: number, clientX: number, time: number) {
      if (!active) return;
      active = { ...active, offset: swipeOffset(active.base, dx) };
      velocity.add(clientX, time);
    },
    /** 指を離したとき: 開いたまま止めるか戻すか決める */
    end() {
      if (!active) return;
      openId = settleOpen(active.offset, velocity.velocity()) ? active.id : null;
      active = null;
    },
    /** スワイプを取りやめて閉じる（pointercancel など） */
    cancel() {
      active = null;
      openId = null;
    },
    /** F-DETAIL-06: 削除ボタンにフォーカスが移ったときなどに開く */
    open(id: string) {
      openId = id;
    },
    close() {
      openId = null;
    },
  };
}

export type SwipeController = ReturnType<typeof createSwipe>;
