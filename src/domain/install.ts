/** P-04: インストール案内の判定に使う端末の情報 */
export interface InstallEnv {
  userAgent: string;
  maxTouchPoints: number;
  /** ホーム画面から開いている（インストール済み） */
  standalone: boolean;
  /** 案内を閉じたことがある */
  dismissed: boolean;
  /** beforeinstallprompt を受け取った（ブラウザのインストール確認を出せる） */
  canPrompt: boolean;
}

/**
 * P-04: どの案内を出すか。
 * 'prompt': インストールボタン（Android Chrome など）／ 'ios': 「ホーム画面に追加」の手順 ／ null: 出さない
 */
export function installHint(env: InstallEnv): 'prompt' | 'ios' | null {
  if (env.standalone || env.dismissed) return null;
  if (env.canPrompt) return 'prompt';
  const ua = env.userAgent;
  const iOS = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && env.maxTouchPoints > 1);
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  return iOS && !otherBrowser && /Safari/.test(ua) ? 'ios' : null;
}
