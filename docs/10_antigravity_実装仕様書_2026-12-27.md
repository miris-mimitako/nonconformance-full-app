# 不具合調査・再発防止アプリ 実装仕様書（Codex実装開始用）

> **文書種別**: 実装仕様書（単一正本・Codex渡信用）  
> **作成日**: 2026-12-27  
> **対象リポジトリ名（推奨）**: `defect-investigation-app`  
> **前提正本**: `00_report.md`、`07_ページ機能一覧_統合_2026-12-27.md`、`06_antigravity_ページ別機能詳細_2026-12-27.md`、`03_antigravity_実装寄り機能要件_2026-12-27.md`

---

## Codexへの指示（この仕様書の読み方・実装順序・完了条件）

### 1. この仕様書の読み方
- 本書は **Vite (React + TypeScript) + Hono (Node.js + TypeScript) + DuckDB (`@duckdb/node-api`)** により、コマンド1つ（`npm run dev`）で起動・動作する「不具合調査・再発防止アプリ」のMVPを実装するための完全仕様である。
- **不変条件（絶対に削らない核）**:
  1. **構造化された判断再現性**: `観察事実 → 仮説（反証条件・棄却保持）→ 検証計画・結果 → 証拠（版固定）→ 原因判断（発生＋流出分離）→ 対策（修正／是正／予防）→ 効果確認（事前定義基準）→ 横展開判定（非適用理由必須）→ 承認ゲート → 再利用カード化`
  2. **2トラック運用**: `LIGHTWEIGHT`（軽量）と `FULL_8D`（フル8D・CAPA）。重大度 `S1/S2`・顧客流出・法規安全・再発案件では軽量トラックへの設定・降格をバックエンドAPIで禁止する。
  3. **イベントタイムライン（新規必須）**: 不具合発生前後に「何が行われていたか（製造・検査・設計変更・材料・設備・出荷/顧客・調査活動）」を時系列グラフで俯瞰できるビューを `P-07B`（`/cases/:caseId/event-timeline`）としてMVPに含める。
  4. **AIの線引き**: MVPでは **AI/外部LLM呼び出しを一切使わず** 閉ループが100%回ることを完了条件とする。原因断定・効果判定・承認の自動化は実装しない。
  5. **ガード条件は必ずバックエンド（Honoサービス層）で強制する**: フロントのボタン非活性は補助であり、API単体呼び出しでも不正な状態遷移・根拠なし原因確定・理由なし横展開除外・職務分離違反・権限外閲覧を `400`/`403`/`409` で拒否すること。
- **型の一元管理**: すべてのリクエスト／レスポンス型・enum・Zodスキーマは `packages/shared` に定義し、`apps/server` と `apps/web` の双方から `@shared/*` で参照すること。重複定義を禁止する。

### 2. 実装順序の厳守
- 第11章の **Milestone M0 → M8（T01〜T18）** の順序で1タスクずつ実装し、各タスクの完了条件コマンド（`npm run typecheck`, `npm run db:reset`, `npm run test` 等）を通してから次タスクへ進むこと。
- 第5章の DuckDB DDL はそのまま実行できる SQL として記述済みである。DuckDB固有の制約（`FOREIGN KEY` DDLを避けアプリ層検証＋直列化書き込みキューを使う方針）を独自判断で変更しないこと。

### 3. MVP完了条件（Definition of Done）
1. Windows環境（Node.js 22 LTS）で `npm install && npm run db:reset && npm run dev` を実行し、エラーなくフロント（`http://localhost:5173`）とバック（`http://localhost:3001`）が同時起動すること。
2. 第1章 1.3節の「MVP閉ループ検証シナリオ」がブラウザ操作のみで完走し、全ガード条件（G0〜G5、G3-R、証拠削除禁止、職務分離）が仕様通りに発火・通過すること。
3. デモ案件 `INC-2026-0084` のイベントタイムライン（`/cases/case-0084/event-timeline`）に発生前後のイベントがレーン別に描画され、発生時点縦線・ズーム／パン・期間切替・フィルタ・詳細ドロワー・新規イベント登録・代替テーブル表示が動作すること。
4. `npm run typecheck && npm run test && npm run build` が全件パスすること。

---

## 1. 概要とMVP範囲

### 1.1 目的と対象ロール
製造業・ハードウェア開発の現場で不具合が発生した際、受付・封じ込め・観察事実の記録・仮説検証・原因判断・恒久対策・効果確認・横展開・承認・過去トラ化までを一気通貫で構造化管理し、**第三者が後から判断を再現できる業務Webアプリ** を構築する。

| ロールID | ロール名 | 主な責務（06定義を踏襲） | MVPでの扱い |
|---|---|---|---|
| `REP` | 起票者／現場担当 | 発生報告、写真添付、事実ログ追記、割当タスク実施 | 実装（デモ切替可） |
| `INV` | 調査担当（設計・製造・技術） | タイムライン・イベント記録、仮説/検証、RCA、対策実施、証拠・ピン登録 | 実装（デモ切替可） |
| `LEAD` | 案件リーダー／品証（QA） | トリアージ、2トラック判定、影響/封じ込め統括、ゲート申請、横展開統括、過去トラ公開 | 実装（デモ切替可） |
| `APPR` | 承認者（品証長・設計長等） | 各段階ゲート承認／差戻し、封じ込め解除承認、再オープン承認（職務分離適用） | 実装（デモ切替可） |
| `VIEW` | 社内閲覧者（関連部門・経営） | ACL許可範囲の閲覧、質問コメント（`INFERENCE`）投稿、ダッシュボード閲覧 | 実装（デモ切替可） |
| `ADM` | システム管理者 | ユーザー/グループ/マスタ/承認ルート/SLA設定、監査ログ閲覧・検証 | 実装（デモ切替可） |
| `EXT` | 協力会社／顧客限定（Phase 3） | 自社関連公開項目のみ限定閲覧・回答 | **後回し**（型とACL列のみ予約） |

### 1.2 2トラック運用のルール
- **`LIGHTWEIGHT`（軽量トラック）**: 重大度 `S3/S4` かつ 顧客流出なし かつ 法規安全影響なし かつ 初発案件にのみ適用可。G1承認省略・G2原因認定承認省略（発生原因1件＋証拠1件で対策へ進行可）・G3/G4は1段階承認で閉鎖可。途中から `FULL_8D` へ昇格可。
- **`FULL_8D`（フル8D・CAPAトラック）**: `S1/S2`、顧客流出あり、法規安全影響あり、再発案件（`reopen_count > 0` または再発リンクあり）では **強制適用**。全段階ゲート（G0〜G4・G3-R）と発生/流出双方のRCA、事前定義効果基準、横展開判定を必須とする。

### 1.3 全18ページ＋イベントタイムラインのMVP範囲判定表

`07_ページ機能一覧_統合_2026-12-27.md` の18ページに、新規必須のイベントタイムライン（`P-07B`）を加えた **全19画面単位** のMVP区分を以下に確定する。

| ID | ページ名 | URLパス | 07基準 | MVP実装区分 | MVPで実装する範囲 / 削る場合の理由と代替 |
|---|---|---|---|---|---|
| **P-01** | マイワーク・ホーム | `/` | ◎ | **完全実装** | 担当タスク一覧、承認待ちキュー、期限超過・効果確認待ち件数、担当案件、クイック起票導線 |
| **P-02** | 通知センター・SLAアラート | `/notifications` | ○ | **最小実装** | アプリ内通知一覧・既読化・リンク遷移・期限超過判定バッチ（起動時＋定期）。メール/Teams/Slack外部送信は後回し（代替：アプリ内通知＋コンソールログ出力フック） |
| **P-03** | 発生受付・トリアージ | `/triage` | ○ | **完全実装** | 未トリアージ発生一覧、同一図番の重複候補表示、新規案件昇格（2トラック判定・リーダー割当）、既存案件への多対一統合、却下（理由必須） |
| **P-04** | クイック起票・発生登録 | `/cases/new` | ◎ | **完全実装** | 2分最小入力＋5W2H/Is-IsNot展開、事実/推測分離、写真即添付、下書き保存（`DRAFT`＋`localStorage`自動退避）、同一図番重複警告 |
| **P-05** | 不具合案件一覧 | `/cases` | ◎ | **完全実装** | テーブル一覧、ファセットフィルタ（状態/トラック/重大度/図番/工程/期限超過/再発）、ソート、CSVダウンロード |
| **P-06** | 案件ホーム（概要・影響・封じ込め） | `/cases/:caseId` | ◎ | **完全実装** | 8Dステッパー、次ゲート未達チェック診断バー、D1体制、D2問題定義、影響範囲テーブル（図面Rev固定）、封じ込め処置＋解除管理、再オープン実行 |
| **P-07** | 調査タイムライン | `/cases/:caseId/timeline` | ◎ | **完全実装** | 6種別分離（事実/測定/ヒアリング/推測/決定/システム）、観測時刻 vs 登録時刻、追記訂正履歴（上書き禁止）、証拠リンク、仮説/タスクへの1クリック昇格、P-07Bへの投影フラグ |
| **P-07B** | **イベントタイムライン（新規必須）** | `/cases/:caseId/event-timeline` | 新規必須 | **完全実装** | 発生前後イベントのレーン別グラフ（ECharts custom series）、点＋期間バー、発生時点縦線、ズーム/パン、期間切替、フィルタ、詳細ドロワー、手動追加＋CSV取込＋他エンティティ自動投影、代替表切替 |
| **P-08** | 仮説・検証・RCA | `/cases/:caseId/rca` | ◎ | **完全実装** | 仮説カード（成立条件・予測・反証条件・支持/棄却/保留、棄却保持）、検証レコード（条件・合否基準・実測・証拠）、2系統RCAツリー（発生/流出/寄与）、停止警戒ワード警告、G2申請 |
| **P-09** | 対策・効果確認・標準更新 | `/cases/:caseId/actions` | ◎ | **完全実装** | 対策3区分（修正/是正/予防）＋性質タグ（予防/検出/管理）、担当1名・期限・D5事前検証、効果確認基準の事前定義＆判定（職務分離）、標準/FMEA更新タスク、G3/G4申請 |
| **P-10** | 証拠台帳・図面/写真ビューワ | `/cases/:caseId/evidence` | ◎ | **完全実装** | 証拠台帳（原本ローカル保存＋SHA-256＋試料ID＋図面Rev固定）、画像/PDF表示、正規化 `0..1000` 座標ピン・矩形アノテーション（SVGオーバーレイ）、引用中削除禁止、DL監査記録。大判DZIタイリングと自動EXIF黒塗りは後回し（代替：画像ズーム＋手動「顧客提出可否」フラグ） |
| **P-11** | 横展開管理・トラッカー | `/cases/:caseId/yokoten`, `/yokoten` | ◎ | **完全実装** | 案件内横展開リスト（対象種別・適用/非適用＋理由必須・担当1名・期限・完了証跡）＋全社横断トラッカー。図面RAG自動推薦は後回し（代替：同一製品群・過去案件からの手動追加＋CSV一括登録） |
| **P-12** | 承認レビュー・版比較 | `/approvals`, `/cases/:caseId/approvals/:reqId` | ◎ | **完全実装** | 承認待ちキュー、申請スナップショットJSON表示＋前回版とのフィールドDiff、自動ゲート診断、承認（職務分離強制）／差戻し（理由必須）。MFA再認証は後回し（代替：承認実行時の確認ダイアログ＋セッション再検証） |
| **P-13** | 8D/CAPAレポート出力 | `/cases/:caseId/reports` | ◎ | **完全実装** | 承認済スナップショット（v1/v2/v3）または未承認DRAFT透かし付き8DレポートのHTML印刷（ブラウザPDF保存）＋Markdown/JSON/CSVエクスポート、社内版／顧客提出版（内部ログ・非公開証拠除外）切替、出力履歴記録。Excel書式埋込は後回し（代替：CSV＋印刷最適化HTML/PDF） |
| **P-14** | 統合検索・類似事例検索 | `/search` | ○ | **最小実装** | DuckDB全文（`ILIKE`＋トークン検索）＋構造化ファセット検索（図番/工程/4M/故障モード/状態）＋再利用カード検索＋採否フィードバック記録。ベクトルRAG・画像類似は後回し（代替：構造化＋キーワード複合スコア順） |
| **P-15** | 再利用カード（過去トラ） | `/lessons`, `/lessons/:lessonId` | △ | **最小実装** | クローズ時に必須登録する再利用カードの一覧・詳細・検索・適用境界（適用条件/適用外条件/1行チェック）・元案件再発時の自動警告バナー。図面RAG逆引きは後回し |
| **P-16** | 品質分析ダッシュボード | `/analytics` | △ | **最小実装** | ステータス別滞留数、期限超過数、効果確認待ち数、横展開未完数、4M別原因パレート（ECharts棒グラフ）、グラフクリック→P-05ドリルダウン。COPQ・生産母数連携は後回し（代替：案件件数ベースの再発件数表示） |
| **P-17** | システム管理 | `/admin` | ◎ | **最小実装** | デモユーザー・ロール・グループ一覧、重要度/SLAルール表示・編集、承認ルート設定、マスタ辞書（工程・4M・故障モード・イベント種別・停止警戒ワード）の追加/編集。IdP/PLM/LLM Gateway連携は後回し（設定UIプレースホルダのみ表示） |
| **P-18** | 監査ログ・改ざん検証 | `/admin/audit` | ◎ | **完全実装** | 全イベント監査ログ検索・変更前後JSON Diff表示・変更理由表示・ハッシュチェーン整合性検証ボタン・CSV出力、および案件内監査タブ |

### 1.4 MVPで「動く閉ループ」のエンドツーエンド検証シナリオ
Codexは実装完了後、以下の手順で1案件が完全に閉ループすることを検証する。

1. **`REP`（現場・田中）で起票（P-04）**: タイトル「GR-400 ドライブフランジ軸 軸受嵌合部 焼付き異音」、図番 `DWG-2026-0412` Rev.`C`、観察事実と初期推測を別欄に入力、現場写真をアップロードして `DRAFT → TRIAGE`（G0）へ提出。
2. **`LEAD`（品証・佐藤）でトリアージ（P-03）**: 重複確認後、重大度 `S1`・顧客流出あり→強制 `FULL_8D` で `TRIAGE → CONTAINMENT`（G0-S）へ確定。
3. **`LEAD` で影響範囲・封じ込め登録（P-06）＋イベントタイムライン確認（P-07B）**: 対象ロット・図面版 `Rev.C` 固定、出荷停止・全数選別を登録。P-07B で「Rev.B→C公差変更」「外注研削加工」「受入検査」「出荷」「不具合検出」の前後関係を確認・イベント追記。G1申請 → **`APPR`（品証長・鈴木）** が P-12 で承認（`v1`固定、`CONTAINMENT → INVESTIGATING`）。
4. **`INV`（設計・高橋）で調査ログ（P-07）・証拠アノテーション（P-10）・仮説検証＆RCA（P-08）**:
   - タイムラインに `FACT` / `MEASUREMENT` を追記し証拠へリンク。P-10 で写真/図面上に `0..1000` 座標ピンを打つ。
   - 仮説H1（グリース不足）を検証結果付きで `REJECTED`（棄却保持）、仮説H2（公差厳格化後の外注研削ドレッシング周期未追従）を検証結果付きで `CONFIRMED`（支持）。
   - RCAで **発生原因（OCCURRENCE）** と **流出原因（ESCAPE）** それぞれに末端ノードを作成し、支持仮説・証拠を紐付け。`LEAD` が G2申請 → `APPR` が P-12 で承認（`v2-a`固定、`INVESTIGATING → ACTION_PLANNING`）。
5. **`LEAD` / `INV` で対策・効果基準・横展開計画（P-09 / P-11）**:
   - 発生原因・流出原因それぞれに `CORRECTIVE` 対策（担当1名・期限・D5事前検証計画）を紐付け。
   - 効果確認の指標・観測期間・必要母数・合否基準・再開条件を **事前定義**。
   - P-11 で横展開先3件を登録（2件：`APPLICABLE`、1件：`NOT_APPLICABLE`＋非適用理由20文字以上）。
   - `LEAD` が G3申請 → `APPR` が承認（`v2`固定、`ACTION_PLANNING → ACTION_EXECUTING`）。
6. **実施・封じ込め解除・効果確認・横展開完了・クローズ（P-06 / P-09 / P-11 / P-12 / P-13 / P-15）**:
   - 全恒久対策を証跡付きで `COMPLETED` → 封じ込め解除承認（G3-R）→ `EFFECTIVENESS_AND_YOKOTEN` へ移行。
   - 対策実施者以外の確認者が効果確認を証跡付きで `PASSED` 判定。横展開対象2件を完了証跡付きで `COMPLETED`。標準更新完了。再利用カード作成。
   - `LEAD` が G4クローズ申請 → `APPR` が承認（`v3`固定、`CLOSED`、再利用カード公開）。
   - P-13 で承認済 `v3` の社内版／顧客提出版レポートを出力。P-18 で一連の監査ログとハッシュチェーン `VERIFIED` を確認。

---

## 2. 技術スタックと選定理由

### 2.1 採用技術一覧（推奨1本化＋代替候補）

| 領域 | 採用技術・パッケージ | バージョン方針 | 選定理由 | 代替候補（不採用理由） |
|---|---|---|---|---|
| **ランタイム** | **Node.js 22 LTS** | `>=22.0.0 <23` | Windows標準対応、`@duckdb/node-api` の公式prebuiltバイナリ対応、Web標準Fetch/Crypto完備、Codex/npmエコシステムとの互換性が最も安定 | Bun / Deno（Windows環境でのネイティブアドオン・DuckDB互換リスク回避） |
| **言語** | **TypeScript** | `^5.7.2` | フロント・バック・共有スキーマの厳密型共有により実装ズレを防止 | JavaScript（大規模状態遷移・ガードの型安全性不足） |
| **フロント基盤** | **Vite + React** | `vite ^6.0.0`, `react ^18.3.1` | 高速HMR、`/api` プロキシが数行で完結、React 18は全UI/チャート系パッケージとの互換性が最も安定 | Next.js（確定方針外・Honoバックエンドと責務重複） |
| **バックエンド** | **Hono + `@hono/node-server`** | `hono ^4.6.14`, `@hono/node-server ^1.13.7` | 軽量・高速・型安全、Web標準Request/Responseベースでテスト（`app.request()`）が容易、本番静的配信も同一プロセス完結 | Express（型定義・Asyncエラーハンドリングが旧世代） |
| **DBエンジン** | **DuckDB** | ファイルDB `data/defect.duckdb` | 確定方針。分析集計（P-16）やイベントタイムライン範囲クエリ（P-07B）が単一ファイルDBで超高速に動作 | SQLite / PostgreSQL（確定方針外） |
| **DuckDBドライバ** | **`@duckdb/node-api`** | `^1.2.1-alpha.17` または最新 `^1.2.0` 安定版（`npm install @duckdb/node-api`） | **DuckDB公式Neoクライアント**。Windows x64/arm64 向け prebuilt バイナリ同梱（C++ビルドツール/Python不要）、ネイティブ `async/await` 対応 | `duckdb` / `duckdb-async`（旧C++バインディングで非推奨化・Windowsビルド失敗リスク高） |
| **ルーティング** | **React Router** (`react-router-dom`) | `^6.28.0` | ネストルート（`/cases/:caseId/*` 案件ワークスペース共通レイアウト）が直感的で型安定 | TanStack Router（コード生成設定が増えMVP初期コスト増） |
| **サーバ状態管理** | **TanStack Query** (`@tanstack/react-query`) | `^5.62.7` | キャッシュ、再検証、mutation後の関連クエリ無効化（状態遷移後の即時再描画）が標準化できる | Redux Toolkit（ボイラープレート過多） |
| **スタイリング** | **Tailwind CSS + `lucide-react`** | `tailwindcss ^3.4.17`, `lucide-react ^0.468.0` | 業務テーブル・バッジ・ドロワーを高速実装でき、v3.4系はVite設定・生成コードの安定性が極めて高い | MUI / Ant Design（バンドル肥大・独自カスタマイズ制約） |
| **フォーム＆検証** | **Zod + React Hook Form** | `zod ^3.24.1`, `react-hook-form ^7.54.2`, `@hookform/resolvers ^3.9.1` | `packages/shared` のZodスキーマを Hono API入力検証とReactフォーム検証で完全共有 | Yup / Valibot（Honoミドルウェア・エコシステム事例の豊富さでZod優位） |
| **グラフ・可視化** | **Apache ECharts (`echarts`)** | `^5.6.0` | イベントタイムライン（`custom` series + `markLine` + `dataZoom`）と品質分析パレート図（P-16）を単一ライブラリで高描画性能・Apache-2.0で実現 | `vis-timeline`（DOM負荷・分析グラフ別途必要。第8章で詳細比較） |
| **同時起動** | **`concurrently` + `tsx`** | `concurrently ^9.1.2`, `tsx ^4.19.2` | Windows PowerShell/CMD問わず `npm run dev` 一発で Vite と Hono（watch付）を色分け同時起動 | Turborepo / tmux（Windows環境での追加依存不要な最小構成優先） |
| **テスト** | **Vitest** | `^2.1.8` | Viteと共通設定、高速実行。Hono `app.request()` による実DuckDBファイル（一時ファイル/`:memory:`）統合テストが容易 | Jest（ESM/TS設定が煩雑） |
| **CSV解析/出力** | **`papaparse`** | `^5.4.1`（＋`@types/papaparse`） | イベントタイムラインCSV一括取込（P-07B）および案件/監査ログCSV出力でクォート・日本語UTF-8 BOMを安全に処理 | 手書きsplit（カンマ・改行入りセルで破損） |

### 2.2 DuckDB特有の制約と実装上の必須ルール

DuckDBはOLAP向け組み込みDBであり、PostgreSQLやMySQLと同じ感覚で扱うと実行時エラーを起こす。以下を **コード規約として必須化** する。

1. **単一ファイル・単一プロセス書き込みロック**:
   - 同一の `data/defect.duckdb` ファイルに対して複数プロセスが同時に `READ_WRITE` で開くことはできない（例：`npm run dev` 起動中に別ターミナルで `npm run db:seed` を実行するとロックエラーになる）。
   - **対策**: `apps/server/src/db/client.ts` で **`DuckDBInstance` をプロセス内シングルトン** で管理し、さらにプロセス内の同時リクエストによるトランザクション競合を防ぐため、書き込み系処理はすべて **`withWriteLock(fn)`（Promiseチェーン直列化ミューテックス）** を経由する。
2. **`FOREIGN KEY` DDL制約は使わない（最重要）**:
   - DuckDBは `UPDATE` を内部的に `DELETE + INSERT` として処理する場合があり、子テーブルから参照される親行（例：`cases` の `status` 更新）を `UPDATE` しただけで誤った `FOREIGN KEY constraint violated` を投げることがある。また `ON DELETE CASCADE` も制限が多い。
   - **対策**: DDLでは **`PRIMARY KEY` / `UNIQUE` / `NOT NULL` / `CHECK`** のみを定義し、外部参照整合性（例：`case_id` が `cases` に存在するか、引用中 `evidence_id` の削除禁止）は **サービス層トランザクション内で明示検証** する。
3. **トランザクション制御**:
   - 複数テーブル更新（例：承認実行＝`approval_steps` 更新 ＋ `approvals` 更新 ＋ `cases` 状態遷移 ＋ `case_snapshots` 固定 ＋ `audit_logs` 追記）は必ず `withTransaction(conn, async () => { ... })`（`BEGIN TRANSACTION` 〜 `COMMIT` / エラー時 `ROLLBACK`）で原子的に実行する。
4. **型マッピング（`TIMESTAMPTZ` / `JSON` / `UUID` / `BIGINT`）**:
   - **主キー・外部参照ID**: `VARCHAR`（UUID v4文字列または可読ID `case-0084`）。`UUID` 型よりJS文字列との往復が単純でバグがない。
   - **日時**: `VARCHAR`（ISO-8601 UTC形式 `YYYY-MM-DDTHH:mm:ss.sssZ`）を標準とする。ISO-8601 UTC文字列は辞書順＝時刻順のため、DuckDB上の範囲検索（`occurred_at >= $1 AND occurred_at <= $2`）や `ORDER BY` がそのまま正しく機能し、かつ `@duckdb/node-api` の `DuckDBTimestampTZValue` 型変換バグを完全に回避できる。日数の差分計算時はSQL側で `CAST(occurred_at AS TIMESTAMPTZ)` を使用する。
   - **JSON構造体**: `VARCHAR`（JSON文字列、アプリ層で `JSON.stringify` / `JSON.parse` ＋ Zod検証）として格納する（DuckDBの `JSON` 拡張依存や更新時の型変換エラーを回避）。
   - **数値・`BIGINT`**: `COUNT(*)` や `audit_id` 等で `@duckdb/node-api` が返す `bigint` 値は、`apps/server/src/db/client.ts` の共通ヘルパ `serializeValue()` で必ず `Number` へ正規化してからJSONレスポンスを返す（`JSON.stringify` の `Do not know how to serialize a BigInt` エラー防止）。
5. **マイグレーション管理**:
   - `apps/server/src/db/migrations/` に連番SQL（`001_init.sql` 等）を配置し、`schema_migrations (version VARCHAR PRIMARY KEY, applied_at VARCHAR NOT NULL)` テーブルで適用済みを管理する。`npm run db:init` は冪等に未適用SQLのみ実行する。
6. **バックアップ方法**:
   - `CHECKPOINT;` 実行後に `data/defect.duckdb` と `data/uploads/` をタイムスタンプ付きフォルダへコピーする（`npm run db:backup` を用意）。

---

## 3. プロジェクト構成

### 3.1 推奨リポジトリ構成（npm workspaces モノレポ）

単一リポジトリ内で **`packages/shared`（共有型・Zod・定数）・`apps/server`（Hono + DuckDB）・`apps/web`（Vite + React）** の3ワークスペースに分離する。追加ツール（pnpm/Turborepo等）を必要とせず、Node.js標準の `npm workspaces` のみでWindows環境で確実に動作する。

```text
defect-investigation-app/
├── package.json                          # ルート workspace 定義・同時起動/DB/テストscripts
├── tsconfig.base.json                    # 共通 TypeScript コンパイラ設定
├── .env.example                          # 環境変数テンプレート（.env は .gitignore）
├── .gitignore
├── data/                                 # 実行時ローカル永続領域（.gitignore、.gitkeepのみ配置）
│   ├── defect.duckdb                     # DuckDB 単一ファイルDB
│   ├── backups/                          # バックアップ出力先
│   └── uploads/                          # 証拠原本ファイル（{tenant}/{sha[0:2]}/{sha}.{ext}）
├── packages/
│   └── shared/                           # 共有型・enum・Zodスキーマ・状態遷移定義
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                  # バレルエクスポート
│           ├── enums.ts                  # CaseStatus, Role, TrackType, EventCategory 等の定数
│           ├── schemas/
│           │   ├── auth.ts               # User, SecurityContext
│           │   ├── case.ts               # Occurrence, Case, AffectedItem, Containment
│           │   ├── investigation.ts      # TimelineLog, EventItem, Hypothesis, Verification, RcaNode
│           │   ├── action.ts             # ActionItem, EffectivenessCheck, YokotenItem, StdUpdate
│           │   ├── evidence.ts           # EvidenceFile, Annotation (0..1000 BBox)
│           │   ├── approval.ts           # ApprovalRequest, ApprovalStep, CaseSnapshot
│           │   ├── knowledge.ts          # LessonLearned, SimilarityFeedback, Notification
│           │   └── admin.ts              # MasterItem, AuditLog, ApiErrorResponse
│           └── workflow/
│               ├── transitions.ts        # 許可遷移マップ・2トラックルール
│               └── stopWords.ts          # デフォルトRCA停止警戒ワード定数
├── apps/
│   ├── server/                           # Hono API + DuckDB バックエンド
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts                  # Nodeサーバ起動エントリ（@hono/node-server）
│   │       ├── app.ts                    # Honoアプリ生成（テストからも直接import）
│   │       ├── config.ts                 # 環境変数パース（Zod検証）
│   │       ├── db/
│   │       │   ├── client.ts             # DuckDBInstanceシングルトン・withWriteLock・withTransaction・型正規化
│   │       │   ├── migrate.ts            # schema_migrations 適用スクリプト
│   │       │   ├── seed.ts               # 初期シード投入スクリプト（デモユーザー・マスタ・2案件・イベント）
│   │       │   ├── reset.ts              # DBファイル削除→init→seed
│   │       │   ├── backup.ts             # CHECKPOINT + ファイルコピー
│   │       │   └── migrations/
│   │       │       └── 001_init.sql      # 全テーブルCREATE TABLE + INDEX
│   │       ├── middleware/
│   │       │   ├── auth.ts               # X-Demo-User-Id / Cookie 認証・SecurityContext解決
│   │       │   ├── rbac.ts               # requireRole / assertCaseAccess（ACL Pre-filter）
│   │       │   └── errorHandler.ts       # 統一エラーJSON（400/401/403/404/409/500）
│   │       ├── services/
│   │       │   ├── auditService.ts       # 追記専用監査ログ＋SHA-256ハッシュチェーン計算/検証
│   │       │   ├── gateService.ts        # G0〜G5 / G3-R ガード評価エンジン＋不足項目診断
│   │       │   ├── snapshotService.ts    # 案件スナップショット凍結・SHA-256算出・版間Diff
│   │       │   ├── evidenceService.ts    # SHA-256重複排除・ローカル保存・引用中削除ガード
│   │       │   ├── eventTimelineService.ts # events取得＋他エンティティ投影マージ＋CSV取込
│   │       │   ├── notificationService.ts  # 通知生成・SLA超過スキャン
│   │       │   └── reportService.ts      # 8D/CAPA社内版・顧客提出版サニタイズ＆HTML/Markdown出力
│   │       ├── routes/
│   │       │   ├── auth.ts               # /api/auth/*
│   │       │   ├── mywork.ts             # /api/mywork
│   │       │   ├── notifications.ts      # /api/notifications/*
│   │       │   ├── occurrences.ts        # /api/occurrences/*
│   │       │   ├── cases.ts              # /api/cases/* (本体・影響範囲・封じ込め・状態遷移)
│   │       │   ├── timeline.ts           # /api/cases/:caseId/timeline/*
│   │       │   ├── events.ts             # /api/cases/:caseId/events/*
│   │       │   ├── rca.ts                # /api/cases/:caseId/(hypotheses|verifications|rca)/*
│   │       │   ├── actions.ts            # /api/cases/:caseId/(actions|effectiveness|std-updates)/*
│   │       │   ├── evidence.ts           # /api/cases/:caseId/evidence/* + /api/evidence/:fileId/*
│   │       │   ├── yokoten.ts            # /api/cases/:caseId/yokoten/* + /api/yokoten
│   │       │   ├── approvals.ts          # /api/approvals/* + /api/cases/:caseId/approvals/*
│   │       │   ├── reports.ts            # /api/cases/:caseId/reports/*
│   │       │   ├── search.ts             # /api/search/*
│   │       │   ├── lessons.ts            # /api/lessons/*
│   │       │   ├── analytics.ts          # /api/analytics/*
│   │       │   ├── admin.ts              # /api/admin/*
│   │       │   └── audit.ts              # /api/audit/*
│   │       └── __tests__/
│   │           ├── closedLoop.test.ts    # 起票〜クローズ閉ループ統合テスト
│   │           ├── gates.test.ts         # 全ガード条件・職務分離・権限テスト
│   │           ├── eventTimeline.test.ts # イベントタイムライン投影・CSV・範囲クエリテスト
│   │           └── auditChain.test.ts    # 監査ログハッシュチェーン改ざん検知テスト
│   └── web/                              # Vite + React + TypeScript フロントエンド
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts                # /api プロキシ・エイリアス設定
│       ├── tailwind.config.js
│       ├── postcss.config.js
│       ├── index.html
│       └── src/
│           ├── main.tsx
│           ├── App.tsx                   # BrowserRouter + QueryClientProvider + Routes
│           ├── index.css
│           ├── lib/
│           │   ├── apiClient.ts          # fetchラッパー（X-Demo-User-Id付与・エラー整形）
│           │   ├── authStore.ts          # デモユーザー切替状態（localStorage永続）
│           │   └── formatters.ts         # 日時（JST/UTC）・ステータスラベル・バッジ色
│           ├── components/
│           │   ├── layout/
│           │   │   ├── AppShell.tsx      # サイドバー＋上部バー（検索・起票・通知・ロール切替）
│           │   │   ├── CaseWorkspaceLayout.tsx # 案件共通ヘッダ・8Dステッパー・タブ・ゲート診断バー
│           │   │   └── GuardBanner.tsx   # 未達ガード項目リスト・エラー表示共通コンポーネント
│           │   ├── evidence/
│           │   │   └── AnnotatableViewer.tsx # 画像/PDF表示＋0..1000 SVGアノテーション
│           │   ├── timeline/
│           │   │   ├── EventTimelineChart.tsx  # ECharts custom series ラッパー
│           │   │   ├── EventDetailDrawer.tsx   # クリック時イベント詳細ドロワー
│           │   │   ├── EventFormModal.tsx      # イベント手動追加/編集モーダル
│           │   │   ├── EventCsvImportModal.tsx # CSV一括取込モーダル
│           │   │   └── eventChartTransform.ts  # APIデータ→EChartsOption純粋変換関数
│           │   └── common/
│           │       ├── StatusBadge.tsx
│           │       ├── EmptyState.tsx
│           │       └── ConfirmReasonModal.tsx  # 理由必須（20文字以上等）確認モーダル
│           └── pages/
│               ├── MyWorkPage.tsx              # P-01
│               ├── NotificationsPage.tsx       # P-02
│               ├── TriagePage.tsx              # P-03
│               ├── QuickCreatePage.tsx         # P-04
│               ├── CasesListPage.tsx           # P-05
│               ├── CaseHomePage.tsx            # P-06
│               ├── CaseTimelinePage.tsx        # P-07
│               ├── CaseEventTimelinePage.tsx   # P-07B（新規必須）
│               ├── CaseRcaPage.tsx             # P-08
│               ├── CaseActionsPage.tsx         # P-09
│               ├── CaseEvidencePage.tsx        # P-10
│               ├── YokotenPage.tsx             # P-11（案件内＆横断両対応）
│               ├── ApprovalsPage.tsx           # P-12（横断キュー＆レビュー詳細）
│               ├── CaseReportsPage.tsx         # P-13
│               ├── SearchPage.tsx              # P-14
│               ├── LessonsPage.tsx             # P-15（一覧＆詳細）
│               ├── AnalyticsPage.tsx           # P-16
│               ├── AdminPage.tsx               # P-17
│               └── AuditLogsPage.tsx           # P-18
```

### 3.2 主要ファイルの責務表

| パス | 責務 |
|---|---|
| `packages/shared/src/schemas/*` | API入出力・DBレコード・UIフォーム共通のZodスキーマと推論TypeScript型 |
| `apps/server/src/db/client.ts` | DuckDB接続シングルトン、書き込みミューテックス、`withTransaction`、`BigInt`正規化 |
| `apps/server/src/services/gateService.ts` | G0〜G5およびG3-Rのガード判定を一元実装。`evaluateGate(caseId, gateType)` が `{ ok, blockers[], warnings[] }` を返す |
| `apps/server/src/services/auditService.ts` | 追記専用ログ挿入・直前 `record_hash` 取得・SHA-256連鎖計算・検証 |
| `apps/server/src/services/eventTimelineService.ts` | `events` テーブルと他テーブル（`occurrences`, `containments`, `timeline_logs`, `std_updates`）の投影統合およびCSV一括検証登録 |
| `apps/web/src/components/layout/CaseWorkspaceLayout.tsx` | P-06〜P-13の共通ヘッダ、8Dステッパー、現在ステージから次ゲートまでの不足項目リアルタイム表示 |
| `apps/web/src/components/timeline/eventChartTransform.ts` | `EventTimelineResponse` → `EChartsOption` の純粋変換関数（Vitestで単体テスト可能に分離） |

### 3.3 命名規則・importエイリアス・`.env.example`

- **命名規則**:
  - DBテーブル・カラム：`snake_case`（例：`drawing_revision_code`, `occurred_at`）
  - JSON APIレスポンス・TypeScript型プロパティ：`camelCase`（DB層→サービス層で明示変換、または `snake_case` 統一。**本書では混乱を防ぐため、API JSONとTS型はすべて `camelCase`、SQLカラムは `snake_case` に統一し、`apps/server/src/db/mapper.ts` で一括変換する**）
  - Reactコンポーネント：`PascalCase.tsx`、ユーティリティ・サービス：`camelCase.ts`
- **importエイリアス**:
  - `@shared/*` → `packages/shared/src/*`（`apps/server` と `apps/web` 双方の `tsconfig.json` および `vite.config.ts` で解決）
  - `@/*` → `apps/web/src/*`（フロント内）

#### `.env.example`（リポジトリルート配置）
```dotenv
# === Server ===
PORT=3001
HOST=127.0.0.1
NODE_ENV=development

# === Web (Vite) ===
VITE_PORT=5173
VITE_API_TARGET=http://127.0.0.1:3001

# === Storage (Windows/Linux互換のためスラッシュ区切り相対パス推奨) ===
DUCKDB_PATH=./data/defect.duckdb
UPLOADS_DIR=./data/uploads
MAX_UPLOAD_MB=25

# === Auth (MVP: デモユーザー切替モード) ===
AUTH_MODE=demo
DEFAULT_DEMO_USER_ID=user-lead-sato
TENANT_ID=MFG_CORP_A

# === Feature Flags (MVPではすべてfalse) ===
ENABLE_AI_COPILOT=false
ENABLE_DRAWING_RAG=false
```

---

## 4. `package.json` scripts

### 4.1 ルート `package.json`

```json
{
  "name": "defect-investigation-app",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": {
    "node": ">=22.0.0 <23.0.0"
  },
  "workspaces": [
    "packages/shared",
    "apps/server",
    "apps/web"
  ],
  "scripts": {
    "dev": "concurrently -k -n API,WEB -c cyan,magenta \"npm --workspace=apps/server run dev\" \"npm --workspace=apps/web run dev\"",
    "build": "npm --workspace=packages/shared run build && npm --workspace=apps/server run build && npm --workspace=apps/web run build",
    "start": "npm --workspace=apps/server run start",
    "db:init": "npm --workspace=apps/server run db:init",
    "db:seed": "npm --workspace=apps/server run db:seed",
    "db:reset": "npm --workspace=apps/server run db:reset",
    "db:backup": "npm --workspace=apps/server run db:backup",
    "typecheck": "npm --workspace=packages/shared run typecheck && npm --workspace=apps/server run typecheck && npm --workspace=apps/web run typecheck",
    "lint": "eslint packages apps --ext .ts,.tsx",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "concurrently": "^9.1.2",
    "eslint": "^9.17.0",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

### 4.2 各ワークスペースの `package.json` 要点

#### `packages/shared/package.json`
```json
{
  "name": "@defect-app/shared",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "main": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json --noEmit",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "zod": "^3.24.1"
  }
}
```

#### `apps/server/package.json`
```json
{
  "name": "@defect-app/server",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "db:init": "tsx src/db/migrate.ts",
    "db:seed": "tsx src/db/seed.ts",
    "db:reset": "tsx src/db/reset.ts",
    "db:backup": "tsx src/db/backup.ts",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@defect-app/shared": "*",
    "@duckdb/node-api": "^1.2.1-alpha.17",
    "@hono/node-server": "^1.13.7",
    "@hono/zod-validator": "^0.4.2",
    "dotenv": "^16.4.7",
    "hono": "^4.6.14",
    "papaparse": "^5.4.1",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/node": "^22.10.2",
    "@types/papaparse": "^5.3.15",
    "tsx": "^4.19.2"
  }
}
```

#### `apps/web/package.json`
```json
{
  "name": "@defect-app/web",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --port 5173 --strictPort",
    "build": "tsc -p tsconfig.json --noEmit && vite build",
    "preview": "vite preview --port 5173",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@defect-app/shared": "*",
    "@hookform/resolvers": "^3.9.1",
    "@tanstack/react-query": "^5.62.7",
    "echarts": "^5.6.0",
    "lucide-react": "^0.468.0",
    "papaparse": "^5.4.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-hook-form": "^7.54.2",
    "react-router-dom": "^6.28.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/papaparse": "^5.3.15",
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "vite": "^6.0.0"
  }
}
```

### 4.3 `apps/web/vite.config.ts`（`/api` プロキシ定義）

```ts
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '../..'), '');
  const apiTarget = env.VITE_API_TARGET || 'http://127.0.0.1:3001';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@shared': path.resolve(__dirname, '../../packages/shared/src'),
      },
    },
    server: {
      port: Number(env.VITE_PORT || 5173),
      strictPort: true,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
```

### 4.4 scripts 一覧と初回セットアップ手順

| コマンド | 用途 | 実行前提 |
|---|---|---|
| `npm run db:init` | `001_init.sql` 等の未適用マイグレーションを冪等実行 | サーバ停止中（DuckDBロック回避） |
| `npm run db:seed` | デモユーザー6名・マスタ・デモ案件2件（前後イベント12件含む）を投入 | `db:init` 済・サーバ停止中 |
| `npm run db:reset` | `data/defect.duckdb` を削除し `db:init` → `db:seed` を一括実行 | サーバ停止中 |
| `npm run db:backup` | `CHECKPOINT` 後に `data/backups/YYYYMMDD_HHmmss/` へDB・証拠を複製 | サーバ停止中 |
| `npm run dev` | Hono API (`:3001`) ＋ Vite Web (`:5173`) を同時起動 | `db:init` 済（未初期化時はサーバ起動時に自動 `migrate` 実行） |
| `npm run typecheck` | 全ワークスペースの厳格TS型検査 | 随時 |
| `npm run test` | Vitest（単体＋Hono API統合テスト）実行 | 随時（テストは一時DBファイル使用のためdevと競合しない） |
| `npm run build` | shared検証・server JSビルド・web静的アセットビルド | 随時 |
| `npm run start` | 本番相当モード：Honoが `:3001` で `/api/*` と `apps/web/dist` を単一ポート配信 | `npm run build` 済 |

#### 初回セットアップ手順（Windows PowerShell）
```powershell
git clone <repo-url> defect-investigation-app
cd defect-investigation-app
Copy-Item .env.example .env
npm install
npm run db:reset
npm run dev
# → ブラウザで http://localhost:5173 を開く（APIは http://127.0.0.1:3001/api/health で確認）
```

---

## 5. DuckDBスキーマ

### 5.1 設計規約（DuckDB専用最適化）
- **主キー**: 監査ログ（`seq_audit_id` 連番 `BIGINT`）以外は `VARCHAR`（UUID v4 またはシード用可読ID）。
- **外部キー制約**: 第2章2.2節の理由により DDL には `FOREIGN KEY` を記述せず、コメントで参照先を明示し、サービス層トランザクション内で存在・参照整合性を検証する。
- **日時**: すべて ISO-8601 UTC 文字列（`YYYY-MM-DDTHH:mm:ss.sssZ`）を `VARCHAR` で格納。
- **楽観ロック**: 同時更新が起きる主要テーブル（`cases`, `hypotheses`, `actions`, `yokoten_items`, `effectiveness_checks`）に `version INTEGER NOT NULL DEFAULT 1` を持ち、更新時に `WHERE id = $1 AND version = $2` で競合検知する（不一致時は `409 VERSION_CONFLICT`）。
- **論理削除**: 物理 `DELETE` は行わず、`is_deleted BOOLEAN NOT NULL DEFAULT FALSE`, `deleted_at VARCHAR`, `deleted_by VARCHAR`, `delete_reason VARCHAR` で管理する（`audit_logs` および `timeline_logs` は論理削除自体も禁止）。

### 5.2 全テーブル定義（`apps/server/src/db/migrations/001_init.sql` 実行可能SQL）

```sql
-- =====================================================================
-- 001_init.sql : 不具合調査・再発防止アプリ DuckDB スキーマ（MVP完全版）
-- 規約: FKはDuckDBのUPDATE制約誤発火回避のためサービス層で強制検証する
-- =====================================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR PRIMARY KEY,
  applied_at  VARCHAR NOT NULL
);

CREATE SEQUENCE IF NOT EXISTS seq_audit_id START 1;

-- 1. ユーザー・ロール・グループ
CREATE TABLE IF NOT EXISTS users (
  user_id             VARCHAR PRIMARY KEY,
  tenant_id           VARCHAR NOT NULL,
  display_name        VARCHAR NOT NULL,
  email               VARCHAR NOT NULL UNIQUE,
  department          VARCHAR NOT NULL,
  role                VARCHAR NOT NULL CHECK (role IN ('REP','INV','LEAD','APPR','VIEW','EXT','ADM')),
  max_classification  VARCHAR NOT NULL DEFAULT 'INTERNAL'
                        CHECK (max_classification IN ('INTERNAL','CONFIDENTIAL','CUSTOMER_NDA','EXPORT_CONTROL')),
  groups_json         VARCHAR NOT NULL DEFAULT '[]', -- JSON string[] 例: ["QA","DESIGN_G2","PLANT_A"]
  supplier_code       VARCHAR,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          VARCHAR NOT NULL
);

-- 2. 汎用マスタ（工程・4M・故障モード・イベント種別・停止警戒ワード・製品）
CREATE TABLE IF NOT EXISTS masters (
  master_id     VARCHAR PRIMARY KEY,
  tenant_id     VARCHAR NOT NULL,
  category      VARCHAR NOT NULL CHECK (category IN (
                  'PROCESS','FOUR_M','FAILURE_MODE','EVENT_TYPE','STOP_WORD','PRODUCT','PLANT'
                )),
  code          VARCHAR NOT NULL,
  label         VARCHAR NOT NULL,
  meta_json     VARCHAR NOT NULL DEFAULT '{}', -- 色コード・レーン順・補足属性等
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    VARCHAR NOT NULL,
  updated_at    VARCHAR NOT NULL,
  UNIQUE (tenant_id, category, code)
);

-- 3. 重要度・2トラック・SLAルールマスタ
CREATE TABLE IF NOT EXISTS sla_rules (
  rule_id               VARCHAR PRIMARY KEY,
  tenant_id             VARCHAR NOT NULL,
  severity              VARCHAR NOT NULL CHECK (severity IN ('S1','S2','S3','S4')),
  force_full_8d         BOOLEAN NOT NULL DEFAULT FALSE,
  containment_sla_hours INTEGER NOT NULL,
  rca_sla_days          INTEGER NOT NULL,
  close_sla_days        INTEGER NOT NULL,
  require_g1_approval   BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at            VARCHAR NOT NULL,
  UNIQUE (tenant_id, severity)
);

-- 4. 承認ルート定義マスタ
CREATE TABLE IF NOT EXISTS approval_routes (
  route_id                VARCHAR PRIMARY KEY,
  tenant_id               VARCHAR NOT NULL,
  gate_type               VARCHAR NOT NULL CHECK (gate_type IN ('G1','G2','G3','G3_RELEASE','G4','G5_REOPEN')),
  track_type              VARCHAR NOT NULL CHECK (track_type IN ('LIGHTWEIGHT','FULL_8D')),
  min_severity            VARCHAR NOT NULL CHECK (min_severity IN ('S1','S2','S3','S4')),
  approver_roles_json     VARCHAR NOT NULL, -- 例: ["APPR"] または ["LEAD","APPR"]
  require_separation      BOOLEAN NOT NULL DEFAULT TRUE,
  is_active               BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at              VARCHAR NOT NULL
);

-- 5. 発生事象（Occurrence：複数発生を1案件へ多対一統合可能）
CREATE TABLE IF NOT EXISTS occurrences (
  occurrence_id         VARCHAR PRIMARY KEY,
  occurrence_number     VARCHAR NOT NULL UNIQUE, -- 例: OCC-2026-0084-1
  tenant_id             VARCHAR NOT NULL,
  case_id               VARCHAR,                 -- FK: cases(case_id) 受付統合後にセット
  title                 VARCHAR NOT NULL,
  observed_fact         VARCHAR NOT NULL,        -- 観察事実（Fact）
  initial_inference     VARCHAR NOT NULL DEFAULT '', -- 初動推測（事実と分離）
  discovery_channel     VARCHAR NOT NULL CHECK (discovery_channel IN (
                          'CUSTOMER','IN_PROCESS','RECEIVING','TEST','MARKET','AUDIT'
                        )),
  occurred_at           VARCHAR NOT NULL,        -- 推定発生/事象発生日時
  detected_at           VARCHAR NOT NULL,        -- 発見日時
  location              VARCHAR NOT NULL,
  product_code          VARCHAR,
  drawing_number        VARCHAR,
  drawing_revision_code VARCHAR,
  lot_number            VARCHAR,
  qty_defective         INTEGER NOT NULL DEFAULT 1,
  is_scope_unknown      BOOLEAN NOT NULL DEFAULT FALSE,
  preliminary_severity  VARCHAR NOT NULL CHECK (preliminary_severity IN ('S1','S2','S3','S4')),
  customer_impact       BOOLEAN NOT NULL DEFAULT FALSE,
  safety_regulatory     BOOLEAN NOT NULL DEFAULT FALSE,
  classification        VARCHAR NOT NULL DEFAULT 'INTERNAL'
                          CHECK (classification IN ('INTERNAL','CONFIDENTIAL','CUSTOMER_NDA','EXPORT_CONTROL')),
  triage_status         VARCHAR NOT NULL DEFAULT 'PENDING'
                          CHECK (triage_status IN ('PENDING','LINKED','REJECTED')),
  reject_reason         VARCHAR,
  reported_by           VARCHAR NOT NULL,        -- FK: users(user_id)
  created_at            VARCHAR NOT NULL
);

-- 6. 不具合案件本体（Case）
CREATE TABLE IF NOT EXISTS cases (
  case_id                 VARCHAR PRIMARY KEY,
  case_number             VARCHAR NOT NULL UNIQUE, -- 例: INC-2026-0084
  tenant_id               VARCHAR NOT NULL,
  track_type              VARCHAR NOT NULL CHECK (track_type IN ('LIGHTWEIGHT','FULL_8D')),
  status                  VARCHAR NOT NULL CHECK (status IN (
                            'DRAFT','TRIAGE','CONTAINMENT','INVESTIGATING','RCA_APPROVAL',
                            'ACTION_PLANNING','ACTION_APPROVAL','ACTION_EXECUTING',
                            'EFFECTIVENESS_AND_YOKOTEN','CLOSE_APPROVAL','CLOSED','REOPENED','CANCELLED'
                          )),
  severity                VARCHAR NOT NULL CHECK (severity IN ('S1','S2','S3','S4')),
  urgency                 VARCHAR NOT NULL DEFAULT 'HIGH' CHECK (urgency IN ('CRITICAL','HIGH','MEDIUM','LOW')),
  customer_impact         BOOLEAN NOT NULL DEFAULT FALSE,
  safety_regulatory       BOOLEAN NOT NULL DEFAULT FALSE,
  classification          VARCHAR NOT NULL DEFAULT 'INTERNAL'
                            CHECK (classification IN ('INTERNAL','CONFIDENTIAL','CUSTOMER_NDA','EXPORT_CONTROL')),
  allowed_groups_json     VARCHAR NOT NULL DEFAULT '["QA","DESIGN_G2","MFG_A"]',
  allowed_suppliers_json  VARCHAR NOT NULL DEFAULT '[]',
  title                   VARCHAR NOT NULL,
  problem_fact            VARCHAR NOT NULL,      -- D2 確定現象（事実）
  five_w_two_h_json       VARCHAR NOT NULL DEFAULT '{}', -- {what,where,when,who,whyNotKnown,how,howMany}
  is_is_not_json          VARCHAR NOT NULL DEFAULT '{}', -- {isScope,isNotScope,unknowns}
  occurred_at             VARCHAR NOT NULL,      -- 推定発生時点（イベントタイムライン基準線）
  detected_at             VARCHAR NOT NULL,      -- 検出時点（イベントタイムライン基準線）
  owner_user_id           VARCHAR NOT NULL,      -- FK: users(user_id) 案件リーダー1名
  team_member_ids_json    VARCHAR NOT NULL DEFAULT '[]',
  containment_due_at      VARCHAR,
  target_close_at         VARCHAR,
  current_snapshot_ver    INTEGER NOT NULL DEFAULT 0,
  reopen_count            INTEGER NOT NULL DEFAULT 0,
  parent_case_id          VARCHAR,               -- 再発・統合元案件
  cancel_reason           VARCHAR,
  version                 INTEGER NOT NULL DEFAULT 1,
  created_by              VARCHAR NOT NULL,
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL
);

-- 7. 影響範囲（Affected Items：発生時図面版固定）
CREATE TABLE IF NOT EXISTS affected_items (
  item_id                 VARCHAR PRIMARY KEY,
  case_id                 VARCHAR NOT NULL,      -- FK: cases(case_id)
  product_code            VARCHAR NOT NULL,
  product_name            VARCHAR NOT NULL DEFAULT '',
  drawing_number          VARCHAR NOT NULL,
  drawing_revision_code   VARCHAR NOT NULL,      -- 例: 'C'（発生時固定）
  drawing_revision_id     VARCHAR,               -- 将来図面RAG/PLM不変ID
  lot_range               VARCHAR NOT NULL DEFAULT '',
  serial_range            VARCHAR NOT NULL DEFAULT '',
  process_code            VARCHAR NOT NULL DEFAULT '',
  equipment_code          VARCHAR NOT NULL DEFAULT '',
  scope_status            VARCHAR NOT NULL DEFAULT 'CONFIRMED_IN'
                            CHECK (scope_status IN ('CONFIRMED_IN','CONFIRMED_OUT','UNCONFIRMED')),
  qty_wip                 INTEGER NOT NULL DEFAULT 0,
  qty_stock               INTEGER NOT NULL DEFAULT 0,
  qty_shipped             INTEGER NOT NULL DEFAULT 0,
  qty_contained           INTEGER NOT NULL DEFAULT 0,
  customer_code           VARCHAR,
  notes                   VARCHAR NOT NULL DEFAULT '',
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL
);

-- 8. 暫定封じ込め（Containment：解除独立管理）
CREATE TABLE IF NOT EXISTS containments (
  containment_id          VARCHAR PRIMARY KEY,
  case_id                 VARCHAR NOT NULL,      -- FK: cases(case_id)
  containment_type        VARCHAR NOT NULL CHECK (containment_type IN (
                            'SHIP_HOLD','STOCK_QUARANTINE','SORTING_100','TEMP_INSPECTION','CUSTOMER_NOTICE','NOT_REQUIRED'
                          )),
  description             VARCHAR NOT NULL,
  not_required_reason     VARCHAR,
  owner_user_id           VARCHAR NOT NULL,
  due_date                VARCHAR,
  qty_inspected           INTEGER NOT NULL DEFAULT 0,
  qty_ok                  INTEGER NOT NULL DEFAULT 0,
  qty_ng                  INTEGER NOT NULL DEFAULT 0,
  disposition             VARCHAR NOT NULL DEFAULT 'PENDING'
                            CHECK (disposition IN ('PENDING','SCRAP','REWORK','CONCESSION','MIXED')),
  release_condition       VARCHAR NOT NULL DEFAULT '',
  status                  VARCHAR NOT NULL DEFAULT 'ACTIVE'
                            CHECK (status IN ('ACTIVE','RELEASE_REQUESTED','RELEASED')),
  released_at             VARCHAR,
  released_by             VARCHAR,
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL
);

-- 9. 調査タイムライン（P-07：追記専用・事実と推測分離）
CREATE TABLE IF NOT EXISTS timeline_logs (
  log_id                    VARCHAR PRIMARY KEY,
  case_id                   VARCHAR NOT NULL,    -- FK: cases(case_id)
  entry_type                VARCHAR NOT NULL CHECK (entry_type IN (
                              'FACT','MEASUREMENT','INTERVIEW','INFERENCE','DECISION','SYSTEM_EVENT'
                            )),
  occurred_at               VARCHAR NOT NULL,    -- 現場観測・発生時刻
  created_at                VARCHAR NOT NULL,    -- システム登録時刻（サーバ生成）
  author_user_id            VARCHAR NOT NULL,
  sample_id                 VARCHAR,
  body_markdown             VARCHAR NOT NULL,
  measurements_json         VARCHAR NOT NULL DEFAULT '[]', -- [{label,value,unit,instrument}]
  supersedes_log_id         VARCHAR,             -- 訂正元log_id（上書きせず追記）
  correction_reason         VARCHAR,
  internal_only             BOOLEAN NOT NULL DEFAULT FALSE,
  promote_to_event_timeline BOOLEAN NOT NULL DEFAULT FALSE -- TRUE時P-07Bへ自動投影
);

-- 10. イベントタイムライン用イベント（P-07B：発生前後相関グラフ）
CREATE TABLE IF NOT EXISTS events (
  event_id                VARCHAR PRIMARY KEY,
  case_id                 VARCHAR NOT NULL,      -- FK: cases(case_id)
  tenant_id               VARCHAR NOT NULL,
  lane_category           VARCHAR NOT NULL CHECK (lane_category IN (
                            'DESIGN_CHANGE','MATERIAL_LOT','MANUFACTURING','EQUIPMENT',
                            'INSPECTION','SHIPMENT_CUSTOMER','DEFECT_EVENT','INVESTIGATION'
                          )),
  event_type_code         VARCHAR NOT NULL,      -- masters(EVENT_TYPE)コード
  title                   VARCHAR NOT NULL,
  description             VARCHAR NOT NULL DEFAULT '',
  start_at                VARCHAR NOT NULL,      -- 点イベントは start_at のみ（end_at = NULL）
  end_at                  VARCHAR,               -- 期間イベントは end_at >= start_at
  fact_type               VARCHAR NOT NULL DEFAULT 'FACT' CHECK (fact_type IN ('FACT','INFERENCE')),
  severity_flag           VARCHAR NOT NULL DEFAULT 'INFO' CHECK (severity_flag IN ('INFO','CHANGE','ANOMALY','CRITICAL')),
  source_system           VARCHAR NOT NULL DEFAULT 'MANUAL'
                            CHECK (source_system IN ('MANUAL','CSV_IMPORT','SYSTEM_PROJECTED')),
  source_entity_type      VARCHAR,               -- 例: 'TIMELINE_LOG','OCCURRENCE','CONTAINMENT','STD_UPDATE'
  source_entity_id        VARCHAR,
  product_code            VARCHAR,
  lot_number              VARCHAR,
  equipment_code          VARCHAR,
  drawing_revision_code   VARCHAR,
  evidence_file_id        VARCHAR,               -- FK: evidence_files(file_id)
  created_by              VARCHAR NOT NULL,
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL,
  is_deleted              BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (end_at IS NULL OR end_at >= start_at)
);

-- 11. 仮説（Hypotheses：反証条件・棄却保持）
CREATE TABLE IF NOT EXISTS hypotheses (
  hypothesis_id           VARCHAR PRIMARY KEY,
  case_id                 VARCHAR NOT NULL,      -- FK: cases(case_id)
  code                    VARCHAR NOT NULL,      -- 例: H1, H2
  title                   VARCHAR NOT NULL,
  mechanism_desc          VARCHAR NOT NULL,
  precondition            VARCHAR NOT NULL DEFAULT '',
  prediction              VARCHAR NOT NULL DEFAULT '',
  falsification_criteria  VARCHAR NOT NULL DEFAULT '', -- 反証条件
  status                  VARCHAR NOT NULL DEFAULT 'UNVERIFIED'
                            CHECK (status IN ('UNVERIFIED','VERIFYING','CONFIRMED','REJECTED','ON_HOLD')),
  decision_reason         VARCHAR,
  owner_user_id           VARCHAR NOT NULL,
  source_log_id           VARCHAR,               -- P-07からの昇格元
  ai_suggested            BOOLEAN NOT NULL DEFAULT FALSE,
  version                 INTEGER NOT NULL DEFAULT 1,
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL
);

-- 12. 検証計画・結果（Verifications）
CREATE TABLE IF NOT EXISTS verifications (
  verification_id     VARCHAR PRIMARY KEY,
  case_id             VARCHAR NOT NULL,
  hypothesis_id       VARCHAR NOT NULL,          -- FK: hypotheses(hypothesis_id)
  test_method         VARCHAR NOT NULL,
  procedure_version   VARCHAR NOT NULL DEFAULT '',
  repro_condition     VARCHAR NOT NULL,
  sample_info         VARCHAR NOT NULL DEFAULT '',
  control_sample_info VARCHAR NOT NULL DEFAULT '', -- 良品対照条件
  pass_fail_criteria  VARCHAR NOT NULL,          -- 事前合否基準
  actual_result       VARCHAR,
  verdict             VARCHAR NOT NULL DEFAULT 'PLANNED'
                        CHECK (verdict IN ('PLANNED','IN_PROGRESS','SUPPORTS','REFUTES','INCONCLUSIVE')),
  executed_by         VARCHAR,
  executed_at         VARCHAR,
  created_at          VARCHAR NOT NULL,
  updated_at          VARCHAR NOT NULL
);

-- 13. 根本原因分析ノード（RCA：発生/流出/寄与の複数分岐ツリー）
CREATE TABLE IF NOT EXISTS rca_nodes (
  rca_node_id                 VARCHAR PRIMARY KEY,
  case_id                     VARCHAR NOT NULL,
  parent_node_id              VARCHAR,           -- NULLはルート現象直下
  cause_stream                VARCHAR NOT NULL CHECK (cause_stream IN ('OCCURRENCE','ESCAPE','CONTRIBUTING')),
  four_m_category             VARCHAR NOT NULL CHECK (four_m_category IN (
                                'MAN','MACHINE','MATERIAL','METHOD','MEASUREMENT','ENVIRONMENT','MANAGEMENT'
                              )),
  depth                       INTEGER NOT NULL DEFAULT 1,
  statement                   VARCHAR NOT NULL,
  is_root_cause               BOOLEAN NOT NULL DEFAULT FALSE,
  supported_by_hypothesis_id  VARCHAR,           -- FK: hypotheses(hypothesis_id)
  stop_word_override_reason   VARCHAR,           -- 停止警戒ワードヒット時の除外理由
  created_by                  VARCHAR NOT NULL,
  created_at                  VARCHAR NOT NULL,
  updated_at                  VARCHAR NOT NULL
);

-- 14. 対策・タスク（Actions：3区分＋性質分類＋担当1名）
CREATE TABLE IF NOT EXISTS actions (
  action_id             VARCHAR PRIMARY KEY,
  case_id               VARCHAR NOT NULL,
  action_type           VARCHAR NOT NULL CHECK (action_type IN (
                          'CORRECTION','CORRECTIVE','PREVENTIVE','INVESTIGATION_TASK'
                        )),
  control_nature        VARCHAR NOT NULL DEFAULT 'PREVENTION'
                          CHECK (control_nature IN ('PREVENTION','DETECTION','ADMIN')),
  title                 VARCHAR NOT NULL,
  plan_detail           VARCHAR NOT NULL,
  pre_verify_plan       VARCHAR NOT NULL DEFAULT '', -- D5 事前検証計画
  pre_verify_result     VARCHAR,                     -- D5 事前検証結果
  side_effect_check     VARCHAR NOT NULL DEFAULT '', -- 副作用確認
  assignee_user_id      VARCHAR NOT NULL,            -- 担当1名必須
  due_date              VARCHAR NOT NULL,
  status                VARCHAR NOT NULL DEFAULT 'OPEN'
                          CHECK (status IN ('OPEN','IN_PROGRESS','COMPLETED','CANCELLED')),
  completion_note       VARCHAR,
  completed_at          VARCHAR,
  version               INTEGER NOT NULL DEFAULT 1,
  created_by            VARCHAR NOT NULL,
  created_at            VARCHAR NOT NULL,
  updated_at            VARCHAR NOT NULL
);

-- 15. 原因⇔対策 多対多紐付け
CREATE TABLE IF NOT EXISTS rca_action_links (
  rca_node_id   VARCHAR NOT NULL,
  action_id     VARCHAR NOT NULL,
  created_at    VARCHAR NOT NULL,
  PRIMARY KEY (rca_node_id, action_id)
);

-- 16. 効果確認（Effectiveness Checks：実施前事前定義）
CREATE TABLE IF NOT EXISTS effectiveness_checks (
  check_id              VARCHAR PRIMARY KEY,
  case_id               VARCHAR NOT NULL,
  metric_definition     VARCHAR NOT NULL,        -- 評価指標
  target_lots_or_sample VARCHAR NOT NULL,        -- 対象ロット・必要母数
  observation_start     VARCHAR,
  observation_end       VARCHAR NOT NULL,        -- 観測期間終了予定日
  pass_criteria         VARCHAR NOT NULL,        -- 合否基準
  reopen_criteria       VARCHAR NOT NULL,        -- 効果未達時の再開条件
  actual_measurement    VARCHAR,
  verdict               VARCHAR NOT NULL DEFAULT 'PENDING'
                          CHECK (verdict IN ('PENDING','MONITORING','PASSED','FAILED')),
  verified_by           VARCHAR,                 -- 対策実施者以外（職務分離）
  verified_at           VARCHAR,
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            VARCHAR NOT NULL,
  updated_at            VARCHAR NOT NULL
);

-- 17. 横展開管理（Yokoten Items）
CREATE TABLE IF NOT EXISTS yokoten_items (
  yokoten_id        VARCHAR PRIMARY KEY,
  case_id           VARCHAR NOT NULL,
  target_type       VARCHAR NOT NULL CHECK (target_type IN ('PRODUCT','PART_DRAWING','LINE_PROCESS','PLANT','SUPPLIER')),
  target_code       VARCHAR NOT NULL,
  target_name       VARCHAR NOT NULL,
  drawing_number    VARCHAR,
  applicability     VARCHAR NOT NULL DEFAULT 'PENDING'
                      CHECK (applicability IN ('PENDING','APPLICABLE','NOT_APPLICABLE')),
  exclusion_reason  VARCHAR,                     -- NOT_APPLICABLE時は20文字以上必須
  action_summary    VARCHAR NOT NULL DEFAULT '',
  assignee_user_id  VARCHAR,
  due_date          VARCHAR,
  status            VARCHAR NOT NULL DEFAULT 'PENDING'
                      CHECK (status IN ('PENDING','IN_PROGRESS','COMPLETED','LINKED_SUBCASE')),
  linked_subcase_id VARCHAR,
  completion_note   VARCHAR,
  completed_at      VARCHAR,
  version           INTEGER NOT NULL DEFAULT 1,
  created_at        VARCHAR NOT NULL,
  updated_at        VARCHAR NOT NULL
);

-- 18. 標準・FMEA・教育更新タスク（D7）
CREATE TABLE IF NOT EXISTS std_updates (
  update_id                   VARCHAR PRIMARY KEY,
  case_id                     VARCHAR NOT NULL,
  doc_type                    VARCHAR NOT NULL CHECK (doc_type IN (
                                'DRAWING','FMEA','CONTROL_PLAN','WORK_STD','INSPECTION_STD','TRAINING'
                              )),
  doc_number                  VARCHAR NOT NULL,
  doc_title                   VARCHAR NOT NULL,
  before_rev                  VARCHAR NOT NULL DEFAULT '',
  after_rev                   VARCHAR NOT NULL DEFAULT '',
  fmea_before_ap              VARCHAR,           -- 例: S8/O4/D6 AP=H
  fmea_after_ap               VARCHAR,           -- 例: S8/O2/D3 AP=L
  assignee_user_id            VARCHAR NOT NULL,
  due_date                    VARCHAR NOT NULL,
  status                      VARCHAR NOT NULL DEFAULT 'OPEN'
                                CHECK (status IN ('OPEN','COMPLETED','DEFERRED_APPROVED')),
  completed_at                VARCHAR,
  created_at                  VARCHAR NOT NULL,
  updated_at                  VARCHAR NOT NULL
);

-- 19. 証拠ファイル（原本不変・SHA-256重複排除）
CREATE TABLE IF NOT EXISTS evidence_files (
  file_id               VARCHAR PRIMARY KEY,
  tenant_id             VARCHAR NOT NULL,
  case_id               VARCHAR NOT NULL,
  file_category         VARCHAR NOT NULL CHECK (file_category IN (
                          'PHOTO','FRACTURE','DRAWING','MEASUREMENT_DATA','TEST_REPORT','CUSTOMER_DOC','OTHER'
                        )),
  original_filename     VARCHAR NOT NULL,
  mime_type             VARCHAR NOT NULL,
  size_bytes            BIGINT NOT NULL,
  sha256                VARCHAR NOT NULL,
  storage_rel_path      VARCHAR NOT NULL,        -- data/uploads からの相対パス
  sample_id             VARCHAR,
  lot_number            VARCHAR,
  comparison_type       VARCHAR NOT NULL DEFAULT 'NG' CHECK (comparison_type IN ('NG','OK_CONTROL','REFERENCE')),
  drawing_number        VARCHAR,
  drawing_revision_code VARCHAR,
  capture_condition     VARCHAR NOT NULL DEFAULT '',
  captured_at           VARCHAR,
  classification        VARCHAR NOT NULL DEFAULT 'INTERNAL'
                          CHECK (classification IN ('INTERNAL','CONFIDENTIAL','CUSTOMER_NDA','EXPORT_CONTROL')),
  external_visible      BOOLEAN NOT NULL DEFAULT FALSE, -- 顧客提出版に含めるか
  superseded_by_file_id VARCHAR,
  uploaded_by           VARCHAR NOT NULL,
  uploaded_at           VARCHAR NOT NULL,
  is_deleted            BOOLEAN NOT NULL DEFAULT FALSE,
  delete_reason         VARCHAR
);

-- 20. 証拠⇔エンティティ 多対多リンク
CREATE TABLE IF NOT EXISTS evidence_links (
  link_id             VARCHAR PRIMARY KEY,
  file_id             VARCHAR NOT NULL,
  case_id             VARCHAR NOT NULL,
  target_entity_type  VARCHAR NOT NULL CHECK (target_entity_type IN (
                        'CASE','OCCURRENCE','TIMELINE_LOG','HYPOTHESIS','VERIFICATION',
                        'RCA_NODE','ACTION','EFFECTIVENESS','YOKOTEN','STD_UPDATE','EVENT'
                      )),
  target_entity_id    VARCHAR NOT NULL,
  caption             VARCHAR NOT NULL DEFAULT '',
  created_by          VARCHAR NOT NULL,
  created_at          VARCHAR NOT NULL
);

-- 21. 図面・写真 非破壊アノテーション（0..1000 正規化座標）
CREATE TABLE IF NOT EXISTS annotations (
  annotation_id       VARCHAR PRIMARY KEY,
  file_id             VARCHAR NOT NULL,
  case_id             VARCHAR NOT NULL,
  page_number         INTEGER NOT NULL DEFAULT 1,
  shape_type          VARCHAR NOT NULL CHECK (shape_type IN ('PIN','RECT')),
  x1                  INTEGER NOT NULL CHECK (x1 >= 0 AND x1 <= 1000),
  y1                  INTEGER NOT NULL CHECK (y1 >= 0 AND y1 <= 1000),
  x2                  INTEGER NOT NULL CHECK (x2 >= 0 AND x2 <= 1000 AND x2 >= x1),
  y2                  INTEGER NOT NULL CHECK (y2 >= 0 AND y2 <= 1000 AND y2 >= y1),
  label_text          VARCHAR NOT NULL,
  linked_entity_type  VARCHAR,
  linked_entity_id    VARCHAR,
  created_by          VARCHAR NOT NULL,
  created_at          VARCHAR NOT NULL
);

-- 22. 承認申請（段階ゲート）
CREATE TABLE IF NOT EXISTS approvals (
  approval_req_id     VARCHAR PRIMARY KEY,
  case_id             VARCHAR NOT NULL,
  gate_type           VARCHAR NOT NULL CHECK (gate_type IN ('G1','G2','G3','G3_RELEASE','G4','G5_REOPEN')),
  target_snapshot_ver INTEGER NOT NULL,
  snapshot_sha256     VARCHAR NOT NULL,
  status              VARCHAR NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING','APPROVED','REJECTED','WITHDRAWN')),
  requested_by        VARCHAR NOT NULL,
  request_comment     VARCHAR NOT NULL DEFAULT '',
  requested_at        VARCHAR NOT NULL,
  decided_at          VARCHAR
);

-- 23. 承認ステップ（多段階・職務分離）
CREATE TABLE IF NOT EXISTS approval_steps (
  step_id             VARCHAR PRIMARY KEY,
  approval_req_id     VARCHAR NOT NULL,
  step_order          INTEGER NOT NULL,
  approver_user_id    VARCHAR NOT NULL,
  decision            VARCHAR NOT NULL DEFAULT 'PENDING'
                        CHECK (decision IN ('PENDING','APPROVED','REJECTED')),
  comment             VARCHAR,
  decided_at          VARCHAR
);

-- 24. 案件マイルストーンスナップショット（版固定）
CREATE TABLE IF NOT EXISTS case_snapshots (
  snapshot_id       VARCHAR PRIMARY KEY,
  case_id           VARCHAR NOT NULL,
  version_no        INTEGER NOT NULL,
  milestone_label   VARCHAR NOT NULL,            -- 例: 'G1_CONTAINMENT', 'G2_RCA', 'G3_ACTION', 'G4_CLOSE'
  payload_json      VARCHAR NOT NULL,            -- 正規化済み案件全体JSON
  payload_sha256    VARCHAR NOT NULL,
  created_by        VARCHAR NOT NULL,
  created_at        VARCHAR NOT NULL,
  UNIQUE (case_id, version_no)
);

-- 25. 再利用カード（過去トラ・教訓）
CREATE TABLE IF NOT EXISTS lessons_learned (
  lesson_id               VARCHAR PRIMARY KEY,
  case_id                 VARCHAR NOT NULL,
  tenant_id               VARCHAR NOT NULL,
  title                   VARCHAR NOT NULL,
  symptom_summary         VARCHAR NOT NULL,
  root_cause_summary      VARCHAR NOT NULL,
  effective_action_summary VARCHAR NOT NULL,
  when_to_apply           VARCHAR NOT NULL,      -- 適用条件
  when_not_to_apply       VARCHAR NOT NULL,      -- 適用外条件
  one_line_checklist      VARCHAR NOT NULL,      -- 設計/製造レビュー1行チェック
  tags_json               VARCHAR NOT NULL DEFAULT '[]',
  drawing_numbers_json    VARCHAR NOT NULL DEFAULT '[]',
  classification          VARCHAR NOT NULL DEFAULT 'INTERNAL'
                            CHECK (classification IN ('INTERNAL','CONFIDENTIAL','CUSTOMER_NDA','EXPORT_CONTROL')),
  is_published            BOOLEAN NOT NULL DEFAULT FALSE,
  has_recurrence_warning  BOOLEAN NOT NULL DEFAULT FALSE, -- 元案件再発時自動TRUE
  created_by              VARCHAR NOT NULL,
  created_at              VARCHAR NOT NULL,
  updated_at              VARCHAR NOT NULL
);

-- 26. 類似事例採否フィードバック
CREATE TABLE IF NOT EXISTS similarity_feedback (
  feedback_id         VARCHAR PRIMARY KEY,
  source_case_id      VARCHAR,
  suggested_case_id   VARCHAR NOT NULL,
  verdict             VARCHAR NOT NULL CHECK (verdict IN ('USEFUL_LINKED','SIMILAR_DIFF_CAUSE','IRRELEVANT')),
  note                VARCHAR NOT NULL DEFAULT '',
  user_id             VARCHAR NOT NULL,
  created_at          VARCHAR NOT NULL
);

-- 27. 通知
CREATE TABLE IF NOT EXISTS notifications (
  notification_id     VARCHAR PRIMARY KEY,
  tenant_id           VARCHAR NOT NULL,
  recipient_user_id   VARCHAR NOT NULL,
  case_id             VARCHAR,
  category            VARCHAR NOT NULL CHECK (category IN (
                        'ASSIGNED','APPROVAL_REQUEST','REJECTED','SLA_WARNING','SLA_OVERDUE',
                        'EFFECTIVENESS_DUE','YOKOTEN_ASSIGNED','MENTION','REOPENED'
                      )),
  priority            VARCHAR NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('URGENT','HIGH','NORMAL')),
  title               VARCHAR NOT NULL,
  message             VARCHAR NOT NULL,          -- 機密区分高案件は案件IDとリンク要点のみ
  link_path           VARCHAR NOT NULL,
  is_read             BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          VARCHAR NOT NULL
);

-- 28. レポート出力履歴
CREATE TABLE IF NOT EXISTS report_exports (
  export_id           VARCHAR PRIMARY KEY,
  case_id             VARCHAR NOT NULL,
  snapshot_version    INTEGER NOT NULL,
  mode                VARCHAR NOT NULL CHECK (mode IN ('INTERNAL','CUSTOMER_SANITIZED')),
  format              VARCHAR NOT NULL CHECK (format IN ('HTML_PRINT','MARKDOWN','JSON','CSV')),
  is_draft_watermark  BOOLEAN NOT NULL DEFAULT FALSE,
  output_sha256       VARCHAR NOT NULL,
  exported_by         VARCHAR NOT NULL,
  exported_at         VARCHAR NOT NULL
);

-- 29. 監査ログ（追記専用・ハッシュチェーン）
CREATE TABLE IF NOT EXISTS audit_logs (
  audit_id        BIGINT PRIMARY KEY DEFAULT nextval('seq_audit_id'),
  tenant_id       VARCHAR NOT NULL,
  case_id         VARCHAR,
  entity_type     VARCHAR NOT NULL,
  entity_id       VARCHAR NOT NULL,
  action          VARCHAR NOT NULL,              -- CREATE/UPDATE/STATE_TRANSITION/APPROVE/REJECT/DL/EXPORT/VERIFY
  actor_user_id   VARCHAR NOT NULL,
  actor_role      VARCHAR NOT NULL,
  before_json     VARCHAR,
  after_json      VARCHAR,
  change_reason   VARCHAR NOT NULL DEFAULT '',
  prev_hash       VARCHAR NOT NULL,              -- 先頭レコードは 'GENESIS'
  record_hash     VARCHAR NOT NULL,              -- SHA256(prev_hash|tenant_id|entity_type|entity_id|action|actor_user_id|after_json|created_at)
  created_at      VARCHAR NOT NULL
);

-- === 主要インデックス ===
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_cases_owner ON cases (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_affected_case ON affected_items (case_id);
CREATE INDEX IF NOT EXISTS idx_affected_dwg ON affected_items (drawing_number);
CREATE INDEX IF NOT EXISTS idx_timeline_case_time ON timeline_logs (case_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_events_case_time ON events (case_id, start_at);
CREATE INDEX IF NOT EXISTS idx_hypotheses_case ON hypotheses (case_id);
CREATE INDEX IF NOT EXISTS idx_rca_case ON rca_nodes (case_id);
CREATE INDEX IF NOT EXISTS idx_actions_assignee ON actions (assignee_user_id, status);
CREATE INDEX IF NOT EXISTS idx_yokoten_case ON yokoten_items (case_id);
CREATE INDEX IF NOT EXISTS idx_evidence_case ON evidence_files (case_id);
CREATE INDEX IF NOT EXISTS idx_evidence_sha ON evidence_files (tenant_id, sha256);
CREATE INDEX IF NOT EXISTS idx_approvals_case ON approvals (case_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (recipient_user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_case ON audit_logs (case_id, audit_id);
```

### 5.3 ER関係図（Mermaid）

```mermaid
erDiagram
    USERS ||--o{ CASES : "owns"
    CASES ||--o{ OCCURRENCES : "aggregates"
    CASES ||--o{ AFFECTED_ITEMS : "scopes"
    CASES ||--o{ CONTAINMENTS : "contains"
    CASES ||--o{ TIMELINE_LOGS : "logs"
    CASES ||--o{ EVENTS : "visualizes"
    CASES ||--o{ HYPOTHESES : "explores"
    HYPOTHESES ||--o{ VERIFICATIONS : "verified_by"
    CASES ||--o{ RCA_NODES : "analyzes"
    HYPOTHESES ||--o{ RCA_NODES : "supports"
    CASES ||--o{ ACTIONS : "executes"
    RCA_NODES }o--o{ ACTIONS : "rca_action_links"
    CASES ||--o{ EFFECTIVENESS_CHECKS : "validates"
    CASES ||--o{ YOKOTEN_ITEMS : "deploys"
    CASES ||--o{ STD_UPDATES : "updates_std"
    CASES ||--o{ EVIDENCE_FILES : "stores"
    EVIDENCE_FILES ||--o{ EVIDENCE_LINKS : "referenced_by"
    EVIDENCE_FILES ||--o{ ANNOTATIONS : "annotated_on"
    CASES ||--o{ APPROVALS : "gated_by"
    APPROVALS ||--o{ APPROVAL_STEPS : "steps"
    CASES ||--o{ CASE_SNAPSHOTS : "freezes"
    CASES ||--o{ LESSONS_LEARNED : "publishes"
    CASES ||--o{ AUDIT_LOGS : "audits"
```

### 5.4 初期シード仕様（`apps/server/src/db/seed.ts`）

`npm run db:seed` は冪等（既存データがある場合はスキップ、`db:reset` で初期化）に以下を投入する。

1. **デモユーザー（6名・全社内ロール網羅）**:
   | `user_id` | `display_name` | `role` | `department` | `max_classification` | `groups_json` |
   |---|---|---|---|---|---|
   | `user-rep-tanaka` | 田中 健一（現場） | `REP` | 製造1課 | `INTERNAL` | `["MFG_A"]` |
   | `user-inv-takahashi` | 高橋 美咲（設計） | `INV` | 駆動設計課 | `CONFIDENTIAL` | `["DESIGN_G2","QA"]` |
   | `user-lead-sato` | 佐藤 誠（品証リーダー） | `LEAD` | 品質保証部 | `CONFIDENTIAL` | `["QA","DESIGN_G2","MFG_A"]` |
   | `user-appr-suzuki` | 鈴木 浩（品証部長） | `APPR` | 品質保証部 | `CUSTOMER_NDA` | `["QA","DESIGN_G2","MFG_A","EXEC"]` |
   | `user-view-ito` | 伊藤 由美（営業/閲覧） | `VIEW` | 営業技術部 | `INTERNAL` | `["MFG_A"]` |
   | `user-adm-watanabe` | 渡辺 剛（管理者） | `ADM` | 情報システム部 | `EXPORT_CONTROL` | `["QA","DESIGN_G2","MFG_A","ADMIN"]` |

2. **マスタ類（`masters`, `sla_rules`, `approval_routes`）**:
   - `sla_rules`: `S1`(force_full_8d=true, containment=24h, rca=7d, close=30d, g1=true)、`S2`(true, 48h, 14d, 45d, true)、`S3`(false, 72h, 21d, 60d, false)、`S4`(false, 120h, 30d, 90d, false)。
   - `masters(STOP_WORD)`: `確認不足`, `注意不足`, `うっかり`, `意識不足`, `徹底不足`, `教育不足のみ`。
   - `masters(EVENT_TYPE)`: 第8章8.2節の8レーン×16種別を初期投入。
   - `masters(FOUR_M)`: `MAN`, `MACHINE`, `MATERIAL`, `METHOD`, `MEASUREMENT`, `ENVIRONMENT`, `MANAGEMENT`。

3. **デモ案件2件**:
   - **案件1：`case-0084`（`INC-2026-0084`、ステータス `INVESTIGATING`、`FULL_8D`、`S1`、`CONFIDENTIAL`）**:
     - 品番 `GR-400` / 図番 `DWG-2026-0412` Rev.`C`（ドライブフランジ軸 `S45C` 軸受嵌合部 `⌀40h6` 焼付き異音）。
     - `v1` 封じ込め承認済、影響範囲2行（ロット `L2611-A` 対象確定、`L2610-Z` 対象外確定）、タイムラインログ5件、仮説2件（`H1` 棄却済、`H2` 検証中）、検証2件、RCA下書き（発生2ノード・流出1ノード）、サンプル証拠画像1件（シード時に1x1以上PNG生成＋SHA-256保存）＋ピンアノテーション1件。
     - **イベントタイムライン用 `events` 12件**（第8章8.6節のタイムラインをそのまま再現：発生14日前〜発生後5日までの設計変更・材料ロット切替・設備メンテ・外注研削期間バー・受入検査・出荷・顧客運転期間バー・異音検出・封じ込め・分解調査）。
   - **案件2：`case-0071`（`INC-2026-0071`、ステータス `CLOSED`、`FULL_8D`、`S2`、`INTERNAL`）**:
     - 過去の同系統軸受嵌合トラブル解決済案件（`v1/v2/v3`スナップショット済、効果確認 `PASSED`、横展開完了、公開済再利用カード `lesson-0071` 付き）。検索（P-14）・過去トラ（P-15）・分析（P-16）ですぐヒットする。

### 5.5 監査ログ・証拠保存・版管理の実装方式
- **監査ログハッシュチェーン**: `auditService.appendAudit()` は必ず書き込みミューテックス内で `SELECT record_hash FROM audit_logs ORDER BY audit_id DESC LIMIT 1` を取得し、`SHA256(prev_hash + '|' + canonicalPayload)` を算出して `INSERT` する。`auditService.verifyChain()` は全件（または範囲）を再計算して改ざん有無を返す。
- **証拠原本ローカル保存**: `UPLOADS_DIR` 配下に `{tenantId}/{sha256.slice(0,2)}/{sha256}.{ext}` で保存。同一 `tenant_id + sha256` が既存なら新規ファイル書込をスキップし既存パスを共有する。
- **案件スナップショット凍結**: `snapshotService.createSnapshot(caseId, milestoneLabel)` は当該案件の本体＋影響範囲＋封じ込め＋仮説＋検証＋RCA＋対策＋効果確認＋横展開＋標準更新＋証拠SHA-256一覧をキー昇順ソートした正規化JSON文字列にし、SHA-256を算出して `case_snapshots` へ保存する。

---

## 6. Hono API一覧

### 6.1 共通仕様
- **ベースパス**: `/api`（例：`GET /api/health`, `GET /api/cases`）
- **MVP認証・ロール切替方式**:
  - `AUTH_MODE=demo` では、リクエストヘッダ `X-Demo-User-Id`（未指定時は Cookie `demo_user_id` → 環境変数 `DEFAULT_DEMO_USER_ID`）から `users` テーブルを照会し、`c.set('auth', SecurityContext)` へ格納する。存在しない／無効ユーザーは `401 UNAUTHORIZED`。
  - `POST /api/auth/switch-user` でデモユーザー切替（Cookie更新＋新ユーザー情報返却）を提供し、ブラウザ上部バーから1クリックで `REP → LEAD → INV → APPR → VIEW → ADM` を切り替えられる。
- **ACL Pre-filter**:
  - `cases` を参照・検索するすべてのSQLに `tenant_id = $tenantId`、機密ランク `rank(classification) <= rank(user.max_classification)`、および `user.role = 'ADM'` 以外は `groups_json` 交差判定を適用する。権限外の個別リソースアクセスは存在を漏らさず `403 FORBIDDEN`（または一覧では0件除外）とする。
- **ページネーション形式**: クエリ `?limit=20&offset=0`（上限 `limit <= 100`）、レスポンス `{ "items": [...], "total": 42, "limit": 20, "offset": 0 }`。
- **統一エラー形式**:
  ```json
  {
    "error": {
      "code": "GATE_GUARD_FAILED",
      "message": "G2（原因認定承認）の前提条件を満たしていません",
      "details": [
        { "field": "rcaNodes", "reason": "流出原因（ESCAPE）の末端原因ノードが1件も登録されていません" }
      ]
    }
  }
  ```
- **HTTPステータスコード規約**: `200 OK`, `201 Created`, `400 VALIDATION_ERROR / GATE_GUARD_FAILED`, `401 UNAUTHORIZED`, `403 FORBIDDEN / SEPARATION_OF_DUTIES`, `404 NOT_FOUND`, `409 VERSION_CONFLICT / EVIDENCE_IN_USE`, `413 PAYLOAD_TOO_LARGE`, `500 INTERNAL_ERROR`。
- **楽観ロック**: `PATCH` 対象（`cases`, `hypotheses`, `actions`, `effectiveness_checks`, `yokoten_items`）のリクエストボディに `version: number` を必須とし、DB現在値と不一致なら `409 VERSION_CONFLICT` を返す。
- **ファイルアップロード**: `POST /api/cases/:caseId/evidence` は `multipart/form-data`（`file` バイナリ＋`meta` JSON文字列）。許可拡張子：`png, jpg, jpeg, webp, pdf, csv, txt, xlsx, dxf`。サイズ上限：`MAX_UPLOAD_MB`（25MB）。

### 6.2 エンドポイント一覧表

| ドメイン | Method | パス | 目的 | 許可ロール | 主なガード条件・備考 |
|---|---|---|---|---|---|
| **ヘルス/認証** | `GET` | `/api/health` | 起動・DB疎通確認 | 公開 | DuckDB `SELECT 1` 実行 |
| | `GET` | `/api/auth/me` | 現在ユーザー＋デモユーザー一覧取得 | 全認証 | `SecurityContext` 返却 |
| | `POST` | `/api/auth/switch-user` | デモユーザー切替（Cookie更新） | 全認証 | `AUTH_MODE=demo` のみ許可 |
| **P-01/P-02** | `GET` | `/api/mywork` | 担当タスク・承認待ち・担当案件・SLA超過集計 | 全社内 | ACL Pre-filter＋SLAスキャン連動 |
| | `GET` | `/api/notifications` | 自分宛て通知一覧（`?unreadOnly=true&category=`） | 全社内 | 本人分のみ返却 |
| | `PATCH` | `/api/notifications/:id/read` | 通知既読化（`POST /api/notifications/read-all` 含む） | 全社内 | 本人所有チェック |
| **P-03/P-04** | `GET` | `/api/occurrences` | 未トリアージ発生一覧（`?status=PENDING`） | LEAD, APPR, ADM（REP/INVは自起票分） | 同一図番の重複候補案件IDを自動付与 |
| | `POST` | `/api/occurrences` | クイック起票（発生登録＋任意で即案件化） | REP, INV, LEAD, APPR, ADM | **G0検証**（事実必須、推測別欄、未確認フラグ対応） |
| | `POST` | `/api/occurrences/:id/triage` | トリアージ確定（新規案件化／既存案件へ多対一統合／却下） | LEAD, APPR | **G0-S / G0-C**（S1/顧客流出/法規/再発は `FULL_8D` 強制、却下は理由20文字以上） |
| **P-05/P-06** | `GET` | `/api/cases` | 案件一覧（フィルタ・ソート・ページネーション） | 全社内 | ACL Pre-filter、`?format=csv` でCSV出力＋監査記録 |
| | `POST` | `/api/cases` | 案件直接作成（下書き `DRAFT` 含む） | REP, INV, LEAD, APPR | 下書きはタイトルのみ可 |
| | `GET` | `/api/cases/:caseId` | 案件詳細（影響範囲・封じ込め・次ゲート診断含む） | 全社内（ACL） | `gateDiagnostics` を同時返却 |
| | `PATCH` | `/api/cases/:caseId` | D2問題定義・体制・トラック昇格・機密変更 | INV, LEAD, APPR | 楽観ロック `version`。`FULL_8D→LIGHTWEIGHT` 降格は禁止条件＋APPR必須 |
| | `GET` | `/api/cases/:caseId/gate-check` | 指定ゲート（`?gate=G1..G4`）の充足／未達診断 | 全社内（ACL） | `{ ok, blockers, warnings }` 返却 |
| | `POST` | `/api/cases/:caseId/transition` | 承認不要な状態遷移・G5再オープン・キャンセル実行 | LEAD, APPR | **G0〜G5ガード検証**、G5再オープン時は `lessons_learned.has_recurrence_warning=TRUE` |
| | `POST` / `PATCH` | `/api/cases/:caseId/affected-items` (`/:itemId`) | 影響範囲（図面Rev固定・ロット・数量）の追加・更新 | INV, LEAD | 図面Rev変更時は `changeReason` 必須 |
| | `POST` / `PATCH` | `/api/cases/:caseId/containments` (`/:containmentId`) | 封じ込め処置の追加・選別数更新 | INV, LEAD | `NOT_REQUIRED` は根拠必須 |
| | `POST` | `/api/cases/:caseId/containments/:containmentId/request-release` | 封じ込め解除申請（**G3-R**） | LEAD | 対象恒久対策完了＋隔離在庫処置確定必須 |
| **P-07** | `GET` | `/api/cases/:caseId/timeline` | 調査タイムライン取得（`?entryType=&orderBy=occurred_at\|created_at`） | 全社内（ACL） | 訂正チェーン付で返却 |
| | `POST` | `/api/cases/:caseId/timeline` | 調査ログ追記（訂正時は `supersedesLogId`＋`correctionReason`） | REP, INV, LEAD（VIEWはINFERENCEのみ） | `CLOSED` 案件は追記禁止。`promoteToEventTimeline=true` でP-07B連動 |
| **P-07B** | `GET` | `/api/cases/:caseId/events` | **イベントタイムライン統合取得**（手動＋CSV＋他エンティティ自動投影） | 全社内（ACL） | `?from=&to=&lanes=&factType=&includeProjected=true`。基準線（`occurredAt`, `detectedAt`）同梱 |
| | `POST` | `/api/cases/:caseId/events` | イベント手動登録（点／期間イベント） | INV, LEAD, REP | `endAt >= startAt` チェック、証拠ID存在チェック |
| | `PATCH` / `DELETE` | `/api/cases/:caseId/events/:eventId` | イベント更新／論理削除（`is_deleted=true`） | INV, LEAD | `SYSTEM_PROJECTED` は編集不可（元エンティティを編集） |
| | `POST` | `/api/cases/:caseId/events/import-csv` | CSV一括取込（プレビュー検証モード `?dryRun=true` 付） | INV, LEAD | 行単位Zod検証、最大500行/回、全件原子的挿入 |
| **P-08** | `GET` | `/api/cases/:caseId/rca-workspace` | 仮説一覧・検証一覧・RCAツリー・停止警戒診断を一括取得 | 全社内（ACL） | 画面初期描画1往復化 |
| | `POST` / `PATCH` | `/api/cases/:caseId/hypotheses` (`/:hypothesisId`) | 仮説作成・更新・採否確定（`CONFIRMED`/`REJECTED`） | INV, LEAD | **採否確定時は検証結果または証拠リンク＋`decisionReason`必須** |
| | `POST` / `PATCH` | `/api/cases/:caseId/verifications` (`/:verificationId`) | 検証計画・結果登録 | INV, LEAD | フル8Dは `passFailCriteria` 必須 |
| | `POST` / `PATCH` | `/api/cases/:caseId/rca-nodes` (`/:nodeId`) | RCAノード作成・編集・末端原因フラグ設定 | INV, LEAD | `isRootCause=true` 時は支持仮説/証拠必須＋停止警戒ワード検知 |
| **P-09** | `GET` | `/api/cases/:caseId/actions-workspace` | 対策一覧・原因カバレッジ・効果確認・標準更新一括取得 | 全社内（ACL） | 予防/検出偏り警告フラグ算出 |
| | `POST` / `PATCH` | `/api/cases/:caseId/actions` (`/:actionId`) | 対策作成・更新・完了（`COMPLETED`） | INV, LEAD | 担当1名必須。完了時は `completionNote` または証拠必須 |
| | `POST` / `PATCH` | `/api/cases/:caseId/effectiveness` (`/:checkId`) | 効果確認基準の事前定義・判定実行（`PASSED`/`FAILED`） | INV, LEAD, APPR | **判定者は対策実施者以外（職務分離）**。`FAILED` は `INVESTIGATING` 戻し |
| | `POST` / `PATCH` | `/api/cases/:caseId/std-updates` (`/:updateId`) | 標準・FMEA・教育更新タスク登録・完了 | INV, LEAD | 図面改訂時は `afterRev` 記録 |
| **P-10** | `GET` | `/api/cases/:caseId/evidence` | 証拠台帳一覧（引用元逆引き・アノテーション数付） | 全社内（ACL） | 論理削除済をデフォルト除外 |
| | `POST` | `/api/cases/:caseId/evidence` | 証拠アップロード（`multipart/form-data`、新版差し替え含む） | REP, INV, LEAD | SHA-256重複排除、サイズ/拡張子検証、監査記録 |
| | `GET` | `/api/evidence/:fileId/content` | 証拠バイナリ配信（プレビュー／DL） | 全社内（ACL） | **全件 `audit_logs(EVIDENCE_DOWNLOAD)` 記録** |
| | `DELETE` | `/api/evidence/:fileId` | 証拠論理削除（`?reason=...`） | LEAD, ADM | **確定原因・承認スナップショット引用中は `409 EVIDENCE_IN_USE` で禁止** |
| | `POST` / `DELETE` | `/api/evidence/:fileId/annotations` (`/:annotationId`) | `0..1000` 座標ピン・矩形アノテーション追加・削除 | INV, LEAD | `0 <= x1 <= x2 <= 1000` 強制 |
| | `POST` | `/api/evidence/:fileId/links` | 任意エンティティへの証拠リンク追加 | INV, LEAD | 存在チェック |
| **P-11** | `GET` | `/api/yokoten` / `/api/cases/:caseId/yokoten` | 全社横断／案件内横展開リスト取得 | 全社内（ACL） | ステータス・拠点・期限超過フィルタ |
| | `POST` / `PATCH` | `/api/cases/:caseId/yokoten` (`/:yokotenId`) | 横展開先登録・適用判定・完了更新 | INV, LEAD | **`NOT_APPLICABLE` は `exclusionReason` 20文字以上必須**。完了は証跡/子案件必須 |
| **P-12** | `GET` | `/api/approvals` | 承認待ちキュー（`?mine=true&status=PENDING`） | APPR, LEAD, ADM | 自分が担当ステップの案件を優先表示 |
| | `POST` | `/api/cases/:caseId/approvals` | ゲート承認申請（`G1/G2/G3/G3_RELEASE/G4`）＋スナップショット凍結 | LEAD | **該当ゲートガード検証通過時のみ申請作成** |
| | `GET` | `/api/cases/:caseId/approvals/:reqId` | 承認レビュー詳細（対象スナップショット＋前回版Diff＋ゲート診断） | APPR, LEAD, INV, VIEW | フィールド単位Diff JSON返却 |
| | `POST` | `/api/cases/:caseId/approvals/:reqId/decide` | 承認（`APPROVED`）／差戻し（`REJECTED`） | APPR | **職務分離（申請者≠承認者）**、スナップショットハッシュ一致検証、差戻し理由20文字以上必須 |
| **P-13** | `GET` | `/api/cases/:caseId/reports` | 出力履歴・選択可能スナップショット一覧 | 全社内（ACL） | `v1/v2/v3` と現行DRAFT一覧 |
| | `POST` | `/api/cases/:caseId/reports/generate` | 8D/CAPAレポート生成（社内版／顧客提出版、HTML/MD/JSON/CSV） | INV, LEAD, APPR | 顧客提出版は内部ログ・`external_visible=false`証拠を除外。未承認版は `isDraftWatermark=true` 強制。監査記録 |
| **P-14/P-15** | `GET` | `/api/search` | 統合・類似事例検索（`?q=&drawingNumber=&process=&fourM=&status=`） | 全社内 | ACL Pre-filter適用、類似根拠＋相違点メタ算出 |
| | `POST` | `/api/search/feedback` | 類似事例採否フィードバック登録 | INV, LEAD | `similarity_feedback` 保存 |
| | `GET` / `POST` / `PATCH` | `/api/lessons` (`/:lessonId`) | 再利用カード一覧・詳細・作成・公開管理 | 閲覧：全社内 / 編集：LEAD, APPR | 公開には `whenToApply`・`oneLineChecklist` 必須 |
| **P-16** | `GET` | `/api/analytics/summary` | 滞留・期限超過・効果確認待ち・横展開未完・4Mパレート・リードタイム集計 | 全社内（ACL） | 期間・拠点・重大度フィルタ対応 |
| **P-17/P-18** | `GET` / `POST` / `PATCH` | `/api/admin/(users\|masters\|sla-rules\|approval-routes)` | 権限・マスタ・SLA・承認ルート管理 | ADM | 変更理由必須＋変更前後Diff監査記録 |
| | `GET` | `/api/audit` / `/api/cases/:caseId/audit` | 監査ログ検索（全体：ADM / 案件内：LEAD, APPR） | ADM（案件内はLEAD/APPR） | 変更前後JSON・検索フィルタ・CSV出力 |
| | `POST` | `/api/audit/verify` | ハッシュチェーン改ざん検証実行 | ADM | 全件または期間検証 `{ verified, checkedCount, brokenAuditIds }` |

### 6.3 主要リクエスト／レスポンス JSON実例

#### 例1：`GET /api/cases/case-0084/events?from=2026-12-01T00:00:00.000Z&to=2026-12-28T00:00:00.000Z&includeProjected=true`
```json
{
  "caseId": "case-0084",
  "caseNumber": "INC-2026-0084",
  "anchors": {
    "estimatedOccurredAt": "2026-12-20T01:00:00.000Z",
    "detectedAt": "2026-12-22T05:30:00.000Z"
  },
  "lanes": [
    { "code": "DESIGN_CHANGE", "label": "設計・図面変更", "color": "#6366F1" },
    { "code": "MATERIAL_LOT", "label": "材料・ロット切替", "color": "#0EA5E9" },
    { "code": "MANUFACTURING", "label": "製造・外注加工", "color": "#10B981" },
    { "code": "EQUIPMENT", "label": "設備・治具メンテ", "color": "#F59E0B" },
    { "code": "INSPECTION", "label": "受入・工程検査", "color": "#8B5CF6" },
    { "code": "SHIPMENT_CUSTOMER", "label": "出荷・顧客使用", "color": "#64748B" },
    { "code": "DEFECT_EVENT", "label": "不具合発生・検出", "color": "#EF4444" },
    { "code": "INVESTIGATION", "label": "封じ込め・調査活動", "color": "#EC4899" }
  ],
  "items": [
    {
      "eventId": "evt-0084-01",
      "laneCategory": "DESIGN_CHANGE",
      "eventTypeCode": "DWG_REVISION",
      "title": "DWG-2026-0412 Rev.B→Rev.C 改訂（⌀40h7→⌀40h6）",
      "description": "軸受嵌合部の外径公差を厳格化。研削工程へのドレッシング指示は未更新。",
      "startAt": "2026-12-10T02:00:00.000Z",
      "endAt": null,
      "factType": "FACT",
      "severityFlag": "CHANGE",
      "sourceSystem": "MANUAL",
      "sourceEntityType": null,
      "sourceEntityId": null,
      "drawingRevisionCode": "C",
      "lotNumber": null,
      "equipmentCode": null,
      "evidenceFileId": "ev-0084-01"
    },
    {
      "eventId": "evt-0084-04",
      "laneCategory": "MANUFACTURING",
      "eventTypeCode": "OUTSOURCE_GRINDING",
      "title": "外注研削加工（ロット L2611-A / 120個）",
      "description": "協力工場K社にて円筒研削。旧Rev.B条件の砥石ドレッシング周期を継続。",
      "startAt": "2026-12-14T00:00:00.000Z",
      "endAt": "2026-12-16T09:00:00.000Z",
      "factType": "FACT",
      "severityFlag": "ANOMALY",
      "sourceSystem": "MANUAL",
      "sourceEntityType": null,
      "sourceEntityId": null,
      "drawingRevisionCode": "C",
      "lotNumber": "L2611-A",
      "equipmentCode": "GRD-K02",
      "evidenceFileId": null
    }
  ],
  "totalCount": 12
}
```

#### 例2：`POST /api/cases/case-0084/approvals/apr-001/decide`
```json
// Request
{
  "decision": "REJECTED",
  "comment": "流出原因（受入検査でRa1.6と真円度を見抜けない構造）の証拠リンクが未添付のため差し戻します。"
}
// Response (200 OK)
{
  "approvalReqId": "apr-001",
  "status": "REJECTED",
  "caseStatusAfter": "INVESTIGATING",
  "decidedAt": "2026-12-27T08:15:00.000Z"
}
```

---

## 7. フロント画面一覧とルーティング

### 7.1 全19ルート表（React Router v6）

| URLパス | ID | コンポーネント | MVP区分 | 主な利用API | ロール別制御（閲覧／操作） |
|---|---|---|---|---|---|
| `/` | P-01 | `MyWorkPage` | 完全 | `GET /api/mywork` | 全社内閲覧／自タスク操作 |
| `/notifications` | P-02 | `NotificationsPage` | 最小 | `GET/PATCH /api/notifications*` | 全社内（自分宛のみ） |
| `/triage` | P-03 | `TriagePage` | 完全 | `GET /api/occurrences`, `POST /api/occurrences/:id/triage` | LEAD/APPR操作、REP/INV自起票閲覧 |
| `/cases/new` | P-04 | `QuickCreatePage` | 完全 | `POST /api/occurrences`, `POST /api/cases/:id/evidence`, `GET /api/search` | REP/INV/LEAD/APPR起票 |
| `/cases` | P-05 | `CasesListPage` | 完全 | `GET /api/cases` | 全社内（ACL範囲） |
| `/cases/:caseId` | P-06 | `CaseHomePage` | 完全 | `GET/PATCH /api/cases/:id`, `affected-items`, `containments`, `transition` | INV/LEAD編集、LEAD申請 |
| `/cases/:caseId/timeline` | P-07 | `CaseTimelinePage` | 完全 | `GET/POST /api/cases/:id/timeline` | REP/INV/LEAD追記、VIEW推測のみ |
| `/cases/:caseId/event-timeline` | **P-07B** | **`CaseEventTimelinePage`** | **完全** | `GET/POST/PATCH/DELETE /api/cases/:id/events*` | REP/INV/LEAD登録、全社内閲覧 |
| `/cases/:caseId/rca` | P-08 | `CaseRcaPage` | 完全 | `GET /api/cases/:id/rca-workspace`, `hypotheses`, `verifications`, `rca-nodes` | INV/LEAD編集、LEAD G2申請 |
| `/cases/:caseId/actions` | P-09 | `CaseActionsPage` | 完全 | `GET /api/cases/:id/actions-workspace`, `actions`, `effectiveness`, `std-updates` | INV/LEAD編集、実施者以外効果判定 |
| `/cases/:caseId/evidence` | P-10 | `CaseEvidencePage` | 完全 | `GET/POST /api/cases/:id/evidence`, `annotations`, `content` | REP/INV/LEAD登録、LEAD論理削除 |
| `/cases/:caseId/yokoten` | P-11 | `YokotenPage` (caseMode) | 完全 | `GET/POST/PATCH /api/cases/:id/yokoten*` | INV/LEAD判定・完了報告 |
| `/yokoten` | P-11 | `YokotenPage` (globalMode) | 完全 | `GET /api/yokoten` | 全社内閲覧、担当行編集 |
| `/approvals` | P-12 | `ApprovalsPage` (queue) | 完全 | `GET /api/approvals` | APPR/LEAD/ADM |
| `/cases/:caseId/approvals/:reqId` | P-12 | `ApprovalsPage` (review) | 完全 | `GET/POST /api/cases/:id/approvals/:reqId*` | APPR決裁（職務分離強制） |
| `/cases/:caseId/reports` | P-13 | `CaseReportsPage` | 完全 | `GET/POST /api/cases/:id/reports*` | INVドラフト、LEAD/APPR公式出力 |
| `/search` | P-14 | `SearchPage` | 最小 | `GET /api/search`, `POST /api/search/feedback` | 全社内検索、INV/LEAD採否記録 |
| `/lessons` | P-15 | `LessonsPage` (list) | 最小 | `GET /api/lessons` | 全社内閲覧 |
| `/lessons/:lessonId` | P-15 | `LessonsPage` (detail) | 最小 | `GET/PATCH /api/lessons/:id` | LEAD/APPR編集・公開 |
| `/analytics` | P-16 | `AnalyticsPage` | 最小 | `GET /api/analytics/summary` | 全社内（ACL範囲） |
| `/admin` | P-17 | `AdminPage` | 最小 | `/api/admin/*` | ADM専用 |
| `/admin/audit` | P-18 | `AuditLogsPage` | 完全 | `GET /api/audit`, `POST /api/audit/verify` | ADM専用（案件内タブはLEAD/APPR） |

### 7.2 共通レイアウト構造と画面遷移
- **`AppShell`（全ページ共通）**:
  - 左サイドバー（幅220px固定）：マイワーク(`P-01`)、受付トリアージ(`P-03`)、案件一覧(`P-05`)、承認待ち(`P-12`)、横展開(`P-11`)、統合検索(`P-14`)、過去トラ(`P-15`)、品質分析(`P-16`)、管理設定(`P-17`: ADMのみ)、監査ログ(`P-18`: ADMのみ)。
  - 上部ヘッダ（高さ56px）：クイック検索入力（Enterで `/search?q=...`）、「＋クイック起票」ボタン（`P-04`）、通知ベル＋未読バッジ（`P-02`）、**デモユーザー＆ロール切替ドロップダウン**（現在のロールバッジを常時表示）。
- **`CaseWorkspaceLayout`（`/cases/:caseId/*` 共通ネストレイアウト）**:
  - 案件ヘッダ：案件番号、タイトル、トラックバッジ（`軽量` / `フル8D`）、重大度・機密区分バッジ、現在ステータス、SLA残り時間。
  - 8D/CAPAプログレスステッパー（受付→封じ込め→調査→原因承認→対策計画→対策承認→実施→効果確認＆横展開→クローズ）。
  - **次ゲート診断バー（`GuardBanner`）**: `GET /api/cases/:caseId/gate-check` の結果を表示し、未達項目（例：「流出原因の末端ノード未登録」）をクリックすると該当タブへ即座にスクロール／遷移する。
  - タブバー：`概要・影響・封じ込め(P-06)` | `調査ログ(P-07)` | `イベントタイムライン(P-07B)` | `仮説・検証・RCA(P-08)` | `対策・効果・標準(P-09)` | `証拠・図面(P-10)` | `横展開(P-11)` | `承認・版履歴(P-12)` | `8Dレポート(P-13)` | `監査履歴(P-18埋込)`。

### 7.3 MVP各ページの主要画面要素（実装チェック粒度）
- **P-04 クイック起票**: 上部に「基本入力（2分必須：件名・発生/発見日時・発見場所・観察事実・推測メモ・図番/Rev・写真添付・重大度・機密区分）」、折りたたみアコーディオンに「5W2H・Is/Is-Not・仮数量」。図番入力で右ペインに同一図番の進行中案件警告＋関連過去トラを表示。`localStorage` へ5秒自動保存。空状態なし、APIエラー時は入力内容を保持したまま上部アラート表示。
- **P-06 案件ホーム**: 4カード構成（D1体制、D2問題定義、影響範囲テーブル＋追加モーダル、封じ込め処置テーブル＋解除申請ボタン）。`CLOSED` 時は全編集ボタンを非活性にし、LEAD/APPRにのみ「再オープン（G5）」ボタンを表示。
- **P-07 調査タイムライン**: 上部に「イベントタイムライングラフで見る（P-07B）」切替ボタン＋種別フィルタ＋ソート切替（観測時刻順／登録時刻順）。ログカードに種別色バッジ・観測時刻/登録時刻・証拠サムネイル・訂正履歴アコーディオン・「仮説へ昇格」「タスク化」「訂正追記」ボタンを配置。
- **P-08 仮説・検証・RCA**: 上下2セクション（または左＝仮説＆検証ボード、右＝2系統RCAツリー）。仮説カードは `未検証/検証中/支持/棄却/保留` の状態バッジと反証条件を表示し、棄却カードは灰背景で折り畳み保持。RCAは「発生原因（OCCURRENCE）」「流出原因（ESCAPE）」「寄与因子（CONTRIBUTING）」のタブ切替ツリー＋末端ノードの証拠バッジ＋停止警戒ワード赤警告バナー。
- **P-09 対策・効果確認・標準更新**: ① 原因⇔対策カバレッジ表（未対応原因を赤ハイライト）、② 対策テーブル（区分・性質・担当1名・期限・D5結果・完了ボタン）、③ 効果確認定義＆判定カード（未定義時は警告、判定ボタンは実施者本人にはツールチップ付き非活性）、④ 標準/FMEA更新テーブル、⑤ クローズ用再利用カード作成モーダル。
- **P-10 証拠台帳・ビューワ**: 左35%＝証拠リスト＋アップロードフォーム（ドラッグ＆ドロップ、試料ID・比較区分・図面Rev・顧客提出可否）、右65%＝画像/PDFプレビュー＋ズーム倍率切替＋`PIN`/`RECT` モード切替SVGオーバーレイ（ドラッグで `0..1000` 座標算出→ラベルと紐付けエンティティ入力）。引用中ファイルの削除ボタンは理由ツールチップ付きでブロック。
- **P-11 横展開**: 進捗プログレスバー（判定済率・完了率）＋展開先テーブル。適用要否ドロップダウンで `NOT_APPLICABLE` を選ぶと「非適用理由（20文字以上）」入力欄が必須展開。
- **P-12 承認レビュー**: 左＝今回スナップショットJSONの構造化サマリ＋前回承認版との緑（追加）/黄（変更）/赤（削除）フィールドDiff、右＝ゲート診断結果＋承認ステップ進捗＋「承認」「差戻し（理由20文字以上必須）」フォーム。申請者本人の場合は職務分離警告バナーを出し承認ボタンを無効化。
- **P-13 8Dレポート**: 版選択（`v1/v2/v3/DRAFT`）＋モード選択（社内詳細版／顧客提出版）＋生成プレビュー＋「印刷/PDF保存（`window.print()` 専用 `@media print` CSS）」「Markdown DL」「JSON DL」＋下部に出力履歴テーブル。
- **後回し機能のプレースホルダ仕様（P-14/P-15/P-16/P-17内の高度枠）**:
  - P-14 の「画像類似検索・AI横断要約」、P-17 の「IdP/PLM/図面RAG/LLM Gateway設定」には、無効化トグルとともに **`Phase 2/3 拡張予定（MVPでは手動・構造化検索で動作）`** の明示バッジを置き、クリックしてもエラーや死んだリンクにならないようにする。

---

## 8. イベントタイムライングラフの実装方法

### 8.1 目的・P-07調査タイムラインとの区別・配置の決定

- **目的・ユースケース**: 不具合の「推定発生時点」および「検出時点」を中心に、その **前後数日〜数ヶ月で何が起きていたか（設計変更・材料ロット切替・製造／外注加工・設備メンテ・受入/工程検査・出荷・顧客使用・検出・封じ込め）** を時間軸×レーンで俯瞰し、**「変更点（4M変化点）と不具合発生の相関」** を目視で直感的に発見する。
- **P-07（調査タイムライン）との明確な区別とデータ連携**:
  | 観点 | P-07 調査タイムライン（`/cases/:caseId/timeline`） | P-07B イベントタイムライン（`/cases/:caseId/event-timeline`） |
  |---|---|---|
  | **主語** | **調査員**（誰がいつ何を観察・測定・推測・決定したか） | **製品・工程・設備・ロット**（発生前後で現場/市場に何が起きたか） |
  | **時間スケール** | 発覚後の分〜時間〜日（調査経緯ログ） | 発生**前**の数週間〜数ヶ月〜発生**後**の封じ込め・検証まで |
  | **表示形式** | 縦スクロールの追記専用カードログ（テキスト・測定値重視） | 横軸時間×縦軸レーンの **2次元グラフ**（点＋期間バー＋基準縦線） |
  | **データ関係** | `timeline_logs` が正本。`promote_to_event_timeline = TRUE` のログは P-07B の `INVESTIGATION` レーンへ自動投影される | `events` が正本。加えて `occurrences`（発生/検出）・`containments`（封じ込め開始/解除）・`timeline_logs`（投影対象）・`std_updates`（改訂完了）を読み取り時に自動マージ表示し、クリックで元エンティティへリンク遷移できる |
- **推奨配置の決定**: **案件統合ワークスペース内の独立タブ＋独立URL（`P-07B`：`/cases/:caseId/event-timeline`）** とし、かつ `P-07 調査タイムライン` 上部から1クリック相互切替ボタンを置く。
  - **理由**: ① グラフ描画にはサイドパネルなしのフルワイド横幅が必要、② 仮説（P-08）や調査ログ（P-07）から特定イベントへ `?focusEventId=evt-xxx` で直接ディープリンクできる、③ 07統合方針（「主要活動単位は独立URLで直接開ける案件内タブに配置」）と完全に一致する。

### 8.2 データモデル・イベント種別マスタ・MVP登録方法

- **テーブル**: 第5章の `events` テーブルを使用。
- **8レーン × 16イベント種別マスタ初期値（`masters` カテゴリ `EVENT_TYPE`）**:

| レーン順 | `lane_category` | レーン表示名 | レーン色 | 初期 `event_type_code`（ラベル） |
|---|---|---|---|---|
| 0 | `DESIGN_CHANGE` | 設計・図面変更 | `#6366F1` | `DWG_REVISION`（図面改訂）, `ECN_SPEC_CHANGE`（仕様/公差変更） |
| 1 | `MATERIAL_LOT` | 材料・ロット切替 | `#0EA5E9` | `MATERIAL_LOT_CHANGE`（材料ロット切替）, `SUPPLIER_CHANGE`（購入先変更） |
| 2 | `MANUFACTURING` | 製造・外注加工 | `#10B981` | `PRODUCTION_RUN`（量産加工）, `OUTSOURCE_GRINDING`（外注加工）, `CONDITION_CHANGE`（加工条件変更） |
| 3 | `EQUIPMENT` | 設備・治具メンテ | `#F59E0B` | `MAINTENANCE`（設備保全・校正）, `TOOL_CHANGE`（刃具・砥石交換） |
| 4 | `INSPECTION` | 受入・工程検査 | `#8B5CF6` | `INCOMING_INSPECTION`（受入検査）, `FINAL_INSPECTION`（出荷検査） |
| 5 | `SHIPMENT_CUSTOMER` | 出荷・顧客使用 | `#64748B` | `SHIPMENT`（出荷）, `CUSTOMER_OPERATION`（顧客稼働・試験） |
| 6 | `DEFECT_EVENT` | 不具合発生・検出 | `#EF4444` | `DEFECT_OCCURRED`（推定発生）, `DEFECT_DETECTED`（不具合検出・苦情） |
| 7 | `INVESTIGATION` | 封じ込め・調査活動 | `#EC4899` | `CONTAINMENT_ACTION`（出荷停止・隔離）, `INVESTIGATION_MILESTONE`（分解調査・検証） |

- **MVPでのイベント登録方法（3経路すべてMVP実装）**:
  1. **手動登録（`EventFormModal` → `POST /api/cases/:caseId/events`）**: レーン・種別・タイトル・開始日時・終了日時（空欄なら点イベント）・事実/推測区分・重要度フラグ（`INFO/CHANGE/ANOMALY/CRITICAL`）・ロット/設備/図面Rev・証拠ファイル紐付けを入力。
  2. **CSV一括取込（`EventCsvImportModal` → `POST /api/cases/:caseId/events/import-csv`）**: 既存MES/Excelの履歴をすぐ取り込めるよう、テンプレートCSV DLボタン＋プレビュー検証（`?dryRun=true`）＋一括登録を実装。CSV必須列：`lane_category,event_type_code,title,start_at,end_at,fact_type,severity_flag,lot_number,equipment_code,drawing_revision_code,description`。
  3. **他エンティティからの自動投影（`eventTimelineService.ts` 読み取り時マージ）**:
     - `occurrences`（`detected_at` → `DEFECT_EVENT` レーン）
     - `containments`（`created_at`〜`released_at` → `INVESTIGATION` レーン期間バー）
     - `timeline_logs`（`promote_to_event_timeline = TRUE` → `INVESTIGATION` レーン点イベント）
     - `std_updates`（`completed_at` → `DESIGN_CHANGE` レーン点イベント）
     - 投影アイテムは `sourceSystem: 'SYSTEM_PROJECTED'` として返し、グラフ上ではアイコンで区別し、詳細ドロワーから元タブへジャンプできる。

### 8.3 グラフ表示仕様

- **座標軸**: 横軸（`xAxis`）＝ `type: 'time'`（JST表記 `MM/DD HH:mm` 自動スケール）、縦軸（`yAxis`）＝ `type: 'category'`（上記8レーン、`inverse: true` で上から順に配置）。
- **点イベント vs 期間イベントの描画**:
  - **点イベント（`endAt === null`）**: レーン中央に直径14pxのシンボル（`FACT`＝塗りつぶし円/菱形、`INFERENCE`＝破線枠・半透明で推測を一目区別）。`severityFlag === 'CRITICAL'` は赤二重リング、`CHANGE` は菱形。
  - **期間イベント（`endAt !== null`）**: 開始〜終了を結ぶ高さ22pxの角丸バー（最小幅 `8px` を保証して極短期間が消えないようにする）。バー内に省略ラベル表示（`ellipsis`）。同一レーン内で時間帯が重複するイベントは、サブトラック計算（`assignSubTracks()` 貪欲法）で縦方向にオフセット配置し、重なり潰れを防ぐ。
- **発生時点・検出時点の基準縦線（`markLine`）**:
  - `anchors.estimatedOccurredAt`：赤破線縦線＋上部ラベル `推定発生`
  - `anchors.detectedAt`：赤実線縦線＋上部ラベル `検出時点`
- **インタラクション＆ツールバー**:
  - **ズーム／パン**: ECharts `dataZoom`（`type: 'inside'` マウスホイールズーム＋ドラッグパン、`type: 'slider'` 下部レンジスライダー）。
  - **期間プリセット切替**: `発生前後 ±7日` / `±30日（初期値）` / `±90日` / `全期間` ボタン（基準は `detectedAt`）。
  - **フィルタ**: レーン複数チェックボックス、事実/推測トグル（すべて／事実のみ／推測のみ）、重要度（すべて／変化点・異常のみ）、自動投影ON/OFF。
  - **ホバー／クリック**: ホバーで軽量Tooltip（日時・レーン・種別・ロット・事実/推測）、クリックで右側から **`EventDetailDrawer`** をスライド表示（詳細説明・ロット/設備/図面Rev・紐付き証拠プレビュー＆P-10リンク・元エンティティリンク・編集/論理削除ボタン）。
  - **凡例・空状態**: 上部に「● 事実 / ◌ 推測（破線）/ ◆ 変化点 / ▬ 期間イベント / ┆ 推定発生 / │ 検出時点」凡例を常設。イベント0件時は「イベントを追加」と「CSVから取り込む」2ボタン付きの空状態カードを表示。

### 8.4 ライブラリ候補比較と推奨決定

| 候補ライブラリ | React親和性 | 点＋期間イベント | ズーム／パン | TypeScript型 | 保守・ライセンス | 学習コスト | 評価 |
|---|---|---|---|---|---|---|---|
| **Apache ECharts (`echarts`)** | ◎（`useRef`薄いラッパーでReact 18/19完全安定） | ◎（`custom` seriesで点・期間・破線・サブトラック自在） | ◎（`dataZoom` inside+slider標準） | ◎（公式同梱） | ◎（Apache公式・Apache-2.0） | 中（`renderItem`約60行） | **★推奨採用**（P-16パレート図とも共通化できバンドル・保守最小） |
| **`vis-timeline`** | ○（DOM直接操作、StrictMode再マウント注意） | ◎（ネイティブ対応） | ◎（標準対応） | ○（一部緩め） | ○（コミュニティ保守・MIT/Apache-2.0） | 低〜中 | **フォールバック候補**（将来ドラッグ＆ドロップでの日時編集が必須化した場合に切替検討） |
| **Recharts** | ◎ | △（期間バー＋横軸time＋ズームが貧弱） | △（ホイールズーム・パン非標準） | ◎ | ◎（MIT） | 低 | 不採用（発生前後ズーム分析に不向き） |
| **D3 直接実装** | ○ | ◎（完全自由） | ○（`d3-zoom`自前実装） | ◎ | ◎（ISC） | 高 | 不採用（MVP開発工数が過大） |
| **`react-calendar-timeline`** | △（React 18/19ピア依存の停滞履歴あり） | ◎ | ○ | △ | △（更新停滞気味・MIT） | 中 | 不採用（依存リスク高） |

### 8.5 コンポーネント設計・変換ロジック・パフォーマンス・アクセシビリティ

#### コンポーネントPropsとデータ変換（`apps/web/src/components/timeline/`）
```ts
// EventTimelineChart.tsx Props
export interface EventTimelineChartProps {
  data: EventTimelineResponse;
  visibleRange: { from: number; to: number } | null; // epoch ms
  selectedEventId: string | null;
  onSelectEvent: (item: EventTimelineItem) => void;
  onRangeChange?: (range: { from: number; to: number }) => void;
}

// eventChartTransform.ts: 重複回避サブトラック割当＋EChartsOption生成の核心
export function assignSubTracks(items: EventTimelineItem[]): Map<string, { track: number; totalTracks: number }> {
  // レーンごとに startAt 昇順ソートし、区間 [startMs, endMs || startMs + 6h] が重ならない最小トラック番号を割当
  // 戻り値を用いて renderItem 内で Yオフセットを計算する
}

export function transformEventsToChartOption(
  data: EventTimelineResponse,
  visibleRange: { from: number; to: number } | null,
  selectedEventId: string | null
): echarts.EChartsOption {
  // 1. yAxis.data = data.lanes.map(l => l.label), inverse: true
  // 2. xAxis = { type: 'time', min: visibleRange?.from, max: visibleRange?.to }
  // 3. series[0] = { type: 'custom', renderItem: (params, api) => { ... }, markLine: { data: [estimatedOccurredAt, detectedAt] } }
  //    - endMs == null -> circle / diamond shape (INFERENCEは lineDash: [4, 3], opacity: 0.65)
  //    - endMs != null -> rect shape (width = Math.max(xEnd - xStart, 8), r = 4, text label clipped by rect)
  // 4. dataZoom = [{ type: 'inside', filterMode: 'weakFilter' }, { type: 'slider', height: 22, filterMode: 'weakFilter' }]
}
```
- **パフォーマンス方針**: APIの1回取得上限を `1,000件` とし、`items.length > 500` の場合はツールバーに「表示件数多数のため期間またはレーンで絞り込み推奨」バナーを表示しつつ、Canvas描画＋`progressive: 200` で60fpsを維持する。初期表示範囲は `detectedAt ± 30日` に絞り無駄な全期間レンダリングを避ける。
- **アクセシビリティ＆代替表表示**: ページ上部に **`[グラフ表示 | テーブル表示]`** トグルを必ず実装する。テーブル表示では同一フィルタ結果を時系列ソート表（キーボードフォーカス・スクリーンリーダー対応）として閲覧・詳細ドロワー起動・編集可能とする。

### 8.6 シード案件 `INC-2026-0084` で見える完成イメージ

`npm run db:seed` 後に `/cases/case-0084/event-timeline` を開くと、以下の12イベントが8レーン上に並び、**「12/10の公差厳格化(Rev.B→C) → 12/14〜16の外注研削(旧条件継続) → 12/17の2点測定のみ受入検査通過 → 12/18出荷 → 12/20推定発生 → 12/22検出」** の因果の連鎖が一目で視認できる。

```text
レーン                12/10   12/12   12/14   12/16   12/18   12/20(発生)  12/22(検出)  12/24
─────────────────────────────────────────────────────────────────────────────────────────────
設計・図面変更         ◆ Rev.B→C(⌀40h6)                           ┆            │
材料・ロット切替               ● S45Cロット切替                    ┆            │
製造・外注加工                         [═══外注研削 L2611-A═══]    ┆            │
設備・治具メンテ               ● 研削盤砥石ドレッシング(旧周期)     ┆            │
受入・工程検査                                 ● 受入検査(2点測定) ┆            │
出荷・顧客使用                                         ● 出荷[════顧客運転══════]│
不具合発生・検出                                                  ┆◆ 焼付き発生 │★ 異音検出
封じ込め・調査活動                                                 ┆            │[═封じ込め═]●分解
                                                                  ↑赤破線       ↑赤実線
```

---

## 9. 起動・検証手順

### 9.1 開発環境セットアップ・起動手順（Windows PowerShell）

1. **前提確認**:
   ```powershell
   node -v   # v22.x.x であること
   npm -v    # 10.x.x 以上であること
   ```
2. **依存導入・DB初期化＆シード・同時起動**:
   ```powershell
   Copy-Item .env.example .env
   npm install
   npm run db:reset
   npm run dev
   ```
3. **アクセスURLとポート**:
   - フロントエンド（Vite）：`http://localhost:5173`（`/api/*` は自動で `http://127.0.0.1:3001` へプロキシ）
   - バックエンド（Hono）：`http://127.0.0.1:3001`
   - DBファイル：`./data/defect.duckdb`、証拠保存先：`./data/uploads/`

### 9.2 起動後の動作確認コマンド（PowerShell）

```powershell
# 1. APIヘルスチェック（DB疎通確認）
Invoke-RestMethod http://127.0.0.1:3001/api/health

# 2. デモ案件一覧確認
Invoke-RestMethod http://127.0.0.1:3001/api/cases

# 3. イベントタイムライン取得確認（12件＋基準線）
Invoke-RestMethod "http://127.0.0.1:3001/api/cases/case-0084/events?includeProjected=true"

# 4. 監査ログハッシュチェーン整合性確認（ADMヘッダ指定）
Invoke-RestMethod -Method POST -Uri http://127.0.0.1:3001/api/audit/verify -Headers @{"X-Demo-User-Id"="user-adm-watanabe"}
```

### 9.3 よくある失敗と対処

| 症状 | 原因 | 対処 |
|---|---|---|
| `IO Error: Cannot open file "data/defect.duckdb": The process cannot access the file` | `npm run dev`（Hono）起動中に別ターミナルで `db:reset`/`db:seed` を実行した | `npm run dev` を `Ctrl+C` で停止してから `npm run db:reset` を再実行する |
| `EADDRINUSE: address already in use 3001 / 5173` | 前回プロセスが残存しているか他アプリがポート使用中 | `Get-NetTCPConnection -LocalPort 3001,5173 \| Select-Object OwningProcess` で確認し停止、または `.env` の `PORT` / `VITE_PORT` / `VITE_API_TARGET` を連動変更 |
| `Do not know how to serialize a BigInt` | DuckDBの `COUNT(*)` / `BIGINT` を変換せず `c.json()` に渡した | `apps/server/src/db/client.ts` の `normalizeRow()` を全クエリ戻り値に通す |
| Windowsでのネイティブバイナリ読込エラー | 古いNode（v18/v20）や非推奨 `duckdb` パッケージを入れた | Node 22 LTSへ切替え、必ず `@duckdb/node-api` のみ使用する |
| Viteから `/api` が404になる | Honoルート登録時に `/api` プレフィックス漏れ、または `vite.config.ts` の `apiTarget` 不一致 | `app.basePath('/api')` 統一と `.env` の `PORT` / `VITE_API_TARGET` 一致を確認 |

### 9.4 本番相当ビルド・単一ポート起動方針
- `npm run build` により `apps/web/dist`（静的SPAアセット）と `apps/server/dist`（トランスパイル済Honoサーバ）を生成する。
- `NODE_ENV=production` で `npm run start` 実行時、`apps/server/src/app.ts` が `@hono/node-server/serve-static` を使って `apps/web/dist` を配信し、`/api/*` 以外の未知パスはすべて `apps/web/dist/index.html` へSPAフォールバックする。これにより本番相当環境でも **単一プロセス・単一ポート（`:3001`）** で完結し、DuckDBの単一プロセス制約と完全に調和する。

---

## 10. QAチェックリスト

### 10.1 機能別QAチェック項目

| # | カテゴリ | 検証項目 | 合格条件 |
|---|---|---|---|
| QA-01 | 閉ループ完走 | 起票→トリアージ→封じ込め(G1)→調査・仮説検証・RCA(G2)→対策・効果基準・横展開計画(G3)→実施・封じ込め解除(G3-R)→効果確認・横展開・標準更新・再利用カード→クローズ(G4) | デモロール切替のみで全遷移がエラーなく完了し、`v1/v2-a/v2/v3` スナップショットが生成される |
| QA-02 | 2トラック制御 | S1/顧客流出/法規安全/再発案件で `LIGHTWEIGHT` 選択・降格を試行 | APIが `400 GATE_GUARD_FAILED` で確実に拒否する |
| QA-03 | 事実/推測分離 | P-04・P-07・P-07Bで観察事実と推測を別入力し、P-07ログ訂正を実行 | 訂正元ログが消えず取り消し線＋履歴展開で残り、観測時刻と登録時刻が分離表示される |
| QA-04 | 仮説反証＆棄却保持 | 検証結果なしで仮説を `CONFIRMED`/`REJECTED` に変更試行 → 検証結果付きで `H1` を棄却 | 無根拠確定は `400` 拒否。棄却後 `H1` は消えず棄却欄に保持される |
| QA-05 | 発生＋流出RCA＆停止警戒 | 発生原因のみでG2申請試行／「確認不足」のみで末端原因登録 | 流出原因欠落時はG2ブロック。停止警戒ワード入力時は警告表示（除外理由なしでG2ブロック） |
| QA-06 | 効果基準事前定義＆職務分離 | 効果確認未定義でG3申請試行／対策実施者本人が効果判定または承認実行 | G3は `400` ブロック。実施者本人の効果判定・承認は `403 SEPARATION_OF_DUTIES` でブロック |
| QA-07 | 横展開判定理由必須 | 横展開を `NOT_APPLICABLE` で理由空欄（または20文字未満）保存試行、未判定残しでG4申請 | 理由不足は `400` 拒否。未判定残しはG4でブロック |
| QA-08 | 証拠版固定＆削除禁止 | 発生時図面Rev変更、引用中証拠の削除試行、証拠DL | 引用中削除は `409 EVIDENCE_IN_USE` 拒否。DL時に `audit_logs(EVIDENCE_DOWNLOAD)` が増加する |
| QA-09 | アノテーション | P-10画像上で `PIN`/`RECT` 作成 → 再読込 | `0..1000` 座標でズレなく再描画され、元画像ファイルSHA-256は不変 |
| QA-10 | イベントタイムライン | P-07Bで発生前後イベント表示・ズーム・パン・期間切替・レーンフィルタ・詳細ドロワー・手動追加・CSV取込・代替表切替 | 12シードイベント＋赤縦線2本が重なり潰れなく描画され、CSV取込と表切替が動作する |
| QA-11 | 承認差戻し＆再オープン | G2差戻し（理由20文字未満拒否→20文字以上で差戻し）→ G5再オープン | 差戻しで `INVESTIGATING` へ戻る。再オープンで `reopen_count+1`・再利用カードに再発警告表示・旧版スナップショット不変 |
| QA-12 | 権限＆機密フィルタ | `VIEW`（`INTERNAL`上限）へ切替し `CONFIDENTIAL` 案件（`case-0084`）を一覧・検索・直URLでアクセス | 一覧・検索に一切出ず、直URL APIは `403 FORBIDDEN` |
| QA-13 | 監査ログ＆改ざん検証 | P-18で監査ログ検索・JSON Diff確認・ハッシュチェーン検証実行 | `verified: true` が返り、テスト上で1行改変した場合に `verified: false` を検知する |
| QA-14 | レポート＆検索 | P-13社内版／顧客提出版生成（未承認DRAFT透かし、内部ログ除外）＋P-14検索・採否記録 | 顧客提出版に `internal_only` ログと `external_visible=false` 証拠が混入しない |

### 10.2 自動テスト方針（Vitest）
- **単体テスト**: `eventChartTransform.test.ts`（サブトラック割当・点/期間変換）、`gateService.test.ts`（各ゲート判定ロジック）。
- **API統合テスト（Hono `app.request()` ＋ テスト用一時DuckDB）**:
  - `closedLoop.test.ts`: QA-01 の全工程API通しテスト
  - `gates.test.ts`: QA-02, QA-04, QA-05, QA-06, QA-07, QA-08, QA-11, QA-12 の異常系400/403/409網羅
  - `eventTimeline.test.ts`: QA-10 の投影マージ・CSV dryRun/実取込・期間フィルタ
  - `auditChain.test.ts`: QA-13 の正常検証＋DB直接改ざん時の検知テスト
- **MVP受け入れ基準**: `npm run typecheck` エラー0件、`npm run test` 全スイート合格、`npm run build` 成功、かつ手動で QA-01〜QA-14 が全件クリアであること。

---

## 11. 実装順序（Codex向けタスク分割）

### 11.1 マイルストーン＆タスク一覧（T01〜T18）

| MS | Task | 内容 | 依存 | 主に触るファイル範囲 | 完了条件（検証コマンド） |
|---|---|---|---|---|---|
| **M0** | **T01** | モノレポ骨格・`package.json`・`tsconfig`・`.env.example`・Vite proxy設定 | なし | ルート設定一式、`packages/shared`、`apps/server`、`apps/web` の初期化 | `npm install && npm run typecheck` 成功 |
| **M1** | **T02** | `packages/shared` 全enum・Zodスキーマ・遷移定義・停止ワード定数 | T01 | `packages/shared/src/**` | `npm --workspace=packages/shared run typecheck` 成功 |
| **M1** | **T03** | DuckDBクライアント（シングルトン・書込ロック・TX・型正規化）・`001_init.sql`・`migrate/seed/reset/backup` | T02 | `apps/server/src/db/**` | `npm run db:reset` 成功、29テーブル＋シード2案件＋12イベント投入確認 |
| **M2** | **T04** | Hono基盤・エラーハンドラ・デモ認証ミドルウェア・ACL/RBAC・監査ログサービス（ハッシュチェーン） | T03 | `apps/server/src/{app,index,config}.ts`, `middleware/**`, `services/auditService.ts`, `routes/{auth,audit}.ts` | `GET /api/health`, `POST /api/audit/verify` 200応答＋`auditChain.test.ts` 合格 |
| **M2** | **T05** | ゲート評価エンジン・スナップショット凍結＆Diff・通知サービス | T04 | `apps/server/src/services/{gateService,snapshotService,notificationService}.ts` | `gateService` 単体テスト合格 |
| **M3** | **T06** | 発生・トリアージ・案件本体・影響範囲・封じ込め・状態遷移API | T05 | `apps/server/src/routes/{occurrences,cases,mywork,notifications}.ts` | 起票→トリアージ→封じ込めAPI疎通確認 |
| **M3** | **T07** | 調査タイムラインAPI（P-07）＋イベントタイムラインAPI＆CSV取込＆自動投影サービス（P-07B） | T06 | `apps/server/src/routes/{timeline,events}.ts`, `services/eventTimelineService.ts` | `eventTimeline.test.ts` 全件合格 |
| **M3** | **T08** | 仮説・検証・RCA API（P-08）＋対策・効果確認・標準更新API（P-09）＋横展開API（P-11） | T06 | `apps/server/src/routes/{rca,actions,yokoten}.ts` | G2/G3ガード・職務分離・横展開理由チェックAPIテスト合格 |
| **M3** | **T09** | 証拠アップロード/配信/削除ガード/アノテーションAPI（P-10）＋承認API（P-12）＋レポートAPI（P-13） | T05, T08 | `apps/server/src/routes/{evidence,approvals,reports}.ts`, `services/{evidenceService,reportService}.ts` | `closedLoop.test.ts` & `gates.test.ts` 全件合格 |
| **M3** | **T10** | 検索・再利用カード・分析・管理API（P-14〜P-17） | T09 | `apps/server/src/routes/{search,lessons,analytics,admin}.ts` | 全API疎通・`npm run test` 合格 |
| **M4** | **T11** | フロント基盤：`AppShell`・デモユーザー切替バー・`CaseWorkspaceLayout`（8Dステッパー・ゲート診断バー）・`apiClient`・ルート定義 | T04 | `apps/web/src/{App,main}.tsx`, `lib/**`, `components/layout/**`, `components/common/**` | `npm run dev` でサイドバー・ロール切替・ルーティング動作確認 |
| **M5** | **T12** | P-01マイワーク・P-02通知・P-03トリアージ・P-04クイック起票・P-05案件一覧 | T06, T11 | `apps/web/src/pages/{MyWork,Notifications,Triage,QuickCreate,CasesList}Page.tsx` | 起票→トリアージ→案件一覧表示のブラウザ動作確認 |
| **M5** | **T13** | P-06案件ホーム（影響・封じ込め）・P-07調査タイムライン | T07, T11 | `apps/web/src/pages/{CaseHome,CaseTimeline}Page.tsx` | 影響範囲・封じ込め・追記訂正・仮説昇格のブラウザ動作確認 |
| **M6** | **T14** | **P-07B イベントタイムライングラフ完全実装**（ECharts custom series・基準縦線・ズーム/パン・期間切替・フィルタ・ドロワー・手動追加・CSV取込・代替表） | T07, T11 | `apps/web/src/pages/CaseEventTimelinePage.tsx`, `components/timeline/**` | `INC-2026-0084` で12イベント＋2基準縦線描画・全操作動作確認＋`eventChartTransform`テスト合格 |
| **M6** | **T15** | P-08仮説検証＆RCA・P-09対策/効果確認/標準更新・P-10証拠台帳＆`0..1000`SVGアノテーション | T08, T09, T11 | `apps/web/src/pages/{CaseRca,CaseActions,CaseEvidence}Page.tsx`, `components/evidence/**` | 仮説棄却保持・2系統RCA・効果事前定義・画像ピン打設動作確認 |
| **M7** | **T16** | P-11横展開（案件内＆横断）・P-12承認レビュー＆Diff・P-13 8Dレポート印刷/出力 | T09, T11 | `apps/web/src/pages/{Yokoten,Approvals,CaseReports}Page.tsx` | 承認・差戻し・職務分離表示・顧客版マスク出力確認 |
| **M7** | **T17** | P-14検索・P-15過去トラ・P-16品質分析（EChartsパレート）・P-17管理・P-18監査ログ＆改ざん検証 | T10, T11 | `apps/web/src/pages/{Search,Lessons,Analytics,Admin,AuditLogs}Page.tsx` | 検索→過去トラ詳細・パレートドリルダウン・監査検証 `VERIFIED` 確認 |
| **M8** | **T18** | 本番静的配信統合・全体E2E閉ループ検証（QA-01〜QA-14）・ドキュメント（`README.md`）整備 | T12〜T17 | `apps/server/src/app.ts`, `README.md`, テスト拡充 | `npm run typecheck && npm run test && npm run build` 全パス＋`npm run start` 動作確認 |

### 11.2 未確定論点のMVP仮置き方針（実装を止めないための確定値）

| 未確定論点 | MVPでの仮置き仕様（Codexはこの前提で実装すること） | Phase 2/3での差し替え箇所 |
|---|---|---|
| 対象業界規格（ISO 9001 / IATF 16949 / 21 CFR Part 11） | ISO 9001:2015＋8D共通骨格＋ハッシュチェーン監査ログを標準有効。電子署名MFA再認証は確認ダイアログ＋セッション検証で代替 | `apps/server/src/middleware/auth.ts` と `routes/approvals.ts` にMFAステップ追加 |
| 認証・SSO（Entra ID / Okta） | `AUTH_MODE=demo` のデモユーザー切替（`X-Demo-User-Id` / Cookie）で6ロール動作 | `middleware/auth.ts` のみOIDC JWT検証へ差し替え |
| 既存PLM / ERP / MES / 図面RAG連携 | 手入力＋CSV一括取込＋図面Revコード文字列固定で完結。`drawing_revision_id` 列のみスキーマ予約 | `services/` に外部APIアダプタを追加し既存UIへ自動補完接続 |
| 社外LLM・ベクトルRAG可否 | `ENABLE_AI_COPILOT=false`（AI非依存）。検索はDuckDB構造化＋キーワード複合検索 | `routes/search.ts` にQdrantハイブリッド検索＋LLM Gatewayを追加 |
| 顧客・協力会社ポータル（`EXT`ロール） | スキーマ・`external_visible` フラグ・顧客提出版レポート出力（P-13）まで実装し、外部ログイン画面は後回し | `EXT` 専用ログインルート＋限定レイアウトを追加 |
| 8D帳票出力形式（Excel独自様式 vs PDF） | 印刷最適化HTML（ブラウザPDF保存）＋Markdown/JSON/CSV出力をMVP実装 | `services/reportService.ts` にExcelテンプレート埋込エンジンを追加 |
| 証拠ファイル保管（S3/MinIO WORM vs ローカル） | ローカル `data/uploads/` ＋ SHA-256重複排除・論理削除ガードで実装 | `services/evidenceService.ts` のストレージドライバをS3/MinIO Object Lockへ切替 |
| 少人数拠点での職務分離例外 | `approval_routes.require_separation = TRUE` をデフォルト強制（`403`）。管理画面（P-17）からフラグ切替可能 | 部門長代理承認・別拠点品証自動エスカレーションを追加 |
