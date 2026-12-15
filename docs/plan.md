# Since 実装計画（v0.2）

改訂履歴

- v0.1 (2026-12-15) 初版ドラフト
- v0.2 (2026-12-15) 5 章の提案（ドラッグ実装・アイコン方針・パレット・リポジトリ作成時期）を承認。リポジトリ名と公開範囲は M1 の終わりに決める

対象仕様: `docs/spec.md` v0.2 ／ 技術スタック: `docs/tech-stack.md`

## 1. 進め方

- マイルストーン（M1〜M9）ごとに `main` から作業ブランチを切る（例: `feat/m2-domain`）
- 各マイルストーンでは次の順に進める
  1. 対象の要件 ID に対応するテストを書く（Red）
  2. 実装する（Green）→ 整理する（Refactor）
  3. `npm run check`（Biome・型チェック・Vitest）と、必要なら E2E をすべて通す
  4. ユーザーに確認してもらい、OK なら `main` へマージする
- テスト名・`describe` には要件 ID を含める（例: `describe('F-ELAPSED-05 ヶ月表示', …)`）
- 各マイルストーンの完了条件に「対応する要件 ID のテストがすべて通る」を含める

## 2. ディレクトリ構成（予定）

```
src/
  domain/          # 純粋関数（UI・DOM・IndexedDB に依存しない。now は引数で受け取る）
    types.ts       # Item, Settings, IconId, ColorId
    elapsed.ts     # 経過時間の表示（短い / 長い表記）
    dateLabel.ts   # 最終実施日の表記、ヘッダー日付
    sort.ts        # 並び替え
    stats.ts       # 統計・履歴の間隔
    validate.ts    # 名前・メモ・未来日時の検証
    backup.ts      # バックアップ JSON の生成・検証
    reorder.ts     # ドラッグ時の挿入位置計算、order の振り直し
    presets.ts     # プリセット
  data/
    repository.ts  # Repository インターフェース
    idbRepository.ts
    memoryRepository.ts
  stores/          # Svelte 5 runes による状態（items, settings, toast, now）
  ui/
    icons/         # 自作 SVG パス定義と <Icon> コンポーネント
    palette.ts     # カラーパレット
    components/    # Card, BottomSheet, Toast, Fab, IconPicker, ColorSwatches …
    screens/       # List, DetailSheet, EditSheet, SettingsSheet
  app.css          # デザイントークン（色・余白・角丸・影・モーション）
tests/
  unit/            # Vitest（domain, data）
  component/       # Vitest + Testing Library
  e2e/             # Playwright（スマホビューポート）
```

## 3. マイルストーン

| # | ブランチ | 内容 | 主な要件 ID | 完了条件 |
|---|---|---|---|---|
| M1 | `chore/m1-scaffold` | Vite + Svelte 5 + TS 雛形、Biome、Vitest、Playwright、vite-plugin-pwa（最小構成）、GitHub Actions（lint・型・テスト・E2E）、`npm run check` | — | 空のアプリが起動し、サンプルテスト（unit / component / e2e）が CI で通る |
| M2 | `feat/m2-domain` | ドメインの純粋関数一式 | F-ELAPSED-01〜07, F-DATE-01, F-LIST-02/03/04, F-DETAIL-02/03（計算部分）, F-REC-05, F-EDIT-05, F-DATA-03（検証部分）, 未知の icon/color のフォールバック | 単体テストで境界値を網羅（月末・うるう年・年またぎ・DST なしの JST 前提＋TZ 注入） |
| M3 | `feat/m3-persistence` | Repository（IndexedDB / インメモリ）、DB スキーマ・バージョン、persist() 要求 | F-DATA-01, F-DATA-04 | fake-indexeddb で CRUD・再オープン後の保持を確認 |
| M4 | `feat/m4-list-record` | デザイントークン、一覧画面・カード・ヘッダー・空状態・記録ボタン・取り消しトースト、自動更新 | F-LIST-01/04/05/06, F-REC-01/02/03, N-02, N-03 | コンポーネントテスト＋E2E「記録 → 取り消し」 |
| M5 | `feat/m5-detail` | ボトムシート共通部品、詳細画面、統計、履歴の修正・削除、日時指定記録 | F-DETAIL-01〜04, F-REC-04/05, F-SORT-06 | E2E「詳細から過去日時で記録」「履歴削除 → 取り消し」 |
| M6 | `feat/m6-edit-icons` | 追加/編集シート、プリセット、アイコン 40 種、カラーパレット、削除＋取り消し | F-EDIT-01〜06, F-ICON-01〜05 | パレットのコントラストテスト、E2E「プリセットから追加」 |
| M7 | `feat/m7-drag-sort` | 長押しドラッグ並び替え、自動スクロール、手動への切り替え | F-SORT-01〜05 | 挿入位置計算の単体テスト、E2E（タッチ操作の再現） |
| M8 | `feat/m8-settings-backup` | 設定シート、並び順の選択、バックアップ書き出し / 復元 | F-DATA-02/03/05, F-LIST-02 | E2E「書き出し → 全削除 → 復元」、不正 JSON で既存データが残る |
| M9 | `feat/m9-pwa-release` | manifest・アイコン、オフライン、iOS 対応（セーフエリア等）、インストール案内、更新トースト、性能確認、GitHub Pages デプロイ | P-01〜05, N-01, N-04, N-05 | E2E でオフライン起動、Lighthouse PWA 確認、バンドル 100KB(gz) 以下、実機（iPhone）でインストール確認 |

> M4 以降の UI は M4 で作るデザイントークンの上に積み上げる。見た目の確認ポイントでは画面のスクリーンショットを共有して相談する。

## 4. 横断的な設計方針

- **時刻の注入**: ドメイン関数は `now: number` を引数で受け取る。UI 側は `now` ストアを 1 分ごと＋`visibilitychange` で更新（F-LIST-06）
- **タイムゾーン**: 端末のローカル時刻で表示する。テストは `TZ=Asia/Tokyo` を既定にし、暦計算の一部は別 TZ でも確認する
- **取り消し**: 変更前の Item スナップショットを保持し、取り消し時に Repository へ書き戻す（記録・履歴削除・項目削除で共通化）
- **並び順 `order`**: 整数で保持し、並び替え確定時にまとめて振り直す（件数が少ないので単純さを優先）
- **アニメーション**: Svelte の `animate:flip` / `transition` を使い、`prefers-reduced-motion` では時間を 0 にする
- **触覚フィードバック**: `navigator.vibrate` があれば使う（iOS Safari は非対応のため、そこでは視覚フィードバックのみ）

## 5. 決定事項（2026-12-15 承認）

### 5.1 ドラッグ並び替えの実装方法 → **決定: 自前の Pointer Events 実装**

| | 自前 Pointer Events | svelte-dnd-action |
|---|---|---|
| 長押し開始・スクロールとの区別（F-SORT-01/05） | 思いどおりに作れる（0.4 秒・移動 8px でキャンセル） | 遅延オプションはあるが細かい挙動は変えにくい |
| 浮き上がり・触覚・他カードの滑らかな移動 | 自由に作り込める | ライブラリの見た目に合わせることになる |
| テスト | 挿入位置・自動スクロール速度を純粋関数にして単体テストできる | 内部挙動はブラックボックス |
| 工数 / サイズ | 実装 300 行前後、依存なし | 導入は速い、+十数 KB |

「UI と使いやすさを作り込む」というプロジェクトの方針に合うので、自前実装を提案します。

### 5.2 アイコンのデザイン方針 → **決定**

- `viewBox="0 0 24 24"`、塗りつぶし（`fill="currentColor"`）のシルエット 1 パス（または少数パス）
- 外側の余白 2px（描画領域 20×20）、角の丸みは半径 1〜1.5、抜き（白抜き）の線幅は 1.5px 以上
- 視覚的な重さを揃える: 正方形に近い形は 18×18 程度、横長や縦長の形は長い辺が 20 に収まるように調整
- パスは `src/ui/icons/paths.ts` に `IconId → path` のマップとして持つ（`IconId` 型はここから生成）
- 開発用に一覧ページ（`/dev/icons`、本番ビルドには含めない）を作り、ライト/ダーク・全色で並べて確認する
- 40 種: はさみ, 歯, 鉢植え, じょうろ, 電池, 禁煙, ベッド, 歯ブラシ, エアコン, 聴診器, 車, コーヒー, 薬, メガネ, 電話, 家, 鍵, 電球, フィルター, 洗濯機, 肉球（ID: cat）, 犬, 魚, 靴, 本, ダンベル, カレンダー, 星, ハート, 葉, 炎, しずく, 時計, シャツ, ゴミ箱, 自転車, ギフト, 酒（グラス）, 注射器, 体重計

### 5.3 カラーパレット → **決定（初期値。M6 でコントラストテストを通るよう微調整）**

アイコン色はモードごとに値を変え、背景はアイコン色を 15% の不透明度でカード面に重ねる。
**テスト**: 各色のアイコン色と背景色のコントラスト比 3:1 以上（WCAG 1.4.11 非テキスト）をライト/ダーク両方で自動チェックする。

| ID | ライト | ダーク |
|---|---|---|
| gray | `#6b7280` | `#a1a1aa` |
| red | `#dc2626` | `#f87171` |
| orange | `#e3550c` | `#fb923c` |
| yellow | `#a97f00` | `#facc15` |
| green | `#159946` | `#4ade80` |
| teal | `#0d9488` | `#2dd4bf` |
| blue | `#2563eb` | `#60a5fa` |
| indigo | `#4f46e5` | `#818cf8` |
| purple | `#9333ea` | `#c084fc` |
| pink | `#db2777` | `#f472b6` |

カード面: ライト `#ffffff`（画面背景 `#f2f2f7`）、ダーク `#1c1c1e`（画面背景 `#000000`）。

### 5.4 GitHub リポジトリ

- CI を M1 から動かすには GitHub 上のリポジトリが必要。リポジトリ名と公開範囲を決める
  - GitHub Pages を無料プランで使うには **public** リポジトリが必要（private は有料プラン）
- 決定: M1 の終わりに `gh repo create` で作成して push する（実行前に確認）
