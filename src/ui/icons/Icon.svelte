<script lang="ts">
import { resolveIcon } from '../../domain/catalog';
import { iconMarkup } from './icons';

let { id, size = 24 }: { id: string; size?: number } = $props();

const uid = $props.id();
const resolved = $derived(resolveIcon(id));
</script>

<svg
  class="icon"
  data-icon={resolved}
  width={size}
  height={size}
  viewBox="0 0 24 24"
  aria-hidden="true"
  focusable="false"
>
  <!-- 定義はアプリ内の固定データ（src/ui/icons/icons.ts）のみ -->
  {@html iconMarkup(resolved, `icon-${uid}`)}
</svg>

<style>
.icon {
  display: block;
  flex: none;
}
</style>
