import type { Repository } from '../data/repository';
import type { Preset } from '../domain/presets';
import { sortItems } from '../domain/sort';
import { DEFAULT_SETTINGS, type Item, type Settings } from '../domain/types';
import { haptic } from '../ui/haptics';

/** F-REC-03: 取り消しトーストの表示時間 */
export const TOAST_MS = 5000;

export interface Toast {
  id: number;
  message: string;
  /** 取り消し操作（ないトーストもある） */
  undo?: () => Promise<void>;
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
    async record(id: string) {
      const before = items.find((i) => i.id === id);
      if (!before) return;
      const t = clock();
      now = t;
      const after: Item = { ...before, history: [t, ...before.history] };
      replaceItem(after);
      try {
        await repo.putItem(after);
      } catch {
        replaceItem(before);
        showToast('保存できませんでした');
        return;
      }
      haptic();
      showToast(`${before.name}を記録しました`, async () => {
        replaceItem(before);
        await repo.putItem(before);
      });
    },

    async undo() {
      const run = toast?.undo;
      dismissToast();
      await run?.();
    },

    dismissToast,

    /**
     * F-LIST-05: プリセットから追加する。
     * M4 では未記録の項目として直接追加する暫定動作。M6 で追加シートを開く動作に置き換える。
     */
    async addFromPreset(preset: Preset) {
      const minOrder = Math.min(0, ...items.map((i) => i.order));
      const item: Item = {
        id: crypto.randomUUID(),
        name: preset.name,
        icon: preset.icon,
        color: preset.color,
        memo: '',
        history: [],
        order: minOrder - 1,
        createdAt: clock(),
      };
      items = [...items, item];
      await repo.putItem(item);
    },
  };
}

export type AppState = ReturnType<typeof createAppState>;
