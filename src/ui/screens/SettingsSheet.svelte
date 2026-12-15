<script lang="ts">
import { tick } from 'svelte';
import { parseBackup } from '../../domain/backup';
import type { Item, Settings, SortKey } from '../../domain/types';

let {
  sort,
  itemCount,
  getNow = () => Date.now(),
  onSort,
  onExport,
  onRestore,
}: {
  sort: SortKey;
  itemCount: number;
  getNow?: () => number;
  onSort: (sort: SortKey) => void;
  /** 書き出す。失敗したら例外 */
  onExport: () => Promise<void>;
  /** 置き換える。失敗したら false */
  onRestore: (items: Item[], settings: Settings) => Promise<boolean>;
} = $props();

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'manual', label: '手動' },
  { key: 'elapsed-desc', label: '経過が長い順' },
  { key: 'elapsed-asc', label: '経過が短い順' },
  { key: 'name', label: '名前順' },
];

let fileInput: HTMLInputElement | undefined = $state();
let confirmEl: HTMLElement | undefined = $state();
let pending = $state.raw<{ items: Item[]; settings: Settings } | null>(null);
let error = $state('');
let busy = $state(false);

async function exportBackup() {
  error = '';
  try {
    await onExport();
  } catch {
    error = 'バックアップを書き出せませんでした';
  }
}

async function onFile(e: Event) {
  const input = e.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  error = '';
  pending = null;
  let text: string;
  try {
    text = await file.text();
  } catch {
    error = 'ファイルを読み込めませんでした';
    return;
  }
  const result = parseBackup(text, getNow());
  if (!result.ok) {
    error = `復元できませんでした: ${result.error}`;
    return;
  }
  pending = { items: result.items, settings: result.settings };
  await tick();
  confirmEl?.focus();
}

async function restore() {
  if (!pending || busy) return;
  busy = true;
  const ok = await onRestore(pending.items, pending.settings);
  busy = false;
  if (ok) {
    pending = null;
  } else {
    error = '復元できませんでした: データを保存できませんでした';
    pending = null;
  }
}
</script>

<div class="settings">
  <section>
    <h3 id="sort-title">並び順</h3>
    <div class="group" role="radiogroup" aria-labelledby="sort-title">
      {#each SORT_OPTIONS as o (o.key)}
        <label class="row option">
          <input
            type="radio"
            name="sort"
            value={o.key}
            checked={sort === o.key}
            onchange={() => onSort(o.key)}
          >
          <span>{o.label}</span>
          <svg class="check" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M5.5 12.5l4.25 4.25L18.5 8" />
          </svg>
        </label>
      {/each}
    </div>
  </section>

  <section>
    <h3>データ</h3>
    <div class="group">
      <button class="row action" type="button" onclick={exportBackup}>
        バックアップを書き出す
      </button>
      <button class="row action" type="button" onclick={() => fileInput?.click()}>
        バックアップから復元
      </button>
    </div>
    <input
      class="file"
      type="file"
      accept=".json,application/json"
      aria-label="復元するファイル"
      bind:this={fileInput}
      onchange={onFile}
    >
    <p class="note">
      データはこの端末の中だけに保存されます。機種変更の前などに、バックアップを書き出しておいてください。
    </p>

    {#if error}
      <p class="error" role="alert">{error}</p>
    {/if}

    {#if pending}
      <div
        class="confirm"
        role="alertdialog"
        aria-labelledby="restore-title"
        aria-describedby="restore-desc"
        tabindex="-1"
        bind:this={confirmEl}
      >
        <h4 id="restore-title">バックアップから復元しますか？</h4>
        <p id="restore-desc">
          バックアップの{pending.items
            .length}件の項目で置き換えます。今の{itemCount}件の項目は消えます。
        </p>
        <div class="buttons">
          <button class="cancel" type="button" onclick={() => (pending = null)}>キャンセル</button>
          <button class="danger" type="button" disabled={busy} onclick={restore}>復元する</button>
        </div>
      </div>
    {/if}
  </section>

  <section>
    <h3>アプリ情報</h3>
    <div class="group">
      <div class="row info">
        <span>Since</span>
        <span class="muted">バージョン {__APP_VERSION__}</span>
      </div>
    </div>
  </section>
</div>

<style>
.settings {
  display: flex;
  flex-direction: column;
  gap: 22px;
}
h3 {
  margin: 0 0 8px 4px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}
.group {
  overflow: hidden;
  border-radius: 14px;
  background: var(--cell);
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  box-sizing: border-box;
  font-size: 17px;
  text-align: left;
}
.row + .row {
  box-shadow: inset 0 1px 0 var(--separator);
}
.option {
  cursor: pointer;
}
.option:active,
.action:active {
  background: var(--fill);
}
.check {
  fill: none;
  stroke: var(--color-blue);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  visibility: hidden;
}
.option:has(input:checked) .check {
  visibility: visible;
}
.option:has(input:focus-visible) {
  outline: 3px solid var(--color-blue);
  outline-offset: -3px;
}
input[type="radio"] {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  margin: 0;
  pointer-events: none;
}
.row.action {
  color: var(--color-blue);
  font-weight: 600;
}
.file {
  display: none;
}
.note {
  margin: 8px 4px 0;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}
.error {
  margin: 10px 4px 0;
  color: var(--danger);
  font-size: 14px;
  font-weight: 600;
}
.confirm {
  margin-top: 12px;
  padding: 16px;
  border-radius: 14px;
  background: var(--cell);
  box-shadow: inset 0 0 0 2px var(--danger);
  outline: none;
}
.confirm h4 {
  margin: 0 0 6px;
  font-size: 17px;
}
.confirm p {
  margin: 0 0 14px;
  font-size: 15px;
  line-height: 1.5;
  color: var(--text-2);
}
.buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.buttons button {
  min-height: 46px;
  border-radius: 12px;
  font-weight: 700;
}
.cancel {
  background: var(--fill);
}
.danger {
  background: var(--danger);
  color: var(--bg);
}
.danger:disabled {
  opacity: 0.6;
}
.info .muted {
  color: var(--text-2);
  font-size: 15px;
}
</style>
