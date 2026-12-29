# GitHub Pages 公開構成の作業結果（2026-12-29）

## 公開先（push・デプロイ後）

- トップ：https://miris-mimitako.github.io/nonconformance-full-app/
- デモ：https://miris-mimitako.github.io/nonconformance-full-app/demo/
- 資料59：https://miris-mimitako.github.io/nonconformance-full-app/reports/kt/
- 資料60：https://miris-mimitako.github.io/nonconformance-full-app/reports/kt/60/
- 資料61：https://miris-mimitako.github.io/nonconformance-full-app/reports/kt/61/
- 資料62：https://miris-mimitako.github.io/nonconformance-full-app/reports/kt/62/
- 資料63：https://miris-mimitako.github.io/nonconformance-full-app/reports/kt/63/

旧デモURLはトップと同じURLであり、トップをナビゲーションに変更するため旧デモ表示はなくなります。リダイレクトはありません。旧URLのハッシュ／クエリ付き深いリンクの互換対応はしていません。

## 保存・変更ファイル

- README.md、package-lock.json
- apps/web/package.json、apps/web/vite.config.ts、apps/web/pages-site.mjs、apps/web/pages-site.d.mts
- docs/ の資料43〜63、本結果ファイル64、関連依頼ファイル（FTAレビュー論文、FMEA役割、その他RCA手法、条件分岐手順、KT法アプリ、本依頼）。詳細な名前はこの結果ファイルを含むcommit（git log参照）を参照。

資料43〜63と指定の依頼ファイルはすべて存在します。対象外の未追跡ファイル `docs/00_不具合調査アプリ_統合レポート_2026-12-27.md` は既存状態のままコミット対象外としました。

## 確認結果

- `npm run typecheck`：成功。
- `npm run build`：成功。
- `npm run build -w apps/web -- --mode pages`：成功。通常・Pagesビルドでチャンクサイズ警告あり。
- `node --import tsx apps/web/test/pages-demo.test.ts`：成功。4案件、イベント48件、仮説12件、検証10件、仮説と検証の対応および書き込み拒否を確認。
- 静的HTTPサーバーでトップ、デモおよび資料59〜63の各URLへの直接アクセスはすべてHTTP 200。各URLにindex.htmlを生成しており、SPAフォールバックに依存しません。
- ブラウザー操作環境が利用できなかったため、DEMO-101〜104の実画面表示、H/V番号・要約・クリックハイライト、プロセス表示、画面のリロード操作は未確認です。デモ本体コードとデータは変更していません。
- Pagesへの実デプロイ、Actionsと公開画面の確認は未実施です。

コミット：この結果ファイルを含むcommit（git log参照）。pushは依頼者がVS Codeのpushボタンで実行します。
