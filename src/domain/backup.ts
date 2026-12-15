import { FUTURE_TOLERANCE } from './recordTime';
import { type Item, type Settings, SORT_KEYS, type SortKey } from './types';
import { validateMemo, validateName } from './validate';

export const BACKUP_APP = 'since';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  settings: Settings;
  items: Item[];
}

export type ParseResult =
  { ok: true; items: Item[]; settings: Settings } | { ok: false; error: string };

/** F-DATA-02: バックアップの内容を作る */
export function createBackup(items: readonly Item[], settings: Settings, now: number): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now,
    settings: { ...settings },
    items: items.map((i) => ({ ...i, history: [...i.history] })),
  };
}

/** F-DATA-02: バックアップのファイル名（端末のローカル日付） */
export function backupFileName(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `since-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

class BackupError extends Error {}

type Rec = Record<string, unknown>;

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function parseItem(raw: unknown, now: number): Item {
  if (!isRecord(raw)) throw new BackupError('データの形式が正しくありません');
  const { id, name, icon, color, memo, history, order, createdAt } = raw;

  if (typeof id !== 'string' || id === '') throw new BackupError('ID が正しくありません');
  if (typeof name !== 'string') throw new BackupError('名前が正しくありません');
  const nameResult = validateName(name);
  if (!nameResult.ok) throw new BackupError(nameResult.error);
  if (typeof icon !== 'string') throw new BackupError('アイコンが正しくありません');
  if (typeof color !== 'string') throw new BackupError('色が正しくありません');
  if (typeof memo !== 'string') throw new BackupError('メモが正しくありません');
  const memoResult = validateMemo(memo);
  if (!memoResult.ok) throw new BackupError(memoResult.error);
  if (!Array.isArray(history) || !history.every((t) => isNumber(t) && t >= 0)) {
    throw new BackupError('記録日時が正しくありません');
  }
  if (history.some((t) => t > now + FUTURE_TOLERANCE)) {
    throw new BackupError('未来の記録日時が含まれています');
  }
  if (!isNumber(order)) throw new BackupError('並び順が正しくありません');
  if (!isNumber(createdAt)) throw new BackupError('作成日時が正しくありません');

  return {
    id,
    name: nameResult.value,
    icon,
    color,
    memo: memoResult.value,
    history: [...history].sort((a, b) => b - a),
    order,
    createdAt,
  };
}

function parse(text: string, now: number): { items: Item[]; settings: Settings } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('JSON ファイルとして読み込めません');
  }
  if (!isRecord(data) || data.app !== BACKUP_APP) {
    throw new BackupError('Since のバックアップファイルではありません');
  }
  if (data.version !== BACKUP_VERSION) throw new BackupError('未対応のバージョンのファイルです');

  const { settings, items } = data;
  if (!isRecord(settings) || !SORT_KEYS.includes(settings.sort as SortKey)) {
    throw new BackupError('設定の形式が正しくありません');
  }
  if (!Array.isArray(items)) throw new BackupError('項目の形式が正しくありません');

  const ids = new Set<string>();
  const parsed = items.map((raw, i) => {
    try {
      const item = parseItem(raw, now);
      if (ids.has(item.id)) throw new BackupError('ID が重複しています');
      ids.add(item.id);
      return item;
    } catch (e) {
      if (e instanceof BackupError) throw new BackupError(`${i + 1}件目の項目: ${e.message}`);
      throw e;
    }
  });

  return { items: parsed, settings: { sort: settings.sort as SortKey } };
}

/** F-DATA-03: バックアップを検証して読み込む。不正なら理由を返す */
export function parseBackup(text: string, now: number): ParseResult {
  try {
    return { ok: true, ...parse(text, now) };
  } catch (e) {
    if (e instanceof BackupError) return { ok: false, error: e.message };
    throw e;
  }
}
