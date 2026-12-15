<script lang="ts">
import { resolveColor } from '../../domain/catalog';
import Icon from '../icons/Icon.svelte';

/** F-ICON-04: 選択色の淡い円形背景 + 選択色のアイコン */
let { icon, color, size = 44 }: { icon: string; color: string; size?: number } = $props();

const resolvedColor = $derived(resolveColor(color));
</script>

<span
  class="badge"
  data-color={resolvedColor}
  style:--c="var(--color-{resolvedColor})"
  style:--size="{size}px"
>
  <Icon id={icon} size={Math.round(size * 0.56)} />
</span>

<style>
.badge {
  display: grid;
  place-items: center;
  flex: none;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 15%, var(--surface));
}
</style>
