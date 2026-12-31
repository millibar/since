<script lang="ts" generics="T extends { id: string }">
import { type Snippet, tick } from 'svelte';
import { flip } from 'svelte/animate';
import {
  autoScrollSpeed,
  createLongPress,
  dragOffsets,
  insertIndex,
  type VRect,
} from '../../domain/drag';
import { classifyGesture } from '../../domain/swipe';
import { haptic } from '../haptics';
import { createSwipe } from '../swipe.svelte';
import SwipeRow from './SwipeRow.svelte';

/**
 * F-SORT-01〜05: 長押しドラッグで並び替えられる一覧。
 * 長押し（0.4 秒）でカードが浮き、指に追従する。ほかのカードは場所を空け、
 * 指を離すと着地点まで滑ってから onMove(id, from, to) で確定する。
 *
 * F-SWIPE-01〜06: onDelete を渡すと、左スワイプで右側に削除ボタンを出せる（モードレス）。
 * 開いている間もほかの操作はそのまま行え、削除ボタン以外の操作で閉じる。
 */
let {
  items,
  row,
  onMove,
  onDelete,
  deleteLabel = () => '削除',
  reducedMotion = false,
}: {
  items: readonly T[];
  row: Snippet<[T]>;
  onMove: (id: string, from: number, to: number) => void;
  onDelete?: (id: string) => void;
  /** 削除ボタンの読み上げ名（例:「床屋を削除」） */
  deleteLabel?: (item: T) => string;
  reducedMotion?: boolean;
} = $props();

const FLIP_MS = 350;
const SETTLE_MS = 180;

interface Drag {
  id: string;
  from: number;
  to: number;
  rects: VRect[];
  startY: number;
  startScroll: number;
  pointerY: number;
  dy: number;
}

let listEl: HTMLUListElement | undefined = $state();
let drag = $state.raw<Drag | null>(null);
let settling = $state(false);
/** 確定の瞬間は並べ替えのアニメーションを止める（見た目はもう着地点にある） */
let committing = $state(false);

const offsets = $derived(drag ? dragOffsets(drag.rects, drag.from, drag.to) : null);
const flipDuration = $derived(reducedMotion || committing ? 0 : FLIP_MS);

let pressed: { id: string; index: number; pointerId: number; x: number; y: number } | null = null;

let clickTimer: ReturnType<typeof setTimeout> | undefined;
let raf = 0;
/** ドラッグした直後の click（詳細を開く・記録する）を無視する */
let suppressClick = false;

const press = createLongPress(startDrag);

/** F-SWIPE-01〜05: 左スワイプで削除ボタンを出す（開いている行・ずれ量・閉じる契機） */
const swipe = createSwipe({ root: () => listEl, isClickSuppressed: () => suppressClick });

function offsetFor(index: number, id: string): number | null {
  if (!drag || !offsets) return null;
  if (id === drag.id && !settling) return drag.dy;
  return offsets[index] ?? 0;
}

function onPointerDown(e: PointerEvent, id: string, index: number) {
  if (drag || pressed || !e.isPrimary || e.button !== 0) return;
  // 新しく触れたら、前の操作の click を無視する状態は解除する
  suppressClick = false;
  // 削除ボタンの上では長押し・スワイプを始めない
  if ((e.target as Element | null)?.closest?.('.delete')) return;
  pressed = { id, index, pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  press.down(e.clientX, e.clientY);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
}

function startDrag() {
  if (!pressed || !listEl) return;
  swipe.close(); // F-SWIPE-03
  const rects = [...listEl.children].map((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
  });
  drag = {
    id: pressed.id,
    from: pressed.index,
    to: pressed.index,
    rects,
    startY: pressed.y,
    startScroll: window.scrollY,
    pointerY: pressed.y,
    dy: 0,
  };
  suppressClick = true;
  haptic(15);
  if (typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(autoScroll);
}

function update(pointerY: number) {
  if (!drag) return;
  const dy = pointerY - drag.startY + (window.scrollY - drag.startScroll);
  const self = drag.rects[drag.from];
  if (!self) return;
  const center = (self.top + self.bottom) / 2 + dy;
  const to = insertIndex(center, drag.rects, drag.from);
  if (to !== drag.to) haptic(5);
  drag = { ...drag, pointerY, dy, to };
}

function autoScroll() {
  if (!drag || settling) return;
  const speed = autoScrollSpeed(drag.pointerY, window.innerHeight);
  if (speed !== 0) {
    window.scrollBy(0, speed);
    update(drag.pointerY);
  }
  raf = requestAnimationFrame(autoScroll);
}

function onPointerMove(e: PointerEvent) {
  if (!pressed || e.pointerId !== pressed.pointerId) return;
  const dx = e.clientX - pressed.x;
  if (swipe.swiping()) {
    swipe.move(dx, e.clientX, e.timeStamp);
    return;
  }
  if (press.move(e.clientX, e.clientY) === 'cancel') {
    // F-SWIPE-05: 長押し前に動いたら、横ならスワイプ、縦ならスクロール
    if (onDelete && classifyGesture(dx, e.clientY - pressed.y) === 'swipe') {
      swipe.begin(pressed.id, dx, e.clientX, e.timeStamp);
      // スワイプした指を離したときの click（詳細を開く・記録する）を無視する
      suppressClick = true;
      return;
    }
    if (swipe.openId === pressed.id) swipe.close(); // F-SWIPE-03: 開いたカードからスクロールした
    endPress();
    return;
  }
  update(e.clientY);
}

function finishSwipe() {
  swipe.end();
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => {
    suppressClick = false;
  }, 300);
}

function endPress() {
  pressed = null;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerCancel);
  if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
  raf = 0;
}

function onPointerUp(e: PointerEvent) {
  if (!pressed || e.pointerId !== pressed.pointerId) return;
  const result = press.up();
  endPress();
  if (swipe.swiping()) finishSwipe();
  else if (result === 'drag') finish();
}

function onPointerCancel(e: PointerEvent) {
  if (!pressed || e.pointerId !== pressed.pointerId) return;
  press.cancel();
  endPress();
  drag = null;
  swipe.cancel();
}

/** 着地点まで滑らせてから確定する */
function finish() {
  if (!drag) return;
  const { id, from, to } = drag;
  settling = true;
  setTimeout(
    async () => {
      if (from !== to) {
        committing = true;
        onMove(id, from, to);
      }
      drag = null;
      settling = false;
      await tick();
      committing = false;
      // click が来なかったとき（指が動いた場合など）に備えて戻す
      setTimeout(() => {
        suppressClick = false;
      }, 0);
    },
    reducedMotion ? 0 : SETTLE_MS,
  );
}

function onClickCapture(e: MouseEvent) {
  if (!suppressClick) return;
  suppressClick = false;
  e.preventDefault();
  e.stopPropagation();
}

// ドラッグ中はブラウザのスクロールを止める（タッチの touchmove を取り消す）
$effect(() => {
  const el = listEl;
  if (!el) return;
  const onTouchMove = (e: TouchEvent) => {
    if ((drag || swipe.swiping()) && e.cancelable) e.preventDefault();
  };
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  return () => el.removeEventListener('touchmove', onTouchMove);
});

$effect(() => () => {
  press.cancel();
  endPress();
  clearTimeout(clickTimer);
});
</script>

<ul
  class="list"
  class:dragging={drag !== null}
  bind:this={listEl}
  onclickcapture={onClickCapture}
  oncontextmenu={(e) => {
    if (pressed || drag) e.preventDefault();
  }}
>
  {#each items as item, index (item.id)}
    {@const offset = offsetFor(index, item.id)}
    <li
      animate:flip={{ duration: flipDuration }}
      class:lifted={drag?.id === item.id}
      class:settling={drag?.id === item.id && settling}
      style:transform={offset === null ? undefined : `translate3d(0, ${offset}px, 0)`}
      onpointerdown={(e) => onPointerDown(e, item.id, index)}
    >
      {#if onDelete}
        <!-- F-SWIPE-06: 閉じているときは削除ボタンをフォーカス・読み上げの対象にしない -->
        <SwipeRow id={item.id} {swipe} label={deleteLabel(item)} onDelete={() => onDelete(item.id)}>
          {@render row(item)}
        </SwipeRow>
      {:else}
        {@render row(item)}
      {/if}
    </li>
  {/each}
</ul>

<style>
.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  position: relative;
  border-radius: var(--radius-card);
  /* 長押しで文字選択・コールアウトを出さない */
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.dragging li {
  transition: transform 200ms var(--ease-out);
}
.dragging li.lifted {
  z-index: 2;
  transition: none;
}
.dragging li.lifted.settling {
  transition: transform 180ms var(--ease-out);
}
li.lifted :global(.card) {
  box-shadow:
    0 16px 36px rgb(0 0 0 / 0.18),
    0 4px 10px rgb(0 0 0 / 0.1);
  transform: scale(1.03);
  transition:
    transform var(--dur-fast) var(--ease-out),
    box-shadow var(--dur-fast) var(--ease-out);
}
li.lifted.settling :global(.card) {
  transform: scale(1);
  box-shadow: var(--shadow-card);
}
/* ダークモードでは影が見えにくいので、浮いたカードを少し明るくする */
@media (prefers-color-scheme: dark) {
  li.lifted :global(.card) {
    background: var(--cell);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dragging li,
  .dragging li.lifted.settling {
    transition: none;
  }
}
</style>
