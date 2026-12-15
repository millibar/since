# 技術スタック決定記録

決定日: 2026-12-15

| 領域 | 採用 | 理由 |
|---|---|---|
| 言語 | TypeScript | 日時計算などのドメインロジックを型で守る |
| ビルド | Vite | 高速、PWA プラグインのエコシステム |
| UI | Svelte 5 | 軽量。トランジション/アニメーション標準装備で UI の作り込みに向く |
| PWA | vite-plugin-pwa (Workbox) | manifest・Service Worker・オフラインキャッシュを宣言的に生成 |
| 日時計算 | date-fns | 月末をまたぐ「◯ヶ月後」など暦計算を正確に扱う |
| アイコン | 自作 SVG（シルエット調）を Svelte コンポーネント/スプライトで同梱 | 外部依存なし・色を CSS で指定可能 |
| ドラッグ並び替え | 実装計画で決定（自前 Pointer Events 実装 or svelte-dnd-action） | 長押し判定・アニメーションの作り込み度合いで比較 |
| 永続化 | IndexedDB（idb ラッパー） | 端末内保存。Repository インターフェースで抽象化しテストではインメモリ実装に差し替え |
| 単体/コンポーネントテスト | Vitest + @testing-library/svelte + fake-indexeddb | 仕様駆動のテストファースト |
| E2E テスト | Playwright（Chromium・スマホビューポート） | 主要操作フロー、オフライン動作、PWA 要件の確認 |
| Lint/Format | Biome | 1 ツールで完結 |
| ホスティング | GitHub Pages（GitHub Actions でテスト→デプロイ） | 無料・HTTPS（PWA インストールに必須） |
| 開発環境 | devcontainer（base:bookworm + Node 22 feature + 日本語フォント） | ローカル・CI で同一環境 |

## 開発プロセス

1. 仕様書（`docs/spec.md`）で要件を ID 付きで定義
2. テスト計画（`docs/test-plan.md`）で要件 ID ⇔ テストケースを対応付け
3. 実装計画（`docs/plan.md`）のマイルストーンごとに **テストを先に書き（Red）→ 実装（Green）→ 整理（Refactor）**
