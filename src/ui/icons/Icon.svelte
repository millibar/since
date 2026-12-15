<script lang="ts">
import { DEFAULT_ICON, resolveIcon } from '../../domain/catalog';
import { ICON_PATHS } from './paths';

let { id, size = 24 }: { id: string; size?: number } = $props();

const resolved = $derived(resolveIcon(id));
const path = $derived(ICON_PATHS[resolved] ?? ICON_PATHS[DEFAULT_ICON]);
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
  <path d={path} fill="currentColor" fill-rule="evenodd" />
</svg>

<style>
.icon {
  display: block;
  flex: none;
}
</style>
