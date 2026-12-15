<script lang="ts">
import { resolveColor } from '../../domain/catalog';
import { formatLastDone } from '../../domain/dateLabel';
import { elapsedShort } from '../../domain/elapsed';
import type { Item } from '../../domain/types';
import IconBadge from './IconBadge.svelte';

let {
  item,
  now,
  onOpen,
  onRecord,
}: {
  item: Item;
  now: number;
  onOpen?: (item: Item) => void;
  onRecord?: (item: Item) => void;
} = $props();

const last = $derived(item.history[0]);
const elapsed = $derived(last === undefined ? null : elapsedShort(last, now));
const isNumber = $derived(elapsed !== null && elapsed.unit !== '');

/** F-REC-02: 記録直後の完了アニメーション */
let done = $state(false);
let doneTimer: ReturnType<typeof setTimeout> | undefined;

function record() {
  onRecord?.(item);
  done = true;
  clearTimeout(doneTimer);
  doneTimer = setTimeout(() => {
    done = false;
  }, 1200);
}

$effect(() => () => clearTimeout(doneTimer));
</script>

<div class="card" style:--c="var(--color-{resolveColor(item.color)})">
  <button class="open" type="button" onclick={() => onOpen?.(item)}>
    <IconBadge icon={item.icon} color={item.color} />
    <span class="body">
      <span class="name">{item.name}</span>
      {#if elapsed && last !== undefined}
        <span class="elapsed" class:text={!isNumber}>
          <span class="value">{elapsed.value}</span>{#if elapsed.unit}
            <span class="unit">{elapsed.unit}</span>
          {/if}{#if elapsed.sub}
            <span class="sub">{elapsed.sub}</span>
          {/if}
        </span>
        <span class="last">{formatLastDone(last, now)}</span>
      {:else}
        <span class="elapsed none">未記録</span>
      {/if}
    </span>
  </button>
  <button class="record" class:done type="button" aria-label="{item.name}を記録" onclick={record}>
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path d="M5.5 12.5l4.25 4.25L18.5 8" />
    </svg>
  </button>
</div>

<style>
.card {
  position: relative;
  display: flex;
  align-items: center;
  background: var(--surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}

.open {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 4px 14px 16px;
  text-align: left;
  border-radius: var(--radius-card);
  transition: transform var(--dur-fast) var(--ease-out);
}
.open:active {
  transform: scale(0.985);
}

.body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.elapsed {
  display: flex;
  align-items: baseline;
  gap: 2px;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.value {
  font-size: 32px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}
.unit {
  font-size: 15px;
  font-weight: 700;
}
.sub {
  margin-left: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
.elapsed.text .value,
.elapsed.none {
  font-size: 22px;
  font-weight: 800;
  line-height: 1.45;
}
.elapsed.none {
  color: var(--text-3);
}
.last {
  font-size: 13px;
  color: var(--text-2);
}

.record {
  flex: none;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-right: 14px;
  border-radius: 50%;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 15%, var(--surface));
  transition:
    transform var(--dur-fast) var(--ease-out),
    background-color var(--dur) var(--ease-out),
    color var(--dur) var(--ease-out);
}
.record:active {
  transform: scale(0.88);
}
.record svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.record.done {
  color: var(--on-color);
  background: var(--c);
  animation: pop var(--dur-slow) var(--ease-spring);
}
.record.done path {
  stroke-dasharray: 20;
  animation: draw var(--dur-slow) var(--ease-out) both;
}

@keyframes pop {
  0% {
    transform: scale(0.8);
  }
  60% {
    transform: scale(1.12);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes draw {
  from {
    stroke-dashoffset: 20;
  }
  to {
    stroke-dashoffset: 0;
  }
}
</style>
