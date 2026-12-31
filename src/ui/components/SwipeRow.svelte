<script lang="ts">
import type { Snippet } from 'svelte';
import { DELETE_WIDTH } from '../../domain/swipe';
import Icon from '../icons/Icon.svelte';
import { ROW_ATTR, type SwipeController } from '../swipe.svelte';

/**
 * F-SWIPE-01 / F-DETAIL-06: 左へずらすと右側に削除ボタンが見える行（見た目だけ）。
 * 指の追跡は親が行い、状態は SwipeController が持つ。
 */
let {
  id,
  swipe,
  label,
  focusable = false,
  radius = 'var(--radius-card)',
  onDelete,
  children,
}: {
  id: string;
  swipe: SwipeController;
  /** 削除ボタンの読み上げ名 */
  label: string;
  /**
   * F-DETAIL-06: true なら閉じていても削除ボタンをキーボード・スクリーンリーダーで選べ、
   * フォーカスが移ると開く。false なら閉じている間はフォーカス対象にしない（F-SWIPE-06）
   */
  focusable?: boolean;
  radius?: string;
  onDelete: () => void;
  children: Snippet;
} = $props();

const x = $derived(swipe.x(id));
const open = $derived(swipe.openId === id);
const hidden = $derived(!open && !focusable);

function remove() {
  swipe.close();
  onDelete();
}
</script>

<div
  class="swipe-row"
  class:is-open={open}
  class:swiping={swipe.swiping(id)}
  class:revealed={x !== 0}
  class:focusable
  style:--row-radius={radius}
  {...{ [ROW_ATTR]: id }}
>
  <button
    class="delete"
    type="button"
    style:width="{DELETE_WIDTH - 10}px"
    inert={hidden}
    aria-hidden={hidden ? 'true' : undefined}
    aria-label={label}
    onfocus={() => focusable && swipe.open(id)}
    onclick={remove}
  >
    <Icon id="trash" size={22} />
    <span>削除</span>
  </button>
  <div class="swipe" style:transform={x === 0 ? undefined : `translate3d(${x}px, 0, 0)`}>
    {@render children()}
  </div>
</div>

<style>
.swipe-row {
  position: relative;
  border-radius: var(--row-radius);
  /* F-SWIPE-05: 縦のスクロールはブラウザに任せ、横の動きはスワイプとして受け取る */
  touch-action: pan-y;
}
/* カードの下に削除ボタンを置き、カードを左へずらして見せる */
.swipe {
  position: relative;
  z-index: 1;
  transition: transform 260ms var(--ease-out);
}
.swiping .swipe {
  transition: none;
}
.delete {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  border-radius: var(--row-radius);
  background: var(--danger);
  color: var(--on-color);
  font-size: 15px;
  font-weight: 700;
  /* 閉じ終わってから隠す（閉じるアニメーション中は見えている） */
  visibility: hidden;
  transition: visibility 0s linear 260ms;
}
/* フォーカスで開く行は、フォーカスを受けられるよう visibility では隠さず透明にする */
.focusable .delete {
  visibility: visible;
  opacity: 0;
  transition: opacity 0s linear 260ms;
}
.delete:focus-visible {
  outline: 3px solid var(--text);
  outline-offset: 2px;
}
.delete:active {
  filter: brightness(0.92);
}
.revealed .delete,
.focusable.revealed .delete {
  visibility: visible;
  opacity: 1;
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .swipe,
  .delete,
  .focusable .delete {
    transition: none;
  }
}
</style>
