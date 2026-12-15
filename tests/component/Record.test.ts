import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import ItemCard from '../../src/ui/components/ItemCard.svelte';
import { cardNames, DAY, getCard, makeItem, NOW, renderApp } from './helpers';

const barber = () => makeItem('a', { name: '床屋', history: [NOW - 23 * DAY], order: 0 });

async function record(name: string) {
  await fireEvent.click(screen.getByRole('button', { name: `${name}を記録` }));
  await vi.advanceTimersByTimeAsync(0);
}

describe('F-REC-01 記録ボタンで「今」を記録', () => {
  it('ボタン 1 タップで今が記録され、表示が「たった今」になる', async () => {
    const { repo } = await renderApp([barber()]);
    await record('床屋');
    expect(getCard('床屋')).toHaveTextContent('たった今');
    expect(getCard('床屋')).toHaveTextContent('今日 10:00');
    expect((await repo.getItem('a'))?.history).toEqual([NOW, NOW - 23 * DAY]);
  });

  it('記録ボタンのタップはカードのタップ（詳細を開く）にならない', async () => {
    const onOpen = vi.fn();
    const onRecord = vi.fn();
    render(ItemCard, { props: { item: barber(), now: NOW, onOpen, onRecord } });
    await fireEvent.click(screen.getByRole('button', { name: '床屋を記録' }));
    expect(onRecord).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByText('床屋'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe('F-REC-02 記録時のフィードバックと並び替え', () => {
  it('触覚フィードバック（navigator.vibrate）を呼ぶ', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    await renderApp([barber()]);
    await record('床屋');
    expect(vibrate).toHaveBeenCalled();
    Reflect.deleteProperty(navigator, 'vibrate');
  });

  it('vibrate がない環境でもエラーにならない', async () => {
    await renderApp([barber()]);
    await record('床屋');
    expect(getCard('床屋')).toHaveTextContent('たった今');
  });

  it('記録ボタンが完了状態になる（アニメーション用）', async () => {
    await renderApp([barber()]);
    await record('床屋');
    expect(screen.getByRole('button', { name: '床屋を記録' })).toHaveClass('done');
  });

  it('経過が長い順で記録すると並び順が変わる', async () => {
    await renderApp(
      [barber(), makeItem('b', { name: '歯医者', history: [NOW - 3 * DAY], order: 1 })],
      { sort: 'elapsed-desc' },
    );
    expect(cardNames()).toEqual(['床屋', '歯医者']);
    await record('床屋');
    expect(cardNames()).toEqual(['歯医者', '床屋']);
  });
});

describe('F-REC-03 取り消しトースト', () => {
  it('記録後に「取り消す」付きトーストを表示し、約 5 秒で消える', async () => {
    await renderApp([barber()]);
    await record('床屋');
    expect(screen.getByRole('status')).toHaveTextContent('床屋を記録しました');
    expect(screen.getByRole('button', { name: '取り消す' })).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(4_900);
    expect(screen.queryByText('床屋を記録しました')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(200);
    await vi.advanceTimersByTimeAsync(1_000); // 退場アニメーション
    expect(screen.queryByText('床屋を記録しました')).not.toBeInTheDocument();
  });

  it('取り消すと記録前の状態（表示・並び順・保存データ）に戻る', async () => {
    const { repo } = await renderApp(
      [barber(), makeItem('b', { name: '歯医者', history: [NOW - 3 * DAY], order: 1 })],
      { sort: 'elapsed-desc' },
    );
    await record('床屋');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(getCard('床屋')).toHaveTextContent('23日');
    expect(cardNames()).toEqual(['床屋', '歯医者']);
    expect((await repo.getItem('a'))?.history).toEqual([NOW - 23 * DAY]);
  });

  it('続けて別の項目を記録すると、新しいトーストに置き換わる', async () => {
    await renderApp([barber(), makeItem('b', { name: '歯医者', history: [NOW - 3 * DAY] })]);
    await record('床屋');
    await record('歯医者');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(screen.queryByText('床屋を記録しました')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('歯医者を記録しました');
  });

  it('取り消しは直前の記録だけを戻す（置き換え後に取り消しても最初の記録は残る）', async () => {
    const { repo } = await renderApp([
      barber(),
      makeItem('b', { name: '歯医者', history: [NOW - 3 * DAY] }),
    ]);
    await record('床屋');
    await record('歯医者');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await vi.advanceTimersByTimeAsync(0);
    expect((await repo.getItem('a'))?.history[0]).toBe(NOW);
    expect((await repo.getItem('b'))?.history).toEqual([NOW - 3 * DAY]);
  });
});
