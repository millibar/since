<script lang="ts">
import { formatHeaderDate } from '../../domain/dateLabel';

let { now, onSettings }: { now: number; onSettings?: () => void } = $props();
</script>

<header class="header">
  <div class="titles">
    <h1 class="title">Since</h1>
    <p class="date">{formatHeaderDate(now)}</p>
  </div>
  <!-- F-DATA-05: 設定シートを開く -->
  <button class="settings" type="button" aria-label="設定" onclick={() => onSettings?.()}>
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </svg>
  </button>
</header>

<style>
.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 4px 16px;
}
.titles {
  display: flex;
  flex-direction: column;
}
.title {
  margin: 0;
  font-size: 34px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
}
.date {
  margin: 0;
  color: var(--text-2);
  font-size: 15px;
  font-weight: 600;
}
.settings {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow-card);
  transition: transform var(--dur-fast) var(--ease-out);
}
.settings:active {
  transform: scale(0.92);
}
.settings svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
</style>
