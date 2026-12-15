# CLAUDE.md — Since

「前回から何日？」をひと目で確認できる PWA。床屋・歯医者・水やり・電池交換・禁煙など、たまにやることの最終実施日時と経過時間を管理する。スマホにインストールして使う前提で、機能はシンプルにし、そのぶん UI と使いやすさを作り込む。

## ドキュメント

- `docs/spec.md` — 仕様書（要件 ID 付き。**正はこちら**）
- `docs/tech-stack.md` — 技術スタック決定記録
- `docs/plan.md` — 実装計画（v0.2 承認済み）
- `docs/test-plan.md` — テスト計画（未作成。要件 ID ⇔ テストケースの対応表を含める）

## 技術スタック

Vite + TypeScript + Svelte 5 / vite-plugin-pwa / IndexedDB (idb) / date-fns / Vitest + Testing Library + fake-indexeddb / Playwright / Biome / GitHub Pages。詳細は `docs/tech-stack.md`。

## 開発の進め方（必ず守る）

1. **相談しながら進める。** フェーズの区切り（仕様 → 実装計画 → テスト計画 → 実装の各マイルストーン）でユーザーに確認してから次へ進む。方針の分かれ目は勝手に決めず提案して選んでもらう
2. **仕様 → 計画 → テストファースト。** 実装の前に、仕様（要件 ID）を満たすテストコードを先に書く（Red → Green → Refactor）。テスト名や `describe` には要件 ID（例: `F-ELAPSED-04`）を含める
3. **Git ワークフロー**
   - 作業は `main` から切った作業ブランチで行う（例: `feat/m1-domain`）
   - テストがすべて通ったことを確認する
   - **`main` へマージする前に必ずユーザーに確認する**（勝手にマージ・push しない）
   - コミットメッセージは日本語可。末尾に Co-Authored-By 行を付ける
4. ツールが必要になったら `.devcontainer/devcontainer.json` / `.devcontainer/Dockerfile` / `.devcontainer/post-create.sh` に追記する（手元だけにインストールしない）
5. ドキュメント・UI 文言は日本語

## 設計の要点

- ドメインロジック（経過時間の表示・日付表記・並び替え・統計・バックアップ検証）は UI から分離した純粋関数にし、単体テストで網羅する。「現在時刻」は引数で注入する
- 永続化は Repository インターフェース越しに行い、テストではインメモリ / fake-indexeddb を使う
- アイコンは自作 SVG（icooon-mono のようなシルエット調）。外部アイコンセットを取り込まない
- 外部通信なし（フォント・アイコンもすべて同梱）

## 次のセッションへの引き継ぎ（2026-12-15 時点）

**完了**
- 技術スタック決定（`docs/tech-stack.md`）、仕様書 v0.2
- devcontainer 更新（Node 22 確認済み。Playwright は M1 で `package.json` 作成後に `npx playwright install --with-deps chromium` で導入）
- 実装計画 `docs/plan.md` v0.2 承認（ドラッグは自前 Pointer Events、アイコン 24×24 塗り・40 種、10 色パレット＋コントラストテスト）
- `git init -b main` と初回コミット

**未着手 / 次にやること**
1. `docs/test-plan.md`（テスト計画。要件 ID ⇔ テストケース対応表）を作成してユーザーに確認
2. M1（`chore/m1-scaffold`）から順に、作業ブランチでテスト → 実装 → ユーザー確認 → マージ
3. M1 の終わりに GitHub リポジトリ名・公開範囲をユーザーに確認して `gh repo create`（Pages 無料利用には public が必要）

**メモ**
- 以前の会話で素の HTML/JS 版を書きかけたが破棄済み（ファイルは残っていない）
- iPhone 実機でインストールするには HTTPS が必要。GitHub Pages で公開する（Actions でテスト通過後にデプロイ）
