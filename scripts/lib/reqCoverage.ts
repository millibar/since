/** 要件 ID（例: F-LIST-01, F-ELAPSED-08, P-01, N-06） */
const ID_PATTERN = /(?<![\w-])[FPN](?:-[A-Z]+)?-\d{2}(?![\w-])/g;

const MANUAL_LABEL = 'docs/test-plan.md（手動）';

function unique(ids: Iterable<string>): string[] {
  return [...new Set(ids)];
}

/** 仕様書から要件 ID を出現順・重複なしで取り出す */
export function extractSpecIds(markdown: string): string[] {
  return unique(markdown.match(ID_PATTERN) ?? []);
}

/** テスト計画の対応表から、Lv 列に M（手動）を含む行の ID を取り出す */
export function extractManualIds(markdown: string): string[] {
  const ids: string[] = [];
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) continue;
    const [, idCell = '', lvCell = ''] = line.split('|');
    const id = idCell.match(ID_PATTERN)?.[0];
    const levels = lvCell.split(',').map((s) => s.trim());
    if (id && levels.includes('M')) ids.push(id);
  }
  return unique(ids);
}

export interface Coverage {
  /** 網羅済みの ID → 参照しているファイル */
  covered: Map<string, string[]>;
  /** どこからも参照されていない仕様の ID */
  uncovered: string[];
  /** テストコードが参照しているが仕様書にない ID */
  unknown: { id: string; path: string }[];
}

export function findCoverage(input: {
  specIds: string[];
  testSources: { path: string; content: string }[];
  manualIds: string[];
}): Coverage {
  const spec = new Set(input.specIds);
  const covered = new Map<string, string[]>();
  const unknown: Coverage['unknown'] = [];
  const add = (id: string, where: string) => covered.set(id, [...(covered.get(id) ?? []), where]);

  for (const { path, content } of input.testSources) {
    for (const id of unique(content.match(ID_PATTERN) ?? [])) {
      if (spec.has(id)) add(id, path);
      else unknown.push({ id, path });
    }
  }
  for (const id of input.manualIds) {
    if (spec.has(id)) add(id, MANUAL_LABEL);
  }

  return {
    covered,
    uncovered: input.specIds.filter((id) => !covered.has(id)),
    unknown,
  };
}
