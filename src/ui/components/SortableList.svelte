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
import {
  classifyGesture,
  createVelocityTracker,
  DELETE_WIDTH,
  settleOpen,
  swipeOffset,
} from '../../domain/swipe';
import { haptic } from '../haptics';
import Icon from '../icons/Icon.svelte';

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

/** F-SWIPE: 削除ボタンを出しているカード（同時に 1 枚だけ: F-SWIPE-04） */
let openId = $state<string | null>(null);
/** F-SWIPE-01: スワイプ中のカードと、そのずれ量 */
let swipe = $state.raw<{ id: string; base: number; offset: number } | null>(null);
const velocity = createVelocityTracker();
let clickTimer: ReturnType<typeof setTimeout> | undefined;

function swipeX(id: string): number {
  if (swipe?.id === id) return swipe.offset;
  return openId === id ? -DELETE_WIDTH : 0;
}
let raf = 0;
/** ドラッグした直後の click（詳細を開く・記録する）を無視する */
let suppressClick = false;

const press = createLongPress(startDrag);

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
  openId = null; // F-SWIPE-03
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
  if (swipe) {
    swipe = { ...swipe, offset: swipeOffset(swipe.base, dx) };
    velocity.add(e.clientX, e.timeStamp);
    return;
  }
  if (press.move(e.clientX, e.clientY) === 'cancel') {
    // F-SWIPE-05: 長押し前に動いたら、横ならスワイプ、縦ならスクロール
    if (onDelete && classifyGesture(dx, e.clientY - pressed.y) === 'swipe') {
      startSwipe(pressed.id, dx, e);
      return;
    }
    if (openId === pressed.id) openId = null; // F-SWIPE-03: 開いたカードからスクロールした
    endPress();
    return;
  }
  update(e.clientY);
}

function startSwipe(id: string, dx: number, e: PointerEvent) {
  const base = openId === id ? -DELETE_WIDTH : 0;
  openId = null;
  swipe = { id, base, offset: swipeOffset(base, dx) };
  velocity.reset();
  velocity.add(e.clientX, e.timeStamp);
  // スワイプした指を離したときの click（詳細を開く・記録する）を無視する
  suppressClick = true;
}

function finishSwipe() {
  if (!swipe) return;
  openId = settleOpen(swipe.offset, velocity.velocity()) ? swipe.id : null;
  swipe = null;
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
  if (swipe) finishSwipe();
  else if (result === 'drag') finish();
}

function onPointerCancel(e: PointerEvent) {
  if (!pressed || e.pointerId !== pressed.pointerId) return;
  press.cancel();
  endPress();
  drag = null;
  swipe = null;
  openId = null;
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

function deleteItem(id: string) {
  openId = null;
  onDelete?.(id);
}

// F-SWIPE-03: 削除ボタンを出している間に、削除ボタン以外の操作が行われたら閉じる。
// 操作そのものは止めない（モードレス）
$effect(() => {
  if (openId === null) return;
  const inOpenCard = (target: EventTarget | null) =>
    (target as Element | null)?.closest?.('li[data-swipe-id]')?.getAttribute('data-swipe-id') ===
    openId;
  const isDelete = (target: EventTarget | null) =>
    Boolean((target as Element | null)?.closest?.('.delete'));
  // 開いたカード自身を触ったときは、タップ・スワイプ・長押しのどれになるか決まってから閉じる
  const onDown = (e: PointerEvent) => {
    if (!drag) suppressClick = false;
    if (!inOpenCard(e.target)) openId = null;
  };
  const onClick = (e: MouseEvent) => {
    if (!suppressClick && !isDelete(e.target)) openId = null;
  };
  const onScroll = () => {
    if (!swipe) openId = null;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') openId = null;
  };
  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('click', onClick, true);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('keydown', onKey);
  return () => {
    window.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('keydown', onKey);
  };
});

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
    if ((drag || swipe) && e.cancelable) e.preventDefault();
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
  class:swipeable={onDelete !== undefined}
  class:dragging={drag !== null}
  bind:this={listEl}
  onclickcapture={onClickCapture}
  oncontextmenu={(e) => {
    if (pressed || drag) e.preventDefault();
  }}
>
  {#each items as item, index (item.id)}
    {@const offset = offsetFor(index, item.id)}
    {@const x = swipeX(item.id)}
    {@const open = openId === item.id}
    <li
      data-swipe-id={item.id}
      animate:flip={{ duration: flipDuration }}
      class:lifted={drag?.id === item.id}
      class:settling={drag?.id === item.id && settling}
      class:swiping={swipe?.id === item.id}
      class:revealed={x !== 0}
      style:transform={offset === null ? undefined : `translate3d(0, ${offset}px, 0)`}
      onpointerdown={(e) => onPointerDown(e, item.id, index)}
    >
      {#if onDelete}
        <!-- F-SWIPE-06: 閉じているときはフォーカス・読み上げの対象にしない -->
        <button
          class="delete"
          type="button"
          style:width="{DELETE_WIDTH - 10}px"
          inert={!open}
          aria-hidden={open ? undefined : 'true'}
          aria-label={deleteLabel(item)}
          onclick={() => deleteItem(item.id)}
        >
          <Icon id="trash" size={22} />
          <span>削除</span>
        </button>
      {/if}
      <div class="swipe" style:transform={x === 0 ? undefined : `translate3d(${x}px, 0, 0)`}>
        {@render row(item)}
      </div>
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
  /* F-SWIPE-05: 縦のスクロールはブラウザに任せ、横の動きはスワイプとして受け取る */
  touch-action: pan-y;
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

/* F-SWIPE-01: カードの下に削除ボタンを置き、カードを左へずらして見せる */
.swipe {
  position: relative;
  z-index: 1;
  transition: transform 260ms var(--ease-out);
}
li.swiping .swipe {
  transition: none;
}
.delete {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: var(--radius-card);
  background: var(--danger);
  color: var(--on-color);
  font-size: 15px;
  font-weight: 700;
  /* 閉じ終わってから隠す（閉じるアニメーション中は見えている） */
  visibility: hidden;
  transition: visibility 0s linear 260ms;
}
.delete:active {
  filter: brightness(0.92);
}
li.revealed .delete {
  visibility: visible;
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .dragging li,
  .dragging li.lifted.settling,
  .swipe,
  .delete {
    transition: none;
  }
}
</style>
