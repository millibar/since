<script lang="ts">
import { formatHeaderDate } from '../../domain/dateLabel';

let { now }: { now: number } = $props();
</script>

<header class="header">
  <p class="date">{formatHeaderDate(now)}</p>
  <h1 class="title">Since</h1>
</header>

<style>
.header {
  display: flex;
  flex-direction: column-reverse;
  padding: 8px 4px 16px;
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
</style>
