import { fireEvent, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardNames, DAY, getCard, makeItem, NOW, renderApp } from './helpers';

const items = () => [
  makeItem('a', { name: '床屋', order: 0, history: [NOW - 3 * DAY] }),
  makeItem('b', { name: '歯医者', order: 1, history: [NOW - 30 * DAY] }),
  makeItem('c', { name: '水やり', order: 2, history: [NOW - 1 * DAY] }),
];

const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };

async function press(name: string, y = 100) {
  await fireEvent.pointerDown(getCard(name), { ...pointer, clientX: 50, clientY: y });
}
async function moveTo(y: number) {
  await fireEvent.pointerMove(window, { ...pointer, clientX: 50, clientY: y });
}
/** 指を離した直後に click が届く（ブラウザと同じ順序） */
async function releaseAndClick(target: HTMLElement) {
  await fireEvent.pointerUp(window, { ...pointer, clientX: 50, clientY: 100 });
  await fireEvent.click(target);
  await vi.advanceTimersByTimeAsync(1_000);
}
async function release(y: number) {
  await fireEvent.pointerUp(window, { ...pointer, clientX: 50, clientY: y });
  await vi.advanceTimersByTimeAsync(1_000);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('F-SORT-01 長押しでドラッグ開始', () => {
  it('0.4 秒の長押しで触覚フィードバックと浮き上がり表示', async () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { ...navigator, vibrate });
    await renderApp(items());
    await press('床屋');
    await vi.advanceTimersByTimeAsync(399);
    expect(getCard('床屋')).not.toHaveClass('lifted');
    await vi.advanceTimersByTimeAsync(1);
    expect(getCard('床屋')).toHaveClass('lifted');
    expect(vibrate).toHaveBeenCalled();
    await release(100);
    expect(getCard('床屋')).not.toHaveClass('lifted');
  });

  it('vibrate がない端末でもエラーにならない', async () => {
    vi.stubGlobal('navigator', { ...navigator, vibrate: undefined });
    await renderApp(items());
    await press('床屋');
    await vi.advanceTimersByTimeAsync(400);
    expect(getCard('床屋')).toHaveClass('lifted');
  });
});

describe('F-SORT-03 指を離すと確定して保存', () => {
  it('下へドラッグすると順序が変わり、order が保存される', async () => {
    const { repo } = await renderApp(items());
    await press('床屋');
    await vi.advanceTimersByTimeAsync(400);
    await moveTo(400);
    await release(400);
    expect(cardNames()).toEqual(['歯医者', '水やり', '床屋']);
    const saved = await repo.listItems();
    expect(Object.fromEntries(saved.map((i) => [i.name, i.order]))).toEqual({
      歯医者: 0,
      水やり: 1,
      床屋: 2,
    });
  });

  it('動かさずに離したら順序は変わらず、詳細も開かない', async () => {
    const { repo } = await renderApp(items());
    const put = vi.spyOn(repo, 'putItems');
    await press('床屋');
    await vi.advanceTimersByTimeAsync(400);
    await releaseAndClick(screen.getByText('床屋', { selector: '.name' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cardNames()).toEqual(['床屋', '歯医者', '水やり']);
    expect(put).not.toHaveBeenCalled();
  });

  it('ドラッグ後の記録ボタンの click は無視する（長押しで記録されない）', async () => {
    const { repo } = await renderApp(items());
    await fireEvent.pointerDown(screen.getByRole('button', { name: '床屋を記録' }), {
      ...pointer,
      clientY: 100,
    });
    await vi.advanceTimersByTimeAsync(400);
    await releaseAndClick(screen.getByRole('button', { name: '床屋を記録' }));
    expect((await repo.getItem('a'))?.history).toHaveLength(1);
  });
});

describe('F-SORT-04 手動以外の並び順でドラッグ', () => {
  it('表示中の順序を基準に手動へ切り替え、トーストで知らせる', async () => {
    const { repo } = await renderApp(items(), { sort: 'elapsed-desc' });
    expect(cardNames()).toEqual(['歯医者', '床屋', '水やり']);
    await press('歯医者');
    await vi.advanceTimersByTimeAsync(400);
    await moveTo(400);
    await release(400);
    expect(cardNames()).toEqual(['床屋', '水やり', '歯医者']);
    expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    expect(screen.getByRole('status')).toHaveTextContent('並び順を「手動」に切り替えました');
  });
});

describe('F-SORT-05 タップ・スクロールとの区別', () => {
  it('長押しの前に指が動いたらドラッグにならない', async () => {
    await renderApp(items());
    await press('床屋', 100);
    await vi.advanceTimersByTimeAsync(100);
    await moveTo(130);
    await vi.advanceTimersByTimeAsync(500);
    expect(getCard('床屋')).not.toHaveClass('lifted');
    await release(130);
    expect(cardNames()).toEqual(['床屋', '歯医者', '水やり']);
  });

  it('短いタップでは詳細が開く', async () => {
    await renderApp(items());
    await press('床屋');
    await vi.advanceTimersByTimeAsync(100);
    await fireEvent.pointerUp(window, { ...pointer, clientY: 100 });
    await fireEvent.click(screen.getByText('床屋', { selector: '.name' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(screen.getByRole('dialog', { name: '床屋' })).toBeInTheDocument();
  });
});
