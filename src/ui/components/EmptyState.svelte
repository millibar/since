<script lang="ts">
import type { Preset } from '../../domain/presets';
import IconBadge from './IconBadge.svelte';

let { presets, onPick }: { presets: readonly Preset[]; onPick: (preset: Preset) => void } =
  $props();
</script>

<section class="empty" aria-labelledby="empty-title">
  <h2 id="empty-title" class="title">まだ項目がありません</h2>
  <p class="lead">よくある項目から始めましょう</p>
  <ul class="presets">
    {#each presets as preset (preset.name)}
      <li>
        <button class="preset" type="button" onclick={() => onPick(preset)}>
          <IconBadge icon={preset.icon} color={preset.color} size={36} />
          <span>{preset.name}</span>
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
.empty {
  padding: 24px 4px;
}
.title {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 700;
}
.lead {
  margin: 0 0 20px;
  color: var(--text-2);
  font-size: 15px;
}
.presets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.preset {
  width: 100%;
  min-height: 56px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-card);
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  transition: transform var(--dur-fast) var(--ease-out);
}
.preset:active {
  transform: scale(0.97);
}
</style>
