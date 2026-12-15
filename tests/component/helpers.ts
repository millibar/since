import { render, screen } from '@testing-library/svelte';
import type { ComponentProps } from 'svelte';
import { vi } from 'vitest';
import App from '../../src/App.svelte';
import { createMemoryRepository } from '../../src/data/memoryRepository';
import type { Item, Settings } from '../../src/domain/types';

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
/** 2026-12-15 10:00 JST（火曜日） */
export const NOW = new Date(2026, 11, 15, 10).getTime();

export function makeItem(id: string, overrides: Partial<Item> = {}): Item {
  return {
    id,
    name: id,
    icon: 'clock',
    color: 'gray',
    memo: '',
    history: [],
    order: 0,
    createdAt: 0,
    ...overrides,
  };
}

/** 時刻を NOW に固定し（タイマーも偽物にする）、メモリのリポジトリで App を描画する */
export async function renderApp(
  items: Item[] = [],
  settings?: Settings,
  extra: Partial<ComponentProps<typeof App>> = {},
) {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(NOW);
  const repo = createMemoryRepository({ items, settings });
  const result = render(App, { props: { repo, ...extra } });
  await screen.findByRole('heading', { level: 1, name: 'Since' });
  // 読み込み完了を待つ
  await vi.advanceTimersByTimeAsync(0);
  return { repo, ...result };
}

/** 名前からカード（li）を探す */
export function getCard(name: string): HTMLElement {
  const el = screen.getByText(name, { selector: '.name' }).closest('li');
  if (!el) throw new Error(`カードが見つかりません: ${name}`);
  return el;
}

/** 表示中のカードの名前（上から順） */
export function cardNames(): string[] {
  return [...document.querySelectorAll('li .name')].map((el) => el.textContent ?? '');
}
