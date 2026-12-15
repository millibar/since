<script lang="ts">
import { prefersReducedMotion } from 'svelte/motion';
import { fly } from 'svelte/transition';
import type { Toast } from '../../app/state.svelte';

let { toast, onUndo }: { toast: Toast | null; onUndo: () => void } = $props();

const duration = $derived(prefersReducedMotion.current ? 0 : 250);
</script>

<div class="region" role="status" aria-live="polite">
  {#if toast}
    {#key toast.id}
      <div class="toast" transition:fly={{ y: 24, duration }}>
        <span class="message">{toast.message}</span>
        {#if toast.undo}
          <button class="undo" type="button" onclick={onUndo}>
            {toast.actionLabel ?? '取り消す'}
          </button>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
.region {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(92px + env(safe-area-inset-bottom)); /* 右下の ＋ ボタンに重ならない高さ */
  display: grid;
  justify-items: center;
  padding: 0 16px;
  pointer-events: none;
  z-index: 30; /* 詳細シート（20）より手前に出して、シートを開いたままでも取り消せるようにする */
}
.region > :global(*) {
  grid-area: 1 / 1;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(100%, 528px);
  min-height: 52px;
  padding: 4px 4px 4px 18px;
  border-radius: 16px;
  background: var(--toast-bg);
  color: var(--toast-text);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
  font-size: 15px;
}
.message {
  flex: 1;
  min-width: 0;
}
.undo {
  min-width: 44px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  color: var(--toast-accent);
  font-weight: 700;
}
.undo:active {
  background: rgb(255 255 255 / 0.12);
}
</style>
