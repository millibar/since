/**
 * F-EDIT-03 / F-DETAIL-05: 日時入力欄のピッカーを開く。
 * パソコンのブラウザは入力欄のアイコンを押さないとピッカーが開かないので、マウスのクリックで呼ぶ。
 * タッチは端末標準（タップで開く）に任せるので呼ばない。
 */
export function showPickerOnClick(input: HTMLInputElement, pointerType: string) {
  if (pointerType === 'touch') return;
  try {
    input.showPicker?.();
  } catch {
    // 対応していない・ユーザー操作として扱われない場合は何もしない
  }
}
