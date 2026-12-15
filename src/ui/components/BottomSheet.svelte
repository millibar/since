<script lang="ts">
import type { Snippet } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';
import { fade } from 'svelte/transition';

/**
 * ボトムシート（F-DETAIL-04）。
 * 閉じ方: 閉じるボタン（呼び出し側）/ 背景タップ / Esc / 上部のつまみ・ヘッダーを下へスワイプ
 */
let {
  open,
  onClose,
  labelledby,
  header,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledby: string;
  header: Snippet;
  children: Snippet;
} = $props();

/** 閉じる判定: シートの高さに対する割合、または下向きの速さ（px/ms） */
const CLOSE_RATIO = 0.25;
const CLOSE_VELOCITY = 0.6;
const DRAG_SLOP = 6;

let sheet: HTMLElement | undefined = $state();
let dragY = $state(0);
let dragging = $state(false);
let start: { y: number; t: number; id: number } | null = null;

const duration = $derived(prefersReducedMotion.current ? 0 : 320);

/** 下からせり上がる。閉じるときはドラッグ位置から下へ抜ける */
function slide(_node: Element, { duration, from }: { duration: number; from: number }) {
  return {
    duration,
    easing: (t: number) => 1 - (1 - t) ** 3,
    css: (t: number) => `transform: translateY(calc(${(1 - t) * 100}% + ${t * from}px))`,
  };
}

// 開いたらシートにフォーカスを移し、閉じたら元の場所へ戻す。背景のスクロールも止める
$effect(() => {
  if (!open || !sheet) return;
  const previous = document.activeElement as HTMLElement | null;
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  dragY = 0;
  sheet.focus({ preventScroll: true });
  return () => {
    document.body.style.overflow = overflow;
    queueMicrotask(() => previous?.focus?.({ preventScroll: true }));
  };
});

function onKeydown(e: KeyboardEvent) {
  if (open && e.key === 'Escape') {
    e.preventDefault();
    onClose();
  }
}

function onPointerDown(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return;
  start = { y: e.clientY, t: e.timeStamp, id: e.pointerId };
}

function onPointerMove(e: PointerEvent) {
  if (!start || e.pointerId !== start.id) return;
  const dy = e.clientY - start.y;
  if (!dragging && dy > DRAG_SLOP) {
    dragging = true;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  }
  if (dragging) dragY = Math.max(0, dy);
}

function onPointerUp(e: PointerEvent) {
  if (!start || e.pointerId !== start.id) return;
  const dy = e.clientY - start.y;
  const velocity = dy / Math.max(1, e.timeStamp - start.t);
  const height = sheet?.offsetHeight ?? 1;
  const wasDragging = dragging;
  start = null;
  dragging = false;
  if (!wasDragging) return;
  if (dy > height * CLOSE_RATIO || velocity > CLOSE_VELOCITY) {
    onClose();
  } else {
    dragY = 0;
  }
}

/** ドラッグ直後のクリック（ボタンの誤タップ）を打ち消す */
function onClickCapture(e: MouseEvent) {
  if (dragY > 0) {
    e.stopPropagation();
    e.preventDefault();
  }
}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
  <div class="layer">
    <div
      class="backdrop"
      aria-hidden="true"
      onclick={onClose}
      transition:fade={{ duration: duration * 0.8 }}
    ></div>
    <div
      class="sheet"
      class:dragging
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledby}
      tabindex="-1"
      bind:this={sheet}
      style:transform={dragY > 0 ? `translateY(${dragY}px)` : undefined}
      transition:slide={{ duration, from: dragY }}
    >
      <!-- スワイプで閉じるのはタッチ向けの補助操作。キーボード・支援技術では閉じるボタンと Esc で閉じられる -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="top"
        data-testid="sheet-handle"
        onpointerdown={onPointerDown}
        onpointermove={onPointerMove}
        onpointerup={onPointerUp}
        onpointercancel={onPointerUp}
        onclickcapture={onClickCapture}
      >
        <span class="grabber" aria-hidden="true"></span>
        {@render header()}
      </div>
      <div class="content">
        {@render children()}
      </div>
    </div>
  </div>
{/if}

<style>
.layer {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
}
.backdrop {
  position: absolute;
  inset: 0;
  background: rgb(0 0 0 / 0.36);
}
.sheet {
  position: relative;
  width: 100%;
  max-width: 560px;
  max-height: calc(100dvh - env(safe-area-inset-top) - 24px);
  display: flex;
  flex-direction: column;
  border-radius: 24px 24px 0 0;
  background: var(--sheet-bg);
  box-shadow: 0 -8px 32px rgb(0 0 0 / 0.16);
  outline: none;
  transition: transform var(--dur) var(--ease-out);
}
.sheet.dragging {
  transition: none;
}
.top {
  flex: none;
  padding: 8px 16px 4px;
  touch-action: none;
  cursor: grab;
}
.grabber {
  display: block;
  width: 40px;
  height: 5px;
  margin: 0 auto 8px;
  border-radius: 3px;
  background: var(--text-3);
  opacity: 0.5;
}
.content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 16px calc(env(safe-area-inset-bottom) + 24px);
}
</style>
