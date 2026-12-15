import { describe, expect, it } from 'vitest';
import { type InstallEnv, installHint } from '../../../src/domain/install';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1',
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  android:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
};

const env = (o: Partial<InstallEnv>): InstallEnv => ({
  userAgent: UA.android,
  maxTouchPoints: 5,
  standalone: false,
  dismissed: false,
  canPrompt: false,
  ...o,
});

describe('P-04 インストール案内の出し分け', () => {
  it('iOS Safari では「ホーム画面に追加」の案内', () => {
    expect(installHint(env({ userAgent: UA.iphoneSafari }))).toBe('ios');
  });
  it('デスクトップ表示の iPad Safari（Macintosh + タッチ）も iOS 扱い', () => {
    expect(installHint(env({ userAgent: UA.ipadDesktop, maxTouchPoints: 5 }))).toBe('ios');
    expect(installHint(env({ userAgent: UA.ipadDesktop, maxTouchPoints: 0 }))).toBeNull();
  });
  it('iOS の Safari 以外のブラウザでは出さない', () => {
    expect(installHint(env({ userAgent: UA.iphoneChrome }))).toBeNull();
  });
  it('インストールできる（beforeinstallprompt が来た）ときはインストールボタン', () => {
    expect(installHint(env({ canPrompt: true }))).toBe('prompt');
  });
  it('どちらでもなければ出さない', () => {
    expect(installHint(env({}))).toBeNull();
  });
  it('インストール済み（standalone）・閉じたことがある場合は出さない', () => {
    expect(installHint(env({ userAgent: UA.iphoneSafari, standalone: true }))).toBeNull();
    expect(installHint(env({ userAgent: UA.iphoneSafari, dismissed: true }))).toBeNull();
    expect(installHint(env({ canPrompt: true, dismissed: true }))).toBeNull();
  });
});
