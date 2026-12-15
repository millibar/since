/**
 * アプリアイコン（P-01 / P-03）を作る。SVG を自前で組み立て、Chromium で PNG に書き出す。
 *   node scripts/make-icons.ts            → public/ に出力
 * 形を変えたら実行し直して、生成物をコミットする
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? 'public';
const BG = '#0d9488';
const FG = '#ffffff';

/** 512×512 の座標で、中心 256 のモチーフ（時計の針と、反時計回りに戻る矢印） */
function motif(scale: number): string {
  const c = 256;
  const r = 150;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const pt = (deg: number, radius = r) =>
    [c + radius * Math.cos(rad(deg)), c + radius * Math.sin(rad(deg))] as const;
  // 円弧: 250° から時計回りに 200°(+360) まで。250° 側の端に反時計回り向きの矢じり
  const [sx, sy] = pt(250);
  const [ex, ey] = pt(200);
  const arc = `M${ex.toFixed(1)} ${ey.toFixed(1)}A${r} ${r} 0 1 0 ${sx.toFixed(1)} ${sy.toFixed(1)}`;
  const dir = [Math.sin(rad(250)), -Math.cos(rad(250))] as const; // 反時計回りの接線
  const nor = [Math.cos(rad(250)), Math.sin(rad(250))] as const;
  const tip = [sx + dir[0] * 62, sy + dir[1] * 62];
  const b1 = [sx - dir[0] * 6 + nor[0] * 50, sy - dir[1] * 6 + nor[1] * 50];
  const b2 = [sx - dir[0] * 6 - nor[0] * 50, sy - dir[1] * 6 - nor[1] * 50];
  const head = `M${tip.map((v) => v.toFixed(1)).join(' ')}L${b1.map((v) => v.toFixed(1)).join(' ')}L${b2.map((v) => v.toFixed(1)).join(' ')}Z`;
  return `<g transform="translate(${c} ${c}) scale(${scale}) translate(${-c} ${-c})">
    <path d="${arc}" fill="none" stroke="${FG}" stroke-width="44" />
    <path d="${head}" fill="${FG}" stroke="${FG}" stroke-width="10" stroke-linejoin="round" />
    <path d="M256 256V160M256 256l62 50" fill="none" stroke="${FG}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" />
  </g>`;
}

/** rounded: 角丸の背景（any 用）/ 全面塗り（maskable・apple-touch-icon 用） */
function svg({ rounded, scale }: { rounded: boolean; scale: number }): string {
  const bg = rounded
    ? `<rect width="512" height="512" rx="112" fill="${BG}" />`
    : `<rect width="512" height="512" fill="${BG}" />`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>Since</title>${bg}${motif(scale)}</svg>`;
}

const targets = [
  { file: 'icon-192.png', size: 192, rounded: true, scale: 1 },
  { file: 'icon-512.png', size: 512, rounded: true, scale: 1 },
  // maskable は中心 80% の円（セーフゾーン）に収める
  { file: 'icon-maskable-512.png', size: 512, rounded: false, scale: 0.78 },
  { file: 'apple-touch-icon.png', size: 180, rounded: false, scale: 0.92 },
];

writeFileSync(join(out, 'favicon.svg'), svg({ rounded: true, scale: 1 }));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${t.size}px;height:${t.size}px}</style>${svg(t)}`,
  );
  await page.screenshot({ path: join(out, t.file), omitBackground: true });
}
await browser.close();
console.log(`保存しました: ${out}`);
