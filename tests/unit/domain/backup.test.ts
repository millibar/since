import { describe, expect, it } from 'vitest';
import {
  backupFileName,
  createBackup,
  parseBackup,
  serializeBackup,
} from '../../../src/domain/backup';
import type { Item, Settings } from '../../../src/domain/types';
import { at, NOW, SEC } from './helpers';

const item = (overrides: Partial<Item> = {}): Item => ({
  id: 'a',
  name: '床屋',
  icon: 'scissors',
  color: 'teal',
  memo: '',
  history: [at(2026, 12, 1), at(2026, 10, 20)],
  order: 0,
  createdAt: at(2026, 1, 1),
  ...overrides,
});
const settings: Settings = { sort: 'elapsed-desc' };

/** 正しいバックアップを作り、一部を書き換えた JSON 文字列を返す */
function tampered(mutate: (data: Record<string, unknown>) => void): string {
  const data = JSON.parse(serializeBackup(createBackup([item()], settings, NOW)));
  mutate(data);
  return JSON.stringify(data);
}
const firstItem = (data: Record<string, unknown>) =>
  (data.items as Record<string, unknown>[])[0] as Record<string, unknown>;

describe('F-DATA-02 バックアップの書き出し形式', () => {
  it('アプリ識別子・形式バージョン・書き出し日時・settings・items を含む', () => {
    const backup = createBackup([item()], settings, NOW);
    expect(backup).toEqual({
      app: 'since',
      version: 1,
      exportedAt: NOW,
      settings,
      items: [item()],
    });
  });
  it('JSON 文字列にして読み戻すと同じデータになる', () => {
    const items = [item(), item({ id: 'b', name: '歯医者', history: [], order: 1 })];
    const result = parseBackup(serializeBackup(createBackup(items, settings, NOW)), NOW);
    expect(result).toEqual({ ok: true, items, settings });
  });
});

describe('F-DATA-03 バックアップの検証', () => {
  describe('拒否するもの', () => {
    it.each<[string, string]>([
      ['JSON でない', 'not json'],
      ['オブジェクトでない', '[]'],
      ['null', 'null'],
      [
        'アプリ識別子が違う',
        tampered((d) => {
          d.app = 'other';
        }),
      ],
      [
        'items が配列でない',
        tampered((d) => {
          d.items = {};
        }),
      ],
      [
        'settings がない',
        tampered((d) => {
          delete d.settings;
        }),
      ],
      [
        '並び順が不正',
        tampered((d) => {
          d.settings = { sort: 'random' };
        }),
      ],
      [
        '項目がオブジェクトでない',
        tampered((d) => {
          d.items = [1];
        }),
      ],
      [
        'id が空',
        tampered((d) => {
          firstItem(d).id = '';
        }),
      ],
      [
        'id の重複',
        tampered((d) => {
          d.items = [firstItem(d), firstItem(d)];
        }),
      ],
      [
        'name が欠落',
        tampered((d) => {
          delete firstItem(d).name;
        }),
      ],
      [
        'name が空',
        tampered((d) => {
          firstItem(d).name = '  ';
        }),
      ],
      [
        'name が 41 文字',
        tampered((d) => {
          firstItem(d).name = 'あ'.repeat(41);
        }),
      ],
      [
        'icon が文字列でない',
        tampered((d) => {
          firstItem(d).icon = 3;
        }),
      ],
      [
        'color が文字列でない',
        tampered((d) => {
          firstItem(d).color = null;
        }),
      ],
      [
        'memo が 201 文字',
        tampered((d) => {
          firstItem(d).memo = 'a'.repeat(201);
        }),
      ],
      [
        'history が配列でない',
        tampered((d) => {
          firstItem(d).history = 'x';
        }),
      ],
      [
        'history に数値でない値',
        tampered((d) => {
          firstItem(d).history = ['x'];
        }),
      ],
      [
        'history に負の値',
        tampered((d) => {
          firstItem(d).history = [-1];
        }),
      ],
      [
        'history に未来の日時',
        tampered((d) => {
          firstItem(d).history = [NOW + 60 * SEC + 1];
        }),
      ],
      [
        'order が数値でない',
        tampered((d) => {
          firstItem(d).order = '0';
        }),
      ],
      [
        'createdAt が数値でない',
        tampered((d) => {
          firstItem(d).createdAt = undefined;
        }),
      ],
    ])('%s', (_, text) => {
      const result = parseBackup(text, NOW);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
    });

    it('未対応のバージョンはその旨を伝える', () => {
      const result = parseBackup(
        tampered((d) => {
          d.version = 2;
        }),
        NOW,
      );
      expect(result).toEqual({ ok: false, error: '未対応のバージョンのファイルです' });
    });

    it('項目のエラーは何件目かを伝える', () => {
      const text = tampered((d) => {
        d.items = [firstItem(d), { ...firstItem(d), id: 'b', name: '' }];
      });
      const result = parseBackup(text, NOW);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('2件目');
    });
  });

  describe('受け付けるもの', () => {
    it('未知の icon / color は受け付ける（表示時にフォールバック）', () => {
      const text = tampered((d) => {
        firstItem(d).icon = 'rocket';
        firstItem(d).color = 'gold';
      });
      const result = parseBackup(text, NOW);
      expect(result.ok && result.items[0]).toMatchObject({ icon: 'rocket', color: 'gold' });
    });
    it('新しい順でない history は並べ直す', () => {
      const h = [at(2026, 1, 1), at(2026, 12, 1), at(2026, 6, 1)];
      const result = parseBackup(
        tampered((d) => {
          firstItem(d).history = h;
        }),
        NOW,
      );
      expect(result.ok && result.items[0]?.history).toEqual([
        at(2026, 12, 1),
        at(2026, 6, 1),
        at(2026, 1, 1),
      ]);
    });
    it('現在 + 60 秒までの記録は受け付ける', () => {
      const result = parseBackup(
        tampered((d) => {
          firstItem(d).history = [NOW + 60 * SEC];
        }),
        NOW,
      );
      expect(result.ok).toBe(true);
    });
    it('名前・メモの前後の空白は除く', () => {
      const result = parseBackup(
        tampered((d) => {
          firstItem(d).name = ' 床屋 ';
          firstItem(d).memo = ' メモ ';
        }),
        NOW,
      );
      expect(result.ok && result.items[0]).toMatchObject({ name: '床屋', memo: 'メモ' });
    });
    it('項目 0 件も受け付ける', () => {
      expect(parseBackup(serializeBackup(createBackup([], settings, NOW)), NOW)).toEqual({
        ok: true,
        items: [],
        settings,
      });
    });
    it('余分なプロパティは取り除く', () => {
      const result = parseBackup(
        tampered((d) => {
          firstItem(d).extra = 1;
        }),
        NOW,
      );
      expect(result.ok && result.items[0]).not.toHaveProperty('extra');
    });
  });
});

describe('F-DATA-02 バックアップのファイル名', () => {
  it('書き出した日付（端末のローカル日付）が入る', () => {
    expect(backupFileName(new Date(2026, 11, 15, 23, 59).getTime())).toBe(
      'since-backup-2026-12-15.json',
    );
    expect(backupFileName(new Date(2027, 0, 3, 0, 0).getTime())).toBe(
      'since-backup-2027-01-03.json',
    );
  });
});
