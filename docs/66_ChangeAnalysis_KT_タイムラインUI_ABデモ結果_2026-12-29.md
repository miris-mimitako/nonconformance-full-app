# Change Analysis × KT法 タイムラインUI A/Bデモ結果

## URL構成（push・デプロイ後）

- トップ： https://miris-mimitako.github.io/nonconformance-full-app/
- A案： https://miris-mimitako.github.io/nonconformance-full-app/change-kt-a/
- B案： https://miris-mimitako.github.io/nonconformance-full-app/change-kt-b/
- 既存KTデモ： https://miris-mimitako.github.io/nonconformance-full-app/kt/
- 既存不具合調査デモ： https://miris-mimitako.github.io/nonconformance-full-app/demo/

## できること

- A案は横型タイムラインの変更イベントを選択し、関連する対照行・候補と、説明可能／矛盾／要仮定／未判定の対を確認できます。候補を選んで各対の判定を変更できます。空調設定変更には候補を割り当てず、未登録・未判定と表示します。
- B案はIS／IS NOT表の観点や変化を選択すると、縦型タイムラインの対応イベントを強調します。候補×4対の判定グリッドを常時表示し、各判定を変更できます。
- 両案の候補、イベント、初期判定と順位計算は同一です。矛盾が1件でもあれば棄却。保持候補を未判定数、次に仮定数の少ない順に並べ、同数ならH番号順とします。リセットで初期化し、再読み込みでも初期化します。
- 初期状態は保持2件（1位H1、2位H4）、棄却2件（H2・H3）、要仮定4判定です。H3は流出系として表示し、発生系と同一視しません。検出日12/21はデモ用に置いた架空の日時で、12/20のプログラム更新と発生開始の前後は不明です。
- 両画面は架空データを使う閲覧専用サンプルであり、操作状態の保存・送信・実データ連携はありません。A/Bの画面を切り替えた際も状態は共有・保存されません。

## 検証

- `npm run typecheck`：成功。
- `npm run build`：成功。
- `npm run build -w apps/web -- --mode pages`：成功。通常・Pagesビルドとも既存のチャンクサイズ警告あり。
- `node --import tsx apps/web/test/pages-demo.test.ts`：成功。
- Pagesビルドの生成物をローカル静的HTTPサーバーで配信し、Chromeのブラウザー自動操作でトップから各4デモへの遷移、A/B間の移動、両案の直接アクセス、既存KTデモの判定変更、既存デモのDEMO-101〜104の表示を確認。
- A案のイベント選択、対照行・候補の強調、判定変更による棄却と順位の変化、リセットとリロードを確認。B案の観点・変化選択とタイムライン連動、16判定の表示、判定変更による集計・順位の変化、リセットを確認。
- 390px幅で両案をブラウザー操作・画面確認し、ページ全体が横にはみ出さないこと、表やタイムライン内の横スクロールと判定操作、操作後の横スクロール位置の維持を確認。

## コミット対象ファイル

- `apps/web/pages-site.mjs`
- `apps/web/pages-change-kt/index.html`
- `apps/web/pages-change-kt/app.js`
- `apps/web/pages-change-kt/style.css`
- `docs/65_ChangeAnalysis_KT_タイムラインUI_AB提案_2026-12-29.md`
- `docs/依頼_Codex_ChangeAnalysis_KT_タイムラインUI_ABデモ_2026-12-29.md`
- `docs/66_ChangeAnalysis_KT_タイムラインUI_ABデモ結果_2026-12-29.md`（本ファイル）

追加依存はありません。対象外の未追跡ファイル `docs/00_不具合調査アプリ_統合レポート_2026-12-27.md` はコミットに含めず残しています。既存資料59〜65や本体アプリは変更していません。

公開先でのGitHub Actions完了と実画面は未確認です。コミットハッシュは本ファイルを含むコミットの作成前のため未確定です（`git log` 参照）。pushは依頼者がVS Codeのpushボタンで行います。
