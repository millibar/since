<script lang="ts">
import { onMount } from 'svelte';
import { installHint } from '../../domain/install';

/** P-04: 未インストールのときだけ、控えめにインストールを案内する（閉じたら再表示しない） */
const DISMISS_KEY = 'since:install-hint-dismissed';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

let deferred = $state.raw<InstallPromptEvent | null>(null);
let dismissed = $state(readDismissed());

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const kind = $derived(
  installHint({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
    dismissed,
    canPrompt: deferred !== null,
  }),
);

function dismiss() {
  dismissed = true;
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // 保存できなくても、この表示中は閉じたままにする
  }
}

async function install() {
  const event = deferred;
  deferred = null;
  await event?.prompt();
}

onMount(() => {
  const onPrompt = (e: Event) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
  };
  const onInstalled = () => {
    deferred = null;
  };
  window.addEventListener('beforeinstallprompt', onPrompt);
  window.addEventListener('appinstalled', onInstalled);
  return () => {
    window.removeEventListener('beforeinstallprompt', onPrompt);
    window.removeEventListener('appinstalled', onInstalled);
  };
});
</script>

{#if kind}
  <section class="hint" aria-label={kind === 'ios' ? 'ホーム画面に追加' : 'アプリをインストール'}>
    <div class="text">
      {#if kind === 'ios'}
        <p class="title">ホーム画面に追加できます</p>
        <p class="body">
          Safari の
          <svg
            class="share"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            role="img"
            aria-label="共有"
          >
            <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
          </svg>
          （共有）から「ホーム画面に追加」を選ぶと、アプリとして使えます。
        </p>
      {:else}
        <p class="title">アプリとしてインストールできます</p>
        <p class="body">ホーム画面からすぐ開けて、オフラインでも使えます。</p>
      {/if}
    </div>
    {#if kind === 'prompt'}
      <button class="install" type="button" onclick={install}>インストール</button>
    {/if}
    <button class="close" type="button" aria-label="案内を閉じる" onclick={dismiss}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  </section>
{/if}

<style>
.hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 12px 4px 12px 16px;
  border-radius: var(--radius-card);
  background: var(--fill);
  color: var(--text);
}
.text {
  flex: 1;
  min-width: 0;
}
.title {
  margin: 0 0 2px;
  font-size: 14px;
  font-weight: 700;
}
.body {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-2);
}
.share {
  vertical-align: -3px;
  fill: none;
  stroke: var(--color-blue);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.install {
  flex: none;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 22px;
  background: var(--text);
  color: var(--bg);
  font-size: 14px;
  font-weight: 700;
}
.close {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: var(--text-2);
}
.close svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
}
</style>
