/** 履歴（新しい順の epoch ms 配列）の操作。いずれも新しい配列を返し、新しい順を保つ */

const newestFirst = (a: number, b: number) => b - a;

/** F-REC-01: 記録を追加する（端末の時計が戻っていても新しい順の正しい位置に入る） */
export function addRecord(history: readonly number[], t: number): number[] {
  return [...history, t].sort(newestFirst);
}

/** F-DETAIL-03: index 番目の記録の日時を修正する */
export function replaceRecord(history: readonly number[], index: number, t: number): number[] {
  return history.map((v, i) => (i === index ? t : v)).sort(newestFirst);
}

/** F-DETAIL-03: index 番目の記録を削除する */
export function removeRecord(history: readonly number[], index: number): number[] {
  return history.filter((_, i) => i !== index);
}
