# KT法（Kepner-Tregoe Problem Analysis／Is・Is Not）を扱うアプリ・ツールのUI構成分析

- **文書ID**: `62_antigravity_KT法アプリ_UI構成分析_2026-12-29`
- **作成日**: 2026-12-29
- **担当**: Antigravity（画面構成・入力・ワークフローのUI分析および対象アプリへの組込み示唆）
- **前提資料**: `49_その他RCA手法_統合レポート_2026-12-29.md`、`50_miri_その他RCA手法_製造品質_2026-12-29.md`、`52_antigravity_その他RCA手法_学術比較設計_2026-12-29.md`、`00_不具合調査アプリ_統合レポート_2026-12-27.md`、`07_ページ機能一覧_統合_2026-12-27.md`、`31_取り込み方針_合意案_2026-12-28.md`（および対象アプリの現行UI・スキーマ読取確認：`apps/web/src/HypothesisLinks.tsx`、`apps/web/src/App.tsx`、`apps/web/src/style.css`、`apps/server/src/db/001_init.sql`）
- **制約遵守**: 実在確認できた製品・サービスのみ掲載し、確認できない項目は「公開情報では確認できず（不明／公開情報なし）」と明記した。推測を含む記述には必ず「（推測）」を付した。新規ページは作らない前提で、実装・ソース変更・commit・pushは行っていない。

---

## 0. エグゼクティブサマリー

1. **実在確認できたツール数（計7製品・サービス）**:
   公式Kepner-Tregoe社製品**3件**（ServiceNow向けScoped App、AI搭載Webアプリ `KT Assistant / KT Solve`、モバイル `Kepner-Tregoe Cards App`）、品質管理・8D/CAPAソフト内蔵**3件**（`Minitab Workspace`、`CAQ.Net — REM.Net`、`DO.Impact`）、公開Is/Is Notテンプレートツール**1件**（`5xWhys.com` Excel/Word/PDFテンプレート）の**計7件**を実在・公式URL確認した。
   一方、依頼例に挙がった現行単独製品名としての **`eKT`**、**Atlassian Marketplace上のKT社公式Jiraネイティブアプリ**、および **Miro・Smartsheet・Creately上のKT Problem Analysis専用単体公式テンプレート**は公開情報では確認できなかった（MiroのIs–Is Notは主にLean Inceptionのプロダクトスコープ定義用であり、KT PAの反証・棄却構造とは別物である点に注意が必要）。
2. **既存ツールUIの最大の構造的欠落（UI分析の核心発見）**:
   確認できた7ツールの多くは、**「Is / Is Not表（What/Where/When/Extent）の記入（問題定義・D2）」までは構造化できている**が、KT法の真髄である**「各原因候補（Possible Causes）がIs/Is Notの全行——特に『Is Not（起きていない側）』——を矛盾なく説明できるかを1対多で照合し、説明できない候補を根拠付きで棄却・保持する専用UI」**を公開仕様レベルで明確に備えるのは公式KT社ツール（ServiceNow版PA統合テーブル・KT Assistant）に限られ、一般の8D/QMSソフトやExcelテンプレートでは**「D2の表」と「D4の候補・検証」が視覚的・データ的に断絶しやすい**。
3. **対象アプリ（不具合調査アプリ）への組込み示唆の核心**:
   新規ページは作らず、既存の `hypotheses` / `verifications` タブ（[HypothesisLinks.tsx](file:///D:/application/nonconformance-full-app/apps/web/src/HypothesisLinks.tsx) の `H`/`V` 番号・`.link-selected` ハイライト）と既存の `cases.is_is_not_json`（`001_init.sql` L128）を活かし、**「①コンパクトなIs/Is Not・区別・変化パネル」＋「②選択した仮説 `H` とIs/Is Not行の矛盾ハイライト（`説明可✓ / 矛盾・棄却✕ / 要仮定△ / 未判定?`）」**を統合する。さらに **390pxスマートフォン幅**では6列横長表を禁止し、**「軸タブ（What/Where/When/Extent）＋縦積みIS/IS NOT対比カード＋矛盾行のみの折りたたみ展開」**へ自動切替する設計を提案する。

---

## 1. 実在確認できたアプリ・サービス・テンプレートツール一覧（全7件）

### 1.1 分析対象として実在確認できたツール一覧（計7件）

| # | ツール・サービス名称 | 提供元 | 分類 | 確認済み出典URL（2026-12-29確認） | 確認した情報源の種類 |
|---|---|---|---|---|---|
| **1** | **KT Problem Management App for ServiceNow**（Scoped App） | Kepner-Tregoe, Inc. | 公式KT社（ITSMプラットフォーム組込） | https://kepner-tregoe.com/resources/kt-problem-management-app-for-service-now/ <br>https://store.servicenow.com/ | 公式リソースページ・製品説明文・ServiceNow Storeパブリッシャ概要（※画面スクリーンショット画像直視なし） |
| **2** | **KT Assistant / KT Solve**（AI搭載KTプロセス支援Webアプリ） | Kepner-Tregoe, Inc. | 公式KT社（クラウドWeb・AI支援） | https://ktassistant.com/ <br>https://kepner-tregoe.com/insights/apps-software/ | 公式サービスページ・公式アプリ一覧説明文（※画面スクリーンショット画像直視なし） |
| **3** | **Kepner-Tregoe Cards App**（KT Process Cardsモバイルアプリ） | Kepner-Tregoe, Inc. | 公式KT社（モバイル・プロセスガイド） | https://kepner-tregoe.com/kepner-tregoe-cards-app/ <br>https://play.google.com/store/apps/details?id=com.kepner_tregoe.cards | 公式製品ページ・Google Playストア公開説明文（※画面スクリーンショット画像直視なし） |
| **4** | **Minitab Workspace（Is/Is Not Form）** | Minitab, LLC | 品質管理・改善ソフト内蔵（8D/フォーム） | https://support.minitab.com/en-us/workspace/help-and-how-to/forms/is-is-not/ | 公式サポートドキュメント（ヘルプ解説文）（※画面スクリーンショット画像直視なし） |
| **5** | **CAQ.Net — REM.Net（WebCAQ.Net含む）** | CAQ AG Factory Systems | QMS / クレーム・8D管理ソフト内蔵 | https://www.caq.net/en/complaint-management-software-rem-net | 公式製品ページ・モジュール機能説明文（※画面スクリーンショット画像直視なし） |
| **6** | **DO.Impact（8D / Problem Solvingモジュール）** | DO.Impact | 製造オペレーション・8D/CAPA SaaS内蔵 | https://doimpact.app/ | 公式製品ページ・8D機能解説文（※画面スクリーンショット画像直視なし） |
| **7** | **5xWhys.com — Is / Is Not Analysis Template（Excel/Word/PDF）** | 5xWhys.com | 公開Is/Is Notテンプレートツール（8D D2用） | https://5xwhys.com/articles/8d/is-is-not/ | 公開テンプレート配布ページ解説文（※ファイル実体ダウンロード・直視未実施） |

### 1.2 調査したが単独製品・専用UIとして「確認できず」としたカテゴリ・周辺ツール

依頼ルールに基づき、調査したが実在またはKT法専用UIを確認できなかった対象を明記する。

- **公式単独製品としての `eKT`**：現行の `kepner-tregoe.com` 公開ページ上で、現行の単独製品名としての `eKT` の製品仕様・UI情報は**確認できず**（現在KT社のデジタル提供は上記①ServiceNow向けScoped App、②`KT Assistant / KT Solve`、③`KT Cards App` として展開されている）。
- **Atlassian Marketplace上のKT社公式Jiraネイティブアプリ**：ServiceNowのようなKT社公式のネイティブScoped Appは**確認できず**（Jira/Confluenceではカスタムフィールド・テンプレートまたはServiceNow連携での運用が一般的である旨を確認）。
- **ComplianceQuest / QI Macros / ASQ / Miro / Smartsheet / Creately（周辺・汎用ツール）**：
  - **ComplianceQuest**（https://www.compliancequest.com/）：8D・5-Why・Fishbone・5W2H・ハードストップ付CAPAは実在確認できたが、専用のネイティブ「Is/Is Not＋候補棄却UI」の公開仕様は**確認できず**。
  - **QI Macros**（https://www.qimacros.com/）：8D Report・Cause & Effect Matrix・Matrix Diagramsは実在確認できたが、独立した「KT法 Is/Is Not専用テンプレート」の公式単独ページは**確認できず**。
  - **ASQ**（https://asq.org/）：Is/Is Not解説記事は存在するが、テンプレートファイルは会員認証背後でありUI仕様は**確認できず**。
  - **Miro / Smartsheet / Creately**：汎用ホワイトボードや表・意思決定マトリクスで自作可能だが、Miroの「Is–Is Not」は主に **Lean Inception（プロダクトのスコープ定義：やる／やらない）** 用の4象限であり、**KT Problem Analysis（What/Where/When/ExtentのIs/Is Not→Distinctions/Changes→候補棄却）専用の公式単体テンプレートは確認できず**。

---

## 2. 各ツールのUI分析（7ツール詳細）

すべてのツールについて、依頼指定の6観点（①画面構成、②入力項目、③Is/Is Not表の作り、④候補の棄却の見せ方、⑤ワークフロー、⑥証拠・添付・履歴・共同編集・AI支援）を整理する。**公開情報から確認できない点は「公開情報では確認できず」と明記し、推測は必ず「（推測）」と記載する。**

---

### 2.1 KT Problem Management App for ServiceNow（Kepner-Tregoe, Inc.）
- **出典URL**: https://kepner-tregoe.com/resources/kt-problem-management-app-for-service-now/ ／ https://store.servicenow.com/
- **確認種別**: 公式リソースページ・製品紹介文・ServiceNow Storeパブリッシャ説明文（スクリーンショット画像直視なし）

1. **画面構成**:
   - ServiceNowの既存Incident / Problemフォーム内に統合されるScoped Appとして提供され、公式説明では **「Single-Page Interface Design（単一ページ設計）」** を採用し、画面遷移・クリック数・ブラウジング負荷を最小化している。
   - 画面内にはKTの4プロセスに対応する専用セクション／タブ——**Situation Appraisal（SA）**、**Problem Analysis（PA）**、**Decision Analysis（DA）**、**Potential Problem Analysis（PPA）**——が折りたたみセクションまたはタブとして配置される。
2. **入力項目**:
   - 従来の自由記述（フリーフォームテキスト／汎用ジャーナル欄）を排し、PA領域に **What（対象/事象）、Where（場所）、When（時期/パターン）、Extent（規模/頻度）** に対応する構造化入力欄を備える。
   - ServiceNowのUIポリシー／クライアントスクリプトによる段階的開示（Progressive Disclosure）で、入力内容に応じて比較入力欄を動的に提示・制御する構成が説明されている。
   - 各項目の厳密な必須バリデーション条件・選択式/自由記述の細別一覧は**公開情報では確認できず**。
3. **Is/Is Not表の作り**:
   - 公式説明にて **「Combined Problem Analysis (PA) Tables」** として、**IS / IS NOT仕様**、**Distinctions and Changes（区別と変化）**、および **Possible Cause evaluation（原因候補評価）** を「研修ワークシートと同等の構造で1つの統合テーブル系として結合表示」することが明記されている。
   - 行の動的な追加・削除ボタンの細部操作UIは**公開情報では確認できず**。
4. **候補の棄却の見せ方**:
   - PA統合テーブル内に「Possible Cause evaluation（原因候補の評価）」が組み込まれており、Is/Is Not仕様と突き合わせて候補を絞り込む構造であることが確認できる。
   - ただし、「説明できる／できない」をアイコン（✓/✕等）で押すかドロップダウン選択か、また棄却理由欄や棄却済み候補の折りたたみ表示・グレーアウト仕様の細部は**公開情報では確認できず**。
5. **ワークフロー**:
   - ServiceNowのITIL問題管理ワークフロー（Incident → Problem → RCA → Knowledge）に組み込まれ、**「Coaching Loops（コーチング・ループ）」** 機能により、熟練コーチがツール上で担当者のKT手順遵守・記述品質をレビューしてフィードバックできる仕組みが特徴的である。
   - 差し戻しボタンの細部UIや承認ゲート段階数の標準設定は**公開情報では確認できず**（ServiceNow標準のApproval/Workflow機能と連動すると**推測**）。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - ServiceNow基盤上のため、構造化記録から再利用可能なナレッジベース（Reusable Knowledge）を生成する機能と、一貫した監査・記録保持が明記されている。
   - 添付ファイルUI・リアルタイム同時編集・生成AI連携の具体的な画面仕様は**公開情報では確認できず**（ServiceNow標準の添付・アクティビティストリーム機能を利用すると**推測**）。

---

### 2.2 KT Assistant / KT Solve（Kepner-Tregoe, Inc.）
- **出典URL**: https://ktassistant.com/ ／ https://kepner-tregoe.com/insights/apps-software/
- **確認種別**: 公式サービスページ・公式アプリ紹介文（スクリーンショット画像直視なし）

1. **画面構成**:
   - ブラウザ／クラウドベースのWebアプリで、複数デバイス対応およびオンライン／オフライン利用に対応（`KT Solve` / `KT Assistant`）。
   - 画面構成は **「モジュラー型プロセステンプレート＋動的マトリクス表（IS / IS-NOT比較グリッド）のメイン領域」** と、**「画面右下（bottom-right corner）に常駐する対話型AIコーチング・チャットウィジェット」** の2ペイン／ウィジェット併用構成が確認されている。
2. **入力項目**:
   - 問題文（期待状態と実状態の逸脱）および **What / Where / When / Extent** に沿ったIS / IS NOT、Distinctions / Changes、Possible Causesの入力欄を持つ。
   - 特筆すべき入力UIとして、テキスト手入力だけでなく、**①自然言語での事象説明からのプロセス推奨（SA/PA/DA判定）**、**②マイクによる音声入力（Voice-Enabled Interaction）**、**③ログファイルやインシデント履歴テキストのアップロードによる自動フィールド抽出・転記（Multimodal / File Ingestion）** を備える。
   - 必須入力ガード・空欄ブロックの厳格度は**公開情報では確認できず**。
3. **Is/Is Not表の作り**:
   - 動的テーブルマトリクスとして **IS** と **IS NOT** を対比配置し、**Distinctions & Changes** を抽出する構造。
   - 特徴的なのは、静的な表を人間だけで埋めるのではなく、右下AIチャットが「欠けている比較情報（Is Notや論理リンクの抜け）」を質問形式で引き出し、表の充実を支援する点である。
   - 列幅調整やモバイル390px幅でのレスポンシブ崩れ対策の細部は**公開情報では確認できず**。
4. **候補の棄却の見せ方**:
   - 原因候補を列挙し、IS/IS NOT仕様マトリクスに対して各候補を検証・評価するステップが含まれる。さらにAIコーチが「論理リンクの欠落」や「KT基準に沿った入力の甘さ」を第2の目（second pair of eyes）として指摘する。
   - 棄却済み候補を一覧上にグレーアウト残置するか別リストへ移すか、判定記号UIの細部は**公開情報では確認できず**。
5. **ワークフロー**:
   - 冒頭で事象を自由記述すると、AIが「これはProblem Analysis（PA）を使うべきか、Situation Appraisal（SA）やDecision Analysis（DA）か」を推奨し、PAのステップ（問題文→IS/IS NOT→区別→候補生成・テスト）を対話ガイド付きで進める。
   - 企業向けの多段階承認ワークフローや差戻し機能の有無は**公開情報では確認できず**（個人・チーム思考支援寄りであり、承認ゲート機能は限定的と**推測**）。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - **AI支援UIが最大の特徴**：右下チャットウィジェット（KT Application Coach / KT Assistant）によるステップ別コーチング、音声入力、ログ/テキストファイル取り込みによる表自動入力を備える。
   - オンライン共同編集対応の言及はあるが、厳密な版管理・ハッシュ改ざん防止・証拠座標ピン等のQMS級証跡UIは**公開情報では確認できず**。

---

### 2.3 Kepner-Tregoe Cards App（Kepner-Tregoe, Inc.）
- **出典URL**: https://kepner-tregoe.com/kepner-tregoe-cards-app/ ／ https://play.google.com/store/apps/details?id=com.kepner_tregoe.cards
- **確認種別**: 公式アプリページ・Google Playストア説明文（スクリーンショット画像直視なし）

1. **画面構成**:
   - iOS / Android向けのモバイルアプリ。KT研修で配布される紙の「プロセスカード（質問ポケットガイド）」をデジタル化した参照・ガイド型UI。
   - ワークショップ登録コードでデジタルカードをアンロックする構成が確認されている。
2. **入力項目**:
   - 現場（工場フロア・サーバルーム・Web会議中）でKT法の質問項目（PAのWhat/Where/When/ExtentのIS/IS NOT質問等）を素早く参照するリファレンス用途が主であり、複雑な案件データベースへのフォーム入力・必須バリデーション機能は**公開情報では確認できず**（原則リファレンス型UIと**推測**）。
3. **Is/Is Not表の作り**:
   - モバイル画面上でKTプロセスの各ステップ・質問カードを閲覧する構成。本格的な多列編集型Is/Is Notマトリクス編集機能があるかは**公開情報では確認できず**。
4. **候補の棄却の見せ方**:
   - 手順ガイドとして候補検証の問いかけを参照する用途にとどまり、インタラクティブな候補×Is/Is Notの棄却マトリクスUIは**公開情報では確認できず**。
5. **ワークフロー**:
   - プロセスカードに沿った思考ガイドのみ。承認・ステータス遷移・次アクション割当機能は**公開情報では確認できず**。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - **公開情報では確認できず**（オフライン参照可能な軽量モバイルガイド用途と**推測**）。

---

### 2.4 Minitab Workspace — Is/Is Not Form（Minitab, LLC）
- **出典URL**: https://support.minitab.com/en-us/workspace/help-and-how-to/forms/is-is-not/
- **確認種別**: 公式サポートドキュメント解説文（スクリーンショット画像直視なし）

1. **画面構成**:
   - デスクトップ／プロジェクト型品質改善ツール **Minitab Workspace**（旧Quality Companion系譜）内の1つの専用フォーム（`Is/Is Not` Form）として提供。
   - 単独フォームとしても、**8Dプロジェクトテンプレート**やDMAICロードマップ内のステップ（主にD2問題定義〜D4原因分析）として、特性要因図（Fishbone）・プロセスフロー・FMEA等と同一プロジェクトツリー内に並べて管理する画面構成。
2. **入力項目**:
   - What / Where / When / Extent の各領域に対し、**`Is`**（問題に直接関係する事実）、**`Could Be (But Is Not)`**（論理的には該当し得るが実際は起きていない対象）、**`Distinctions`**（両者の違い・特徴）、および派生する **`Possible Causes`**（原因候補）を記入する構造化フォーム。
   - 各セルが自由記述テキスト中心か選択式マスタを持つか、および空欄時の強制入力ガード有無は**公開情報では確認できず**（Minitab Workspaceの標準フォーム設計から、自由記述セル中心＋項目追加可能な帳票型UIと**推測**）。
3. **Is/Is Not表の作り**:
   - 横並び比較カラム構造（`Is` | `Could Be (But Is Not)` | `Distinctions` | `Possible Causes`）を採用し、**「Could Be (But Is Not)」**という列見出しで「無関係な何でもよい除外ではなく、本来起き得た近い比較対象を書く」というKT法の要点をラベル自体に埋め込んでいる点が優秀。
4. **候補の棄却の見せ方**:
   - `Distinctions` から `Possible Causes` を導出する設計は確認できるが、その先の**「各Possible Cause × Is/Is Not全行の反証チェック表（説明可／不可の判定UI・棄却理由の保持）」**がネイティブUIとして独立実装されているかは**公開情報では確認できず**（主に問題境界の定義と候補導出に重心が置かれている）。
5. **ワークフロー**:
   - 8D／DMAICロードマップのフェーズ一覧に沿って各ツールを開く構成だが、サーバー型の厳格なロール承認・差戻し・ハードゲート制御というよりは、品質改善プロジェクトのツールキット（自由に行き来可能）という位置づけ。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - 同一プロジェクト内の他ツール（統計解析・Fishbone等）と並存管理できるが、Web型マルチユーザー同時編集・監査ハッシュログ・AIコーチング機能の詳細は**公開情報では確認できず**。

---

### 2.5 CAQ.Net — REM.Net（WebCAQ.Net含む）（CAQ AG Factory Systems）
- **出典URL**: https://www.caq.net/en/complaint-management-software-rem-net
- **確認種別**: 公式製品ページ・モジュール連携説明文（スクリーンショット画像直視なし）

1. **画面構成**:
   - 製造業向け統合CAQ（Computer Aided Quality）スイート **CAQ.Net** のクレーム・不適合管理モジュール **REM.Net**（デスクトップおよびWeb版 **WebCAQ.Net**）内に、8Dワークフロー（D1〜D8）の一部として **Is/Is Not分析**、Ishikawa（特性要因図）、5-Whyが並列統合されている。
   - 静的なスプレッドシートではなく、**アシスタント／ウィザード誘導型ダイアログ（assistant/wizard-guided dialogs）** で各ステップを案内する画面構成が確認されている。
2. **入力項目**:
   - What / Where / When / Extent の対比パラメータをウィザードに沿って入力。
   - **最大の特徴は他モジュールとの二重入力排除**：受入・工程検査モジュール（`Compact.Net`）の検査結果やリスク・FMEAモジュール（`Risk.Net`）のリスク項目から案件・対象データがシームレスに引き継がれる。
   - 各Is/Is Not項目の必須チェック条件の細部は**公開情報では確認できず**。
3. **Is/Is Not表の作り**:
   - 8DのD2（問題記述）〜D4（根本原因分析）の比較フィルタとして機能する構造化入力。ただし、表の画面レイアウト（横4列か縦ウィザードか）やDistinctions／Changes列の明示有無は**公開情報では確認できず**。
4. **候補の棄却の見せ方**:
   - Is/Is Notと5-Why・Ishikawaを併用してD4原因特定を行うことが確認できるが、**「原因候補ごとにIs Not矛盾を判定し棄却理由を保持する専用マトリクスUI」**の有無・画面仕様は**公開情報では確認できず**。
5. **ワークフロー**:
   - 8Dレポート標準プロセスに沿ったウィザード型ワークフロー。出力は `Form.Net` で標準8Dレポートへ動的反映され、サプライヤポータル（`qxhub`）経由での社外共有まで一貫接続される。
   - 差戻しや途中からのトラック昇格UIの細部は**公開情報では確認できず**。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - 検査データ（`Compact.Net`）・FMEA（`Risk.Net`）・帳票（`Form.Net`）・サプライヤ連携（`qxhub`）とのモジュール横断データ連携が強み。
   - AI支援UIやリアルタイム共同編集の具体仕様は**公開情報では確認できず**。

---

### 2.6 DO.Impact（8D / Problem Solvingモジュール）（DO.Impact）
- **出典URL**: https://doimpact.app/
- **確認種別**: 公式製品ページ・機能解説文（スクリーンショット画像直視なし）

1. **画面構成**:
   - 製造現場向けオペレーション・継続改善SaaS内に、**8D・A3・3C・5-Why・Fishbone** の問題解決モジュールを統合。
   - D0〜D8の各規律（Discipline）ごとに専用のデジタルエディタと進行管理UIを備える構成が確認されている。
2. **入力項目**:
   - 顧客品質エンジニア（CQE）の要求水準に合わせた構造化プロンプト形式で、D2（問題定義・IS/IS NOTフレーミング）、D3（封じ込め）、D4（根本原因検証）を順次入力する。
   - 担当者割当（Owner allocation）と期限（Hard target dates）を備える。Is/Is Notの個別フィールド数や選択式/自由記述の内訳は**公開情報では確認できず**。
3. **Is/Is Not表の作り**:
   - D2フェーズのフレーミング機能として組み込まれていることが確認できるが、Distinctions / Changes列の独立有無やインタラクティブな追加・編集UIの詳細は**公開情報では確認できず**。
4. **候補の棄却の見せ方**:
   - D4で5-Why・Fishbone等と接続し、検証済み原因を特定する構成だが、KT法固有の「候補×Is/Is Not行の反証マトリクスUI」や棄却済み候補の画面上での保持表現については**公開情報では確認できず**。
5. **ワークフロー**:
   - **「Guided Gated Phases（段階ゲート強制）」** が最大の特徴。D2（Is/Is Not含む問題定義）・D3（封じ込め）・D4（原因検証）が正式に記録・確定されるまで、D5/D6（恒久対策）へ飛び越えて登録できないゲート制御を備える。
   - さらに検証済み原因と対策が **PFMEAのリスクランク** と **コントロールプラン更新** へ直接接続される閉ループを持つ。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - 監査証跡（Audit trails）を備えることが確認されている。添付プレビュー・共同編集・AI支援の細部UIは**公開情報では確認できず**。

---

### 2.7 5xWhys.com — Is / Is Not Analysis Template（Excel / Word / PDF）（5xWhys.com）
- **出典URL**: https://5xwhys.com/articles/8d/is-is-not/
- **確認種別**: 公開テンプレート解説ページ（ファイル実体の直接起動・スクリーンショット直視なし）

1. **画面構成**:
   - 登録不要でダウンロード可能な静的ドキュメントテンプレート（`.xlsx` / `.docx` / `.pdf`）。8DのステップD2（問題記述）に特化した1シート完結型ワークシート。
2. **入力項目**:
   - **What / Where / When / Extent** の4次元に沿って、各行にガイド質問（事前入力済みの例示質問）が配置され、ユーザーが自由記述でセルを埋める形式。
   - 入力必須チェック・型制約・ガード機構は存在しない（Excel静的テンプレートの性質上）。
3. **Is/Is Not表の作り**:
   - 横並び列構成：**次元（What/Where/When/Extent）｜ガイド質問｜IS｜IS NOT｜Distinction（区別）｜Change（変化）**。
   - Excel版のUX工夫として、**ウィンドウ枠の固定（Frozen Panes）** が設定されており、横・縦スクロール時にも見出し行が見えるよう配慮されている。
4. **候補の棄却の見せ方**:
   - 解説上は「D4の候補はISとIS NOTの両方を説明できなければ棄却する」と明記されているが、テンプレート自体はD2シート（Distinction / Changeまで）が主体であり、**候補×Is/Is Notの自動連動・棄却理由管理・棄却候補のフィルタ表示といった動的UIは持たない**（Excel手書き運用に依存）。
5. **ワークフロー**:
   - 入力順序の強制・承認ゲート・差戻し・次アクション自動提示はいずれもなし（静的ファイルのため）。
6. **証拠・添付・履歴・共同編集・AI支援のUI**:
   - 証拠リンク・版管理・監査ログ・AI支援はいずれもツール単体では提供されない（SharePoint/OneDrive等の外部ストレージ依存）。

---

## 3. UI比較表（7ツール × UI分析観点）

公開情報で確認できた範囲のみ記載し、未確認セルはすべて **「不明／公開情報なし」** と明記する。

| 観点 | ① KT Problem Mgmt App (ServiceNow) | ② KT Assistant / KT Solve | ③ KT Cards App (Mobile) | ④ Minitab Workspace (Is/Is Not) | ⑤ CAQ.Net — REM.Net | ⑥ DO.Impact (8D Module) | ⑦ 5xWhys.com Template (Excel等) |
|---|---|---|---|---|---|---|---|
| **提供形態** | ServiceNow Scoped App | クラウドWeb（オフライン対応） | モバイルアプリ（iOS/Android） | デスクトップ改善ツール内フォーム | デスクトップCAQ / WebCAQ.Net | 製造向けクラウドSaaS | 静的Excel / Word / PDF |
| **画面構成** | 単一ページ設計（SA/PA/DA/PPAタブ・折りたたみ） | モジュラー表＋右下AIチャットウィジェット | デジタルカード閲覧型 | プロジェクトツリー内1フォーム（8D/DMAIC連携） | 8Dウィザード型ダイアログ | D0–D8規律別エディタ＋進行管理 | 1シート完結表（見出し固定） |
| **What/Where/When/Extent入力** | あり（構造化比較入力欄） | あり（テキスト＋音声＋ファイル自動抽出） | 質問リファレンスのみ（入力不明） | あり（`Is` / `Could Be (But Is Not)`） | あり（ウィザード誘導入力） | あり（D2内フレーミング） | あり（ガイド質問付セル） |
| **入力形式（自由/選択）・必須ガード** | UIポリシーで段階開示（細部ガードは不明／公開情報なし） | 自由記述＋AI補完（強制ガードは不明／公開情報なし） | 不明／公開情報なし | 帳票型入力（強制ガードは不明／公開情報なし） | 他モジュール値自動引継（細部ガードは不明／公開情報なし） | D2/D3/D4完了までD5進行不可（ハードゲート） | 完全自由記述・ガードなし |
| **Distinctions / Changes接続** | PA統合テーブル内で一体接続 | 表＋AIコーチによる差異抽出 | 質問項目として参照 | `Distinctions` 列あり（`Changes`独立列は不明／公開情報なし） | 不明／公開情報なし | 不明／公開情報なし | `Distinction`・`Change` 両列あり |
| **候補の棄却UI（候補×Is/Is Not照合）** | PA統合テーブル内に候補評価あり（判定記号・棄却保持UI細部は不明／公開情報なし） | マトリクス照合＋AIによる論理欠落指摘（棄却保持UI細部は不明／公開情報なし） | なし（リファレンス用途） | `Possible Causes` 導出あり（反証マトリクスUIは不明／公開情報なし） | 不明／公開情報なし | 不明／公開情報なし | なし（手動・D4と分断） |
| **ワークフロー・承認・コーチング** | ITIL問題管理連動＋**Coaching Loops** | AIプロセス推奨＋ステップ対話（承認は不明／公開情報なし） | なし | ツールキット型（承認ゲートは不明／公開情報なし） | 8D標準進行＋`Form.Net`/`qxhub`出力（承認細部は不明／公開情報なし） | 段階ゲート強制＋PFMEA/CP連動 | なし |
| **証拠・監査履歴・他モジュール連携** | ServiceNowナレッジ化・記録統一（添付細部は不明／公開情報なし） | ログ/テキスト取込可（監査ログ細部は不明／公開情報なし） | 不明／公開情報なし | 統計・Fishbone等と同一案件保持（監査履歴は不明／公開情報なし） | 検査(`Compact.Net`)・FMEA(`Risk.Net`)連携 | 監査証跡・PFMEA/CP直接連動 | なし |
| **AI支援UI** | 不明／公開情報なし | **あり**（右下チャット、音声、ファイル自動転記、論理欠落指摘） | なし | 不明／公開情報なし | 不明／公開情報なし | 不明／公開情報なし | なし |
| **390pxモバイル編集適合（公開確認）** | 不明／公開情報なし | マルチデバイス言及あり（390px表UI細部は不明／公開情報なし） | モバイル専用（ただし参照型） | デスクトップ前提（非適合と推測） | 不明／公開情報なし | 不明／公開情報なし | 6列横長表のため横スクロール過多（推測） |

---

## 4. 良いUIパターン／悪い・弱いUIパターンの抽出（KT法の反証型性格との接続）

KT法の本質は、単なる「問題の整理表」ではなく、**「起きている側（IS）」と「起き得るのに起きていない側（IS NOT）」の境界を使って、筋の悪い原因仮説を論理的に反証・棄却していく（Elimination by Contradiction）** 点にある（`[50]` 第2節）。この「反証型の性格」から7ツールのUIを評価すると、以下の明暗が浮かび上がる。

### 4.1 良いUIパターン（取り込むべき設計）

1. **「Could Be (But Is Not)」という誤記入を防ぐ列ラベル設計（Minitab Workspace）**:
   - 単に「Is Not」とだけ書くと、現場は「宇宙線ではない」「他工場の別製品ではない」といった**比較価値のない無関係な事実**を書きがちである。`Could Be (But Is Not)`（「起き得たはずだが起きていない近い対照」）と明記することで、反証力のある対照群（例：同じ設計の別ライン・前日ロット・隣接キャビティ）を引き出せる。
2. **「単一ページ／統合テーブル」でIs/Is Not・区別・変化・候補評価の視線移動を断たない設計（KT Problem Management App for ServiceNow）**:
   - D2のIs/Is NotシートとD4の原因候補画面が別ページに分離すると、調査員は「Is Notの条件」を見ずに勘で原因を議論してしまう。公式KTアプリが **Single-Page Interface** と **Combined PA Tables** を重視するのは、**「Is/Is Notを見ながらその場で候補を反証する」** 認知作業を画面遷移で分断しないためである。
3. **段階ゲートによる「定義前・検証前の対策先走り防止」（DO.Impact）＋ 段階的開示（ServiceNow KT App）**:
   - 現場は問題定義が終わらないうちに「とりあえず対策（D5）」へ飛びつきやすい。D2/D4の完了まで対策フェーズをガードする設計は、反証プロセスを飛ばすバイアスを構造で抑止する。
4. **他データからの自動転記と二重入力排除（CAQ.Net REM.Net / KT Assistantのログ取込）**:
   - 検査データ・製品/ロット・変更履歴を手打ちでIs/Is Not表へ転記させると入力が止まる。既にある事実ログ・イベントタイムラインからIS/IS NOTやChangesをワンクリック引用できる仕組みが現場定着の鍵になる。
5. **AIを「原因断定者」ではなく「抜け漏れ・論理矛盾の指摘コーチ」に置くUI（KT Assistantの右下コーチウィジェット＋ServiceNow版のCoaching Loops）**:
   - AIや熟練コーチが「原因はXです」と断定するのではなく、**「IS NOTのWhenが空欄です」「候補H2は『夜勤では起きていない』を説明できていません」と反証の抜けを指摘する**UIは、当社のAI線引き（`[31]`：原因断定禁止・補助限定）と完璧に合致する。

### 4.2 悪い・弱いUIパターン（避けるべきアンチパターン）

1. **「Is/Is Not表」がD2の飾り（書き捨て表）になり、D4の仮説棄却とデータ連動しない構造（静的Excel・多くの汎用8D/QMSフォーム）**:
   - 最も多い失敗パターン。D2で立派なIs/Is Not表を埋めても、D4の仮説カードや5-Whyへリンクされず、「結局Is Notを説明できない仮説が原因認定される」というKT法の形骸化を招く。
2. **「棄却済み候補」を削除・非表示にしてしまうUI（または棄却理由欄の欠如）**:
   - KT法は「どれが真因か」と同じくらい**「なぜ他の候補が棄却されたか（どのIs Not行と矛盾したか）」**が判断再現性の根拠になる。棄却候補を消してしまうUIでは、後続レビューや別チームが同じ棄却済み仮説を何度も再検討する無駄が生じる。
3. **6列×十数行の巨大スプレッドシートをそのままWeb画面へ移植するUI（特に390px幅で破綻）**:
   - `Dimension | Question | IS | IS NOT | Distinction | Change` の6列テーブルはPC横長画面ですら窮屈であり、タブレット・390pxスマホでは横スクロール地獄になって現場の事実入力を完全に止めてしまう。
4. **「区分（What/Where/When/Extent）」の全セル強制入力**:
   - 対象事象によっては比較対象が存在しない行（例：単発事象のExtentや変化なし行）があるのに全セル必須にすると、「特になし」「不明」の空虚記述で埋める形骸化（`[31]`の警告対象）を引き起こす。
5. **Lean Inception型「Is–Is Not（スコープ定義）」との混同（Miro等の汎用テンプレ流用）**:
   - プロダクト企画用の「これはやる／これはやらない（Is / Is Not / Does / Does Not）」4象限を不具合調査へ流用すると、**Distinctions（区別）・Changes（変化）・反証テスト**が丸ごと抜け落ちる。

---

## 5. 対象アプリ（不具合調査アプリ）への示唆（新規ページなし・既存H/V統合・390px配慮）

### 5.1 既存アプリ資産の現在地（実ソース確認結果）

対象アプリの現行実装・スキーマを直接確認した結果、KT法（Is/Is Not＋候補棄却）の組込み土壌は既に驚くほど整っている。

- **DBスキーマ（`apps/server/src/db/001_init.sql` L128）**: `cases` テーブルに既に **`is_is_not_json VARCHAR NOT NULL DEFAULT '{}'`** が存在する（現行UIでは未活用）。
- **既存仮説・検証UI（`apps/web/src/App.tsx` L36、`apps/web/src/HypothesisLinks.tsx` L5–24）**:
  - `route.tab === 'hypotheses' || route.tab === 'verifications'` で `<HypothesisLinks />` が描画され、左列に **`H1, H2...`**（`仮説状態`・`mechanism_desc`・`反証条件：falsification_criteria`・検証件数集計）、右列に **`V1, V2...`**（`V1 → H1`）を並べ、カードクリック／フォーカスで `.link-selected`（青枠 `#1768aa`・淡青背景 `#e8f4ff`）の相互対応ハイライトを行っている。
- **既存レスポンシブ設計（`apps/web/src/style.css` L1, L12）**:
  - `@media(max-width:700px)` で `.link-columns` を2列→1列へ切替、`@media(max-width:420px)` で `.record dl` を1列縦積みに切り替えている。

### 5.2 既存の「仮説・検証」タブへの組込み設計（新規ページなし）

`[07]`・`[31]` の「**新規ページは作らない**」原則を厳守し、既存の `hypotheses` / `verifications` タブ（`P-08`相当）の上部に**コンパクトなビュー切替バー（または折りたたみドロワー連動）**を配置して統合する。

```text
┌──────────────────────────────────────────────────────────────────────┐
│ [仮説・検証タブ（既存）]                                             │
│ 切替チップ: [H×V対応（現行）] [Is/Is Not対比 & 候補棄却] [H×Vマトリクス(S2)] [FTA(S3)] │
├──────────────────────────────────────────────────────────────────────┤
│ ① Is / Is Not 比較パネル（What / Where / When / Extent）            │
│   ・列ラベルは「IS（起きている事実）」「Could Be / IS NOT（起き得るが起きていない）」 │
│   ・「区別（Distinction）」「変化（Change ← P-07B変更イベントから引用可）」 │
│   ・行ごとに「選択中仮説 H2 の適合バッジ: [✓説明可] [✕矛盾] [△仮定要] [?未評価]」 │
├──────────────────────────────────────────────────────────────────────┤
│ ② 既存 HypothesisLinks（H1..Hn ⇔ V1..Vn 対応カード）                │
│   ・Hカード内にサマリ行を1行追加：                                   │
│     「KT反証照合：一致 4・矛盾 2（When/Where）・仮定要 1」          │
│   ・矛盾が1件以上あるHカードには「⚠ Is/Is Notと矛盾あり」バッジ表示  │
│   ・Hカード選択（.link-selected）で、上部のIs/Is Not表のうち         │
│     「当該Hと矛盾する行」をアンバー/赤系で連動ハイライト！           │
└──────────────────────────────────────────────────────────────────────┘
```

#### 組込みの5大UIポイント（KT法の反証型を最大限に活かす仕組み）

1. **「仮説選択（`H1` / `H2`）」と「Is/Is Not矛盾行」の双方向ハイライト連動**:
   - 現行 `HypothesisLinks.tsx` の `selectedId` 状態（`H` 選択時に `V` をハイライトする機構）をそのまま拡張し、**`H2` をクリックすると、①対応する検証カード `V` が青ハイライトされ、②同時にIs/Is Not表上で `H2` が説明できていない（矛盾する）行が強調表示される**ようにする。これにより「画面を行き来して見落とす」弱点（4.2節#1）を完全に解消する。
2. **4段階の明示的な反証判定UI（ワンタップ切替＋矛盾理由）**:
   - 各「仮説 `H` × Is/Is Not行 `R`」の評価セルは、以下の4状態トグルにする（全セル必須にはせず、重要な対照行から段階入力可能にする）：
     - `EXPLAINS`（`✓ 説明できる`）：ISとIS NOTの双方を無理なく説明できる
     - `EXPLAINS_WITH_ASSUMPTION`（`△ 仮定が必要`）：追加仮定を置けば説明できる（→「その仮定を検証する `V` を作成」ボタンを1クリック提示！）
     - `CONTRADICTS`（`✕ 矛盾（説明不可）`）：IS NOTまたはISの事実と矛盾する（→矛盾理由メモを入力し、`H` を `REJECTED` へ棄却する際の根拠として `hypotheses.decision_reason` へ自動引用可能）
     - `UNCHECKED`（`? 未評価`）：既定値
3. **棄却済み仮説の「非削除・根拠付き折りたたみ保持」**:
   - `CONTRADICTS`（矛盾）により `REJECTED` となった仮説 `H` は削除せず、既存の仮説列の下部へ「棄却済み仮説（N件・クリックで展開）」として折りたたみ保持し、カード上に**「棄却根拠：Is/Is Not [Where-2: ラインAでは未発生] と矛盾」**のバッジを残す。これにより再議論のループと後知恵改変を防ぐ。
4. **イベントタイムライン（`P-07B`）とChange欄のワンクリック接続**:
   - Is/Is Not表の `Change（変化）` 欄に「`P-07B`の変更イベントから引用」ボタンを置き、発生前後の設計変更・材料ロット変更・設備保守イベントを二重入力なしで取り込めるようにする（CAQ.Netの二重入力排除パターンの軽量応用）。
5. **ガード条件との整合（Stage 1–2・軽量/フル両立）**:
   - **軽量トラック**：Is/Is Not表の入力は完全任意（折りたたみ既定閉）。
   - **フル8D（特に突発・変更直後・偏在案件）**：Is/Is Notの記入を推奨ガイド表示。`CONTRADICTS`（矛盾）が1件以上ついている仮説 `H` をそのまま `CONFIRMED`（確定）にしようとした場合、**「⚠ Is/Is Notの事実と矛盾しています。矛盾を解消した根拠またはIs/Is Not事実の訂正理由を記録してください」**と警告＋理由入力を必須化する（サーバー/UIの安全ガード）。

---

### 5.3 390px幅（スマートフォン縦画面）での表示・操作への具体配慮

既存の `style.css`（`@media(max-width:700px)`、`@media(max-width:420px)`、左右padding `16px` → 実効コンテンツ幅 **358px**）を前提に、390px幅でIs/Is Not表と棄却UIが絶対に破綻しないレスポンシブ設計を定義する。

1. **横長多列テーブルの禁止（700px以下で「次元タブ＋縦積み対比カード」へ切替）**:
   - 358px幅に4〜6列テーブルを押し込むと1列60px未満になり文字が縦1文字ずつ折り返して判読不能になる。
   - **700px以下（390px含む）では `<table>` を非表示（またはカード化）し、以下のUIへ自動切替する**：
     - 上部に4つのセグメントチップ：**`[すべて] [What] [Where] [When] [Extent]`**（横並び折り返し・最小タップ領域 40px高）。
     - 各行を1枚の **「IS / IS NOT対比カード」** として縦積み表示：
       - カード見出し：`[Where]` 発生場所（工程・部位）＋ 右端に選択中仮説の判定バッジ（例：`H2: ✕矛盾`）
       - 本文上段（1列縦積み、左ボーダー色分けで識別）：
         - 左帯・ティール系：**`IS（起きている）`**: 第3ライン・右フランジ部
         - 左帯・スレート系：**`Could Be / IS NOT（起きていない）`**: 第1・第2ライン、左フランジ部
       - 本文下段（`<details>` 折りたたみ、記入済みの場合は1行プレビュー表示）：
         - **`区別（Distinction）`**: 第3ラインのみ熱板治具を先週校正
         - **`変化（Change）`**: 12/18 09:00 熱板温度設定変更（`P-07B`リンク）
2. **390px幅での「仮説選択 ⇔ Is/Is Not矛盾」の視認性確保（スクロール迷子防止）**:
   - PCでは上下または左右で同時視認できるが、390px幅では縦長になるため、**仮説カード（`H1`, `H2`）自体の中に「KT反証サマリ（例：`一致 4 / 矛盾 2 / 仮定要 1`）」を埋め込み、タップするとその場（インライン展開または下端シート／ドロワー）で「矛盾しているIs/Is Not行だけ」を最大2〜3行抜粋表示**する。
   - これにより、390px画面でも「Hカードを押したのに、上の表までスクロールしないと矛盾箇所が見えない」問題を防げる。
3. **「判定ボタン」の片手タップ設計**:
   - 反証判定（`✓説明可` / `△仮定要` / `✕矛盾` / `?未評価`）は小さなチェックボックスではなく、390px幅で横に2×2または4均等（各幅約80px・高さ40px以上）に収まるラジオボタングループとして配置し、誤タップを防ぐ。
4. **既存 `style.css` との視覚的一貫性**:
   - 既存の色トークン（`--accent:#146e68`、`#fff0ed/#932f2a` の警告色、`#e8f4ff/#1768aa` の `.link-selected`）を流用し、色だけに頼らず必ずアイコン＋テキスト（`✓一致` / `✕矛盾` / `△仮定要`）を併記して色覚多様性と白黒印刷（`@media print`）にも対応する。

---

### 5.4 データ構造案（DuckDB準拠・既存スキーマとの整合）とStage配置

実装は行わない前提で、既存 `001_init.sql`（DuckDB、FK DDL不使用、`VARCHAR` PK、ISO-8601 UTC）および `[31]` Stage計画と整合する最小データ構造案を示す。

- **既存 `cases.is_is_not_json`（L128）との関係**:
  - 現行の簡易JSON列（`{isScope, isNotScope, unknowns}`）は後方互換・簡易サマリとして残しつつ、**行単位の「仮説 `H` × Is/Is Not行」の反証リンク**を行うために **Stage 2** で以下の2つの小テーブルを追加するのが最も正規化・保守性に優れる（`[31]`のStage 1中核4件を遅延させない）。
  ```sql
  -- 1. Is/Is Not 比較行（What/Where/When/Extent × 複数行）
  CREATE TABLE IF NOT EXISTS kt_spec_rows (
    row_id            VARCHAR PRIMARY KEY,
    case_id           VARCHAR NOT NULL,       -- 論理参照: cases(case_id)
    dimension         VARCHAR NOT NULL CHECK (dimension IN ('WHAT','WHERE','WHEN','EXTENT')),
    prompt_label      VARCHAR NOT NULL,       -- 例: '対象部品・現象', '発生部位・工程', '初回発生・周期', '数量・範囲'
    is_fact           VARCHAR NOT NULL DEFAULT '',       -- IS（起きている事実）
    is_not_fact       VARCHAR NOT NULL DEFAULT '',       -- Could Be / IS NOT（起き得るが起きていない事実）
    distinction       VARCHAR NOT NULL DEFAULT '',       -- 区別（ISに固有の違い）
    change_note       VARCHAR NOT NULL DEFAULT '',       -- 変化（直近の変更）
    linked_event_id   VARCHAR,                -- 論理参照: events(event_id)（P-07B変更イベント引用）
    linked_evidence_id VARCHAR,               -- 論理参照: 証拠ID（事実の裏付け）
    sort_order        INTEGER NOT NULL DEFAULT 0,
    updated_by        VARCHAR NOT NULL,
    updated_at        VARCHAR NOT NULL
  );

  -- 2. 仮説(H) × Is/Is Not行 の反証・棄却評価（多対多）
  CREATE TABLE IF NOT EXISTS kt_hypothesis_checks (
    check_id          VARCHAR PRIMARY KEY,
    case_id           VARCHAR NOT NULL,       -- 論理参照: cases(case_id)
    hypothesis_id     VARCHAR NOT NULL,       -- 論理参照: hypotheses(hypothesis_id)
    spec_row_id       VARCHAR NOT NULL,       -- 論理参照: kt_spec_rows(row_id)
    fit_verdict       VARCHAR NOT NULL DEFAULT 'UNCHECKED'
                        CHECK (fit_verdict IN ('UNCHECKED','EXPLAINS','EXPLAINS_WITH_ASSUMPTION','CONTRADICTS')),
    note              VARCHAR NOT NULL DEFAULT '', -- 矛盾理由または必要な追加仮定
    linked_verification_id VARCHAR,           -- 「仮定を検証するV」へ接続（任意）
    evaluated_by      VARCHAR NOT NULL,
    evaluated_at      VARCHAR NOT NULL,
    UNIQUE (hypothesis_id, spec_row_id)
  );
  ```
- **Stage配置の整合（`[31]`・`[57]`と完全一致）**:
  - **Stage 0〜1**：新規テーブルは入れず、既存の `hypotheses.falsification_criteria`（反証条件必須）と `cases.is_is_not_json` の簡易利用に留め、Stage 1中核4件（`#4,#5,#1,#8`）を最優先。
  - **Stage 2（`#3` H×V多対多と同時またはStage 2a後半）**：上記 `kt_spec_rows` + `kt_hypothesis_checks` と `HypothesisLinks.tsx` 連動のIs/Is Not＋棄却UI（390pxカード対応含む）を導入。
  - **Stage 3（AIオンデマンド開示・FTAビュー）**：KT法で絞り込んだ残存仮説をFTAビューの検証対象へ引き継ぎ、AIドロワー（KT Assistantのコーチパターン応用）で「Is/Is Notの抜け・未検証の矛盾」のみを指摘補助する（原因断定禁止）。

---

## 6. 調査方法と検証深度

- **調査実施日**: 2026-12-29
- **調査手法**: 合法的に公開されているWeb上の公式製品ページ、公式サポートヘルプドキュメント、アプリストア公開ページ（ServiceNow Store / Google Play）、および公開テンプレート配布ページを対象に検索・個別URL確認を実施した。
- **検証深度の明記**:
  - 本レポートの7ツールすべてについて、**「公式製品ページ・公式ヘルプ・ストア公開説明文に基づく調査（実機試用・画面スクリーンショット画像の直接閲覧・有償資料/会員限定ファイルの取得は未実施）」** である。
  - したがって、公開テキスト上で明記されていない画面細部（具体的なボタン配置、アイコン種別、厳密な必須バリデーション仕様、390px実機表示など）は、一切断定せず「公開情報では確認できず（不明／公開情報なし）」と記載し、やむを得ず構造推定を補足した箇所には明示的に「（推測）」と表記した。
  - 対象アプリ側の現状確認については、PC上の実ファイル（`apps/web/src/HypothesisLinks.tsx`、`apps/web/src/App.tsx`、`apps/web/src/style.css`、`apps/server/src/db/001_init.sql`）を直接読取確認済みである（ソース改変は一切行っていない）。
