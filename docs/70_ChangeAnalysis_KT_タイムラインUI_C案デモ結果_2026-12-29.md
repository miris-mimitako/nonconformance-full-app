# Change Analysis × KT法 C案デモ 作業結果

## URL構成（push・デプロイ後）

- トップ： https://miris-mimitako.github.io/nonconformance-full-app/
- A案： https://miris-mimitako.github.io/nonconformance-full-app/change-kt-a/
- B案： https://miris-mimitako.github.io/nonconformance-full-app/change-kt-b/
- C案： https://miris-mimitako.github.io/nonconformance-full-app/change-kt-c/
- 既存KTデモ： https://miris-mimitako.github.io/nonconformance-full-app/kt/
- 既存不具合調査デモ： https://miris-mimitako.github.io/nonconformance-full-app/demo/

## 構成と操作

- 一目サマリーに問題・発生開始12/20・検出12/21（架空）、全4候補の保持／棄却数と全16判定の要仮定／未判定数、暫定首位と根拠、次確認キューを表示します。原因確定を意味しない旨を明記しています。
- X軸の期間帯・発生境界・検出線と、Y軸のラインB／共通／ラインA／流出・検出レーンで時期と対照を表示。E0〜E4は色・形・番号・日付・名称で区別し、E4を二重線下の流出系に配置しています。12/20のE4と発生開始は同日内の前後不明です。
- 4対カードにIS／IS NOT／違い／同じ点の確認状況／変更イベントを表示。根拠が与えられていない共通条件は未確認としています。E0空調は候補未登録（未判定）で、無関係と断定しません。共通レーンの配置は比較用の仮置きです。
- 発生系と流出系の候補を別枠に表示し、16判定バッジから編集できます。イベント・対・候補の選択は関連箇所に連動します。判定の変更で候補状態・順位・サマリー・次確認キューが更新され、リセットまたは再読み込みで初期状態に戻ります。保存・送信・実データ連携はありません。

## 初期状態と順位

- A/Bと同じ16判定：H1 `✓ ✓ ✓ ✓`、H2 `✓ ✕ △ ✓`、H3 `△ ✓ ✕ ✓`、H4 `✓ △ △ ?`（What／Where／When／Extentの順）。
- 保持2件（暫定1位H1、2位H4）、棄却2件（H2、H3）、要仮定4判定、未判定1判定。H3は流出系として別枠表示しますが、比較用の全体集計には資料67の裁定どおり含めます。
- 矛盾1件以上で棄却。保持候補は未判定数、次に要仮定数の少ない順です。同率首位と全棄却時は単独の最有力を表示しません。全対未判定の候補だけが残る場合も最有力を強制しません。

## 確認結果

- `npm run typecheck`、`npm run build`、`npm run build -w apps/web -- --mode pages`：成功。通常・Pagesビルドで既存のチャンクサイズ警告あり。
- 既存テスト `node --import tsx apps/web/test/pages-demo.test.ts`、`apps/web/test/progress.test.ts`、`apps/server/test/demoSeed.test.ts`：すべて成功。サーバーテストはメモリ内DBを使用。
- Pages生成物をローカル静的HTTPサーバーで配信し、Chrome自動操作でトップ→C、Cの直接アクセス、E0・E1・対照選択の連動、16判定とB案初期値の一致、判定変更後のサマリー／首位／キュー更新、リセット・リロードを確認。同率首位、全棄却、H3保持時の流出系別枠も確認しました。
- 390px幅でページ全体の横はみ出しなし、チャート内横スクロール位置の維持、44px以上の判定バッジ、判定変更とキーボード操作を確認しました。1280×900・1440×900では初期表示でサマリー、チャート、4対、候補ボードが画面内に収まることを確認。高さ800pxでは4対カードの下部まで見るため縦スクロールが必要です。
- A/Bの初期表示と判定変更、既存KTデモの判定変更、既存デモのDEMO-101〜104の表示を確認しました。

## コミット対象

- `apps/web/pages-site.mjs`
- `apps/web/pages-change-kt-c/index.html`
- `apps/web/pages-change-kt-c/app.js`
- `apps/web/pages-change-kt-c/style.css`
- `docs/67_ChangeAnalysis_KT_タイムラインUI_C案提案評価_2026-12-29.md`
- `docs/68_antigravity_C案_UI設計_2026-12-29.md`
- `docs/69_chatgpt_C案_ロジック設計_2026-12-29.md`
- `docs/依頼_Antigravity_C案UI設計_2026-12-29.md`
- `docs/依頼_ChatGPT_C案ロジック設計_2026-12-29.md`
- `docs/依頼_Codex_ChangeAnalysis_KT_C案デモ_2026-12-29.md`
- `docs/70_ChangeAnalysis_KT_タイムラインUI_C案デモ結果_2026-12-29.md`（本ファイル）

追加依存はありません。対象外の未追跡ファイル `docs/00_不具合調査アプリ_統合レポート_2026-12-27.md` はコミットに含めず残しています。既存資料と本体アプリは変更していません。

資料69で提案された系別の独立分母・根拠や属性辞書による本格的な評価・複合候補の登録は、資料67の裁定に従い今回のデモでは実装していません。公開先でのGitHub Actions完了と実画面は未確認です。コミットハッシュは本ファイルを含むコミット作成前のため未確定です（`git log`参照）。pushは依頼者がVS Codeのpushボタンで行います。
