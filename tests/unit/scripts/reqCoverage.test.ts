import { describe, expect, it } from 'vitest';
import {
  extractManualIds,
  extractSpecIds,
  findCoverage,
} from '../../../scripts/lib/reqCoverage.ts';

describe('要件 ID 網羅チェック（docs/test-plan.md 1 章）', () => {
  describe('extractSpecIds', () => {
    it('F-/P-/N- 形式の要件 ID を出現順に重複なく取り出す', () => {
      const md = [
        '| F-LIST-01 | 一覧 |',
        '| F-ELAPSED-08 | 月末 |',
        '- F-ELAPSED-08 を参照',
        '| P-01 | manifest |',
        '| N-06 | 日本語 |',
      ].join('\n');
      expect(extractSpecIds(md)).toEqual(['F-LIST-01', 'F-ELAPSED-08', 'P-01', 'N-06']);
    });

    it('ID に似ているが形式が違うもの（小文字・桁違い・単語の一部）は取り出さない', () => {
      const md = 'f-list-01 F-LIST-1 XF-LIST-01 F-LIST-012 Q1';
      expect(extractSpecIds(md)).toEqual([]);
    });
  });

  describe('extractManualIds', () => {
    it('対応表の Lv 列に M を含む行の ID を返す', () => {
      const md = [
        '| ID | Lv | ケース |',
        '|---|---|---|',
        '| F-ICON-01 | U | 定義 |',
        '| F-ICON-01 | M | 見た目 |',
        '| P-03 | E, M | セーフエリア |',
        '| F-LIST-01 | C | カード |',
        '| N-06 | M | 文言 |',
      ].join('\n');
      expect(extractManualIds(md)).toEqual(['F-ICON-01', 'P-03', 'N-06']);
    });

    it('1 列目に補足が付いた行（例: "F-ELAPSED-08 うるう年"）も ID を取り出す', () => {
      expect(extractManualIds('| F-ELAPSED-08 うるう年 | U, M | … |')).toEqual(['F-ELAPSED-08']);
    });
  });

  describe('findCoverage', () => {
    const specIds = ['F-LIST-01', 'F-LIST-02', 'P-01'];

    it('テストコードに出てくる ID と手動確認の ID を網羅済みとし、残りを未網羅とする', () => {
      const result = findCoverage({
        specIds,
        testSources: [{ path: 'tests/a.test.ts', content: "describe('F-LIST-01 カード', …)" }],
        manualIds: ['P-01'],
      });
      expect(result.uncovered).toEqual(['F-LIST-02']);
      expect(result.covered.get('F-LIST-01')).toEqual(['tests/a.test.ts']);
      expect(result.covered.get('P-01')).toEqual(['docs/test-plan.md（手動）']);
      expect(result.unknown).toEqual([]);
    });

    it('仕様書にない ID をテストコードが参照していたら unknown として報告する（タイプミス検出）', () => {
      const result = findCoverage({
        specIds,
        testSources: [{ path: 'tests/b.test.ts', content: "it('F-LIST-99 …')" }],
        manualIds: [],
      });
      expect(result.unknown).toEqual([{ id: 'F-LIST-99', path: 'tests/b.test.ts' }]);
    });
  });
});
