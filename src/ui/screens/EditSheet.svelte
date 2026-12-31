<script lang="ts">
import type { ItemDraft } from '../../app/state.svelte';
import {
  COLOR_IDS,
  COLOR_LABELS,
  type ColorId,
  DEFAULT_COLOR,
  DEFAULT_ICON,
  ICON_IDS,
  ICON_LABELS,
  type IconId,
  resolveColor,
  resolveIcon,
} from '../../domain/catalog';
import { formatDateTimeShort, parseDateTimeLocal, toDateTimeLocal } from '../../domain/dateLabel';
import type { Preset } from '../../domain/presets';
import { validateRecordTime, yesterdayAt } from '../../domain/recordTime';
import type { Item } from '../../domain/types';
import { MEMO_MAX, NAME_MAX, validateMemo, validateName } from '../../domain/validate';
import IconBadge from '../components/IconBadge.svelte';
import Icon from '../icons/Icon.svelte';
import { showPickerOnClick } from '../picker';

type LastKind = 'now' | 'yesterday' | 'custom';
type Fields = Pick<Item, 'name' | 'icon' | 'color' | 'memo'>;

let {
  mode,
  initial,
  getNow = () => Date.now(),
  now: clockNow,
  canMoveUp = false,
  canMoveDown = false,
  onAdd,
  onDone,
  onDelete,
  onMove,
}: {
  mode: 'add' | 'edit';
  /** 編集する項目、またはプリセット */
  initial?: Fields | Preset;
  getNow?: () => number;
  /** F-EDIT-03: 表示用の現在時刻（一覧と同じ時計で更新される）。省略時は開いたときの時刻 */
  now?: number;
  onAdd?: (draft: ItemDraft) => void;
  /** F-EDIT-07: 編集時、名前欄の確定キーで閉じる（反映は閉じる側が collect() で行う） */
  onDone?: () => void;
  onDelete?: () => void;
  /** F-SORT-06: 並び順を 1 つ動かす（編集時のみ。押すとすぐ反映・保存する） */
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (delta: -1 | 1) => void;
} = $props();

// フォームの初期値は開いたときに一度だけ読む
// svelte-ignore state_referenced_locally
let name = $state(initial?.name ?? '');
// svelte-ignore state_referenced_locally
let icon = $state<IconId>(initial ? resolveIcon(initial.icon) : DEFAULT_ICON);
// svelte-ignore state_referenced_locally
let color = $state<ColorId>(initial ? resolveColor(initial.color) : DEFAULT_COLOR);
// svelte-ignore state_referenced_locally
let memo = $state(initial && 'memo' in initial ? initial.memo : '');
// F-EDIT-03: 最後にやった日時。「今」の間は時計に合わせて表示を更新し、それ以外は picked を使う
let lastKind = $state<LastKind>('now');
// svelte-ignore state_referenced_locally
let picked = $state(getNow());
// svelte-ignore state_referenced_locally
const openedAt = getNow();
const now = $derived(clockNow ?? openedAt);
const lastTime = $derived(lastKind === 'now' ? Math.max(now, openedAt) : picked);

let nameError = $state('');
let memoError = $state('');
let timeError = $state('');

const LAST_OPTIONS: { kind: LastKind; label: string }[] = [
  { kind: 'now', label: '今' },
  { kind: 'yesterday', label: '昨日' },
];

function pickKind(kind: LastKind) {
  timeError = '';
  if (kind === 'yesterday') picked = yesterdayAt(getNow());
}

/** 日時を入力したら、どちらの選択も外して自動更新を止める。空（クリア）なら直前の日時に戻す */
function inputTime(e: Event & { currentTarget: HTMLInputElement }) {
  const t = parseDateTimeLocal(e.currentTarget.value);
  if (Number.isNaN(t)) {
    e.currentTarget.value = toDateTimeLocal(lastTime);
    return;
  }
  picked = t;
  lastKind = 'custom';
  timeError = '';
}

let lastPointerType = '';
function openPicker(e: MouseEvent & { currentTarget: HTMLInputElement }) {
  showPickerOnClick(e.currentTarget, lastPointerType);
}

function lastDone(at: number): { ok: true; history: number[] } | { ok: false; error: string } {
  if (lastKind === 'now') return { ok: true, history: [at] };
  const result = validateRecordTime(picked, at);
  return result.ok ? { ok: true, history: [result.value] } : result;
}

/** F-EDIT-05: 編集時は入力欄から離れたときに検証してエラーを出す */
function checkName() {
  if (mode !== 'edit') return;
  const n = validateName(name);
  nameError = n.ok ? '' : n.error;
}
function checkMemo() {
  if (mode !== 'edit') return;
  const m = validateMemo(memo);
  memoError = m.ok ? '' : m.error;
}

/**
 * F-EDIT-05/07: 編集を閉じるときの反映内容。条件を満たさない欄は開いたときの値に戻し、
 * その旨を note で返す（呼び出し側がトーストで知らせる）
 */
export function collect(): { fields: Fields; note: string } {
  const notes: string[] = [];
  const n = validateName(name);
  const m = validateMemo(memo);
  if (!n.ok) {
    notes.push(
      name.trim() === ''
        ? '名前は空のため元に戻しました'
        : `名前は${NAME_MAX}文字を超えるため元に戻しました`,
    );
  }
  if (!m.ok) notes.push(`メモは${MEMO_MAX}文字を超えるため元に戻しました`);
  const fields = {
    name: n.ok ? n.value : (initial?.name ?? ''),
    icon,
    color,
    memo: m.ok ? m.value : initial && 'memo' in initial ? initial.memo : '',
  };
  return { fields, note: notes.join('。') };
}

function submit(e: SubmitEvent) {
  e.preventDefault();
  if (mode === 'edit') {
    onDone?.();
    return;
  }
  const n = validateName(name);
  const m = validateMemo(memo);
  nameError = n.ok ? '' : n.error;
  memoError = m.ok ? '' : m.error;
  let history: number[] = [];
  const last = lastDone(getNow());
  timeError = last.ok ? '' : last.error;
  if (last.ok) history = last.history;
  if (!n.ok || !m.ok || timeError) return;

  const fields = { name: n.value, icon, color, memo: m.value };
  onAdd?.({ ...fields, history });
}
</script>

<form class="edit" style:--c="var(--color-{color})" onsubmit={submit} novalidate>
  <div class="identity">
    <IconBadge {icon} {color} size={56} />
    <label class="field name">
      <span class="field-label">名前</span>
      <input
        type="text"
        bind:value={name}
        autocomplete="off"
        enterkeyhint="done"
        placeholder="例: 床屋"
        aria-invalid={nameError ? 'true' : undefined}
        aria-describedby={nameError ? 'name-error' : undefined}
        oninput={() => {
          if (mode === 'edit' && nameError) checkName();
          else nameError = '';
        }}
        onblur={checkName}
      >
    </label>
  </div>
  {#if nameError}
    <p class="error" id="name-error" role="alert">{nameError}</p>
  {/if}

  <div class="group">
    <p class="group-title" id="color-title">色</p>
    <div class="swatches" role="radiogroup" aria-labelledby="color-title">
      {#each COLOR_IDS as id (id)}
        <label class="swatch" style:--s="var(--color-{id})">
          <input
            type="radio"
            name="color"
            value={id}
            bind:group={color}
            aria-label={COLOR_LABELS[id]}
          >
          <span class="dot" aria-hidden="true"></span>
        </label>
      {/each}
    </div>
  </div>

  <div class="group">
    <p class="group-title" id="icon-title">アイコン</p>
    <div class="icons" role="radiogroup" aria-labelledby="icon-title" data-color={color}>
      {#each ICON_IDS as id (id)}
        <label class="icon-cell">
          <input type="radio" name="icon" value={id} bind:group={icon} aria-label={ICON_LABELS[id]}>
          <Icon {id} size={26} />
        </label>
      {/each}
    </div>
  </div>

  <label class="field">
    <span class="field-label">メモ</span>
    <textarea
      rows="3"
      bind:value={memo}
      placeholder="任意"
      aria-invalid={memoError ? 'true' : undefined}
      oninput={() => {
        if (mode === 'edit' && memoError) checkMemo();
        else memoError = '';
      }}
      onblur={checkMemo}
    ></textarea>
  </label>
  {#if memoError}
    <p class="error" role="alert">{memoError}</p>
  {/if}

  {#if mode === 'add'}
    <div class="group">
      <p class="group-title" id="last-title">最後にやったのは</p>
      <div class="segments" role="radiogroup" aria-labelledby="last-title">
        {#each LAST_OPTIONS as o (o.kind)}
          <label class="segment">
            <input
              type="radio"
              name="last"
              value={o.kind}
              bind:group={lastKind}
              onchange={() => pickKind(o.kind)}
            >
            <span>{o.label}</span>
          </label>
        {/each}
      </div>
      <!-- 日時はアプリの表記で見せ、その上に透明な日時入力欄を重ねる（タップでカレンダー・時刻の入力が開く） -->
      <div class="when" data-testid="last-done">
        <Icon id="calendar" size={20} />
        <span class="when-text" aria-hidden="true">{formatDateTimeShort(lastTime, now)}</span>
        <input
          type="datetime-local"
          aria-label="最後にやった日時"
          value={toDateTimeLocal(lastTime)}
          oninput={inputTime}
          onpointerdown={(e) => (lastPointerType = e.pointerType)}
          onclick={openPicker}
        >
      </div>
      {#if timeError}
        <p class="error" role="alert">{timeError}</p>
      {/if}
    </div>
  {/if}

  {#if mode === 'add'}
    <button class="submit" type="submit">追加する</button>
  {/if}

  {#if mode === 'edit' && onMove}
    <div class="group">
      <p class="group-title">並び順</p>
      <div class="move">
        <button class="secondary" type="button" disabled={!canMoveUp} onclick={() => onMove(-1)}>
          上へ移動
        </button>
        <button class="secondary" type="button" disabled={!canMoveDown} onclick={() => onMove(1)}>
          下へ移動
        </button>
      </div>
    </div>
  {/if}
  {#if mode === 'edit'}
    <button class="delete" type="button" onclick={() => onDelete?.()}>この項目を削除</button>
  {/if}
</form>

<style>
.edit {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.identity {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field.name {
  flex: 1;
  min-width: 0;
}
.field-label,
.group-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}
input[type="text"],
textarea {
  min-height: 44px;
  padding: 10px 12px;
  border: 0;
  border-radius: 12px;
  background: var(--cell);
  color: var(--text);
  font: inherit;
  font-size: 17px;
  box-sizing: border-box;
  width: 100%;
}
textarea {
  resize: vertical;
  font-size: 16px;
}
input[aria-invalid="true"],
textarea[aria-invalid="true"] {
  box-shadow: inset 0 0 0 2px var(--danger);
}
.error {
  margin: -6px 0 0;
  color: var(--danger);
  font-size: 14px;
  font-weight: 600;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* ネイティブのラジオは見た目だけ隠す（キーボード操作・読み上げはそのまま） */
input[type="radio"] {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  margin: 0;
  pointer-events: none;
}

.swatches {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  justify-items: center;
  gap: 4px;
}
.swatch {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  cursor: pointer;
}
.dot {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--s);
  transition: transform var(--dur-fast) var(--ease-out);
}
.swatch:has(input:checked) .dot {
  transform: scale(1.1);
  box-shadow:
    0 0 0 3px var(--sheet-bg),
    0 0 0 5px var(--s);
}
.swatch:has(input:focus-visible) .dot {
  outline: 3px solid var(--text);
  outline-offset: 5px;
}

.icons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
  gap: 6px;
  padding: 10px;
  border-radius: 16px;
  background: var(--cell);
  color: var(--c);
}
.icon-cell {
  display: grid;
  place-items: center;
  height: 48px;
  border-radius: 12px;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-out);
}
.icon-cell:has(input:checked) {
  background: color-mix(in srgb, var(--c) 16%, var(--cell));
  box-shadow: inset 0 0 0 2px var(--c);
}
.icon-cell:has(input:focus-visible) {
  outline: 3px solid var(--text);
  outline-offset: 1px;
}

.when {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 14px;
  border-radius: 12px;
  background: var(--cell);
  color: var(--c);
}
.when-text {
  color: var(--text);
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
/* 透明な入力欄を全面に重ねる（タップでネイティブの日時入力が開く） */
.when input {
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
.when:has(input:focus-visible) {
  outline: 3px solid var(--c);
  outline-offset: 2px;
}
.segments {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  background: var(--fill);
}
.segment {
  display: grid;
  place-items: center;
  min-height: 40px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.segment:has(input:checked) {
  background: var(--segment-selected);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}
.segment:has(input:focus-visible) {
  outline: 3px solid var(--c);
}

button {
  min-height: 44px;
  border-radius: 12px;
  transition: transform var(--dur-fast) var(--ease-out);
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
button:active:not(:disabled) {
  transform: scale(0.97);
}
.submit {
  min-height: 54px;
  margin-top: 6px;
  border-radius: 16px;
  background: var(--c);
  color: var(--on-color);
  font-size: 19px;
  font-weight: 700;
}
.delete {
  background: var(--cell);
  color: var(--danger);
  font-weight: 700;
}
.move {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.secondary {
  padding: 0 16px;
  background: var(--cell);
  color: var(--text);
  font-weight: 600;
}
</style>
