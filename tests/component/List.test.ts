import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { PRESETS } from '../../src/domain/presets';
import { cardNames, DAY, getCard, HOUR, MIN, makeItem, NOW, renderApp } from './helpers';

describe('F-LIST-04 ヘッダー', () => {
  it('アプリ名と今日の日付を表示する', async () => {
    await renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Since' })).toBeInTheDocument();
    expect(screen.getByText('12月15日 火曜日')).toBeInTheDocument();
  });
});

describe('F-LIST-01 カード', () => {
  it('アイコン（選択色）・名前・最終実施日・経過・記録ボタンを表示する', async () => {
    await renderApp([
      makeItem('a', {
        name: '床屋',
        icon: 'scissors',
        color: 'teal',
        history: [NOW - 23 * DAY],
      }),
    ]);
    const card = getCard('床屋');
    expect(card.querySelector('[data-icon="scissors"]')).not.toBeNull();
    expect(card.querySelector('[data-color="teal"]')).not.toBeNull();
    expect(card).toHaveTextContent('23日');
    expect(card).toHaveTextContent('11/22(日)');
    expect(within(card).getByRole('button', { name: '床屋を記録' })).toBeInTheDocument();
  });

  it('未記録の項目は「未記録」と表示する', async () => {
    await renderApp([makeItem('a', { name: '歯医者' })]);
    expect(getCard('歯医者')).toHaveTextContent('未記録');
  });

  it('未知のアイコン・色は既定値（clock / gray）で表示する', async () => {
    await renderApp([makeItem('a', { name: '謎', icon: 'rocket', color: 'gold' })]);
    const card = getCard('謎');
    expect(card.querySelector('[data-icon="clock"]')).not.toBeNull();
    expect(card.querySelector('[data-color="gray"]')).not.toBeNull();
  });

  it('F-LIST-02 保存された並び順で表示する', async () => {
    await renderApp(
      [
        makeItem('a', { name: 'A', order: 0, history: [NOW - DAY] }),
        makeItem('b', { name: 'B', order: 1, history: [NOW - 9 * DAY] }),
        makeItem('c', { name: 'C', order: 2 }),
      ],
      { sort: 'elapsed-desc' },
    );
    expect(cardNames()).toEqual(['B', 'A', 'C']);
  });
});

describe('F-LIST-05 空状態', () => {
  it('項目が 0 件なら空状態とプリセットを表示する', async () => {
    await renderApp();
    expect(screen.getByText('まだ項目がありません')).toBeInTheDocument();
    for (const p of PRESETS) {
      expect(screen.getByRole('button', { name: p.name })).toBeInTheDocument();
    }
  });

  it('プリセットをタップすると追加の処理が始まる（M4 では未記録の項目として追加、M6 で追加シートに置き換え）', async () => {
    const { repo } = await renderApp();
    await fireEvent.click(screen.getByRole('button', { name: '床屋' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(getCard('床屋')).toHaveTextContent('未記録');
    expect((await repo.listItems()).map((i) => i.name)).toEqual(['床屋']);
  });
});

describe('F-LIST-06 経過表示の自動更新', () => {
  it('60 秒たつと表示が更新される', async () => {
    await renderApp([makeItem('a', { name: '水やり', history: [NOW - 59 * MIN - 30_000] })]);
    expect(getCard('水やり')).toHaveTextContent('59分');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(getCard('水やり')).toHaveTextContent('1時間');
  });

  it('アプリに戻ったとき（visibilitychange）はすぐ更新される', async () => {
    await renderApp([makeItem('a', { name: '水やり', history: [NOW - 59 * MIN] })]);
    vi.setSystemTime(NOW + 2 * HOUR); // タイマーは進めない
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(getCard('水やり')).toHaveTextContent('2時間');
  });
});
