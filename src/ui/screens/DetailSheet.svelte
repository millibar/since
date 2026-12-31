<script lang="ts">
import { flip } from 'svelte/animate';
import { prefersReducedMotion } from 'svelte/motion';
import { resolveColor } from '../../domain/catalog';
import { formatDateTime, parseDateTimeLocal, toDateTimeLocal } from '../../domain/dateLabel';
import { elapsedLong, elapsedShort, formatSpan } from '../../domain/elapsed';
import { computeStats, intervals } from '../../domain/stats';
import { classifyGesture } from '../../domain/swipe';
import type { Item, Result } from '../../domain/types';
import SwipeRow from '../components/SwipeRow.svelte';
import { showPickerOnClick } from '../picker';
import { createSwipe } from '../swipe.svelte';

let {
  item,
  now,
  onEditRecord,
  onDeleteRecord,
}: {
  item: Item;
  now: number;
  onEditRecord: (index: number, t: number) => Promise<Result<number>>;
  onDeleteRecord: (index: number) => Promise<void>;
} = $props();

const last = $derived(item.history[0]);
const elapsed = $derived(last === undefined ? null : elapsedShort(last, now));
const long = $derived(last === undefined ? '' : elapsedLong(last, now));
const stats = $derived(computeStats(item.history, now));
const gaps = $derived(intervals(item.history));

// F-DETAIL-03: 履歴のカード。同じ日時の記録があっても区別できるキーを付ける
const rows = $derived.by(() => {
  const seen = new Map<number, number>();
  return item.history.map((t, index) => {
    const n = seen.get(t) ?? 0;
    seen.set(t, n + 1);
    return { t, index, key: `${t}-${n}`, gap: gaps[index] ?? null };
  });
});

// F-DETAIL-05: 日時の変更。入力中は表示だけ変え、フォーカスが外れたら（ピッカーを閉じたら）反映する
let editing = $state.raw<{ index: number; from: number; value: number } | null>(null);
let lastPointerType = '';

function startEdit(index: number, t: number) {
  if (editing?.index !== index) editing = { index, from: t, value: t };
}

function inputEdit(index: number, t: number, e: Event & { currentTarget: HTMLInputElement }) {
  const value = parseDateTimeLocal(e.currentTarget.value);
  const current = editing?.index === index ? editing : { index, from: t, value: t };
  if (Number.isNaN(value)) {
    // 空（クリア）にされたら直前の日時に戻す
    e.currentTarget.value = toDateTimeLocal(current.value);
    return;
  }
  editing = { ...current, value };
}

async function commit(input?: HTMLInputElement) {
  const target = editing;
  editing = null;
  if (!target || target.value === target.from) return;
  const result = await onEditRecord(target.index, target.value);
  // 未来の日時などで反映できなかったら、入力欄を元の日時に戻す（理由はトーストで知らせる）
  if (!result.ok && input) input.value = toDateTimeLocal(target.from);
}

/** パソコンのピッカーで選び終えたら、フォーカスを外して反映する */
function onChange(e: Event & { currentTarget: HTMLInputElement }) {
  if (lastPointerType === 'mouse') e.currentTarget.blur();
}

function openPicker(e: MouseEvent & { currentTarget: HTMLInputElement }) {
  if (suppressClick) {
    e.preventDefault();
    return;
  }
  showPickerOnClick(e.currentTarget, lastPointerType);
}

// シートを閉じたときも入力中の日時を反映する
$effect(() => () => {
  void commit();
});

// F-DETAIL-06: 左スワイプで削除ボタンを出す（一覧と同じ動き）
let historyEl: HTMLUListElement | undefined = $state();
/** スワイプした指を離した直後の click（ピッカーを開く）を無視する */
let suppressClick = false;
let clickTimer: ReturnType<typeof setTimeout> | undefined;
const swipe = createSwipe({ root: () => historyEl, isClickSuppressed: () => suppressClick });
let tracked: { key: string; pointerId: number; x: number; y: number } | null = null;

function onRowDown(e: PointerEvent, key: string) {
  lastPointerType = e.pointerType;
  suppressClick = false;
  if (tracked || !e.isPrimary || e.button !== 0) return;
  if ((e.target as Element | null)?.closest?.('.delete')) return;
  tracked = { key, pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
}

function onMove(e: PointerEvent) {
  if (!tracked || e.pointerId !== tracked.pointerId) return;
  const dx = e.clientX - tracked.x;
  if (swipe.swiping()) {
    swipe.move(dx, e.clientX, e.timeStamp);
    return;
  }
  const gesture = classifyGesture(dx, e.clientY - tracked.y);
  if (gesture === 'swipe') {
    swipe.begin(tracked.key, dx, e.clientX, e.timeStamp);
    suppressClick = true;
  } else if (gesture === 'scroll') {
    if (swipe.openId === tracked.key) swipe.close();
    stopTracking();
  }
}

function onUp(e: PointerEvent) {
  if (!tracked || e.pointerId !== tracked.pointerId) return;
  stopTracking();
  if (!swipe.swiping()) return;
  swipe.end();
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => {
    suppressClick = false;
  }, 300);
}

function onCancel(e: PointerEvent) {
  if (!tracked || e.pointerId !== tracked.pointerId) return;
  stopTracking();
  swipe.cancel();
}

function stopTracking() {
  tracked = null;
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onCancel);
}

// スワイプ中はシートのスクロールを止める（タッチの touchmove を取り消す）
$effect(() => {
  const el = historyEl;
  if (!el) return;
  const onTouchMove = (e: TouchEvent) => {
    if (swipe.swiping() && e.cancelable) e.preventDefault();
  };
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  return () => el.removeEventListener('touchmove', onTouchMove);
});

$effect(() => () => {
  stopTracking();
  clearTimeout(clickTimer);
});
</script>

{#snippet section(title: string, id: string)}
  <h3 class="section-title" {id}>{title}</h3>
{/snippet}

<div class="detail" style:--c="var(--color-{resolveColor(item.color)})">
  {#if item.memo}
    <p class="memo">{item.memo}</p>
  {/if}

  <div class="hero">
    {#if elapsed && last !== undefined}
      <!-- 経過と最終実施日は 1 行に並べる（入りきらなければ最終実施日を次の行へ） -->
      <div class="hero-row">
        <p class="elapsed" data-testid="elapsed">
          <span class="value" class:text={elapsed.unit === ''}
            >{elapsed.value}</span
          >{#if elapsed.unit}
            <span class="unit">{elapsed.unit}</span>
          {/if}{#if elapsed.sub}
            <span class="sub">{elapsed.sub}</span>
          {/if}
        </p>
        <p class="last">最終実施 {formatDateTime(last)}</p>
      </div>
      {#if long !== `${elapsed.value}${elapsed.unit}`}
        <p class="long">{long}</p>
      {/if}
    {:else}
      <p class="elapsed none" data-testid="elapsed">未記録</p>
    {/if}
  </div>

  {#if stats}
    <section class="group" aria-labelledby="stats-title">
      {@render section('統計', 'stats-title')}
      <dl class="card stats">
        <div>
          <dt>記録回数</dt>
          <dd>{stats.count}回</dd>
        </div>
        <div>
          <dt>平均間隔</dt>
          <dd>{formatSpan(stats.average.from, stats.average.to)}</dd>
        </div>
        <div>
          <dt>最長間隔</dt>
          <dd>{formatSpan(stats.longest.from, stats.longest.to)}</dd>
          {#if stats.longestIsCurrent}
            <p class="note">現在の経過</p>
          {/if}
        </div>
        <div>
          <dt>前回の間隔</dt>
          <dd>{formatSpan(stats.previous.from, stats.previous.to)}</dd>
        </div>
      </dl>
    </section>
  {/if}

  {#if rows.length > 0}
    <section class="group history" aria-labelledby="history-title">
      {@render section('履歴', 'history-title')}
      <ul aria-label="履歴" bind:this={historyEl}>
        {#each rows as row (row.key)}
          {@const shown = editing?.index === row.index ? editing.value : row.t}
          <li
            animate:flip={{ duration: prefersReducedMotion.current ? 0 : 250 }}
            onpointerdown={(e) => onRowDown(e, row.key)}
          >
            <!-- F-DETAIL-06: 削除ボタンは Tab・スクリーンリーダーで選べ、フォーカスが移ると開く -->
            <SwipeRow
              id={row.key}
              {swipe}
              label="{formatDateTime(row.t)} の記録を削除"
              focusable
              radius="14px"
              onDelete={() => onDeleteRecord(row.index)}
            >
              <div class="record" data-testid="record">
                <span class="row-date">{formatDateTime(shown)}</span>{' '}{#if row.gap !== null}
                  <span class="row-gap">前回から{formatSpan(row.t - row.gap, row.t)}</span>
                {/if}
                <!-- F-DETAIL-05: 透明な日時入力欄を重ね、タップでピッカーを開く -->
                <input
                  type="datetime-local"
                  aria-label="{formatDateTime(row.t)} の日時"
                  value={toDateTimeLocal(shown)}
                  max={toDateTimeLocal(now)}
                  onfocus={() => startEdit(row.index, row.t)}
                  oninput={(e) => inputEdit(row.index, row.t, e)}
                  onchange={onChange}
                  onblur={(e) => commit(e.currentTarget)}
                  onclick={openPicker}
                >
              </div>
            </SwipeRow>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

<style>
.detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.memo {
  margin: 0;
  color: var(--text-2);
  font-size: 15px;
  white-space: pre-wrap;
}

.hero {
  padding: 8px 4px 4px;
}
.hero p {
  margin: 0;
}
.elapsed {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.value {
  font-size: 56px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.05;
}
.value.text,
.elapsed.none {
  font-size: 34px;
  font-weight: 800;
}
.elapsed.none {
  color: var(--text-3);
}
.unit {
  font-size: 20px;
  font-weight: 700;
}
.sub {
  margin-left: 8px;
  font-size: 17px;
  font-weight: 600;
  color: var(--text-2);
}
.long {
  font-size: 15px;
  font-weight: 600;
}
.hero-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 12px;
}
.last {
  font-size: 13px;
  color: var(--text-2);
}

/* 見出しは枠の外に置く（統計・履歴） */
.group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card {
  padding: 14px;
  border-radius: 16px;
  background: var(--cell);
}
.group .section-title {
  padding: 0 4px;
}
.section-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}
.stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
}
.stats div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.stats dt {
  font-size: 13px;
  color: var(--text-2);
}
.stats dd {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.note {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--c);
}

.history ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.history li {
  position: relative;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.record {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 0 16px;
  border-radius: 14px;
  background: var(--cell);
}
.record:has(input:focus-visible) {
  outline: 3px solid var(--c);
  outline-offset: 2px;
}
.row-date {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.row-gap {
  font-size: 13px;
  color: var(--text-2);
}
/* 透明な入力欄を全面に重ねる（タップでネイティブの日時入力が開く） */
.record input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  font-size: 16px;
  cursor: pointer;
}
</style>
