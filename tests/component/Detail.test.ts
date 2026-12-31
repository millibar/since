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

const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
const X = 300;
const Y = 400;

/** 履歴のカードの文字（日時と間隔） */
function recordTexts(dialog: HTMLElement): string[] {
  return [...dialog.querySelectorAll('[data-testid="record"]')].map(
    (el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  );
}

/** 履歴のカードの日時入力（読み上げ名「2026/12/10(木) 10:00 の日時」） */
const dateInput = (dialog: HTMLElement, label: string) =>
  within(dialog).getByLabelText(`${label} の日時`) as HTMLInputElement;

const deleteButton = (dialog: HTMLElement, label: string) =>
  within(dialog).getByRole('button', { name: `${label} の記録を削除`, hidden: true });

function recordItem(dialog: HTMLElement, label: string): HTMLElement {
  const li = dateInput(dialog, label).closest('li');
  if (!li) throw new Error(`履歴のカードが見つかりません: ${label}`);
  return li;
}

const isOpen = (dialog: HTMLElement, label: string) =>
  recordItem(dialog, label).querySelector('.swipe-row')?.classList.contains('is-open') ?? false;

/** 日時を入れてフォーカスを外す（ピッカーを閉じた） */
async function editDate(input: HTMLInputElement, value: string) {
  input.focus();
  await fireEvent.input(input, { target: { value } });
  await fireEvent.change(input);
  await fireEvent.blur(input);
  await flush();
}

/** カードを dx だけ横に、ゆっくり動かして離す */
async function swipe(el: HTMLElement, dx: number) {
  await fireEvent.pointerDown(el, { ...pointer, clientX: X, clientY: Y });
  for (let i = 1; i <= 5; i++) {
    await vi.advanceTimersByTimeAsync(40);
    await fireEvent.pointerMove(window, { ...pointer, clientX: X + (dx * i) / 5, clientY: Y });
  }
  await vi.advanceTimersByTimeAsync(40);
  await fireEvent.pointerMove(window, { ...pointer, clientX: X + dx, clientY: Y });
  await fireEvent.pointerUp(window, { ...pointer, clientX: X + dx, clientY: Y });
  await vi.advanceTimersByTimeAsync(500);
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

describe('F-DETAIL-03 履歴（カード）', () => {
  it('詳細には記録ボタン（「今やった」・日時を指定して記録）を置かない', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    expect(within(dialog).queryByRole('button', { name: '今やった' })).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: 'この日時で記録' }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('記録する日時')).not.toBeInTheDocument();
  });

  it('記録ごとのカードで新しい順に、前回からの間隔付きで表示する', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const list = within(dialog).getByRole('list', { name: '履歴' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(recordTexts(dialog)).toEqual([
      '2026/12/10(木) 10:00 前回から30日',
      '2026/11/10(火) 10:00 前回から40日',
      '2026/10/1(木) 10:00',
    ]);
  });

  it('1 分以内に続けた記録は「前回から1分未満」（「たった今」にしない）', async () => {
    await renderApp([barber({ history: [NOW - 10_000, NOW - 40_000] })]);
    const dialog = await openDetail('床屋');
    const texts = recordTexts(dialog);
    expect(texts[0]).toMatch(/前回から1分未満$/);
    expect(texts.join(' ')).not.toContain('たった今');
    expect(within(dialog).getByText('前回の間隔').nextElementSibling).toHaveTextContent('1分未満');
  });

  it('保存・キャンセルのボタンはない', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    expect(within(dialog).queryByRole('button', { name: '保存' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'キャンセル' })).not.toBeInTheDocument();
  });
});

describe('F-DETAIL-05 履歴の日時をピッカーで変更（閉じたら反映・取り消し可）', () => {
  it('日時を入れてフォーカスを外すと保存され、並べ直され、トーストで取り消せる', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const input = dateInput(dialog, '2026/12/10(木) 10:00');
    expect(input).toHaveValue('2026-12-10T10:00');
    await editDate(input, '2026-09-01T08:30');
    expect((await repo.getItem('a'))?.history).toEqual([
      at(2026, 11, 10, 10),
      at(2026, 10, 1, 10),
      at(2026, 9, 1, 8, 30),
    ]);
    expect(recordTexts(dialog)[2]).toBe('2026/9/1(火) 8:30');
    expect(screen.getByRole('status')).toHaveTextContent('記録の日時を変更しました');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toEqual(barber().history);
  });

  it('フォーカスを外すまでは保存しない（表示は入力中の日時）', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const input = dateInput(dialog, '2026/12/10(木) 10:00');
    input.focus();
    await fireEvent.input(input, { target: { value: '2026-12-12T07:00' } });
    await flush();
    expect(recordTexts(dialog)[0]).toContain('2026/12/12(土) 7:00');
    expect((await repo.getItem('a'))?.history[0]).toBe(at(2026, 12, 10, 10));
    expect(screen.getByRole('status')).not.toHaveTextContent('記録の日時を変更しました');
  });

  it('入力中にシートを閉じても反映する', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const input = dateInput(dialog, '2026/12/10(木) 10:00');
    input.focus();
    await fireEvent.input(input, { target: { value: '2026-12-12T07:00' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
    await waitClosed();
    expect((await repo.getItem('a'))?.history[0]).toBe(at(2026, 12, 12, 7));
  });

  it('同じ日時のままフォーカスを外しても保存・トーストしない', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const input = dateInput(dialog, '2026/12/10(木) 10:00');
    input.focus();
    await fireEvent.blur(input);
    await flush();
    expect(screen.getByRole('status')).not.toHaveTextContent('記録の日時を変更しました');
  });

  it('カードで記録した最新の記録を昨日に直すと、最終実施日と一覧の経過も変わる', async () => {
    const { repo } = await renderApp([barber()]);
    await fireEvent.click(screen.getByRole('button', { name: '床屋を記録' }));
    await flush();
    const dialog = await openDetail('床屋');
    await editDate(dateInput(dialog, '2026/12/15(火) 10:00'), '2026-12-14T10:00');
    expect((await repo.getItem('a'))?.history.slice(0, 2)).toEqual([
      at(2026, 12, 14, 10),
      at(2026, 12, 10, 10),
    ]);
    expect(within(dialog).getByTestId('elapsed')).toHaveTextContent('1日');
    expect(getCard('床屋')).toHaveTextContent('1日');
  });

  it('F-REC-05 未来の日時は元に戻してトーストで知らせ、保存しない', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const input = dateInput(dialog, '2026/12/10(木) 10:00');
    expect(input).toHaveAttribute('max', '2026-12-15T10:00');
    await editDate(input, '2026-12-16T10:00');
    expect(screen.getByRole('status')).toHaveTextContent('未来の日時は記録できません');
    expect((await repo.getItem('a'))?.history[0]).toBe(at(2026, 12, 10, 10));
    expect(recordTexts(dialog)[0]).toContain('2026/12/10(木) 10:00');
    expect(dateInput(dialog, '2026/12/10(木) 10:00')).toHaveValue('2026-12-10T10:00');
  });

  it.each([
    ['mouse', 1],
    ['touch', 0],
  ])('%s でカードをクリックしたとき showPicker を呼ぶ回数は %i 回', async (pointerType, calls) => {
    const showPicker = vi.fn();
    Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
      configurable: true,
      value: showPicker,
    });
    try {
      await renderApp([barber()]);
      const dialog = await openDetail('床屋');
      const input = dateInput(dialog, '2026/12/10(木) 10:00');
      await fireEvent.pointerDown(input, { ...pointer, pointerType, clientX: X, clientY: Y });
      await fireEvent.pointerUp(window, { ...pointer, pointerType, clientX: X, clientY: Y });
      await fireEvent.click(input);
      expect(showPicker).toHaveBeenCalledTimes(calls);
    } finally {
      Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker');
    }
  });
});

describe('F-DETAIL-06 履歴のカードを左スワイプで削除', () => {
  it('左スワイプで開き、削除するとトーストで取り消せる', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    expect(isOpen(dialog, '2026/11/10(火) 10:00')).toBe(false);
    await swipe(recordItem(dialog, '2026/11/10(火) 10:00'), -120);
    expect(isOpen(dialog, '2026/11/10(火) 10:00')).toBe(true);
    await fireEvent.click(deleteButton(dialog, '2026/11/10(火) 10:00'));
    await flush();
    expect((await repo.getItem('a'))?.history).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent('記録を削除しました');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect((await repo.getItem('a'))?.history).toEqual(barber().history);
  });

  it('同時に開けるのは 1 枚だけ', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await swipe(recordItem(dialog, '2026/12/10(木) 10:00'), -120);
    await swipe(recordItem(dialog, '2026/10/1(木) 10:00'), -120);
    expect(isOpen(dialog, '2026/12/10(木) 10:00')).toBe(false);
    expect(isOpen(dialog, '2026/10/1(木) 10:00')).toBe(true);
  });

  it('シートのスクロールで閉じる', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    await swipe(recordItem(dialog, '2026/12/10(木) 10:00'), -120);
    await fireEvent.scroll(dialog.querySelector('.content') as HTMLElement);
    expect(isOpen(dialog, '2026/12/10(木) 10:00')).toBe(false);
  });

  it('スワイプした指を離したあとの click でピッカーを開かない', async () => {
    const showPicker = vi.fn();
    Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
      configurable: true,
      value: showPicker,
    });
    try {
      await renderApp([barber()]);
      const dialog = await openDetail('床屋');
      const input = dateInput(dialog, '2026/12/10(木) 10:00');
      const mouse = { ...pointer, pointerType: 'mouse' };
      await fireEvent.pointerDown(input, { ...mouse, clientX: X, clientY: Y });
      await vi.advanceTimersByTimeAsync(40);
      await fireEvent.pointerMove(window, { ...mouse, clientX: X - 120, clientY: Y });
      await fireEvent.pointerUp(window, { ...mouse, clientX: X - 120, clientY: Y });
      await fireEvent.click(input);
      expect(showPicker).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker');
    }
  });

  it('削除ボタンはキーボードで選べ、フォーカスが移るとそのカードが開く', async () => {
    await renderApp([barber()]);
    const dialog = await openDetail('床屋');
    const button = deleteButton(dialog, '2026/11/10(火) 10:00');
    expect((button as HTMLElement & { inert: boolean }).inert).toBe(false);
    expect(button).not.toHaveAttribute('tabindex', '-1');
    button.focus();
    await flush();
    expect(isOpen(dialog, '2026/11/10(火) 10:00')).toBe(true);
    dateInput(dialog, '2026/10/1(木) 10:00').focus();
    await flush();
    expect(isOpen(dialog, '2026/11/10(火) 10:00')).toBe(false);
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
