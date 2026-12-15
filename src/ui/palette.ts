import type { ColorId } from '../domain/catalog';

/** F-ICON-03: アイコン色（モードごと）。docs/plan.md 5.3 */
export const PALETTE: Record<ColorId, { light: string; dark: string }> = {
  gray: { light: '#6b7280', dark: '#a1a1aa' },
  red: { light: '#dc2626', dark: '#f87171' },
  orange: { light: '#e3550c', dark: '#fb923c' },
  yellow: { light: '#a97f00', dark: '#facc15' },
  green: { light: '#159946', dark: '#4ade80' },
  teal: { light: '#0d9488', dark: '#2dd4bf' },
  blue: { light: '#2563eb', dark: '#60a5fa' },
  indigo: { light: '#4f46e5', dark: '#818cf8' },
  purple: { light: '#9333ea', dark: '#c084fc' },
  pink: { light: '#db2777', dark: '#f472b6' },
};

/** カード面の色 */
export const SURFACE = { light: '#ffffff', dark: '#1c1c1e' } as const;

/** 淡い背景 = アイコン色をこの割合でカード面に重ねる（CSS の color-mix と同じ） */
export const TINT_RATIO = 0.15;

function parse(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** sRGB で a を ratio、b を 1 - ratio の割合で混ぜる */
export function mixHex(a: string, b: string, ratio: number): string {
  const ca = parse(a);
  const cb = parse(b);
  return `#${ca
    .map((v, i) => Math.round(v * ratio + (cb[i] as number) * (1 - ratio)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG のコントラスト比 */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** パレットを CSS 変数（--color-<id>）として出力する。起動時に <style> へ入れる */
export function paletteCss(): string {
  const vars = (mode: 'light' | 'dark') =>
    Object.entries(PALETTE)
      .map(([id, v]) => `--color-${id}: ${v[mode]};`)
      .join(' ');
  return `:root { ${vars('light')} } @media (prefers-color-scheme: dark) { :root { ${vars('dark')} } }`;
}
