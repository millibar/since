import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { DAY, getCard, HOUR, makeItem, NOW, renderApp } from './helpers';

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
  it('詳細には記録ボタン（「今やった」・日時を指定して記録）を置かない', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    expect(within(dialog).queryByRole('button', { name: '今やった' })).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: 'この日時で記録' }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('記録する日時')).not.toBeInTheDocument();
  });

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

  it('カードで記録した最新の記録を昨日に直すと、最終実施日と一覧の経過も変わる', async () => {
    const { repo } = await renderApp([barber()]);
    await fireEvent.click(screen.getByRole('button', { name: '床屋を記録' }));
    await flush();
    const dialog = await openDetail('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: /2026\/12\/15/ }));
    await fireEvent.input(within(dialog).getByLabelText('記録の日時'), {
      target: { value: '2026-12-14T10:00' },
    });
    await fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));
    await flush();
    expect((await repo.getItem('a'))?.history.slice(0, 2)).toEqual([
      at(2026, 12, 14, 10),
      at(2026, 12, 10, 10),
    ]);
    expect(within(dialog).getByTestId('elapsed')).toHaveTextContent('1日');
    expect(getCard('床屋')).toHaveTextContent('1日');
  });

  it('F-REC-05 未来の日時への修正は拒否してエラーを表示する', async () => {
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
