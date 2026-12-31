import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { COLOR_IDS, COLOR_LABELS, ICON_IDS } from '../../src/domain/catalog';
import { cardNames, DAY, getCard, makeItem, NOW, renderApp } from './helpers';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi).getTime();

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

async function openAdd() {
  await fireEvent.click(screen.getByRole('button', { name: '項目を追加' }));
  await flush();
  return screen.getByRole('dialog', { name: '項目を追加' });
}

async function openEdit(name: string) {
  await fireEvent.click(screen.getByText(name, { selector: '.name' }));
  await flush();
  const detail = screen.getByRole('dialog', { name });
  await fireEvent.click(within(detail).getByRole('button', { name: '編集' }));
  await vi.advanceTimersByTimeAsync(1_000);
  return screen.getByRole('dialog', { name: '項目を編集' });
}

async function type(dialog: HTMLElement, label: string, value: string) {
  await fireEvent.input(within(dialog).getByLabelText(label), { target: { value } });
}

async function closedAll() {
  await vi.advanceTimersByTimeAsync(1_000);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
}

const barber = () =>
  makeItem('a', {
    name: '床屋',
    icon: 'scissors',
    color: 'teal',
    memo: '駅前',
    history: [NOW - 23 * DAY],
    order: 0,
  });

describe('F-EDIT-01 追加', () => {
  it('右下の ＋ ボタンで追加シートが開く', async () => {
    await renderApp([barber()]);
    expect(await openAdd()).toBeInTheDocument();
  });

  it('空状態からも ＋ ボタンで追加できる', async () => {
    await renderApp();
    expect(await openAdd()).toBeInTheDocument();
  });

  it('新しい項目は手動並び順の先頭に入る', async () => {
    await renderApp([barber(), makeItem('b', { name: '歯医者', order: 1 })]);
    const dialog = await openAdd();
    await type(dialog, '名前', '水やり');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    expect(cardNames()).toEqual(['水やり', '床屋', '歯医者']);
  });
});

describe('F-EDIT-02 入力（アイコン・色・名前・メモ）', () => {
  it('入力した内容で保存される', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', ' 電池交換 ');
    await fireEvent.click(within(dialog).getByRole('radio', { name: '電池' }));
    await fireEvent.click(within(dialog).getByRole('radio', { name: '黄色' }));
    await type(dialog, 'メモ', '単3 を 4 本');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    const [item] = await repo.listItems();
    expect(item).toMatchObject({
      name: '電池交換',
      icon: 'battery',
      color: 'yellow',
      memo: '単3 を 4 本',
      history: [NOW],
      createdAt: NOW,
    });
    expect(getCard('電池交換').querySelector('[data-icon="battery"]')).not.toBeNull();
  });

  it('編集では既存の値が入った状態で開く', async () => {
    await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    expect(within(dialog).getByLabelText('名前')).toHaveValue('床屋');
    expect(within(dialog).getByLabelText('メモ')).toHaveValue('駅前');
    expect(within(dialog).getByRole('radio', { name: 'はさみ' })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: '青緑' })).toBeChecked();
  });

  it('メモが 201 文字ならエラー', async () => {
    await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await type(dialog, 'メモ', 'a'.repeat(201));
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await flush();
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'メモは200文字以内で入力してください',
    );
  });
});

describe('F-EDIT-03 最後にやった日時（追加時のみ）', () => {
  const shown = (dialog: HTMLElement) => within(dialog).getByTestId('last-done');
  const radio = (dialog: HTMLElement, name: string) => within(dialog).getByRole('radio', { name });

  it('選択肢は「今」「昨日」だけで、既定は「今」。日時を常に表示する', async () => {
    await renderApp();
    const dialog = await openAdd();
    const radios = within(within(dialog).getByRole('radiogroup', { name: '最後にやったのは' }))
      .getAllByRole('radio')
      .map((r) => r.getAttribute('aria-label') ?? r.closest('label')?.textContent?.trim());
    expect(radios).toEqual(['今', '昨日']);
    expect(radio(dialog, '今')).toBeChecked();
    expect(shown(dialog)).toHaveTextContent('12/15(火) 10:00');
    expect(within(dialog).queryByRole('radio', { name: '未記録' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: '日時指定' })).not.toBeInTheDocument();
  });

  it('「今」の間は時計に合わせて表示が更新され、追加した時刻で記録する', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(shown(dialog)).toHaveTextContent('12/15(火) 10:02');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    expect((await repo.listItems())[0]?.history).toEqual([NOW + 2 * 60_000]);
  });

  it('「昨日」を選ぶと表示が昨日になり、時間がたっても変わらない。その日時で記録する', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await fireEvent.click(radio(dialog, '昨日'));
    expect(shown(dialog)).toHaveTextContent('12/14(月) 10:00');
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(shown(dialog)).toHaveTextContent('12/14(月) 10:00');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    expect((await repo.listItems())[0]?.history).toEqual([at(2026, 12, 14, 10)]);
  });

  it('「昨日」→「今」で現在時刻に戻り、自動更新も再開する', async () => {
    await renderApp();
    const dialog = await openAdd();
    await fireEvent.click(radio(dialog, '昨日'));
    await vi.advanceTimersByTimeAsync(60_000);
    await fireEvent.click(radio(dialog, '今'));
    expect(shown(dialog)).toHaveTextContent('12/15(火) 10:01');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(shown(dialog)).toHaveTextContent('12/15(火) 10:02');
  });

  it('「昨日」で追加すると、一覧の経過が「1日」になる（表示中の現在時刻を更新する）', async () => {
    await renderApp();
    vi.setSystemTime(NOW + 10_000); // 一覧の最終更新から少し時間がたっている
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await fireEvent.click(radio(dialog, '昨日'));
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    expect(getCard('床屋')).toHaveTextContent('1日');
  });

  it('日時を入力するとどちらの選択も外れ、表示が変わり、自動更新も止まる。その日時で記録する', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    const input = within(dialog).getByLabelText('最後にやった日時');
    expect(input).toHaveValue('2026-12-15T10:00');
    await type(dialog, '最後にやった日時', '2026-11-03T08:15');
    expect(radio(dialog, '今')).not.toBeChecked();
    expect(radio(dialog, '昨日')).not.toBeChecked();
    expect(shown(dialog)).toHaveTextContent('11/3(火) 8:15');
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(shown(dialog)).toHaveTextContent('11/3(火) 8:15');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await closedAll();
    expect((await repo.listItems())[0]?.history).toEqual([at(2026, 11, 3, 8, 15)]);
  });

  it('入力欄を空にされても（クリアボタン）直前の日時のまま', async () => {
    await renderApp();
    const dialog = await openAdd();
    await type(dialog, '最後にやった日時', '2026-11-03T08:15');
    await type(dialog, '最後にやった日時', '');
    expect(shown(dialog)).toHaveTextContent('11/3(火) 8:15');
    expect(within(dialog).getByLabelText('最後にやった日時')).toHaveValue('2026-11-03T08:15');
  });

  it.each([
    ['mouse', 1],
    ['touch', 0],
  ])(
    '%s で日時をクリックしたとき、showPicker を呼ぶ回数は %i 回（タッチは端末標準に任せる）',
    async (pointerType, calls) => {
      const showPicker = vi.fn();
      Object.defineProperty(HTMLInputElement.prototype, 'showPicker', {
        configurable: true,
        value: showPicker,
      });
      try {
        await renderApp();
        const dialog = await openAdd();
        const input = within(dialog).getByLabelText('最後にやった日時');
        await fireEvent.pointerDown(input, { pointerType, isPrimary: true, button: 0 });
        await fireEvent.click(input);
        expect(showPicker).toHaveBeenCalledTimes(calls);
      } finally {
        Reflect.deleteProperty(HTMLInputElement.prototype, 'showPicker');
      }
    },
  );

  it('showPicker がないブラウザでもクリックでエラーにならない', async () => {
    await renderApp();
    const dialog = await openAdd();
    const input = within(dialog).getByLabelText('最後にやった日時');
    await fireEvent.pointerDown(input, { pointerType: 'mouse', isPrimary: true, button: 0 });
    await fireEvent.click(input);
    expect(input).toBeInTheDocument();
  });

  it('F-REC-05 未来の日時を入力して追加するとエラーを表示し、追加しない', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await type(dialog, '最後にやった日時', '2026-12-16T09:00');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await flush();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('未来の日時は記録できません');
    expect(await repo.listItems()).toEqual([]);
    await fireEvent.click(radio(dialog, '今'));
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('編集画面には出ない', async () => {
    await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    expect(within(dialog).queryByRole('radio', { name: '昨日' })).not.toBeInTheDocument();
    expect(within(dialog).queryByTestId('last-done')).not.toBeInTheDocument();
  });
});

describe('F-SORT-06 上へ / 下へ移動（編集画面）', () => {
  const three = () => [
    makeItem('a', { name: 'A', order: 0, history: [NOW - DAY] }),
    makeItem('b', { name: 'B', order: 1, history: [NOW - 9 * DAY] }),
    makeItem('c', { name: 'C', order: 2, history: [NOW - 3 * DAY] }),
  ];

  it('下へ / 上へ移動で順序が変わり、すぐ保存される', async () => {
    const { repo } = await renderApp(three());
    const dialog = await openEdit('A');
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A', 'C']);
    await fireEvent.click(within(dialog).getByRole('button', { name: '上へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['A', 'B', 'C']);
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    const saved = (await repo.listItems()).sort((x, y) => x.order - y.order);
    expect(saved.map((i) => i.name)).toEqual(['B', 'A', 'C']);
  });

  it('先頭では「上へ移動」、末尾では「下へ移動」が無効', async () => {
    await renderApp(three());
    const first = await openEdit('A');
    expect(within(first).getByRole('button', { name: '上へ移動' })).toBeDisabled();
    expect(within(first).getByRole('button', { name: '下へ移動' })).toBeEnabled();
    await fireEvent.keyDown(first, { key: 'Escape' });
    await vi.advanceTimersByTimeAsync(1_000);
    await fireEvent.keyDown(screen.getByRole('dialog', { name: 'A' }), { key: 'Escape' });
    await closedAll();
    const last = await openEdit('C');
    expect(within(last).getByRole('button', { name: '上へ移動' })).toBeEnabled();
    expect(within(last).getByRole('button', { name: '下へ移動' })).toBeDisabled();
  });

  it('追加画面・詳細画面には出さない', async () => {
    await renderApp(three());
    const add = await openAdd();
    expect(within(add).queryByRole('button', { name: '上へ移動' })).not.toBeInTheDocument();
    await fireEvent.keyDown(add, { key: 'Escape' });
    await closedAll();
    await fireEvent.click(screen.getByText('A', { selector: '.name' }));
    await flush();
    const detail = screen.getByRole('dialog', { name: 'A' });
    expect(within(detail).queryByRole('button', { name: '上へ移動' })).not.toBeInTheDocument();
  });

  it('F-SORT-04 手動以外の並び順なら、表示中の順序を基準に手動へ切り替えてトーストで知らせる', async () => {
    const { repo } = await renderApp(three(), { sort: 'elapsed-desc' });
    expect(cardNames()).toEqual(['B', 'C', 'A']);
    const dialog = await openEdit('C');
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A', 'C']);
    expect(await repo.getSettings()).toEqual({ sort: 'manual' });
    expect(screen.getByRole('status')).toHaveTextContent('並び順を「手動」に切り替えました');
  });
});

describe('F-EDIT-04 F-LIST-05 プリセット', () => {
  it('空状態のプリセットをタップすると、名前・アイコン・色が入った追加シートが開く', async () => {
    await renderApp();
    await fireEvent.click(screen.getByRole('button', { name: '電池交換' }));
    await flush();
    const dialog = screen.getByRole('dialog', { name: '項目を追加' });
    expect(within(dialog).getByLabelText('名前')).toHaveValue('電池交換');
    expect(within(dialog).getByRole('radio', { name: '電池' })).toBeChecked();
    expect(within(dialog).getByRole('radio', { name: '黄色' })).toBeChecked();
  });

  it('追加シートにはプリセットの選択欄を出さない（空状態のプリセットのみ）', async () => {
    await renderApp([barber()]);
    const dialog = await openAdd();
    expect(within(dialog).queryByText('プリセットから選ぶ')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '歯医者' })).not.toBeInTheDocument();
  });
});

describe('F-EDIT-05 名前・メモの検証', () => {
  it('追加時: 名前が空なら追加できずエラーを表示する', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '   ');
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await flush();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('名前を入力してください');
    expect(await repo.listItems()).toEqual([]);
    expect(screen.getByRole('dialog', { name: '項目を追加' })).toBeInTheDocument();
  });

  it('追加時: 名前の入力欄は aria-invalid になり、直すとエラーが消える', async () => {
    await renderApp();
    const dialog = await openAdd();
    await fireEvent.click(within(dialog).getByRole('button', { name: '追加する' }));
    await flush();
    expect(within(dialog).getByLabelText('名前')).toHaveAttribute('aria-invalid', 'true');
    await type(dialog, '名前', '床屋');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('F-EDIT-05 編集時の検証（閉じたら満たさない欄だけ元に戻す）', () => {
  it('名前欄から離れると、空のエラーを表示する', async () => {
    await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    const input = within(dialog).getByLabelText('名前');
    await type(dialog, '名前', ' ');
    await fireEvent.blur(input);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('名前を入力してください');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await type(dialog, '名前', '床屋');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('名前を空のまま閉じると、名前だけ元に戻して他の変更は反映し、トーストで知らせる', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', '');
    await fireEvent.click(within(dialog).getByRole('radio', { name: 'ピンク' }));
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    expect(await repo.getItem('a')).toMatchObject({ name: '床屋', color: 'pink' });
    expect(screen.getByRole('status')).toHaveTextContent(
      '「床屋」を変更しました（名前は空のため元に戻しました）',
    );
    expect(screen.getByRole('button', { name: '取り消す' })).toBeInTheDocument();
  });

  it('名前を空にしただけなら、トーストで知らせるだけで取り消しはない', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', '   ');
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    expect((await repo.getItem('a'))?.name).toBe('床屋');
    expect(screen.getByRole('status')).toHaveTextContent('名前は空のため元に戻しました');
    expect(screen.queryByRole('button', { name: '取り消す' })).not.toBeInTheDocument();
  });

  it('メモが 201 文字のまま閉じると、メモだけ元に戻す', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', 'ヘアカット');
    await type(dialog, 'メモ', 'a'.repeat(201));
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    expect(await repo.getItem('a')).toMatchObject({ name: 'ヘアカット', memo: '駅前' });
    expect(screen.getByRole('status')).toHaveTextContent('メモは200文字を超えるため元に戻しました');
  });
});

describe('F-EDIT-07 閉じたら反映（保存ボタンなし）・取り消し', () => {
  it('編集には保存ボタンがなく、右上は「完了」。追加は閉じるボタンと「追加する」', async () => {
    await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    expect(within(dialog).queryByRole('button', { name: '保存' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: '閉じる' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '完了' })).toBeInTheDocument();
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await vi.advanceTimersByTimeAsync(1_000);
    await fireEvent.click(
      within(screen.getByRole('dialog', { name: '床屋' })).getByRole('button', { name: '閉じる' }),
    );
    await closedAll();
    const add = await openAdd();
    expect(within(add).getByRole('button', { name: '閉じる' })).toBeInTheDocument();
    expect(within(add).getByRole('button', { name: '追加する' })).toBeInTheDocument();
    expect(within(add).queryByRole('button', { name: '完了' })).not.toBeInTheDocument();
  });

  it('「完了」で閉じると反映して詳細に戻り、取り消し付きトーストを出す', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', ' ヘアカット ');
    await fireEvent.click(within(dialog).getByRole('radio', { name: 'ピンク' }));
    await fireEvent.click(within(dialog).getByRole('radio', { name: '電池' }));
    await type(dialog, 'メモ', '予約制');
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await vi.advanceTimersByTimeAsync(1_000);

    expect(await repo.getItem('a')).toMatchObject({
      name: 'ヘアカット',
      color: 'pink',
      icon: 'battery',
      memo: '予約制',
      history: [NOW - 23 * DAY],
      order: 0,
    });
    expect(screen.getByRole('dialog', { name: 'ヘアカット' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('「ヘアカット」を変更しました');
  });

  it('取り消すと開く前の値に戻る（保存も戻る）', async () => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', 'ヘアカット');
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect(await repo.getItem('a')).toEqual(barber());
    expect(getCard('床屋')).toBeInTheDocument();
  });

  it.each([
    [
      '背景のタップ',
      async () => {
        await fireEvent.click(document.querySelector('.backdrop') as Element);
      },
    ],
    [
      'Esc キー',
      async (dialog: HTMLElement) => {
        await fireEvent.keyDown(dialog, { key: 'Escape' });
      },
    ],
    [
      '名前欄の確定キー',
      async (dialog: HTMLElement) => {
        const form = within(dialog).getByLabelText('名前').closest('form') as HTMLFormElement;
        await fireEvent.submit(form);
      },
    ],
  ])('%s で閉じても反映する', async (_label, close) => {
    const { repo } = await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', 'ヘアカット');
    await close(dialog);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await repo.getItem('a'))?.name).toBe('ヘアカット');
    expect(screen.queryByRole('dialog', { name: '項目を編集' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'ヘアカット' })).toBeInTheDocument();
  });

  it('変更がなければトーストを出さない', async () => {
    await renderApp([barber()]);
    const dialog = await openEdit('床屋');
    await type(dialog, '名前', ' 床屋 ');
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    expect(screen.getByRole('status')).not.toHaveTextContent('変更しました');
    expect(screen.queryByRole('button', { name: '取り消す' })).not.toBeInTheDocument();
  });

  it('F-SORT-06 並び替えてから取り消しても、並び順は戻らない', async () => {
    const { repo } = await renderApp([
      makeItem('x', { name: 'A', order: 0 }),
      makeItem('y', { name: 'B', order: 1 }),
    ]);
    const dialog = await openEdit('A');
    await fireEvent.click(within(dialog).getByRole('button', { name: '下へ移動' }));
    await flush();
    await type(dialog, '名前', 'A2');
    await fireEvent.click(within(dialog).getByRole('button', { name: '完了' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A2']);
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect(cardNames()).toEqual(['B', 'A']);
    expect((await repo.getItem('x'))?.name).toBe('A');
  });

  it('追加画面を閉じるボタンで閉じても追加しない', async () => {
    const { repo } = await renderApp();
    const dialog = await openAdd();
    await type(dialog, '名前', '床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
    await closedAll();
    expect(await repo.listItems()).toEqual([]);
  });
});

describe('F-EDIT-06 削除', () => {
  it('編集画面から削除するとシートが閉じ、トーストで取り消すと同じ位置・同じ履歴で戻る', async () => {
    const { repo } = await renderApp([
      makeItem('x', { name: '水やり', order: -1 }),
      barber(),
      makeItem('b', { name: '歯医者', order: 1 }),
    ]);
    const dialog = await openEdit('床屋');
    await fireEvent.click(within(dialog).getByRole('button', { name: 'この項目を削除' }));
    await closedAll();
    expect(cardNames()).toEqual(['水やり', '歯医者']);
    expect(await repo.getItem('a')).toBeUndefined();
    expect(screen.getByRole('status')).toHaveTextContent('「床屋」を削除しました');

    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect(cardNames()).toEqual(['水やり', '床屋', '歯医者']);
    expect(await repo.getItem('a')).toEqual(barber());
  });
});

describe('F-ICON-05 アイコン・色の選択', () => {
  it('アイコンはグリッド（40 種）、色はスウォッチ（10 色）のラジオで選ぶ', async () => {
    await renderApp();
    const dialog = await openAdd();
    const icons = within(dialog).getByRole('radiogroup', { name: 'アイコン' });
    const colors = within(dialog).getByRole('radiogroup', { name: '色' });
    expect(within(icons).getAllByRole('radio')).toHaveLength(ICON_IDS.length);
    expect(
      within(colors)
        .getAllByRole('radio')
        .map((r) => r.getAttribute('aria-label')),
    ).toEqual(COLOR_IDS.map((c) => COLOR_LABELS[c]));
  });

  it('選んだ色でアイコングリッド全体をプレビューする', async () => {
    await renderApp();
    const dialog = await openAdd();
    const icons = within(dialog).getByRole('radiogroup', { name: 'アイコン' });
    await fireEvent.click(within(dialog).getByRole('radio', { name: '紫' }));
    expect(icons).toHaveAttribute('data-color', 'purple');
  });
});
