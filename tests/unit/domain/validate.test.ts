import { describe, expect, it } from 'vitest';
import { validateMemo, validateName } from '../../../src/domain/validate';

describe('F-EDIT-05 名前の検証', () => {
  it.each(['', '   ', '\n\t'])('空・空白だけ（%j）→ エラー', (raw) => {
    expect(validateName(raw)).toEqual({ ok: false, error: '名前を入力してください' });
  });
  it('前後の空白を除いた値を返す', () => {
    expect(validateName('  床屋 ')).toEqual({ ok: true, value: '床屋' });
  });
  it('40 文字は OK、41 文字はエラー', () => {
    expect(validateName('あ'.repeat(40))).toEqual({ ok: true, value: 'あ'.repeat(40) });
    expect(validateName('あ'.repeat(41))).toEqual({
      ok: false,
      error: '名前は40文字以内で入力してください',
    });
  });
  it('絵文字（サロゲートペア・結合文字）は 1 文字として数える', () => {
    const family = '👨‍👩‍👧';
    expect(validateName(family.repeat(40)).ok).toBe(true);
    expect(validateName('🍣'.repeat(40)).ok).toBe(true);
    expect(validateName('🍣'.repeat(41)).ok).toBe(false);
  });
});

describe('F-EDIT-02 メモの検証', () => {
  it('空は OK', () => expect(validateMemo('')).toEqual({ ok: true, value: '' }));
  it('200 文字は OK、201 文字はエラー', () => {
    expect(validateMemo('a'.repeat(200)).ok).toBe(true);
    expect(validateMemo('a'.repeat(201))).toEqual({
      ok: false,
      error: 'メモは200文字以内で入力してください',
    });
  });
  it('前後の空白を除く', () =>
    expect(validateMemo(' 予約は電話で \n')).toEqual({ ok: true, value: '予約は電話で' }));
});
