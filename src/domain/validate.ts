import type { Result } from './types';

export const NAME_MAX = 40;
export const MEMO_MAX = 200;

const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' });

/** 見た目の 1 文字（書記素）単位で数える。絵文字や結合文字も 1 文字 */
export function countChars(s: string): number {
  let n = 0;
  for (const _ of segmenter.segment(s)) n++;
  return n;
}

/** F-EDIT-05: 名前（必須・前後空白除去後 1〜40 文字） */
export function validateName(raw: string): Result<string> {
  const value = raw.trim();
  if (value === '') return { ok: false, error: '名前を入力してください' };
  if (countChars(value) > NAME_MAX) {
    return { ok: false, error: `名前は${NAME_MAX}文字以内で入力してください` };
  }
  return { ok: true, value };
}

/** F-EDIT-02: メモ（任意・前後空白除去後 200 文字以内） */
export function validateMemo(raw: string): Result<string> {
  const value = raw.trim();
  if (countChars(value) > MEMO_MAX) {
    return { ok: false, error: `メモは${MEMO_MAX}文字以内で入力してください` };
  }
  return { ok: true, value };
}
