<script lang="ts">
import { onMount } from 'svelte';
import { flip } from 'svelte/animate';
import { prefersReducedMotion } from 'svelte/motion';
import { createAppState } from './app/state.svelte';
import type { Repository } from './data/repository';
import { PRESETS } from './domain/presets';
import type { Item } from './domain/types';
import BottomSheet from './ui/components/BottomSheet.svelte';
import EmptyState from './ui/components/EmptyState.svelte';
import Header from './ui/components/Header.svelte';
import IconBadge from './ui/components/IconBadge.svelte';
import ItemCard from './ui/components/ItemCard.svelte';
import Toast from './ui/components/Toast.svelte';
import DetailSheet from './ui/screens/DetailSheet.svelte';

/** F-LIST-06: 経過表示を更新する間隔（最低 1 分ごと） */
const TICK_MS = 15_000;

let { repo, clock }: { repo: Repository; clock?: () => number } = $props();

// repo / clock は起動時に一度だけ渡される
// svelte-ignore state_referenced_locally
const app = createAppState(repo, clock);

const flipDuration = $derived(prefersReducedMotion.current ? 0 : 350);

// 詳細シート（F-DETAIL-01）。閉じるアニメーション中も内容を残すため、最後に表示した項目を保持する
let detailId = $state<string | null>(null);
const detailItem = $derived(app.items.find((i) => i.id === detailId));
const detailIndex = $derived(app.sorted.findIndex((i) => i.id === detailId));
let shown = $state.raw<Item | null>(null);
$effect(() => {
  if (detailItem) shown = detailItem;
});

function closeDetail() {
  detailId = null;
}

onMount(() => {
  app.load();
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

<main inert={detailItem !== undefined}>
  <Header now={app.now} />
  {#if app.loaded}
    {#if app.items.length === 0}
      <EmptyState presets={PRESETS} onPick={(p) => app.addFromPreset(p)} />
    {:else}
      <ul class="list">
        {#each app.sorted as item (item.id)}
          <li animate:flip={{ duration: flipDuration }}>
            <ItemCard
              {item}
              now={app.now}
              onOpen={(i) => (detailId = i.id)}
              onRecord={(i) => app.record(i.id)}
            />
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

<BottomSheet open={detailItem !== undefined} onClose={closeDetail} labelledby="detail-title">
  {#snippet header()}
    {#if shown}
      <div class="sheet-header">
        <IconBadge icon={shown.icon} color={shown.color} size={48} />
        <h2 id="detail-title">{shown.name}</h2>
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
      canMoveUp={detailIndex > 0}
      canMoveDown={detailIndex >= 0 && detailIndex < app.sorted.length - 1}
      onRecordNow={async () => {
        const result = await app.record(id);
        if (result.ok) closeDetail();
        return result;
      }}
      onRecordAt={async (t) => {
        const result = await app.recordAt(id, t);
        if (result.ok) closeDetail();
        return result;
      }}
      onEditRecord={(index, t) => app.editRecord(id, index, t)}
      onDeleteRecord={(index) => app.deleteRecord(id, index)}
      onMove={(delta) => app.move(id, delta)}
    />
  {/if}
</BottomSheet>

<Toast toast={app.toast} onUndo={() => app.undo()} />

<style>
main {
  max-width: 560px;
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + 12px) calc(env(safe-area-inset-right) + 16px)
    calc(env(safe-area-inset-bottom) + 96px) calc(env(safe-area-inset-left) + 16px);
  box-sizing: border-box;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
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
