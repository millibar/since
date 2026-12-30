import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { cardNames, DAY, getCard, makeItem, NOW, renderApp } from './helpers';

const items = () => [
  makeItem('a', { name: '床屋', order: 0, history: [NOW - 3 * DAY] }),
  makeItem('b', { name: '歯医者', order: 1, history: [NOW - 30 * DAY, NOW - 60 * DAY] }),
  makeItem('c', { name: '水やり', order: 2, history: [NOW - 1 * DAY] }),
];

const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
const X = 300;
const Y = 100;

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

/** カードを dx だけ横に動かして離す。stepMs ごとに 5 回に分けて動かす（ゆっくり = 払わない） */
async function swipe(name: string, dx: number, stepMs = 40) {
  await fireEvent.pointerDown(getCard(name), { ...pointer, clientX: X, clientY: Y });
  for (let i = 1; i <= 5; i++) {
    await vi.advanceTimersByTimeAsync(stepMs);
    await fireEvent.pointerMove(window, { ...pointer, clientX: X + (dx * i) / 5, clientY: Y });
  }
  await vi.advanceTimersByTimeAsync(stepMs);
  await fireEvent.pointerMove(window, { ...pointer, clientX: X + dx, clientY: Y });
  await fireEvent.pointerUp(window, { ...pointer, clientX: X + dx, clientY: Y });
  await vi.advanceTimersByTimeAsync(500);
}

function deleteButton(name: string): HTMLElement {
  const el = getCard(name).querySelector<HTMLElement>('button.delete');
  if (!el) throw new Error(`削除ボタンが見つかりません: ${name}`);
  return el;
}

/** inert（jsdom では属性に反映されないのでプロパティで見る） */
const isInert = (el: HTMLElement) => (el as HTMLElement & { inert: boolean }).inert;
const isOpen = (name: string) => !isInert(deleteButton(name));

describe('F-SWIPE-01 左スワイプで削除ボタンを出す', () => {
  it('左へ大きくスワイプすると開いたまま止まる', async () => {
    await renderApp(items());
    expect(isOpen('床屋')).toBe(false);
    await swipe('床屋', -120);
    expect(isOpen('床屋')).toBe(true);
    expect(deleteButton('床屋')).toHaveAccessibleName('床屋を削除');
    expect(deleteButton('床屋')).toHaveTextContent('削除');
  });

  it('少しだけ動かして離すと元に戻る', async () => {
    await renderApp(items());
    await swipe('床屋', -25);
    expect(isOpen('床屋')).toBe(false);
  });

  it('素早く左へ払えば、短い距離でも開く', async () => {
    await renderApp(items());
    await swipe('床屋', -35, 2);
    expect(isOpen('床屋')).toBe(true);
  });

  it('開いた状態で右へスワイプすると閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await swipe('床屋', 120);
    expect(isOpen('床屋')).toBe(false);
  });

  it('スワイプした指を離したあとの click で詳細を開かない', async () => {
    await renderApp(items());
    await fireEvent.pointerDown(getCard('床屋'), { ...pointer, clientX: X, clientY: Y });
    await vi.advanceTimersByTimeAsync(40);
    await fireEvent.pointerMove(window, { ...pointer, clientX: X - 120, clientY: Y });
    await vi.advanceTimersByTimeAsync(40);
    await fireEvent.pointerMove(window, { ...pointer, clientX: X - 120, clientY: Y });
    await fireEvent.pointerUp(window, { ...pointer, clientX: X - 120, clientY: Y });
    await fireEvent.click(getCard('床屋').querySelector('.open') as HTMLElement);
    await vi.advanceTimersByTimeAsync(500);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(isOpen('床屋')).toBe(true);
  });
});

describe('F-SWIPE-02 削除ボタンで削除し、取り消せる', () => {
  it('削除すると一覧と保存データから消え、取り消すと同じ位置・同じ履歴で戻る', async () => {
    const { repo } = await renderApp(items());
    await swipe('歯医者', -120);
    await fireEvent.click(deleteButton('歯医者'));
    await flush();
    expect(cardNames()).toEqual(['床屋', '水やり']);
    expect(await repo.getItem('b')).toBeUndefined();
    expect(screen.getByRole('status')).toHaveTextContent('「歯医者」を削除しました');
    await fireEvent.click(screen.getByRole('button', { name: '取り消す' }));
    await flush();
    expect(cardNames()).toEqual(['床屋', '歯医者', '水やり']);
    expect((await repo.getItem('b'))?.history).toEqual(items()[1]?.history);
    expect(isOpen('歯医者')).toBe(false);
  });

  it('確認ダイアログは出さない', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    await renderApp(items());
    await swipe('床屋', -120);
    await fireEvent.click(deleteButton('床屋'));
    await flush();
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('F-SWIPE-03 モードレス: ほかの操作はそのまま行え、削除ボタンは閉じる', () => {
  /** 指で触れてから離す（タップ）。ブラウザと同じく pointerdown → pointerup → click の順 */
  async function tap(el: HTMLElement) {
    await fireEvent.pointerDown(el, { ...pointer, clientX: X, clientY: Y });
    await fireEvent.pointerUp(window, { ...pointer, clientX: X, clientY: Y });
    await fireEvent.click(el);
    await flush();
  }

  it('そのカードの記録ボタン → 記録され、閉じる', async () => {
    const { repo } = await renderApp(items());
    await swipe('床屋', -120);
    await tap(screen.getByRole('button', { name: '床屋を記録' }));
    expect((await repo.getItem('a'))?.history).toHaveLength(2);
    expect(isOpen('床屋')).toBe(false);
  });

  it('ほかのカードの記録ボタン → 記録され、閉じる', async () => {
    const { repo } = await renderApp(items());
    await swipe('床屋', -120);
    await tap(screen.getByRole('button', { name: '水やりを記録' }));
    expect((await repo.getItem('c'))?.history).toHaveLength(2);
    expect(isOpen('床屋')).toBe(false);
  });

  it('カードのタップ → 詳細が開き、閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await tap(getCard('床屋').querySelector('.open') as HTMLElement);
    expect(screen.getByRole('dialog', { name: '床屋' })).toBeInTheDocument();
    expect(isOpen('床屋')).toBe(false);
  });

  it('長押しドラッグ → 並び替えでき、閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await fireEvent.pointerDown(getCard('床屋'), { ...pointer, clientX: X, clientY: 100 });
    await vi.advanceTimersByTimeAsync(400);
    expect(getCard('床屋')).toHaveClass('lifted');
    expect(isOpen('床屋')).toBe(false);
    await fireEvent.pointerUp(window, { ...pointer, clientX: X, clientY: 100 });
    await vi.advanceTimersByTimeAsync(1_000);
  });

  it('一覧のスクロール → 閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await fireEvent.scroll(window);
    expect(isOpen('床屋')).toBe(false);
  });

  it('カードの上から縦にスクロールし始めた（pointercancel）→ 閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await fireEvent.pointerDown(getCard('床屋'), { ...pointer, clientX: X, clientY: Y });
    await fireEvent.pointerMove(window, { ...pointer, clientX: X, clientY: Y - 30 });
    await fireEvent.pointerCancel(window, { ...pointer, clientX: X, clientY: Y - 30 });
    expect(isOpen('床屋')).toBe(false);
  });

  it('ヘッダーの設定ボタン → 設定が開き、閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await tap(screen.getByRole('button', { name: '設定' }));
    expect(screen.getByRole('dialog', { name: '設定' })).toBeInTheDocument();
    expect(isOpen('床屋')).toBe(false);
  });
});

describe('F-SWIPE-04 同時に開けるのは 1 枚だけ', () => {
  it('A を開いた状態で B をスワイプすると A は閉じる', async () => {
    await renderApp(items());
    await swipe('床屋', -120);
    await swipe('水やり', -120);
    expect(isOpen('床屋')).toBe(false);
    expect(isOpen('水やり')).toBe(true);
  });
});

describe('F-SWIPE-05 縦の動きはスワイプにしない', () => {
  it('縦に動かして離しても削除ボタンは出ない', async () => {
    await renderApp(items());
    await fireEvent.pointerDown(getCard('床屋'), { ...pointer, clientX: X, clientY: Y });
    await fireEvent.pointerMove(window, { ...pointer, clientX: X - 10, clientY: Y + 40 });
    await fireEvent.pointerMove(window, { ...pointer, clientX: X - 100, clientY: Y + 60 });
    await fireEvent.pointerUp(window, { ...pointer, clientX: X - 100, clientY: Y + 60 });
    await vi.advanceTimersByTimeAsync(500);
    expect(isOpen('床屋')).toBe(false);
  });
});

describe('F-SWIPE-06 閉じた削除ボタンはフォーカス・読み上げの対象外', () => {
  it('閉じているときは inert、開くと操作できる', async () => {
    await renderApp(items());
    expect(isInert(deleteButton('床屋'))).toBe(true);
    expect(
      within(getCard('床屋')).queryByRole('button', { name: '床屋を削除' }),
    ).not.toBeInTheDocument();
    await swipe('床屋', -120);
    expect(isInert(deleteButton('床屋'))).toBe(false);
    expect(within(getCard('床屋')).getByRole('button', { name: '床屋を削除' })).toBeVisible();
  });
});
