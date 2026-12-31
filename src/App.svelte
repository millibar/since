<script lang="ts">
import { onMount } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';
import { type RegisterSW, setupPwa } from './app/pwa';
import { createAppState } from './app/state.svelte';
import type { Repository } from './data/repository';
import { PRESETS, type Preset } from './domain/presets';
import type { Item } from './domain/types';
import BottomSheet from './ui/components/BottomSheet.svelte';
import EmptyState from './ui/components/EmptyState.svelte';
import Header from './ui/components/Header.svelte';
import IconBadge from './ui/components/IconBadge.svelte';
import InstallHint from './ui/components/InstallHint.svelte';
import ItemCard from './ui/components/ItemCard.svelte';
import SortableList from './ui/components/SortableList.svelte';
import Toast from './ui/components/Toast.svelte';
import { saveTextFile } from './ui/saveFile';
import DetailSheet from './ui/screens/DetailSheet.svelte';
import EditSheet from './ui/screens/EditSheet.svelte';
import SettingsSheet from './ui/screens/SettingsSheet.svelte';

/** F-LIST-06: 経過表示を更新する間隔（最低 1 分ごと） */
const TICK_MS = 15_000;

let {
  repo,
  clock,
  registerSW,
}: {
  repo: Repository;
  clock?: () => number;
  /** P-02/P-05: Service Worker の登録（本番ビルドのみ渡す） */
  registerSW?: RegisterSW;
} = $props();

// repo / clock は起動時に一度だけ渡される
// svelte-ignore state_referenced_locally
const app = createAppState(repo, clock);

// 詳細シート（F-DETAIL-01）。閉じるアニメーション中も内容を残すため、最後に表示した項目を保持する
let detailId = $state<string | null>(null);
const detailItem = $derived(app.items.find((i) => i.id === detailId));
let shown = $state.raw<Item | null>(null);
$effect(() => {
  if (detailItem) shown = detailItem;
});

function closeDetail() {
  detailId = null;
}

// 追加・編集シート（F-EDIT-01〜06）。key は開くたびにフォームを作り直すため
type EditTarget =
  { mode: 'add'; preset?: Preset; key: number } | { mode: 'edit'; item: Item; key: number };
let edit = $state.raw<EditTarget | null>(null);
let editShown = $state.raw<EditTarget | null>(null);
let editSeq = 0;
// F-SORT-06: 編集中の項目の、表示中の並びでの位置
const editIndex = $derived.by(() => {
  const target = editShown;
  return target?.mode === 'edit' ? app.sorted.findIndex((i) => i.id === target.item.id) : -1;
});
$effect(() => {
  if (edit) editShown = edit;
});

function openAdd(preset?: Preset) {
  edit = { mode: 'add', preset, key: ++editSeq };
}

function openEdit(item: Item) {
  detailId = null;
  edit = { mode: 'edit', item, key: ++editSeq };
}

// F-EDIT-07: 編集中のフォーム（閉じるときに反映する内容を受け取る）
let editForm: { collect: EditSheet['collect'] } | undefined = $state();

/** 編集を閉じたら変更を反映して詳細に戻る（追加・削除のときは一覧に戻る） */
function closeEdit() {
  const target = edit;
  if (!target) return;
  edit = null;
  if (target.mode === 'edit' && app.items.some((i) => i.id === target.item.id)) {
    detailId = target.item.id;
    if (editForm) {
      const { fields, note } = editForm.collect();
      app.updateItem(target.item.id, fields, note);
    }
  }
}

// 設定シート（F-DATA-05）
let settingsOpen = $state(false);
let settingsKey = $state(0);

function openSettings() {
  settingsKey++;
  settingsOpen = true;
}

async function exportBackup() {
  const { text, fileName } = app.backup();
  const result = await saveTextFile(text, fileName);
  if (result === 'downloaded') app.notify('バックアップを書き出しました');
}

const sheetOpen = $derived(detailItem !== undefined || edit !== null || settingsOpen);

onMount(() => {
  app.load();
  if (registerSW) setupPwa(registerSW, (apply) => app.notifyUpdate(apply));
  const timer = setInterval(() => app.tick(), TICK_MS);
  const onVisible = () => {
    if (document.visibilityState === 'visible') app.tick();
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pageshow', onVisible);
  };
});
</script>

<main inert={sheetOpen}>
  <Header now={app.now} onSettings={openSettings} />
  {#if app.loaded}
    {#if app.items.length === 0}
      <EmptyState presets={PRESETS} onPick={(p) => openAdd(p)} />
    {:else}
      <SortableList
        items={app.sorted}
        reducedMotion={prefersReducedMotion.current}
        onMove={(id, from, to) => app.move(id, to - from)}
        onDelete={(id) => app.deleteItem(id)}
        deleteLabel={(item) => `${item.name}を削除`}
      >
        {#snippet row(item)}
          <ItemCard
            {item}
            now={app.now}
            onOpen={(i) => (detailId = i.id)}
            onRecord={(i) => app.record(i.id)}
          />
        {/snippet}
      </SortableList>
    {/if}
    <InstallHint />
  {/if}
</main>

<BottomSheet open={detailItem !== undefined} onClose={closeDetail} labelledby="detail-title">
  {#snippet header()}
    {#if shown}
      <div class="sheet-header">
        <IconBadge icon={shown.icon} color={shown.color} size={48} />
        <h2 id="detail-title">{shown.name}</h2>
        <button class="text-button" type="button" onclick={() => shown && openEdit(shown)}>
          編集
        </button>
        <button class="close" type="button" aria-label="閉じる" onclick={closeDetail}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    {/if}
  {/snippet}
  {#if shown}
    {@const id = shown.id}
    <DetailSheet
      item={shown}
      now={app.now}
      onEditRecord={(index, t) => app.editRecord(id, index, t)}
      onDeleteRecord={(index) => app.deleteRecord(id, index)}
    />
  {/if}
</BottomSheet>

<BottomSheet open={settingsOpen} onClose={() => (settingsOpen = false)} labelledby="settings-title">
  {#snippet header()}
    <div class="sheet-header">
      <h2 id="settings-title">設定</h2>
      <button
        class="close"
        type="button"
        aria-label="閉じる"
        onclick={() => (settingsOpen = false)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  {/snippet}
  <!-- 開くたびに作り直す（閉じるアニメーション中も内容は残す） -->
  {#key settingsKey}
    <SettingsSheet
      sort={app.settings.sort}
      itemCount={app.items.length}
      getNow={clock}
      onSort={(sort) => app.setSort(sort)}
      onExport={exportBackup}
      onRestore={async (items, settings) => {
        const ok = await app.restore(items, settings);
        if (ok) settingsOpen = false;
        return ok;
      }}
    />
  {/key}
</BottomSheet>

<BottomSheet open={edit !== null} onClose={closeEdit} labelledby="edit-title">
  {#snippet header()}
    {#if editShown}
      <div class="sheet-header">
        <h2 id="edit-title">{editShown.mode === 'add' ? '項目を追加' : '項目を編集'}</h2>
        {#if editShown.mode === 'edit'}
          <button class="text-button" type="button" onclick={closeEdit}>完了</button>
        {:else}
          <button class="close" type="button" aria-label="閉じる" onclick={closeEdit}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        {/if}
      </div>
    {/if}
  {/snippet}
  {#if editShown}
    {#key editShown.key}
      {#if editShown.mode === 'add'}
        <EditSheet
          mode="add"
          initial={editShown.preset}
          getNow={clock}
          now={app.now}
          onAdd={(draft) => {
            app.addItem(draft);
            edit = null;
          }}
        />
      {:else}
        {@const id = editShown.item.id}
        <EditSheet
          bind:this={editForm}
          mode="edit"
          initial={editShown.item}
          getNow={clock}
          canMoveUp={editIndex > 0}
          canMoveDown={editIndex >= 0 && editIndex < app.sorted.length - 1}
          onMove={(delta) => app.move(id, delta)}
          onDone={closeEdit}
          onDelete={() => {
            edit = null;
            app.deleteItem(id);
          }}
        />
      {/if}
    {/key}
  {/if}
</BottomSheet>

<button
  class="fab"
  type="button"
  aria-label="項目を追加"
  inert={sheetOpen}
  onclick={() => openAdd()}
>
  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
</button>

<Toast toast={app.toast} onUndo={() => app.undo()} />

<style>
main {
  max-width: 560px;
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + 12px) calc(env(safe-area-inset-right) + 16px)
    calc(env(safe-area-inset-bottom) + 96px) calc(env(safe-area-inset-left) + 16px);
  box-sizing: border-box;
}
.sheet-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sheet-header h2 {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.text-button {
  flex: none;
  min-height: 44px;
  padding: 0 10px;
  border-radius: 12px;
  color: var(--text);
  font-weight: 700;
}
.text-button:active {
  background: var(--fill);
}
.fab {
  position: fixed;
  right: max(16px, calc(50vw - 280px + 16px));
  bottom: calc(env(safe-area-inset-bottom) + 20px);
  z-index: 5;
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--text);
  color: var(--bg);
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.22);
  transition: transform var(--dur-fast) var(--ease-out);
}
.fab:active {
  transform: scale(0.92);
}
.fab svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.6;
  stroke-linecap: round;
}
.close {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--fill);
  color: var(--text-2);
}
.close svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
}
</style>
