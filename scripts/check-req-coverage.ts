/**
 * 要件 ID の網羅チェック（docs/test-plan.md 1 章）
 *
 * - テストコードが仕様書にない ID を参照していたら失敗する（常に）
 * - どのテストにも手動確認にも出てこない ID は一覧を表示する
 *   `--strict` のときは失敗する（M9 から npm run check で有効）
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractManualIds, extractSpecIds, findCoverage } from './lib/reqCoverage.ts';

const strict = process.argv.includes('--strict');

function listTestFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(test|spec)\.ts$/.test(f))
    .map((f) => join(dir, f));
}

const specIds = extractSpecIds(readFileSync('docs/spec.md', 'utf8'));
const manualIds = extractManualIds(readFileSync('docs/test-plan.md', 'utf8'));
const testSources = listTestFiles('tests')
  .filter((path) => !path.startsWith(join('tests', 'unit', 'scripts')))
  .map((path) => ({ path, content: readFileSync(path, 'utf8') }));

const { covered, uncovered, unknown } = findCoverage({ specIds, testSources, manualIds });

console.log(`要件 ID: ${specIds.length} 件中 ${covered.size} 件を網羅`);
if (uncovered.length > 0) {
  console.log(`未網羅（${uncovered.length} 件）: ${uncovered.join(', ')}`);
}
if (unknown.length > 0) {
  console.error('仕様書にない要件 ID がテストで参照されています:');
  for (const { id, path } of unknown) console.error(`  ${id}  (${path})`);
}

if (unknown.length > 0 || (strict && uncovered.length > 0)) process.exit(1);
