import type { Repository } from '../data/repository';
import { backupFileName, createBackup, serializeBackup } from '../domain/backup';
import { addRecord, removeRecord, replaceRecord } from '../domain/history';
import { validateRecordTime } from '../domain/recordTime';
import { moveBy } from '../domain/reorder';
import { sortItems } from '../domain/sort';
import {
  DEFAULT_SETTINGS,
  type Item,
  type Result,
  type Settings,
  type SortKey,
} from '../domain/types';
import { haptic } from '../ui/haptics';

/** 追加時に入力する内容 */
export type ItemDraft = Pick<Item, 'name' | 'icon' | 'color' | 'memo' | 'history'>;

/** F-REC-03: 取り消しトーストの表示時間 */
export const TOAST_MS = 5000;

export interface Toast {
  id: number;
  message: string;
  /** 取り消し操作（ないトーストもある） */
  undo?: () => Promise<void>;
  /** ボタンの文言（既定は「取り消す」） */
  actionLabel?: string;
}

/**
 * アプリ全体の状態と操作。保存は Repository 越しに行う。
 * items は丸ごと置き換えて更新する（$state.raw: 深いプロキシを作らず、そのまま保存できる）
 */
export function createAppState(repo: Repository, clock: () => number = () => Date.now()) {
  let items = $state.raw<Item[]>([]);
  let settings = $state.raw<Settings>({ ...DEFAULT_SETTINGS });
  let now = $state(clock());
  let loaded = $state(false);
  let toast = $state.raw<Toast | null>(null);
  const sorted = $derived(sortItems(items, settings.sort));

  let toastSeq = 0;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  function showToast(message: string, undo?: () => Promise<void>) {
    clearTimeout(toastTimer);
    toast = { id: ++toastSeq, message, undo };
    toastTimer = setTimeout(() => {
      toast = null;
    }, TOAST_MS);
  }

  function dismissToast() {
    clearTimeout(toastTimer);
    toast = null;
  }

  function replaceItem(item: Item) {
    items = items.map((i) => (i.id === item.id ? item : i));
  }

  /**
   * 項目を更新して保存する。保存に失敗したら元に戻してエラーを知らせる。
   * message があれば、取り消し付きトーストを出す。
   */
  async function saveItem(before: Item, after: Item, message?: string): Promise<boolean> {
    replaceItem(after);
    try {
      await repo.putItem(after);
    } catch {
      replaceItem(before);
      showToast('保存できませんでした');
      return false;
    }
    if (message) {
      showToast(message, async () => {
        replaceItem(before);
        await repo.putItem(before);
      });
    }
    return true;
  }

  const find = (id: string) => items.find((i) => i.id === id);

  /** F-REC-01/05: 指定の日時で記録する（未来は拒否） */
  async function recordAt(id: string, t: number): Promise<Result<number>> {
    now = clock();
    const checked = validateRecordTime(t, now);
    const before = find(id);
    if (!checked.ok || !before)
      return checked.ok ? { ok: false, error: '項目がありません' } : checked;
    const after: Item = { ...before, history: addRecord(before.history, t) };
    if (!(await saveItem(before, after, `${before.name}を記録しました`))) {
      return { ok: false, error: '保存できませんでした' };
    }
    haptic();
    return checked;
  }

  return {
    get items() {
      return items;
    },
    /** 設定の並び順で並べた項目 */
    get sorted() {
      return sorted;
    },
    get settings() {
      return settings;
    },
    get now() {
      return now;
    },
    get loaded() {
      return loaded;
    },
    get toast() {
      return toast;
    },

    async load() {
      const [list, s] = await Promise.all([repo.listItems(), repo.getSettings()]);
      items = list;
      settings = s;
      now = clock();
      loaded = true;
    },

    /** F-LIST-06: 現在時刻を更新する */
    tick() {
      now = clock();
    },

    /** F-REC-01〜03: 今を記録し、取り消しトーストを出す */
    async record(id: string): Promise<Result<number>> {
      return recordAt(id, clock());
    },

    /** F-DETAIL-05: index 番目の記録の日時を変更する（未来は拒否、取り消し可） */
    async editRecord(id: string, index: number, t: number): Promise<Result<number>> {
      now = clock();
      const checked = validateRecordTime(t, now);
      const before = find(id);
      if (!checked.ok) {
        showToast(checked.error); // F-REC-05 / F-DETAIL-05: 未来の日時はトーストで知らせる
        return checked;
      }
      if (!before) return { ok: false, error: '項目がありません' };
      const after: Item = { ...before, history: replaceRecord(before.history, index, t) };
      if (!(await saveItem(before, after, '記録の日時を変更しました'))) {
        return { ok: false, error: '保存できませんでした' };
      }
      return checked;
    },

    /** F-DETAIL-06: index 番目の記録を削除する（取り消し可） */
    async deleteRecord(id: string, index: number) {
      const before = find(id);
      if (!before) return;
      const after: Item = { ...before, history: removeRecord(before.history, index) };
      await saveItem(before, after, '記録を削除しました');
    },

    /**
     * F-SORT-06: 表示中の並びで delta だけ動かす。
     * F-SORT-04: 手動以外の並び順なら、表示中の順序を基準に手動へ切り替える
     */
    async move(id: string, delta: number) {
      const next = moveBy(sorted, id, delta);
      const switchToManual = settings.sort !== 'manual';
      items = next;
      if (switchToManual) settings = { sort: 'manual' };
      try {
        await repo.putItems(next);
        if (switchToManual) await repo.saveSettings(settings);
      } catch {
        showToast('保存できませんでした');
        return;
      }
      if (switchToManual) showToast('並び順を「手動」に切り替えました');
    },

    async undo() {
      const run = toast?.undo;
      dismissToast();
      await run?.();
    },

    dismissToast,

    /** P-05: 新しいバージョンがあることを知らせる（自動では消さない） */
    notifyUpdate(apply: () => Promise<void>) {
      clearTimeout(toastTimer);
      toast = {
        id: ++toastSeq,
        message: '新しいバージョンがあります',
        undo: apply,
        actionLabel: '更新',
      };
    },

    /** 取り消しなしのお知らせ */
    notify(message: string) {
      showToast(message);
    },

    /** F-LIST-02: 並び順を変えて保存する */
    async setSort(sort: SortKey) {
      const before = settings;
      settings = { ...settings, sort };
      try {
        await repo.saveSettings(settings);
      } catch {
        settings = before;
        showToast('保存できませんでした');
      }
    },

    /** F-DATA-02: バックアップの中身とファイル名 */
    backup(): { text: string; fileName: string } {
      const t = clock();
      return {
        text: serializeBackup(createBackup(items, settings, t)),
        fileName: backupFileName(t),
      };
    },

    /** F-DATA-03: 検証済みのデータで全件を置き換える。失敗したら何も変えない */
    async restore(next: Item[], nextSettings: Settings): Promise<boolean> {
      try {
        await repo.replaceAll(next, nextSettings);
      } catch {
        return false;
      }
      items = next;
      settings = nextSettings;
      now = clock();
      showToast(`${next.length}件の項目を復元しました`);
      return true;
    },

    /** F-EDIT-01/02: 項目を追加する（手動並び順の先頭） */
    async addItem(draft: ItemDraft) {
      now = clock();
      const minOrder = Math.min(0, ...items.map((i) => i.order));
      const item: Item = {
        ...draft,
        history: [...draft.history],
        id: crypto.randomUUID(),
        order: items.length === 0 ? 0 : minOrder - 1,
        createdAt: clock(),
      };
      items = [...items, item];
      try {
        await repo.putItem(item);
      } catch {
        items = items.filter((i) => i.id !== item.id);
        showToast('保存できませんでした');
      }
    },

    /**
     * F-EDIT-02/07: 名前・アイコン・色・メモを更新する（取り消し可）。
     * 変更がなければ保存もトーストもしない。note（F-EDIT-05: 元に戻した欄の知らせ）はトーストに添える
     */
    async updateItem(id: string, patch: Pick<Item, 'name' | 'icon' | 'color' | 'memo'>, note = '') {
      const before = find(id);
      if (!before) return;
      const after = { ...before, ...patch };
      const keys = ['name', 'icon', 'color', 'memo'] as const;
      if (keys.every((k) => before[k] === after[k])) {
        if (note) showToast(note);
        return;
      }
      const message = `「${after.name}」を変更しました${note ? `（${note}）` : ''}`;
      await saveItem(before, after, message);
    },

    /** F-EDIT-06: 項目を削除する（取り消し可） */
    async deleteItem(id: string) {
      const before = find(id);
      if (!before) return;
      items = items.filter((i) => i.id !== id);
      try {
        await repo.deleteItem(id);
      } catch {
        items = [...items, before];
        showToast('削除できませんでした');
        return;
      }
      showToast(`「${before.name}」を削除しました`, async () => {
        items = [...items, before];
        await repo.putItem(before);
      });
    },
  };
}

export type AppState = ReturnType<typeof createAppState>;
