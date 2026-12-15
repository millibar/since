import type { IconId } from '../../domain/catalog';

/**
 * 同梱アイコンの SVG パス（viewBox 0 0 24 24、fill-rule evenodd、描画範囲 2〜22）。
 * F-ICON-01: M6 で 40 種をそろえる。未作成のアイコンは clock で表示する。
 */
export const ICON_PATHS: Partial<Record<IconId, string>> = {
  clock:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 4.75a1 1 0 0 1 2 0v4.84l3.2 3.2a1 1 0 0 1-1.41 1.42l-3.5-3.5A1 1 0 0 1 11 12Z',
};
