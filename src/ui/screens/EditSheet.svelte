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
import { parseDateTimeLocal, toDateTimeLocal } from '../../domain/dateLabel';
import { PRESETS, type Preset } from '../../domain/presets';
import { quickPick, validateRecordTime } from '../../domain/recordTime';
import type { Item } from '../../domain/types';
import { validateMemo, validateName } from '../../domain/validate';
import IconBadge from '../components/IconBadge.svelte';
import Icon from '../icons/Icon.svelte';

type LastKind = 'now' | 'yesterday' | 'custom' | 'none';
type Fields = Pick<Item, 'name' | 'icon' | 'color' | 'memo'>;

let {
  mode,
  initial,
  getNow = () => Date.now(),
  onAdd,
  onSave,
  onDelete,
}: {
  mode: 'add' | 'edit';
  /** 編集する項目、またはプリセット */
  initial?: Fields | Preset;
  getNow?: () => number;
  onAdd?: (draft: ItemDraft) => void;
  onSave?: (fields: Fields) => void;
  onDelete?: () => void;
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
let lastKind = $state<LastKind>('now');
// svelte-ignore state_referenced_locally
let lastValue = $state(toDateTimeLocal(getNow()));

let nameError = $state('');
let memoError = $state('');
let timeError = $state('');

const LAST_OPTIONS: { kind: LastKind; label: string }[] = [
  { kind: 'now', label: '今' },
  { kind: 'yesterday', label: '昨日' },
  { kind: 'custom', label: '日時指定' },
  { kind: 'none', label: '未記録' },
];

function applyPreset(p: Preset) {
  name = p.name;
  icon = p.icon;
  color = p.color;
  nameError = '';
}

function lastDone(now: number): { ok: true; history: number[] } | { ok: false; error: string } {
  switch (lastKind) {
    case 'none':
      return { ok: true, history: [] };
    case 'now':
      return { ok: true, history: [now] };
    case 'yesterday':
      return { ok: true, history: [quickPick('yesterday', now)] };
    case 'custom': {
      const result = validateRecordTime(parseDateTimeLocal(lastValue), now);
      return result.ok ? { ok: true, history: [result.value] } : result;
    }
  }
}

function submit(e: SubmitEvent) {
  e.preventDefault();
  const n = validateName(name);
  const m = validateMemo(memo);
  nameError = n.ok ? '' : n.error;
  memoError = m.ok ? '' : m.error;
  let history: number[] = [];
  if (mode === 'add') {
    const last = lastDone(getNow());
    timeError = last.ok ? '' : last.error;
    if (last.ok) history = last.history;
  }
  if (!n.ok || !m.ok || timeError) return;

  const fields = { name: n.value, icon, color, memo: m.value };
  if (mode === 'add') onAdd?.({ ...fields, history });
  else onSave?.(fields);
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
        oninput={() => (nameError = '')}
      >
    </label>
  </div>
  {#if nameError}
    <p class="error" id="name-error" role="alert">{nameError}</p>
  {/if}

  {#if mode === 'add'}
    <div class="presets">
      <p class="group-title">プリセットから選ぶ</p>
      <ul>
        {#each PRESETS as p (p.name)}
          <li>
            <button class="preset" type="button" onclick={() => applyPreset(p)}>
              <IconBadge icon={p.icon} color={p.color} size={28} />
              <span>{p.name}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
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
      oninput={() => (memoError = '')}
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
              onchange={() => (timeError = '')}
            >
            <span>{o.label}</span>
          </label>
        {/each}
      </div>
      {#if lastKind === 'custom'}
        <label class="field">
          <span class="field-label">最後にやった日時</span>
          <input type="datetime-local" bind:value={lastValue} oninput={() => (timeError = '')}>
        </label>
      {/if}
      {#if timeError}
        <p class="error" role="alert">{timeError}</p>
      {/if}
    </div>
  {/if}

  <button class="submit" type="submit">{mode === 'add' ? '追加する' : '保存'}</button>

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
input[type="datetime-local"],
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

.presets ul {
  display: flex;
  gap: 8px;
  margin: 8px -16px 0;
  padding: 0 16px 4px;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: none;
}
.preset {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px 0 8px;
  border-radius: 22px;
  background: var(--cell);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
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

.segments {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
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
button:active {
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
</style>
