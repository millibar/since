/** N-04: dist の JS 合計（gzip）が上限以下かを確認する。`npm run build` の後に実行する */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT_BYTES = 100 * 1024;
const dir = join('dist', 'assets');

const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
let total = 0;
for (const f of files) {
  const size = gzipSync(readFileSync(join(dir, f))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(7)} KB  ${f}`);
}
console.log(`合計 ${(total / 1024).toFixed(1)} KB (gzip) / 上限 ${LIMIT_BYTES / 1024} KB`);

if (total > LIMIT_BYTES) {
  console.error('N-04: JS バンドルが上限を超えています');
  process.exit(1);
}
