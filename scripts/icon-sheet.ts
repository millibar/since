/**
 * 全アイコン × 色の確認用シートを画像にする（F-ICON-01 の目視確認）
 *   node scripts/icon-sheet.ts <出力先 PNG>
 */
import { chromium } from '@playwright/test';
import { COLOR_IDS, ICON_IDS, ICON_LABELS } from '../src/domain/catalog.ts';
import { iconMarkup } from '../src/ui/icons/icons.ts';
import { PALETTE } from '../src/ui/palette.ts';

const out = process.argv[2] ?? 'icon-sheet.png';

const cell = (id: (typeof ICON_IDS)[number], i: number, mode: 'light' | 'dark') => {
  const color = PALETTE[COLOR_IDS[i % COLOR_IDS.length] ?? 'gray'][mode];
  return `<figure><span class="badge" style="color:${color};background:color-mix(in srgb, ${color} 15%, var(--surface))"><svg viewBox="0 0 24 24" width="28" height="28">${iconMarkup(id, `${mode}-${id}`)}</svg></span><svg class="big" viewBox="0 0 24 24" width="48" height="48"><rect x="2" y="2" width="20" height="20" fill="none" stroke="#f0f" stroke-width=".1"/>${iconMarkup(id, `big-${mode}-${id}`)}</svg><figcaption>${ICON_LABELS[id]}</figcaption></figure>`;
};

const section = (mode: 'light' | 'dark') =>
  `<section class="${mode}">${ICON_IDS.map((id, i) => cell(id, i, mode)).join('')}</section>`;

const html = `<!doctype html><html lang="ja"><style>
body{margin:0;font-family:sans-serif}
section{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;padding:16px}
.light{--surface:#fff;background:#fff;color:#1c1c1e}
.dark{--surface:#1c1c1e;background:#1c1c1e;color:#f2f2f7}
figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px}
.badge{display:grid;place-items:center;width:48px;height:48px;border-radius:50%}
.big{color:currentColor}
figcaption{font-size:11px}
</style>${section('light')}${section('dark')}</html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 720, height: 800 }, deviceScaleFactor: 2 });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`保存しました: ${out}`);
