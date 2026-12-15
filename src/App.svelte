<script lang="ts">
import { onMount } from 'svelte';
import { flip } from 'svelte/animate';
import { prefersReducedMotion } from 'svelte/motion';
import { createAppState } from './app/state.svelte';
import type { Repository } from './data/repository';
import { PRESETS } from './domain/presets';
import EmptyState from './ui/components/EmptyState.svelte';
import Header from './ui/components/Header.svelte';
import ItemCard from './ui/components/ItemCard.svelte';
import Toast from './ui/components/Toast.svelte';

/** F-LIST-06: 経過表示を更新する間隔（最低 1 分ごと） */
const TICK_MS = 15_000;

let { repo, clock }: { repo: Repository; clock?: () => number } = $props();

// repo / clock は起動時に一度だけ渡される
// svelte-ignore state_referenced_locally
const app = createAppState(repo, clock);

const flipDuration = $derived(prefersReducedMotion.current ? 0 : 350);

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

<main>
  <Header now={app.now} />
  {#if app.loaded}
    {#if app.items.length === 0}
      <EmptyState presets={PRESETS} onPick={(p) => app.addFromPreset(p)} />
    {:else}
      <ul class="list">
        {#each app.sorted as item (item.id)}
          <li animate:flip={{ duration: flipDuration }}>
            <ItemCard {item} now={app.now} onRecord={(i) => app.record(i.id)} />
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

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
</style>
