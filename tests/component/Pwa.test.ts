import { fireEvent, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RegisterSW } from '../../src/app/pwa';
import { makeItem, renderApp } from './helpers';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('P-04 インストール案内', () => {
  it('iOS Safari では「ホーム画面に追加」の案内を出し、閉じたら再表示しない', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5 });
    const first = await renderApp([makeItem('a', { name: '床屋' })]);
    const hint = screen.getByRole('region', { name: 'ホーム画面に追加' });
    expect(hint).toHaveTextContent('共有');
    await fireEvent.click(screen.getByRole('button', { name: '案内を閉じる' }));
    expect(screen.queryByRole('region', { name: 'ホーム画面に追加' })).not.toBeInTheDocument();
    first.unmount();

    await renderApp([makeItem('a', { name: '床屋' })]);
    expect(screen.queryByRole('region', { name: 'ホーム画面に追加' })).not.toBeInTheDocument();
  });

  it('ホーム画面から開いている（standalone）ときは出さない', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgent: IPHONE,
      maxTouchPoints: 5,
      standalone: true,
    });
    await renderApp([makeItem('a', { name: '床屋' })]);
    expect(screen.queryByRole('region', { name: 'ホーム画面に追加' })).not.toBeInTheDocument();
  });

  it('Android などで beforeinstallprompt が来たら「インストール」ボタンを出し、押すとインストールの確認を開く', async () => {
    await renderApp([makeItem('a', { name: '床屋' })]);
    expect(screen.queryByRole('button', { name: 'インストール' })).not.toBeInTheDocument();
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    await fireEvent(window, event);
    expect(event.defaultPrevented).toBe(true);
    await fireEvent.click(screen.getByRole('button', { name: 'インストール' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'インストール' })).not.toBeInTheDocument();
  });
});

describe('P-05 更新の通知', () => {
  it('新しいバージョンがあれば「更新」トーストを出し、押すと更新する', async () => {
    const update = vi.fn(async () => {});
    let needRefresh: (() => void) | undefined;
    const registerSW: RegisterSW = (options) => {
      needRefresh = options.onNeedRefresh;
      return update;
    };
    await renderApp([], undefined, { registerSW });
    expect(needRefresh).toBeDefined();
    needRefresh?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(screen.getByRole('status')).toHaveTextContent('新しいバージョンがあります');
    // 時間がたっても消えない
    await vi.advanceTimersByTimeAsync(60_000);
    await fireEvent.click(screen.getByRole('button', { name: '更新' }));
    expect(update).toHaveBeenCalledWith(true);
  });
});
