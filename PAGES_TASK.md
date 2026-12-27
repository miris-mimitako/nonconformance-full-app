# GitHub Pages公開指示（Codex向け）

対象: D:\application\nonconformance-full-app
リポジトリ: https://github.com/miris-mimitako/nonconformance-full-app.git (master)
想定公開URL: https://miris-mimitako.github.io/nonconformance-full-app/

## 目的
不具合調査アプリのUIをGitHub Pagesで見れるようにする。

## 条件
- GitHub Pagesは静的ホスティング。Hono/DuckDBバックエンドは動かない前提。
- front (Vite) を静的ビルドして公開する。baseパスは /nonconformance-full-app/ 。
- APIが無い環境でも画面が見れるよう、デモデータ/モック、またはAPI未接続時の分かりやすい表示を入れる。白画面・無限ローディングにしない。
- ローカル開発 (npm run dev, localhost:5173 + API 3001) は壊さない。
- デプロイ方法は GitHub Actions か gh-pages ブランチか、適切な方を選ぶ。Actions推奨。
- Pages設定が必要な場合は、その手順を README か結果ファイルに明記する。
- 既存のUI改善（日本語化、工程ステッパー、タイムライン等）を壊さない。

## 完了条件
- typecheck / build 成功。
- 静的ビルド成果物が baseパスで正しく参照される。
- 変更を commit できる状態にする（commit/pushは司令塔がVS Codeボタンで行う場合がある。Codexがcommitしてもよいが、pushはしない）。
- 結果を PAGES_RESULT.md に書く: 採用方式、変更ファイル、Pages設定で必要な操作、公開URL、検証結果。

確認なしで進めてよい。秘密情報・環境変数・DuckDB実行時データは公開物に含めない。
