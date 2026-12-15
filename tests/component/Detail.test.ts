import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { cardNames, DAY, getCard, HOUR, makeItem, NOW, renderApp } from './helpers';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi).getTime();

/** 3 件の記録を持つ床屋: 12/10, 11/10, 10/1（各 10:00） */
const barber = (overrides = {}) =>
  makeItem('a', {
    name: '床屋',
    icon: 'scissors',
    color: 'teal',
    memo: '駅前の店。予約は電話で',
    history: [at(2026, 12, 10, 10), at(2026, 11, 10, 10), at(2026, 10, 1, 10)],
    order: 0,
    ...overrides,
  });

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

async function openDetail(name: string) {
  await fireEvent.click(screen.getByText(name, { selector: '.name' }));
  await flush();
  return screen.getByRole('dialog', { name });
}

/** シートが閉じきるのを待つ（退場アニメーション） */
async function waitClosed() {
  await vi.advanceTimersByTimeAsync(1_000);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
}

describe('F-DETAIL-01 詳細画面の表示', () => {
  it('カードをタップすると開き、アイコン・名前・メモ・経過・長い経過・最終実施日時を表示する', async () => {
    await renderApp([barber({ history: [NOW - 23 * DAY - 5 * HOUR] })]);
    const dialog = await openDetail('床屋');
    expect(dialog.querySelector('[data-icon="scissors"]')).not.toBeNull();
    expect(dialog).toHaveTextContent('駅前の店。予約は電話で');
    expect(within(dialog).getByTestId('elapsed')).toHaveTextContent('23日');
    expect(dialog).toHaveTextContent('23日と5時間');
    expect(dialog).toHaveTextContent('2026/11/22(日) 5:00');
  });

  it('F-ELAPSED-07 長い表記が大きな表示と同じ（例: 23日ちょうど）なら重ねて出さない', async () => {
    await renderApp([barber({ history: [NOW - 23 * DAY] })]);
    const dialog = await openDetail('床屋');
    expect(within(dialog).getByTestId('elapsed')).toHaveTextContent('23日');
    expect(dialog.querySelector('.long')).toBeNull();
  });

  it('未記録なら「未記録」と表示し、統計・履歴は出さない', async () => {
    await renderApp([makeItem('b', { name: '歯医者' })]);
    const dialog = await openDetail('歯医者');
    expect(dialog).toHaveTextContent('未記録');
    expect(within(dialog).queryByRole('region', { name: '統計' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('list', { name: '履歴' })).not.toBeInTheDocument();
  });
});

describe('F-DETAIL-02 統計', () => {
  it('記録 2 件以上で回数・平均・最長・前回を表示する', async () => {
    await renderApp([barber()]);
    const stats = within(await openDetail('床屋')).getByRole('region', { name: '統計' });
    const value = (label: string) =>
      within(stats).getByText(label).closest('div')?.querySelector('dd')?.textContent;
    expect(value('記録回数')).toBe('3回');
    expect(value('平均間隔')).toBe('35日');
    expect(value('最長間隔')).toBe('40日');
    expect(value('前回の間隔')).toBe('30日');
  });

  it('記録 1 件なら統計を表示しない', async () => {
    await renderApp([barber({ history: [NOW - DAY] })]);
    const dialog = await openDetail('床屋');
    expect(within(dialog).queryByRole('region', { name: '統計' })).not.toBeInTheDocument();
  });
});

describe('F-DETAIL-03 履歴', () => {
  it('新しい順に、前回からの間隔付きで表示する', async () => {
    await renderApp([barber()]);
    const list = within(await openDetail('床屋')).getByRole('list', { name: '履歴' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '2026/12/10(木) 10:00 前回から30日',
      '2026/11/10(火) 10:00 前回から40日',
      '2026/10/1(木) 10:00',
    ]);
  });

  it('行をタップして日時を修正すると、保存され新しい順に並び直す', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: /2026\/12\/10/ }));
    const input = within(dialog).getByLabelText('記録の日時');
    expect(input).toHaveValue('2026-12-10T10:00');
    await fireEvent.input(input, { target: { value: '2026-09-01T08:30' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toEqual([
      at(2026, 11, 10, 10),
      at(2026, 10, 1, 10),
      at(2026, 9, 1, 8, 30),
    ]);
  });

  it('未来の日時への修正は拒否してエラーを表示する', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: /2026\/12\/10/ }));
    await fireEvent.input(within(dialog).getByLabelText('記録の日時'), {
      target: { value: '2026-12-16T10:00' },
    });
    await fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));
    await flush();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('未来の日時は記録できません');
    expect((await repo.getItem('a'))?.history[0]).toBe(at(2026, 12, 10, 10));
  });

  it('削除するとトーストで取り消せる', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: /2026\/11\/10/ }));
    await fireEvent.click(within(dialog).getByRole('button', { name: '削除' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('記録を削除しました');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toEqual(barber().history);
  });
});

describe('F-DETAIL-04 閉じる', () => {
  it('閉じるボタンで閉じる', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
    await waitClosed();
  });

  it('背景のタップで閉じる', async () => {
    await renderApp([barber()]);
    await openDetail('床屋');
    const backdrop = document.querySelector('.backdrop');
    expect(backdrop).not.toBeNull();
    await fireEvent.click(backdrop as Element);
    await waitClosed();
  });

  it('Esc キーで閉じる', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitClosed();
  });

  it('開いたときシート内にフォーカスが移り、閉じるとカードに戻る', async () => {
    await renderApp([barber()]);
    const opener = screen.getByText('床屋', { selector: '.name' }).closest('button');
    opener?.focus();
    const dialog = await openDetail('床屋');
    expect(dialog.contains(document.activeElement)).toBe(true);
    await fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitClosed();
    expect(document.activeElement).toBe(opener);
  });
});

describe('F-REC-04 詳細から記録する', () => {
  it('「今やった」で今を記録し、シートを閉じて一覧に戻る', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: '今やった' }));
    await flush();
    expect((await repo.getItem('a'))?.history[0]).toBe(NOW);
    await waitClosed();
    expect(getCard('床屋')).toHaveTextContent('たった今');
    expect(screen.getByRole('status')).toHaveTextContent('床屋を記録しました');
  });

  it.each([
    ['1時間前', NOW - HOUR],
    ['昨日', at(2026, 12, 14, 10)],
    ['一昨日', at(2026, 12, 13, 10)],
    ['1週間前', at(2026, 12, 8, 10)],
  ])('クイック選択「%s」で日時が入り、その日時で記録できる', async (label, expected) => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: label }));
    expect(within(dialog).getByLabelText('記録する日時')).toHaveValue(
      new Date(expected - new Date(expected).getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16),
    );
    await fireEvent.click(within(dialog).getByRole('button', { name: 'この日時で記録' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toContain(expected);
    await waitClosed();
  });

  it('日時を入力して記録できる（過去の日時は新しい順の正しい位置に入る）', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.input(within(dialog).getByLabelText('記録する日時'), {
      target: { value: '2026-11-20T19:00' },
    });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'この日時で記録' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toEqual([
      at(2026, 12, 10, 10),
      at(2026, 11, 20, 19),
      at(2026, 11, 10, 10),
      at(2026, 10, 1, 10),
    ]);
  });
});

describe('F-REC-05 未来日時の拒否', () => {
  it('未来の日時はエラーを表示し、保存せずシートも閉じない', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await fireEvent.input(within(dialog).getByLabelText('記録する日時'), {
      target: { value: '2026-12-15T10:05' },
    });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'この日時で記録' }));
    await flush();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('未来の日時は記録できません');
    expect((await repo.getItem('a'))?.history).toHaveLength(3);
    expect(screen.getByRole('dialog', { name: '床屋' })).toBeInTheDocument();
  });
});

describe('F-SORT-06 上へ / 下へ移動', () => {
  const three = () => [
    makeItem('a', { name: 'A', order: 0, history: [NOW - DAY] }),
    makeItem('b', { name: 'B', order: 1, history: [NOW - 9 * DAY] }),
    makeItem('c', { name: 'C', order: 2, history: [NOW - 3 * DAY] }),
  ];

  it('下へ / 上へ移動で順序が変わり、保存される', async () => {
    const { repo } = await renderApp(three());
    let dialog = await openDetail('A');
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A', 'C']);
    dialog = screen.getByRole('dialog', { name: 'A' });
    await fireEvent.click(within(dialog).getByRole('button', { name: '上へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['A', 'B', 'C']);
    const saved = (await repo.listItems()).sort((x, y) => x.order - y.order);
    expect(saved.map((i) => i.name)).toEqual(['A', 'B', 'C']);
  });

  it('先頭では「上へ移動」、末尾では「下へ移動」が無効', async () => {
    await renderApp(three());
    let dialog = await openDetail('A');
    expect(within(dialog).getByRole('button', { name: '上へ移動' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: '下へ移動' })).toBeEnabled();
    await fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
    await waitClosed();
    dialog = await openDetail('C');
    expect(within(dialog).getByRole('button', { name: '下へ移動' })).toBeDisabled();
  });

  it('F-SORT-04 手動以外の並び順なら、表示中の順序を基準に手動へ切り替えてトーストで知らせる', async () => {
    const { repo } = await renderApp(three(), { sort: 'elapsed-desc' });
    expect(cardNames()).toEqual(['B', 'C', 'A']);
    const dialog = await openDetail('C');
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A', 'C']);
    expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    expect(screen.getByRole('status')).toHaveTextContent('並び順を「手動」に切り替えました');
  });
});
