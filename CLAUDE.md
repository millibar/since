# CLAUDE.md — Since

「前回から何日？」をひと目で確認できる PWA。床屋・歯医者・水やり・電池交換・禁煙など、たまにやることの最終実施日時と経過時間を管理する。スマホにインストールして使う前提で、機能はシンプルにし、そのぶん UI と使いやすさを作り込む。

## ドキュメント

- `docs/spec.md` — 仕様書 v1.0（要件 ID 付き。**正はこちら**）
- `docs/tech-stack.md` — 技術スタック決定記録
- `docs/plan.md` — 実装計画（v0.2 承認済み）
- `docs/test-plan.md` — テスト計画 v0.8（要件 ID ⇔ テストケースの対応表）

## 技術スタック

Vite + TypeScript + Svelte 5 / vite-plugin-pwa / IndexedDB (idb) / date-fns / Vitest + Testing Library + fake-indexeddb / Playwright / Biome / GitHub Pages。詳細は `docs/tech-stack.md`。

## コマンド

- `npm run dev` — 開発サーバー（5173）
- `npm run check` — Biome・型チェック・Vitest（`src/domain` のカバレッジ 95% 閾値）・要件 ID 網羅チェック
- `npm run test:e2e` — Playwright（本番ビルドを 4173 で配信して実行。iPhone 相当ビューポート・Asia/Tokyo）
- `npm run check:size` — ビルド後の JS gzip サイズ（100KB 上限）
- `npm run format` — Biome で整形（Markdown は対象外）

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
- 技術スタック決定（`docs/tech-stack.md`）、仕様書 v0.3、テスト計画 v0.2（承認済み）
- devcontainer 更新（Node 22 確認済み。Playwright は M1 で `package.json` 作成後に `npx playwright install --with-deps chromium` で導入）
- 実装計画 `docs/plan.md` v0.2 承認（ドラッグは自前 Pointer Events、アイコン 24×24 塗り・40 種、10 色パレット＋コントラストテスト）
- `git init -b main` と初回コミット、テスト計画 v0.2・仕様書 v0.3 のコミット
- M1 雛形（PR #1 でマージ済み）: Vite 8 / Svelte 5 / TS 6 / Biome / Vitest（unit=node, component=jsdom）/ Playwright / vite-plugin-pwa 最小構成 / CI ワークフロー / 要件 ID 網羅チェック・バンドルサイズチェックのスクリプト

**未着手 / 次にやること**
1. M1〜M9 すべてマージ済み（PR #1〜#9）。v1.0.0 を https://millibar.github.io/since/ に公開済み（2026-12-15）
2. 公開版の手動確認（docs/test-plan.md の手動チェックリスト）: iPhone 実機でのインストール・セーフエリア・VoiceOver・長押しドラッグ、Android 実機、Lighthouse
3. 以降の変更も作業ブランチ → テスト → PR → ユーザー確認 → マージ（main の CI 成功後に自動で公開される）。リリース時は `package.json` の version を上げる

**メモ**
- GitHub リポジトリ: https://github.com/millibar/since （public）。CI は PR と main への push で動く
- TypeScript は 6 系に固定（svelte-check 4.8 の peer が TS 7.0 を受け付けないため）
- `npm audit` の moderate 4 件は vite-plugin-pwa → workbox-build（ビルド時のみ）由来。修正版が出たら更新する
- E2E は必ず `tests/e2e/fixtures.ts` の `test` を使う（N-05: 外部通信を検出して失敗させる）
- E2E で書き込み直後に `page.reload()` するときは、`seed.ts` の `stored()` / `storedItem()` で保存済みになったのを `expect.poll` で待つ（画面は保存完了を待たずに更新されるため、CI で取りこぼす）
- `check:req` は `--strict`（M9 から）: 仕様にない ID の参照・未網羅の ID があると失敗する
- テストのコメントに要件 ID を書くと網羅扱いになるので、未実装の ID はコメントに書かない
- ドメイン: `src/domain/` — `catalog`（アイコン/色 ID・フォールバック）, `elapsed`（`calendarDiff`/`elapsedShort`/`elapsedLong`/`formatSpan`）, `dateLabel`, `sort`, `stats`, `validate`（書記素で文字数を数える）, `recordTime`（「昨日」の日時・未来日時の検証）, `backup`。日数は実時間でなく端末ローカルの暦で数える（夏時間対策）
- 永続化: `src/data/` — `Repository` インターフェース、`openIdbRepository`（DB 名 `since`、v1、stores: `items`(keyPath id) / `meta`(settings)）、`createMemoryRepository`（テスト用）、`withPersistenceRequest`（F-DATA-04）、`createAppRepository()`（本番用の組み立て）。契約テスト `tests/unit/data/repositoryContract.ts` を両実装に適用
- 状態: `src/app/state.svelte.ts` の `createAppState(repo, clock)`（Svelte 5 runes、items は `$state.raw` で丸ごと置き換え）。UI: `src/ui/components/`、パレットは `src/ui/palette.ts` が正（起動時に CSS 変数 `--color-<id>` として注入）。CSS の `light-dark()` は iOS 17.5 未満で使えないので使わない
- アイコン: `src/ui/icons/icons.ts`（レイヤー = 塗り − 抜き（マスク）、線は stroke 指定、ヘルパー circle/rect/line）。`Icon.svelte` は `{@html iconMarkup(...)}`（マスク id は `$props.id()`）。描画範囲は `tests/e2e/icons.spec.ts` が実描画で確認、目視は `node scripts/icon-sheet.ts <png>`
- 並び替え: `SortableList`（長押し判定・挿入位置・ずれ・自動スクロールは `src/domain/drag.ts` の純粋関数）。ドラッグ中は touchmove を取り消してスクロールを止め、直後の click は無視する。E2E のタッチ操作は `tests/e2e/touch.ts`（CDP の Input.dispatchTouchEvent）
- スワイプで削除（F-SWIPE / F-DETAIL-06）: 判定は `src/domain/swipe.ts`、状態は `src/ui/swipe.svelte.ts` の `createSwipe`（開いている行 1 つ・閉じる契機: window の pointerdown（開いた行以外）・click（削除ボタン以外）・focusin（ほかの行）・scroll（capture でシートも）・Esc）、見た目は `SwipeRow`（`touch-action: pan-y`、`focusable` なら削除ボタンを Tab で選べてフォーカスで開く）。指の追跡は使う側（`SortableList` は長押しと併用、`DetailSheet` の履歴）。開いた状態のクラスは `is-open`（カードの `.open` ボタンと重ねない）。
- 履歴の日時変更（F-DETAIL-05）: 透明な datetime-local を重ね、入力中は表示だけ変えて blur で 1 回反映（マウスのピッカーは change で blur、シートを閉じたときも反映）。ピッカーは `src/ui/picker.ts` の `showPickerOnClick`。jsdom では `inert` が属性に反映されないのでテストはプロパティで見る
- 設定: `SettingsSheet`（並び順・書き出し・復元・アプリ情報）。書き出しは `src/ui/saveFile.ts`（共有シートでファイルを渡せれば共有、なければダウンロード）。バージョン表示は `__APP_VERSION__`（vite の define、型は `src/env.d.ts`）
- 追加・編集: `EditSheet`（ネイティブ radio を見た目だけ隠して使う。E2E ではラベルをタップして選ぶ）。追加時の「最後にやった日時」は「今」「昨日」＋常時表示の日時（`formatDateTimeShort` の表記の上に透明な datetime-local を重ねる。「今」の間は App の `now` で自動更新、記録は押した瞬間の時刻）。詳細 →「編集」→ 閉じると詳細に戻る、削除で一覧へ。編集に保存ボタンはなく（F-EDIT-07）、右上は「完了」。どの閉じ方でも App の `closeEdit` が `EditSheet` の `collect()`（`bind:this`）で内容を受け取り `app.updateItem(id, fields, note)` で 1 回反映（変更なしならトーストなし、満たさない欄は元に戻して note で知らせる）
- 詳細: 記録ボタンは置かない（v0.5。記録はカードからのみ、過去日時は履歴で修正）。「上へ/下へ移動」は `EditSheet`（編集時）にある。`BottomSheet`（つまみ・ヘッダー部分の下スワイプ / 背景 / Esc / 閉じるボタン、フォーカスの移動と復帰、背景 `main` は inert）、`DetailSheet`。トーストは z-index 30 でシートより手前
- Biome は Svelte の `<script>` 内を字下げなしで整形する（置換で編集するときは注意）
- 開発用: `npm run dev` で `/?demo` を開くとサンプルデータが入る。`node scripts/screenshots.ts <出力先>`（開発サーバー起動中）で確認用スクリーンショット
- `Item.icon` / `Item.color` は `string` 型（復元データの未知 ID を保持するため）。表示時に `resolveIcon` / `resolveColor` を通す
- 以前の会話で素の HTML/JS 版を書きかけたが破棄済み（ファイルは残っていない）
- iPhone 実機でインストールするには HTTPS が必要。GitHub Pages で公開する（`.github/workflows/deploy.yml`: main の CI 成功後に `BASE_PATH=/since/` でビルドして公開）
- PWA: Service Worker は本番ビルドだけ登録（`src/main.ts` → `App` の `registerSW`、`src/app/pwa.ts`）。新バージョンは「更新」トースト（自動では消えない）。インストール案内は `InstallHint`（判定は `src/domain/install.ts`、閉じたら localStorage に記録）
- アプリアイコン: `node scripts/make-icons.ts` で `public/` に生成（自作 SVG → PNG）。形を変えたら再生成してコミット
- バージョン: `package.json` の version（設定シートに表示）。リリースごとに上げる
