/** 触覚フィードバック（対応端末のみ。iOS Safari は非対応のため何もしない） */
export function haptic(pattern: number | number[] = 10): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // 非対応・拒否は無視する
  }
}
