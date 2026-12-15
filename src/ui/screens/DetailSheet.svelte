<script lang="ts">
import { resolveColor } from '../../domain/catalog';
import { formatDateTime, parseDateTimeLocal, toDateTimeLocal } from '../../domain/dateLabel';
import { elapsedLong, elapsedShort, formatSpan } from '../../domain/elapsed';
import { type QuickPick, quickPick } from '../../domain/recordTime';
import { computeStats, intervals } from '../../domain/stats';
import type { Item, Result } from '../../domain/types';

let {
  item,
  now,
  canMoveUp,
  canMoveDown,
  onRecordNow,
  onRecordAt,
  onEditRecord,
  onDeleteRecord,
  onMove,
}: {
  item: Item;
  now: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onRecordNow: () => Promise<Result<number>>;
  onRecordAt: (t: number) => Promise<Result<number>>;
  onEditRecord: (index: number, t: number) => Promise<Result<number>>;
  onDeleteRecord: (index: number) => Promise<void>;
  onMove: (delta: -1 | 1) => void;
} = $props();

const QUICK: { kind: QuickPick; label: string }[] = [
  { kind: 'hour-ago', label: '1時間前' },
  { kind: 'yesterday', label: '昨日' },
  { kind: 'day-before-yesterday', label: '一昨日' },
  { kind: 'week-ago', label: '1週間前' },
];

const last = $derived(item.history[0]);
const elapsed = $derived(last === undefined ? null : elapsedShort(last, now));
const long = $derived(last === undefined ? '' : elapsedLong(last, now));
const stats = $derived(computeStats(item.history, now));
const gaps = $derived(intervals(item.history));

// 日時を指定して記録
// svelte-ignore state_referenced_locally
let recordValue = $state(toDateTimeLocal(now));
let selectedQuick = $state<QuickPick | null>(null);
let recordError = $state('');

function pickQuick(kind: QuickPick) {
  selectedQuick = kind;
  recordValue = toDateTimeLocal(quickPick(kind, now));
  recordError = '';
}

async function recordSpecified() {
  const t = parseDateTimeLocal(recordValue);
  const result = await onRecordAt(t);
  recordError = result.ok ? '' : result.error;
}

async function recordNow() {
  const result = await onRecordNow();
  recordError = result.ok ? '' : result.error;
}

// 履歴の修正
let editing = $state<number | null>(null);
let editValue = $state('');
let editError = $state('');

function startEdit(index: number, t: number) {
  editing = editing === index ? null : index;
  editValue = toDateTimeLocal(t);
  editError = '';
  recordError = '';
}

async function saveEdit(index: number) {
  const result = await onEditRecord(index, parseDateTimeLocal(editValue));
  if (result.ok) editing = null;
  editError = result.ok ? '' : result.error;
}

async function deleteRecord(index: number) {
  editing = null;
  await onDeleteRecord(index);
}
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
      <p class="elapsed" data-testid="elapsed">
        <span class="value" class:text={elapsed.unit === ''}
          >{elapsed.value}</span
        >{#if elapsed.unit}
          <span class="unit">{elapsed.unit}</span>
        {/if}{#if elapsed.sub}
          <span class="sub">{elapsed.sub}</span>
        {/if}
      </p>
      {#if long !== `${elapsed.value}${elapsed.unit}`}
        <p class="long">{long}</p>
      {/if}
      <p class="last">最終実施 {formatDateTime(last)}</p>
    {:else}
      <p class="elapsed none" data-testid="elapsed">未記録</p>
    {/if}
  </div>

  <button class="record-now" type="button" onclick={recordNow}>今やった</button>

  <div class="card">
    <p class="card-title">日時を指定して記録</p>
    <div class="chips">
      {#each QUICK as q (q.kind)}
        <button
          class="chip"
          type="button"
          aria-pressed={selectedQuick === q.kind}
          onclick={() => pickQuick(q.kind)}
        >
          {q.label}
        </button>
      {/each}
    </div>
    <label class="field">
      <span class="field-label">記録する日時</span>
      <input
        type="datetime-local"
        bind:value={recordValue}
        oninput={() => {
          selectedQuick = null;
          recordError = '';
        }}
      >
    </label>
    {#if recordError}
      <p class="error" role="alert">{recordError}</p>
    {/if}
    <button class="secondary" type="button" onclick={recordSpecified}>この日時で記録</button>
  </div>

  {#if stats}
    <section class="card" aria-labelledby="stats-title">
      {@render section('統計', 'stats-title')}
      <dl class="stats">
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

  {#if item.history.length > 0}
    <section class="card history">
      {@render section('履歴', 'history-title')}
      <ul aria-label="履歴">
        {#each item.history as t, index (`${index}-${t}`)}
          {@const gap = gaps[index]}
          <li class:editing={editing === index}>
            <button
              class="row"
              type="button"
              aria-expanded={editing === index}
              onclick={() => startEdit(index, t)}
            >
              <span class="row-date">{formatDateTime(t)}</span>{' '}{#if gap !== null &&
                gap !== undefined}
                <span class="row-gap">前回から{formatSpan(t - gap, t)}</span>
              {/if}
            </button>
            {#if editing === index}
              <div class="editor">
                <label class="field">
                  <span class="field-label">記録の日時</span>
                  <input
                    type="datetime-local"
                    bind:value={editValue}
                    oninput={() => (editError = '')}
                  >
                </label>
                {#if editError}
                  <p class="error" role="alert">{editError}</p>
                {/if}
                <div class="editor-actions">
                  <button class="danger" type="button" onclick={() => deleteRecord(index)}>
                    削除
                  </button>
                  <button class="secondary" type="button" onclick={() => (editing = null)}>
                    キャンセル
                  </button>
                  <button class="primary" type="button" onclick={() => saveEdit(index)}>
                    保存
                  </button>
                </div>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="card" aria-labelledby="order-title">
    {@render section('並び順', 'order-title')}
    <div class="move">
      <button class="secondary" type="button" disabled={!canMoveUp} onclick={() => onMove(-1)}>
        上へ移動
      </button>
      <button class="secondary" type="button" disabled={!canMoveDown} onclick={() => onMove(1)}>
        下へ移動
      </button>
    </div>
  </section>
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
.last {
  margin-top: 2px;
  font-size: 13px;
  color: var(--text-2);
}

button {
  min-height: 44px;
  border-radius: 12px;
  font-weight: 600;
  transition:
    transform var(--dur-fast) var(--ease-out),
    background-color var(--dur) var(--ease-out);
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
button:active:not(:disabled) {
  transform: scale(0.97);
}
.record-now {
  min-height: 56px;
  border-radius: 16px;
  background: var(--c);
  color: var(--on-color);
  font-size: 19px;
  font-weight: 700;
}
.secondary {
  padding: 0 16px;
  background: var(--fill);
  color: var(--text);
}
.primary {
  padding: 0 16px;
  background: var(--c);
  color: var(--on-color);
  font-weight: 700;
}
.danger {
  padding: 0 16px;
  background: var(--fill);
  color: var(--danger);
}

.card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: var(--cell);
}
.card-title,
.section-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  padding: 0 14px;
  border-radius: 22px;
  background: var(--fill);
  font-size: 14px;
}
.chip[aria-pressed="true"] {
  background: color-mix(in srgb, var(--c) 18%, var(--cell));
  color: var(--c);
  box-shadow: inset 0 0 0 1.5px var(--c);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field-label {
  font-size: 13px;
  color: var(--text-2);
}
input[type="datetime-local"] {
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: var(--fill);
  color: var(--text);
  font: inherit;
  font-size: 16px;
}
.error {
  margin: 0;
  color: var(--danger);
  font-size: 14px;
  font-weight: 600;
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
  margin: 0 -14px -14px;
  padding: 0;
  list-style: none;
}
.history li + li {
  border-top: 1px solid var(--separator);
}
.row {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 0 14px;
  border-radius: 0;
  font-weight: 500;
  text-align: left;
}
.row:active:not(:disabled) {
  transform: none;
  background: var(--fill);
}
.row-date {
  font-variant-numeric: tabular-nums;
}
.row-gap {
  font-size: 13px;
  color: var(--text-2);
}
.editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 4px 14px 14px;
}
.editor-actions {
  display: flex;
  gap: 8px;
}
.editor-actions .danger {
  margin-right: auto;
}

.move {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
