import type { Item, Settings } from '../domain/types';

/**
 * 永続化の窓口。UI・ストアはこのインターフェース越しに読み書きする。
 * 実装: IndexedDB（本番）/ インメモリ（テスト）
 *
 * - 読み出した値・渡した値はコピーとして扱われ、後から書き換えても保存データに影響しない
 * - listItems の並び順は不定（並び替えは domain/sort で行う）
 */
export interface Repository {
  listItems(): Promise<Item[]>;
  getItem(id: string): Promise<Item | undefined>;
  /** 追加または上書き */
  putItem(item: Item): Promise<void>;
  /** まとめて追加または上書き（1 トランザクション） */
  putItems(items: readonly Item[]): Promise<void>;
  deleteItem(id: string): Promise<void>;
  /** 未保存・不正な値なら既定値 */
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
  /** 全項目と設定を置き換える（復元用）。失敗したら何も変更しない */
  replaceAll(items: readonly Item[], settings: Settings): Promise<void>;
}

/** 書き込み系メソッド名（永続ストレージ要求などのラップに使う） */
export const WRITE_METHODS = [
  'putItem',
  'putItems',
  'deleteItem',
  'saveSettings',
  'replaceAll',
] as const satisfies readonly (keyof Repository)[];
