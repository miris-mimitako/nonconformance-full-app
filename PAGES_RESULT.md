# GitHub Pages 対応結果

## 実装状況

GitHub Pages 向けの静的ビルドと GitHub Actions のデプロイ設定を追加した。公開先の予定 URL は https://miris-mimitako.github.io/nonconformance-full-app/ 。この作業では commit・push を行っていないため、GitHub Actions の実行と実際の公開 URL は未確認であり、公開はまだ完了していない。

- Pages 用ビルドではベースパスを `/nonconformance-full-app/` に設定する。通常ビルドと `npm run dev` は `/` のままとし、ローカル API への接続を維持する。
- Pages ではサーバーや DuckDB を使わず、架空案件 1 件と架空イベント 12 件の閲覧専用デモを表示する。画面にデモであること、API・データベースに接続しないこと、更新できないことを明示する。Pages 用 API は GET 以外を拒否する。
- `.github/workflows/pages.yml` は `master` への push または手動実行で依存関係のインストール、型検査、デモのテスト、Pages 用ビルドを実行し、`apps/web/dist` のみを Pages 成果物としてアップロードする。デプロイは `master` に限定する。
- 配信成果物にローカルの DuckDB データや環境設定を含めない。

## 公開する際の操作

1. GitHub リポジトリの Settings → Pages → Build and deployment → Source を **GitHub Actions** に設定する。
2. この変更を確認・commit したうえで `master` に push する。Actions の `Deploy GitHub Pages` の実行とデプロイ結果を確認する。リポジトリの環境保護設定に承認がある場合は、その設定に従う。
3. 上記の予定 URL を開き、公開デモと画面遷移を確認する。

設定の参考: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 検証結果

- `npm run typecheck`: 成功。
- `npm run build`: 成功。通常ビルドの HTML は `/assets/` を参照。
- `npm run build -w apps/web -- --mode pages`: 成功。HTML は `/nonconformance-full-app/assets/` の JavaScript と CSS を参照。
- `node --import tsx apps/web/test/pages-demo.test.ts`: 成功。各 GET ルート、架空イベント、書き込み拒否、不明案件、データの独立性を確認。
- `node --import tsx apps/web/test/progress.test.ts`: 成功。
- Vite の静的プレビューで公開用トップ、架空案件の詳細と工程、12 件のイベント、ハッシュ URL での再読み込みをブラウザー確認。HTML・JavaScript・CSS は HTTP 200。
- ローカル開発画面で既存案件とクイック起票を確認し、公開デモ表示が出ないことを確認。
- Pages の `dist` は HTML と JavaScript・CSS のみで、DuckDB、WAL、環境ファイル、鍵ファイルを含まないことを確認。
- `git diff --check`: 成功。Git の改行コードに関する警告あり。
- 両ビルドとも Vite の 500 kB 超のチャンク警告あり。ビルドは成功しているが、初回読み込みのサイズ改善余地がある。
- GitHub Actions 上の実行、実公開 URL、実環境の Pages 設定は、push していないため未確認。

## 主な変更ファイル

- `.github/workflows/pages.yml`: ビルドと Pages デプロイ。
- `apps/web/vite.config.ts`, `apps/web/src/globals.d.ts`: Pages 専用ビルド設定。
- `apps/web/src/App.tsx`, `apps/web/src/pagesDemo.ts`: 閲覧専用デモと架空データ。
- `apps/web/test/pages-demo.test.ts`: デモ API の検証。
- `README.md`: 公開方法とローカル開発の説明。
- `PAGES_RESULT.md`: 本結果。