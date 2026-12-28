# 論文調査知見の不具合調査アプリ取り込み方針案（Antigravity案・第1ラウンド）

- **作成日**: 2026-12-28
- **担当**: Antigravity（第1ラウンド提案・ソース無変更）
- **参照した文書**: `依頼_取り込み方針_共通_2026-12-28.md`、`依頼_Antigravity_取り込み方針_2026-12-28.md`、`20_論文調査_統合レポート_2026-12-28.md`、`23_antigravity_論文調査_AI証拠実験計画_2026-12-28.md`、`17_QA結果_UI改善_2026-12-27.md`
- **確認した実ソース・スキーマ**:
  - DBスキーマ：`apps/server/src/db/001_init.sql`（29テーブル）、`apps/server/src/db/002_extra.sql`（4テーブル：`demo_evidence`, `workflow_epochs`, `event_meta`, `case_occurrence_window`）
  - サーバー／シード：`apps/server/src/index.ts`、`apps/server/src/demoSeed.ts`、`apps/server/test/demoSeed.test.ts`
  - 共有型：`packages/shared/src/index.ts`
  - フロントエンド：`apps/web/src/App.tsx`, `Components.tsx`, `HypothesisLinks.tsx`, `Timeline.tsx`, `Analytics.tsx`, `model.ts`, `labels.ts`, `progress.ts`, `pagesDemo.ts`, `demo-fixtures.json`（先頭確認）、`apps/web/test/progress.test.ts`, `apps/web/test/pages-demo.test.ts`、`qa-loop.mjs`
- **未確認事項の明記**: `data/defect.duckdb` 内の実レコード全量、`apps/web/src/demo-fixtures.json` の61行目以降の詳細内容、`UI_QA_RESULT.md`・`QA_RESULT.md` の全文、`apps/web/src/style.css` の詳細は今回未確認（必要に応じて「未確認」と記載）。

---

## 0. 結論サマリー

### 0.1 P0示唆8件の再格付け・優先順位一覧表

統合レポートのP0候補8件をすべてP0のまま並行実装すると、スキーマ破壊・テスト崩壊・現場の入力負荷爆発を招く。実ソースの実装状態（既にある未使用カラム、現行1対N構造、`demo_evidence`と`evidence_files`の二重化、AI本体未実装）を踏まえ、**真のP0を4件（Stage 1）、P1を3件（Stage 2）、AI導入時必須ガード（P2/Stage 3）を1件**へ明確に仕分ける。

| 順位 | 再格付け | 元のP0番号・項目 | 導入段階 | 既存基盤との親和性（実ソース確認結果） | 一言理由 |
|---|---|---|---|---|---|
| **1位** | **P0** | **#4 対策の強／中／弱分類と、弱い対策のみ案件のクローズガード** | Stage 1 | `actions.control_nature` 列が `001_init.sql` に既存（API未使用） | 再発防止の最大ボトルネック（弱い対策偏重）を最小変更で塞げる。同時に `guard()` へ `track_type` 分岐を導入する契機になる。 |
| **2位** | **P0** | **#8 個人帰属チェック（「確認不足」等で止める原因への警告）** | Stage 1 | `rca_nodes.stop_word_override_reason` と `masters(STOP_WORD)` が `001_init.sql` に既存（API未使用） | #4と対になり「人のせい→注意喚起」ループを入口と出口で断つ。既存DDL活用で実装コスト最小。 |
| **3位** | **P0** | **#5 効果確認基準の事前登録ロック（事後変更は履歴強制）** | Stage 1 | `effectiveness_checks` の事前登録チェックは `index.ts` L85-86 に既存。編集・変更履歴と `verifications` 側凍結が欠落 | 「後から合格基準を甘くする」形骸化を直接防ぐ。小規模テーブル追加のみで閉ループの監査性が大きく上がる。 |
| **4位** | **P0** | **#1 反証欄・競合仮説の必須化と「未モデル化」枠** | Stage 1 | `hypotheses.falsification_criteria` は既にAPI必須（`index.ts` L80）。競合仮説・`ON_HOLD`・未モデル化枠が未実装 | 早期固定・確証バイアス防止の要であり、次段階 #3（多対多マトリクス）のデータ前提になる。 |
| **5位** | **P1** | **#3 仮説×検証の多対多対応とマトリクスUI（現行1対Nからの拡張）** | Stage 2 | 現行 `verifications.hypothesis_id`・`HypothesisLinks.tsx`・`progress.ts`・`guard()`・`demo-fixtures.json` が1対N前提 | 学術的価値は高いが影響範囲が最大。Stage 1のガード基盤安定後に後方互換を保って導入するのが安全。 |
| **6位** | **P1** | **#2 「当時知り得た情報／後から分かった情報」の分離表示** | Stage 2 | `timeline_logs`/`events` に `occurred_at`/`created_at` はあるが「当時 vs 事後判明」の区分列は未存在 | 後知恵バイアス低減に効くが、`FACT/INFERENCE` との二重軸で入力・UIが煩雑化しやすい。Stage 2で既定値付き軽量UIとして導入。 |
| **7位** | **P1** | **#6 証拠確実性グレーディングと来歴・版・測定系メタデータ** | Stage 2 | 現行APIは `evidence_files` ではなく `demo_evidence`（9列）を使用中という二重化負債あり | まず `demo_evidence` 拡張か `evidence_files` 統合かの整理が先決。Stage 2で確実性・MSA・来歴を一貫モデル化。 |
| **8位** | **P2（AI導入時P0）** | **#7 AI提案のオンデマンド開示と一次出典優先、AIのみの原因認定をバックエンド禁止** | Stage 3 | AI/LLM実装自体が存在せず（`hypotheses.ai_suggested` 列のみDDLに予約） | AI本体より先にUIを作っても空振りになる。**実認証・ACL実装後のAI導入と同時に不可分ガードとして必須化**（ただし `ai_suggested=TRUE` の単独確定禁止だけはStage 1に数行で先行保険実装可）。 |

### 0.2 既存の未達事項との関係（先にやるべきか／並行か）

1. **受け入れ基準（AC-01〜AC-09）全件合格未達・ブラウザUI全工程通し未実施・DB残存テスト2案件の清掃 → 【先行必須：Stage 0】**
   - 論文知見の取り込み（Stage 1）より**先に**完了させる。
   - 理由：現状の18ページ相当・閉ループUIに未検証箇所を残したままバックエンドガードとスキーマを拡張すると、既存UI不具合と新ガードのデグレが切り分け不能になる。Stage 0は新機能追加ではなく「現行ベースラインの確定と回帰テスト固定」に限定して短期（最小工数）で終える。
2. **実認証・ACL（組織本番要件） → 【Stage 1〜2は現行デモ切替で先行可、Stage 3（AI・社内パイロット）の絶対前提】**
   - Stage 1〜2（仮説・検証・対策・証拠のデータ構造とガード検証）は、現行の `X-Demo-User-Id` 切替（4ロール：`LEAD/INV/APPR/VIEW`）のまま論理・UI・ガードを先行開発・検証できる（**並行または後続で可**）。
   - ただし、**#7（AI類似事例検索・RAG）や実案件での社内パイロット運用には実認証・ACL Pre-filter（`cases.classification`, `allowed_groups_json` による閲覧制御）が絶対前提**である。ACL抜きでAI横断検索を入れると顧客NDA・機密案件の漏洩事故を起こすため、Stage 3の入口ゲートとして必須化する。

---

## 1. P0 8件の優先順位と依存関係

### 1.1 実ソースから判明した4つの前提ギャップ（順位判断の根拠）

ソース精査により、設計書と現行コードの間に以下の重要な乖離が確認された。

1. **`guard(caseId)` に軽量トラック（`LIGHTWEIGHT`）分岐が存在しない**：`apps/server/src/index.ts` L54-67 の `guard()` は `cases.track_type` を参照しておらず、`LIGHTWEIGHT` 案件でも `FULL_8D` と同じ発生・流出両方の原因・効果確認・横展開が必須になっている（`track_type` 判定は `POST /api/cases` L44 のみ）。このまま論文ガードを追加すると軽量トラックが完全に破綻する。
2. **証拠テーブルが `demo_evidence` と `evidence_files` で二重化している**：`001_init.sql` L407 に `evidence_files` が定義されているが、`index.ts` L45 (`tables.evidence = 'demo_evidence'`)・`guard()` L65・`demoSeed.ts` L11・`Components.tsx` L5 はすべて `002_extra.sql` の `demo_evidence` を使用している。
3. **DDL上に「予約済み未使用カラム」が複数存在する**：`actions.control_nature`、`rca_nodes.stop_word_override_reason`、`rca_nodes.four_m_category`、`masters(STOP_WORD)`、`hypotheses.ai_suggested`、`verifications.control_sample_info` 等は `001_init.sql` に既にあるが `index.ts` と `model.ts` から未接続。
4. **静的デモ（`__PAGES_DEMO__`）とテストの互換性制約**：`apps/web/src/pagesDemo.ts`、`demo-fixtures.json`、`apps/web/test/pages-demo.test.ts`、`apps/server/test/demoSeed.test.ts` が現行1対Nの `verifications.hypothesis_id` や固定件数（`hypotheses:12, verifications:10` 等）をアサートしているため、スキーマ変更は後方互換を保った段階拡張が必須。

### 1.2 依存関係マップ

```mermaid
flowchart TD
    S0["Stage 0: 現行AC検証・UI全工程通し・DB清掃"] --> G0["基盤修正: guard()へのtrack_type分岐導入"]
    G0 --> P1["1位[P0] #4 対策強中弱分類＆弱対策クローズガード"]
    G0 --> P2["2位[P0] #8 個人帰属チェック（停止警戒ワード）"]
    G0 --> P3["3位[P0] #5 効果確認・検証基準の事前登録ロック"]
    G0 --> P4["4位[P0] #1 反証欄・競合仮説・未モデル化枠"]
    P4 --> P5["5位[P1] #3 仮説×検証多対多＆マトリクスUI"]
    S0 --> P6["6位[P1] #2 当時知り得た情報／事後判明の分離"]
    S0 --> EV["設計整理: demo_evidence / evidence_files統合方針"] --> P7["7位[P1] #6 証拠確実性・来歴・測定系メタデータ"]
    P5 --> S3["Stage 3前提: 実認証・ACL Pre-filter実装"]
    P7 --> S3
    S3 --> P8["8位[P2/AI時P0] #7 AIオンデマンド開示・出典優先・単独確定禁止"]
```

### 1.3 各順位の詳細理由

- **1位（P0・#4 対策強度）＆ 2位（P0・#8 個人帰属）**：統合レポートで最も現場再発に直結する「個人帰属（確認不足）→弱い対策（教育・注意喚起）→再発」の悪循環を断つペア。既存DDLの `actions.control_nature`（注：強/中/弱との対応整理は必要、第2章参照）と `rca_nodes.stop_word_override_reason` が眠っているため最小コストで最大効果が出る。
- **3位（P0・#5 事前登録ロック）**：現行 `index.ts` L85-86 で既に「対策完了前に効果計画を登録」する順序制御がある一方、計画修正時の履歴強制・ロック表示および検証（`verifications`）側の事前基準凍結がない。後知恵でのゴールポスト移動を防ぐコアガードとしてP0に置く。
- **4位（P0・#1 反証・競合仮説・未モデル化枠）**：`hypotheses.falsification_criteria` は既にAPI必須だが、「1仮説だけで即確定」「未モデル化（未知）の意識欠落」「`ON_HOLD` 保留不可」が穴になっている。5位（多対多）の前提データ構造もここで固める。
- **5位（P1・#3 多対多＆マトリクスUI）**：1つの検証 `V1` で `H1` 支持・`H2` 反証を同時に表す決定実験は極めて重要だが、`verifications`・`HypothesisLinks.tsx`・`progress.ts`・`guard()`・`pagesDemo.ts`・`demo-fixtures.json` の全層に波及する。Stage 1完了後に独立マイルストーン（Stage 2）として安全に移行すべき。
- **6位（P1・#2 当時／後から情報分離）**：`timeline_logs`・`events`・`Timeline.tsx` の改修。既に `FACT/INFERENCE` の視覚分離（塗りつぶし／白抜き破線）があるため、もう1軸（当時／事後判明）を足す際の視認性設計を慎重に行うStage 2が適切。
- **7位（P1・#6 証拠確実性・来歴・測定系）**：`demo_evidence` と `evidence_files` の整理を伴うためStage 2へ配置。確実性グレードとMSA/校正確認を証拠モデルへ統合する。
- **8位（P2／AI導入時P0・#7 AI支援ガード）**：現アプリにAI機能が存在しないため、Stage 1〜2では `hypotheses.ai_suggested = TRUE` の単独確定禁止（数行のバックエンドガード）のみ先行保険として入れ、オンデマンドAIドロワー・出典優先表示・RAG検索本体は **実認証・ACL実装後のStage 3** で不可分セットとして導入する。

---

## 2. 既存画面・データモデルへの組み込み方（実コード具体名ベース）

現行の画面構成（`apps/web/src/App.tsx` の横断10画面 `mywork, triage, create, cases, notifications, search, lessons, analytics, admin, audit` ＋ 案件内13タブ `home, triage, logs, events, hypotheses, verifications, causes, actions, effectiveness, evidence, yokoten, approvals, report`）および DuckDB 33テーブル（`001_init.sql` + `002_extra.sql`）への具体的な組み込み先を定義する。

> **DuckDBマイグレーション規約（既存踏襲）**：`apps/server/src/db/003_paper_stage1.sql`・`004_paper_stage2.sql` のように連番SQLを追加し、`index.ts` L15-16 の起動時実行（または `schema_migrations` 参照による冪等実行）へ統合する。FK DDLは引き続き使わず、サービス層トランザクション内で検証する。

### 2.1 組み込みマッピング表（全8項目）

| 項目 | 対象画面・タブ（`App.tsx` ルート／コンポーネント） | 対象テーブル（既存／新規） | 追加・活用する具体フィールド | 対象API（`apps/server/src/index.ts`） |
|---|---|---|---|---|
| **#4 対策強度** | 案件内 `actions` タブ、`approvals` / `home` タブ（`model.ts`, `Components.tsx`, `labels.ts`, `App.tsx`） | 既存 `actions`（`001_init.sql` L307） | ・既存 `control_nature`（`PREVENTION`/`DETECTION`/`ADMIN`）を活用しつつ、論文の強中弱を明示するため **`action_strength VARCHAR NOT NULL DEFAULT 'MEDIUM' CHECK (action_strength IN ('STRONG','MEDIUM','WEAK'))`** と **`weak_only_justification VARCHAR`**（または `cases` 側ではなく承認申請時メモ／`actions` 側補足）を追加。<br>・対応ガイド：`STRONG`＝物理排除・ポカヨケ・設計変更、`MEDIUM`＝工程監視・自動検出・治具化、`WEAK`＝教育・注意喚起・手順周知・チェックリスト追加。 | ・`POST /api/cases/:id/actions`（`actionStrength`, `controlNature` 受付）<br>・`guard(caseId)`（弱い対策のみのクローズ制御）<br>・`POST /api/cases/:id/approval-request`（例外理由受付） |
| **#8 個人帰属チェック** | 案件内 `causes` タブ、`home` / `approvals` タブ（`model.ts`, `Components.tsx`, `labels.ts`） | 既存 `rca_nodes`（`001_init.sql` L288）、既存 `masters`（L30、`category='STOP_WORD'`） | ・既存 **`rca_nodes.stop_word_override_reason`**、既存 **`rca_nodes.four_m_category`**（現在 `'METHOD'` ハードコードをUI選択化）を活用。<br>・新規列 **`rca_nodes.personal_attribution_flagged BOOLEAN NOT NULL DEFAULT FALSE`** を追加し、辞書一致フラグを保存。<br>・`masters(category='STOP_WORD')` に初期シード（`確認不足`, `注意不足`, `うっかり`, `意識不足`, `徹底不足`, `教育不足`, `手順違反のみ`, `ヒューマンエラー` 等）を投入。 | ・`POST /api/cases/:id/causes`（`statement` を `STOP_WORD` 辞書＋正規表現で判定。ヒット時は警告返却または `stopWordOverrideReason` 必須）<br>・`GET /api/masters?category=STOP_WORD`（新規GET） |
| **#5 効果確認・検証基準の事前登録ロック** | 案件内 `effectiveness` タブ、`verifications` タブ、`approvals` タブ（`model.ts`, `Components.tsx`） | 既存 `effectiveness_checks`（L341）、既存 `verifications`（L268）、**新規 `criteria_revisions`**（`003_paper_stage1.sql`） | ・`effectiveness_checks` に **`criteria_locked_at VARCHAR`**（登録時刻で即自動凍結）、**`criteria_revision_count INTEGER NOT NULL DEFAULT 0`** を追加。<br>・`verifications` に **`criteria_locked_at VARCHAR`**（結果入力前・計画登録時に凍結）、**`criteria_revision_count INTEGER NOT NULL DEFAULT 0`** を追加。<br>・新規 `criteria_revisions(revision_id, case_id, target_type ['EFFECTIVENESS'|'VERIFICATION'], target_id, before_json, after_json, change_reason, changed_by, changed_at)` で事後変更履歴を強制記録。 | ・`POST /api/cases/:id/effectiveness` / `verifications`（作成時に `criteria_locked_at = t` 自動設定）<br>・新規 `POST /api/cases/:id/effectiveness-revise`（`changeReason` 20文字以上必須＋履歴記録＋監査ログ）<br>・新規 `POST /api/cases/:id/verification-result`（事前登録済み計画 `PLANNED` へ後から実測結果のみ追記する口を分離） |
| **#1 反証欄・競合仮説・未モデル化枠** | 案件内 `hypotheses` タブ、`home` タブ（`HypothesisLinks.tsx`, `model.ts`, `Components.tsx`, `progress.ts`） | 既存 `hypotheses`（L247） | ・既存 `falsification_criteria`（必須維持）、`status`（`'ON_HOLD'` をAPI解禁）、`decision_reason`、`precondition`、`prediction` を活用。<br>・追加列：**`hypothesis_kind VARCHAR NOT NULL DEFAULT 'SPECIFIC' CHECK (hypothesis_kind IN ('SPECIFIC','UNMODELED_OTHER'))`**、**`hold_release_condition VARCHAR`**、**`single_hypothesis_rationale VARCHAR`**（単一仮説例外理由）。 | ・`POST /api/cases/:id/hypotheses`（`hypothesisKind` 受付、案件作成または最初の仮説登録時に「未モデル化（その他/未知）」確認枠を自動生成またはUI常設）<br>・`POST /api/cases/:id/hypothesis-decision`（`'ON_HOLD'`＋`holdReleaseCondition` 受付追加）<br>・`guard(caseId)`（`FULL_8D` で競合仮説検討チェック） |
| **#3 仮説×検証多対多＆マトリクスUI** | 案件内 `hypotheses` / `verifications` タブ（`HypothesisLinks.tsx` 拡張＋新規 `HypothesisMatrix.tsx`、`progress.ts`） | 既存 `verifications`（L268、後方互換維持）、**新規 `verification_hypothesis_links`**（`004_paper_stage2.sql`） | ・既存 `verifications.hypothesis_id` は「主対象仮説（後方互換用）」として残し、新テーブル **`verification_hypothesis_links(link_id, case_id, verification_id, hypothesis_id, role ['PRIMARY'|'COMPETING'], expected_outcome, impact_verdict ['PLANNED'|'SUPPORTS'|'REFUTES'|'INCONCLUSIVE'|'NOT_AFFECTED'], rationale, updated_by, updated_at)`** を正本化。<br>・`verifications` に **`code VARCHAR`**（`V1, V2...` の永続化）、既存未使用の **`control_sample_info`**・**`sample_info`** をUI接続。 | ・`GET /api/cases/:id/verification-links`（新規）<br>・`POST /api/cases/:id/verifications`（`hypothesisIds[]` または追加競合仮説 `competingLinks[]` を同時登録、既存単一 `hypothesisId` 入力も後方互換で自動リンク作成）<br>・`POST /api/cases/:id/verification-links`（検証結果の仮説別判定登録）<br>・`guard()` / `causes` / `hypothesis-decision` の支持検証クエリを多対多リンク表＋旧列の両対応へ移行 |
| **#2 当時知り得た情報／後から分かった情報** | 案件内 `logs` タブ、`events` タブ、`report` タブ（`Timeline.tsx`, `Components.tsx`, `model.ts`, `labels.ts`） | 既存 `timeline_logs`（L196）、既存 `events`（L215）または `event_meta`（`002_extra.sql` L3） | ・`timeline_logs` に **`knowledge_timing VARCHAR NOT NULL DEFAULT 'RETROSPECTIVE' CHECK (knowledge_timing IN ('AT_TIME','RETROSPECTIVE','UNKNOWN'))`** を追加。<br>・`event_meta`（既存拡張テーブル）に **`knowledge_timing VARCHAR NOT NULL DEFAULT 'RETROSPECTIVE'`** を追加。<br>・※既定値は安全側（事後判明 `RETROSPECTIVE`）とし、発生・操作当時に現場が実際に視認・入手できた情報のみ明示的に `AT_TIME` を選ぶ（後知恵の混入防止）。 | ・`POST /api/cases/:id/logs`（`knowledgeTiming` 受付）<br>・`POST /api/cases/:id/events` / `events-csv`（`knowledgeTiming` 受付）<br>・`GET /api/cases/:id/events`（`event_meta.knowledge_timing` を既存のLEFT JOINで自動返却） |
| **#6 証拠確実性・来歴・版・測定系** | 案件内 `evidence` タブ、`verifications` タブ、`approvals` タブ（`Components.tsx`, `model.ts`, `labels.ts`） | 既存 `demo_evidence`（`002_extra.sql` L1）＋ **新規 `evidence_quality_meta`**（または `evidence_files` への段階統合。下記注記参照） | ・`evidence_quality_meta(evidence_id, evidence_tier ['DIRECT_MEASUREMENT'|'PHYSICAL_ARTIFACT'|'SYSTEM_LOG'|'EYEWITNESS'|'SECONDARY_INFERENCE'], certainty_grade ['HIGH'|'MODERATE'|'LOW'|'VERY_LOW'], downgrade_reasons_json, provenance_source, derived_from_evidence_id, sample_id, drawing_revision_code, instrument_id, calibration_status ['VALID'|'EXPIRED'|'UNVERIFIED'|'NOT_APPLICABLE'], msa_status ['VERIFIED'|'UNVERIFIED'|'FAILED'|'NOT_APPLICABLE'])`。<br>・**二重化整理方針**：Stage 2で `demo_evidence` の既存API互換を保ったまま `evidence_quality_meta` を1対1拡張テーブルとしてLEFT JOINする方式を推奨（`demo-fixtures.json`・`demoSeed.ts`・`qa-loop.mjs` を壊さず移行でき、将来の実ファイルアップロード導入時に `evidence_files` へ統合）。 | ・`POST /api/cases/:id/evidence`（メタ属性は任意＋既定値、測定系種別選択時のみ `calibrationStatus`/`msaStatus` を入力展開）<br>・`GET /api/cases/:id/evidence`（`evidence_quality_meta` をLEFT JOIN返却） |
| **#7 AI支援（Stage 3）** | 案件内 `hypotheses` / `causes` タブの右スライドドロワー、横断 `search` 画面（`App.tsx`） | 既存 `hypotheses.ai_suggested`（L261）、**新規 `ai_suggestions`・`ai_suggestion_citations`**（`005_ai_stage3.sql`） | ・Stage 1保険：`hypotheses.ai_suggested` が `TRUE` の仮説は人間検証なしでの `CONFIRMED`/原因紐付けを拒否。<br>・Stage 3：`ai_suggestions(suggestion_id, case_id, trigger_mode, input_snapshot_sha256, summary_text, similarities_json, differences_contradictions_json, human_verdict, adopted_hypothesis_id, requested_by, created_at)` と `ai_suggestion_citations(citation_id, suggestion_id, source_entity_type, source_entity_id, quoted_snippet, acl_verified, human_citation_check)`。 | ・Stage 3新規：`POST /api/cases/:id/ai/suggest`（CFFチェック＋ACL Pre-filter＋事実/再利用カード限定検索＋出典必須）<br>・`POST /api/cases/:id/ai/suggestions/:sid/verdict`（採否・引用一致確認記録） |

---

## 3. 新規ページ／コンポーネント要否

### 3.1 新規ページの要否：**原則「新規ページは作らない」**

- 現行アプリは既に横断10画面＋案件内13タブ（計18ページ相当）を備えており、`07_ページ機能一覧_統合` の原則（「8D各DやAI専用の独立ページは作らず、案件内タブ／ドロワーに配置」）を維持すべきである。
- ページを増やすと導線が分散し、調査員が「観察→仮説→検証→原因→対策」の因果チェーンを見失う。今回取り込む8項目は**すべて既存タブの強化＋ドロワー／モーダル／ビュー切替**で収める。

### 3.2 新規コンポーネントの要否（必要最小限の4コンポーネント）

| コンポーネント名（配置案） | 導入段階 | 役割・配置先 | 既存コンポーネントとの関係 |
|---|---|---|---|
| **`CriteriaHistoryModal.tsx`**（`apps/web/src/`） | Stage 1 | 凍結済み効果確認基準・検証基準の「変更履歴表示」および「理由必須（20文字以上）での改訂モーダル」。`effectiveness` / `verifications` / `approvals` タブから起動。 | 既存 `ConfirmModal`（`Components.tsx`）のデザイン・キーボード操作（Esc閉鎖・aria-modal）を踏襲。 |
| **`HypothesisMatrix.tsx`**（`apps/web/src/`） | Stage 2 | **「仮説を行、検証・証拠を列」**に配置した判別マトリクスUI（Dhami et al. 2024準拠）。最下行に「未モデル化（その他/未知）」行を常設し、セルに `◎支持 / ✕反証 / △判定不能 / —未評価` と列ヘッダに証拠確実性・事前凍結バッジを表示。 | 既存 `HypothesisLinks.tsx`（2列カード対応ビュー）を置き換えるのではなく、`hypotheses` / `verifications` タブ内で **`[カード対応 | マトリクス]`** 切替で共存させる。 |
| **`EvidenceQualityBadge.tsx`**（`apps/web/src/`） | Stage 2 | 証拠の「種別（物理実測/ログ/聞き取り等）」「確実性グレード（高/中/低/極低）」「測定系状態（校正済/MSA未確認）」を色＋記号＋文字で統一表示する小型コンポーネント。 | `Components.tsx` の `Records`、`HypothesisMatrix`、`approvals` タブの根拠サマリで共通再利用。 |
| **`AiAssistDrawer.tsx`**（`apps/web/src/`） | Stage 3 | `hypotheses` タブ右端に配置する**既定クローズ・オンデマンド開閉型ドロワー**。観察事実＋初期仮説1件未満ではボタンロック（認知的強制関数）。提案カードは「候補要点」「一次出典・抜粋（原文リンク）」「相違点・矛盾点・欠測留保」の3段固定構成。 | 既存 `Timeline.tsx` の右ドロワーCSS（`.drawer-backdrop` / `.drawer`）を流用し、独立AIチャット画面は作らない。 |

*(注：#4 対策強度・#8 個人帰属チェック・#2 当時/事後分離は、既存の `Components.tsx`・`Timeline.tsx`・`model.ts`・`labels.ts` の改修で完結するため新規コンポーネント不要。)*

---

## 4. ガード条件（ハードブロック vs ソフト警告、軽量トラック両立、バックエンド強制）

### 4.1 基本原則
1. **すべてのハードブロックと監査記録はバックエンド（`apps/server/src/index.ts` の `guard()` および各 `POST /api/cases/:id/:kind`）で強制する**（フロントの入力制御はUX補助のみ）。
2. **「絶対に不正な状態遷移・捏造を許さないもの」だけをハードブロック（HTTP `400`/`403`/`409`）にし、現場の判断余地が必要なものは「理由付き例外許可」または「承認画面への赤警告掲出」に留める**。
3. **`LIGHTWEIGHT`（軽量トラック）と `FULL_8D`（フル8D）でガード強度を明確に分ける**。まず Stage 1 先頭で `guard(caseId)` に `cases.track_type` 参照を導入する（現行バグ/未分岐の解消）。

### 4.2 ガード条件マトリクス（全8項目＋既存ガードとの統合）

| 対象 | チェック内容 | `FULL_8D` での扱い | `LIGHTWEIGHT` での扱い | バックエンド強制箇所 |
|---|---|---|---|---|
| **#4 対策強度** | 対策登録時の `action_strength`（強/中/弱）選択 | **必須（未指定400）** | **必須（未指定400）**（1クリック選択） | `POST /api/cases/:id/actions` |
| **#4 弱対策のみクローズ** | 完了済み恒久対策（`CORRECTIVE`/`PREVENTIVE`）がすべて `WEAK` のみの場合の承認申請／クローズ | **ハードブロック（400）**。ただし「強・中対策が技術/コスト上不可である理由（30文字以上）＋承認者確認」があれば **例外解除可**（承認画面に赤警告バナー強制表示） | **ソフト警告のみ**（ブロックしない。軽微案件で手順改訂のみの運用を許容） | `guard(caseId)` / `approval-request` / `close` |
| **#8 個人帰属チェック** | 原因文（`rca_nodes.statement`）に `STOP_WORD`（「確認不足」「注意不足」「うっかり」等）が含まれる場合 | **条件付きブロック（400）**：①システム/管理/設備側の寄与要因へ掘り下げるよう促し、そのまま登録する場合は `stop_word_override_reason`（20文字以上：なぜ個人要因に留めるのか）を必須化＋`approvals`画面に警告表示 | **ソフト警告のみ**（警告表示＋フラグ記録は行うが登録自体はブロックしない） | `POST /api/cases/:id/causes` |
| **#5 事前登録ロック（効果確認）** | 対策完了前の効果確認計画登録、および計画登録後の `pass_criteria`/`metric_definition`/`target_lots_or_sample`/`observation_end` の変更 | **ハードブロック（400）**：対策完了前の計画登録を強制（既存維持）。登録後は直接上書き不可とし、変更は `effectiveness-revise` API経由で **`changeReason` 20文字以上必須＋`criteria_revisions`追記＋承認画面に「事前基準改訂あり」警告表示** | 対策完了前の計画登録を推奨（現行どおり事前登録維持）。変更時は `changeReason` 10文字以上＋履歴記録 | `POST /api/cases/:id/effectiveness`, `action-complete`, `effectiveness-revise` |
| **#5 事前登録ロック（検証基準）** | 検証結果（`actual_result`）記録前の `pass_fail_criteria` 凍結と事後変更 | **ハードブロック（400）**：`PLANNED` 作成時に基準凍結。結果記録後の基準書き換えは `criteria_revisions` に理由必須で記録し、承認画面へ警告 | **履歴記録のみ**（計画と結果の同時登録を許容し現場負荷を抑える） | `POST /api/cases/:id/verifications`, `verification-result` |
| **#1 反証欄・競合仮説・未モデル化** | ①仮説の反証条件（`falsification_criteria`）必須<br>②原因登録／クローズ時に「仮説が1件のみ（競合未検討）」の場合<br>③「未モデル化（その他）」の検討確認 | ① **ハードブロック（400・既存維持）**<br>② **条件付きブロック（400）**：仮説が1件のみの場合は「他仮説を検討しない理由（20文字以上）」が未入力なら承認申請不可<br>③ 棄却・保留（`ON_HOLD`）を含む全仮説の未検証放置（`VERIFYING`残存）は警告 | ① **ハードブロック（400・既存維持）**<br>② **ブロックしない**（単一仮説でも支持検証があれば進行可）<br>③ 警告なし | `POST /api/cases/:id/hypotheses`, `hypothesis-decision`, `guard(caseId)` |
| **#3 多対多検証と原因裏付け** | 原因ノード（`rca_nodes`）の登録・クローズ時の支持検証存在チェック | **ハードブロック（400）**：`verification_hypothesis_links`（または後方互換 `verifications`）で対象仮説に対する `SUPPORTS` が1件以上あり、かつ同一仮説への未解消 `REFUTES` が残っている場合は「矛盾解消理由」を必須化 | **ハードブロック（400）**：支持検証1件以上必須（現行維持）。矛盾警告のみ | `POST /api/cases/:id/causes`, `guard(caseId)` |
| **#2 当時／事後分離** | `timeline_logs`・`events` の `knowledge_timing` 記録 | **未指定時は自動既定値 `RETROSPECTIVE`**（入力ブロックしない）。`AT_TIME` を選ぶ場合のみ発生・検出時刻との整合（`occurred_at <= detected_at` 目安）をソフト警告 | 同左（既定値 `RETROSPECTIVE` で負荷ゼロ） | `POST /api/cases/:id/logs`, `events` |
| **#6 証拠確実性・測定系** | ①末端原因の根拠が推測・伝聞のみの場合<br>②確実性 `LOW`/`VERY_LOW` のみ、または測定データの `msa_status='UNVERIFIED'`/`calibration_status='EXPIRED'` の場合 | ① **ハードブロック（400）**：物理証拠・実測・システムログのいずれか1件以上を必須（既存「固定済み証拠必須」の質的強化）<br>② **ソフト警告＋承認者確認チェック必須**（ブロックしすぎると緊急封じ込め・1点物不具合が止まるため、`approvals` 画面で明示確認させる） | ① 固定済み証拠1件以上必須（既存維持）<br>② 警告表示のみ | `POST /api/cases/:id/evidence`, `guard(caseId)`, `approval-request` |
| **#7 AI提案ガード（Stage 3／一部Stage 1）** | ①`ai_suggested=TRUE` の仮説を人間検証なしで `CONFIRMED`・原因紐付け<br>②事実・初期仮説0件でのAI候補生成（CFF）<br>③出典なし／ACL外ソースのAI出力 | ① **ハードブロック（400）**（Stage 1から先行強制）<br>② **ハードブロック（400）**（`FULL_8D` 既定ON、Stage 3）<br>③ **システム遮断**（引用実在＆ACL検証失敗時は出力破棄、Stage 3） | ① **ハードブロック（400）**（軽量でもAI単独確定は絶対禁止）<br>② ソフト警告（オンデマンド開示は維持）<br>③ **システム遮断** | `POST /api/cases/:id/hypothesis-decision`, `causes`, `ai/suggest` |

### 4.3 既存 `LIGHTWEIGHT` トラックとの両立整理
現行 `guard(caseId)` は `LIGHTWEIGHT` でも「流出原因必須」「横展開必須」を課しているが、本来 `10_実装仕様書` 1.2節の軽量トラック定義（S3/S4・顧客流出なし・安全法規なし・初発のみ適用可）に合わせ、Stage 1で **`guard(caseId)` の軽量分岐** を明確化する：
- **`LIGHTWEIGHT` 必須維持**：封じ込め（不要理由含む）、観察事実1件、反証条件付き仮説1件＋支持検証1件、発生原因1件、完了対策1件、事前登録済み効果確認合格、固定済み証拠1件、AI単独確定禁止、職務分離。
- **`LIGHTWEIGHT` 緩和対象**：流出原因必須（任意化）、競合仮説複数必須（免除）、弱対策のみクローズブロック（警告のみ）、個人帰属オーバーライド理由（警告のみ）、事前検証基準ロックの2段階分離（同時入力許容）。
- *(注：既存 `qa-loop.mjs` は `LIGHTWEIGHT` で全工程を通すテストになっているため、緩和しても既存テストは引き続きパスし、さらに `FULL_8D` 専用テストを追加して厳格ガードを検証する。)*

---

## 5. 段階導入計画（MVPベースライン確定 → 拡張）

| 段階 | 範囲 | 主な変更対象 | 完了条件（次段階へ進むゲート） |
|---|---|---|---|
| **Stage 0：現行ベースライン確定**（論文取り込みの前段） | ・`17_QA結果_UI改善` の未検証項目（AC-01〜AC-09残）を消化<br>・ブラウザUIのみでの閉ループ全工程通し実施<br>・`defect.duckdb` 残存テスト2案件（`INC-2026-a3ddb214`, `INC-2026-522c8ff6`）清掃<br>・`npm run typecheck && npm run build` ＆全既存テストグリーン確認 | 既存テスト・QAドキュメントのみ（原則仕様追加なし） | 1. AC-01〜AC-09全件○（または既知制約の明示合意）<br>2. ブラウザUI単独で起票→クローズ→再開が完走<br>3. `qa-loop.mjs` / `progress.test.ts` / `pages-demo.test.ts` / `demoSeed.test.ts` 全件PASS |
| **Stage 1：真のP0ガード導入（MVP補強）** | ・`guard()` の `LIGHTWEIGHT`/`FULL_8D` 分岐整備<br>・**#4 対策強中弱分類＆弱対策のみクローズガード**<br>・**#8 個人帰属チェック（STOP_WORD＋理由必須）**<br>・**#5 効果確認・検証基準の事前登録ロック＆改訂履歴（`criteria_revisions`）**<br>・**#1 競合仮説検討ガード＋`ON_HOLD`＋未モデル化枠**<br>・**#7の先行保険**：`ai_suggested=TRUE` 単独確定禁止 | `003_paper_stage1.sql`、`apps/server/src/index.ts`、`apps/web/src/{model,labels,Components,App,progress}.tsx`、`CriteriaHistoryModal.tsx` | 1. 第7章のStage 1 API/ガード自動テスト全件PASS（`LIGHTWEIGHT`と`FULL_8D`双方）<br>2. 既存 `qa-loop.mjs`・`demoSeed.test.ts`・`pages-demo.test.ts` の後方互換PASS<br>3. ブラウザUIで「弱対策のみ拒否→強対策追加で通過」「個人帰属警告→理由入力」「事前基準改訂履歴表示」を確認 |
| **Stage 2：調査構造・証拠品質の高度化（P1）** | ・**#3 仮説×検証 多対多（`verification_hypothesis_links`）＋「仮説を行×検証/証拠を列」マトリクスUI（`HypothesisMatrix.tsx`）**<br>・**#2 「当時知り得た情報／事後判明」分離（`logs`/`events`/`Timeline.tsx`）**<br>・**#6 証拠確実性グレーディング＋来歴・測定系メタデータ（`evidence_quality_meta`＋`EvidenceQualityBadge.tsx`）**<br>・P1追加（統合レポートより）：`causes` に簡易WAI/WADメモ欄、再利用カードへの「前提への問い」任意欄（入力負荷増やさない範囲） | `004_paper_stage2.sql`、`apps/server/src/index.ts`、`HypothesisLinks.tsx`、`HypothesisMatrix.tsx`、`EvidenceQualityBadge.tsx`、`Timeline.tsx`、`demo-fixtures.json`（互換拡張） | 1. 1つの検証VがH1支持・H2反証を同時更新しマトリクス反映されるE2EテストPASS<br>2. 既存1対Nデータ（`DEMO-101〜104`, `case-0084`）が欠損なく表示される<br>3. `Timeline.tsx` で `FACT/INFERENCE` と `当時/事後` が誤認なく判別・フィルタ可能<br>4. 証拠確実性・MSA未確認警告が `approvals` 画面に集約表示される |
| **Stage 3：本番認証・ACL ＋ AI支援導入（P2 / AI時P0）** | ・**絶対前提**：実認証（SSO/セッション）＋ACL Pre-filter（`tenant_id`, `classification`, `allowed_groups_json`）・証拠実ファイル保存（`evidence_files` 統合）<br>・**#7 AI提案オンデマンドドロワー（`AiAssistDrawer.tsx`）＋CFFガード＋一次出典/相違点/矛盾点表示＋採否/引用検証ログ**<br>・ハイブリッド類似事例検索（構造化＋BM25＋ベクトル＋再ランキング、推測/チャット除外）＋RAGAS型オフライン評価 | `005_ai_stage3.sql`、認証/ACLミドルウェア、検索・AIサービス層、`AiAssistDrawer.tsx` | 1. 権限外（`CUSTOMER_NDA`等）案件がAI検索・引用に1件も漏れないACL浸透テストPASS<br>2. 事実・仮説0件時のAI呼出拒否（CFF）、引用不一致遮断、AI仮説単独確定拒否（400）の全テストPASS<br>3. 実ユーザーによる試行評価（入力時間・過信率・形骸化チェック）実施 |

---

## 6. やらないこと（明確なスコープ除外）

1. **AIによる原因確定・検証判定・対策承認・クローズの自動化**：いかなるトラック・重大度でも禁止。AI出力は常に「仮説下書き（`UNVERIFIED`, `ai_suggested=TRUE`）」または「類似事例参照カード」に留める。
2. **ベイズ確率・事後確率の数値入力や自動スコアランキングの強要**：製造現場の調査員に主観尤度の数値入力を課すと形骸化と疑似精密（見かけだけの数値信頼）を生む。論文知見は「複数競合仮説の並列保持」「判別実験（多対多）」「未モデル化枠の明示」という構造面のみ取り込む。
3. **原因分析手法の単一固定や、手法別独立ページの乱立**：5 Whys専用ページ・FTA専用ページ・FRAM専用ページを新設しない。共通データ構造（`timeline_logs`・`hypotheses`・`verifications`・`rca_nodes`）を正本に保ち、手法別ビュー切替はStage 2以降の軽量拡張に留める。
4. **安全文化・心理的安全性の「個人評価スコア化」や懲罰連動**：アプリ上に「ミス回数ランキング」「確認不足件数の個人集計」は絶対に出さない（報告萎縮と記録改ざんを誘発するため）。
5. **雑多なチャットログ・推測メモ（`INFERENCE`）のAI検索コンテキストへの無差別投入**：Roy et al. (2024) の知見に基づき、AI検索入力は構造化済み事実（`FACT`/`MEASUREMENT`）・図番/工程メタ・公開済み再利用カードに限定する。
6. **AI提案の自動ポップアップ・長文推論ナラティブの既定表示**：Kim et al. (2025)・Buçinca et al. (2021) に基づき、流暢な説明文で過信を誘発するUXは採用しない。
7. **現行 `demo-fixtures.json`・静的デモ（`DEMO-101〜104`）や既存 `qa-loop.mjs` の後方互換を破壊する一括書き換え**：新規カラムには必ず安全なデフォルト値を設け、既存データ・公開デモが即座に動作し続ける設計とする。

---

## 7. 受け入れ基準（検証可能なテスト観点）

各段階の完了を客観判定できるよう、既存の `qa-loop.mjs`・`apps/web/test/progress.test.ts`・`apps/web/test/pages-demo.test.ts`・`apps/server/test/demoSeed.test.ts` の延長線上で自動検証可能な基準を定義する。

### 7.1 API・バックエンドガードのテスト観点

| ID | 対象段階 | テストシナリオ（検証条件） | 期待結果（HTTPコード・DB状態） |
|---|---|---|---|
| **T-API-01** | Stage 1 | `FULL_8D` 案件で `action_strength = 'WEAK'` の対策のみ完了させ `POST /api/cases/:id/approval-request` を実行（例外理由なし） | `400 GATE_GUARD_FAILED`（メッセージに「弱い対策のみ」が含まれる）。例外理由（30文字以上）付与時は `201` で申請作成され、スナップショット/承認データに警告フラグ保存。 |
| **T-API-02** | Stage 1 | `LIGHTWEIGHT` 案件で `action_strength = 'WEAK'` の対策のみで `approval-request` 実行 | `201`（ブロックされず通過し、`LIGHTWEIGHT` との両立を確認）。 |
| **T-API-03** | Stage 1 | `FULL_8D` 案件で `POST /api/cases/:id/causes` に `statement: '作業者の確認不足'` を送信（`stopWordOverrideReason` なし） | `400 VALIDATION_ERROR` または `GATE_GUARD_FAILED`。20文字以上の理由付きなら `201` かつ `personal_attribution_flagged = true` で保存。 |
| **T-API-04** | Stage 1 | 効果確認計画（`effectiveness_checks`）登録後に `POST /api/cases/:id/effectiveness-revise` を理由19文字以下で実行 → 理由20文字以上で再実行 | 19文字以下は `400`。20文字以上は `201`、`criteria_revisions` に変更前後JSON・理由・実行者が追記され、`criteria_revision_count` がインクリメント、`audit_logs` にも記録。 |
| **T-API-05** | Stage 1 | `FULL_8D` 案件で仮説1件のみ登録し、`single_hypothesis_rationale` なしで `approval-request` を実行 → 2件目の競合仮説（棄却可）を追加して再実行 | 1件のみは `400 GATE_GUARD_FAILED`。2件目追加（または20文字以上の単一仮説理由記載）で通過。また `hypothesis-decision` で `'ON_HOLD'`＋解除条件が `201` 保存できること。 |
| **T-API-06** | Stage 1 | `hypotheses.ai_suggested = TRUE` の仮説に対し、人間実行の `SUPPORTS` 検証なしで `hypothesis-decision(CONFIRMED)` または `causes` 登録を実行 | `400 GATE_GUARD_FAILED`（AI仮説単独確定の禁止）。 |
| **T-API-07** | Stage 2 | 1つの検証 `V1` に対し、`verification_hypothesis_links` で `H1=SUPPORTS`・`H2=REFUTES` を同時登録し、`H1` を原因紐付け、`H2` を `REJECTED` 判定 | 両方 `201` 成功。`H1` に未解消の `REFUTES` が混在する場合は矛盾解消理由なしで `causes` 登録が `400` になること。 |
| **T-API-08** | Stage 2 | `logs`/`events` に `knowledgeTiming` 未指定でPOST → `AT_TIME` 指定でPOST | 未指定は `RETROSPECTIVE` で保存。`AT_TIME` は `AT_TIME` で保存され、`GET /api/cases/:id/events` に返却される。 |
| **T-API-09** | Stage 2 | `FULL_8D` 案件で `evidence_tier = 'SECONDARY_INFERENCE'` の証拠しか存在しない状態で `approval-request` を実行 | `400 GATE_GUARD_FAILED`（一次物理/実測/ログ証拠が必要）。`DIRECT_MEASUREMENT` かつ `msa_status = 'UNVERIFIED'` を追加した場合は申請可能だが警告配列に含まれること。 |
| **T-API-10** | Stage 3 | ①事実・仮説0件で `POST /api/cases/:id/ai/suggest` 実行<br>②閲覧権限外（`CUSTOMER_NDA`）案件が存在する状態で `INTERNAL` ユーザーがAI検索実行 | ① `400`（CFFブロック）<br>② 権限外案件ID・本文がレスポンスおよび `ai_suggestion_citations` に一切含まれないこと。 |

### 7.2 UI・表示・互換性のテスト観点

| ID | 対象段階 | 確認項目 | 合格条件 |
|---|---|---|---|
| **T-UI-01** | Stage 1 | 対策登録・原因登録・承認画面の日本語表示と警告視認性 | 生enum（`STRONG`/`WEAK`/`AT_TIME`等）が主表示に出ず、`labels.ts` 経由の日本語バッジ（強・中・弱、個人帰属警告、事前基準改訂あり等）で表示される。 |
| **T-UI-02** | Stage 1 | 事前登録ロックと改訂履歴の閲覧 | `effectiveness` / `verifications` カードに「事前基準ロック済（🔒）」と改訂回数が表示され、`CriteriaHistoryModal` で変更前後の差分と理由が読める。 |
| **T-UI-03** | Stage 2 | `HypothesisMatrix.tsx` の軸配置と未モデル化枠 | **仮説が「行」、検証・証拠が「列」**で描画され、最下行に「未モデル化（その他/未知）」行が存在する。カード対応ビュー（`HypothesisLinks.tsx`）と切替可能。 |
| **T-UI-04** | Stage 2 | `Timeline.tsx` の二重軸視認性 | `FACT/INFERENCE`（塗り/破線）と `当時知り得た/後から判明`（アイコンまたはフィルタトグル）が重なり潰れなく識別でき、フィルタで「当時の情報のみ表示」に切り替えられる。 |
| **T-UI-05** | Stage 2 | 証拠確実性・MSA警告の承認レビュー集約 | `approvals` タブ上部に「根拠の強さサマリ（確実性分布・MSA未確認件数・弱対策のみ/基準改訂/個人帰属の警告一覧）」が表示され、承認者が1画面で判断できる。 |
| **T-UI-06** | Stage 3 | `AiAssistDrawer.tsx` のCFFと3段表示 | 初期状態はドロワー閉じ。事実・初期仮説0件ではボタン非活性＋理由表示。展開後は「要点」「一次出典・抜粋リンク」「相違点・矛盾点・欠測留保」が並び、ワンクリック確定ボタンが存在しない。 |
| **T-COMPAT-01** | 全段階 | 既存テスト＆公開静的デモ互換 | `npm run typecheck && npm run build` 成功、既存 `qa-loop.mjs`・`progress.test.ts`・`pages-demo.test.ts`・`demoSeed.test.ts` が全件PASSし、公開デモ（`DEMO-101〜104`）でエラー0件。 |

---

## 8. 入力負荷・形骸化リスクへの対策

論文調査（特に Dhami et al. 2019 の「手順不履行」、Buçinca et al. 2021 の「CFFと満足度のトレードオフ」、統合レポートの留意点）が示す最大の失敗モードは、**「ガードを厳格化しすぎて現場がダミー文（`あああああ`・`特になし`）で形式突破する／アプリ自体を使わなくなる」**ことである。これを防ぐため、実装と同時に以下の6つの緩和策を組み込む。

1. **2トラック（`LIGHTWEIGHT` vs `FULL_8D`）での厳格な負荷分離**
   - 軽微な日常不具合（`S3/S4`・顧客影響なし・安全影響なし・初発）は `LIGHTWEIGHT` で低摩擦に回せる状態を必ず守り、競合仮説・弱対策ブロック・2段階事前基準ロック・CFF強制は **`FULL_8D` を主対象**とする。
2. **既定値（Safe Defaults）と条件付き展開で「通常の入力項目数」を増やさない**
   - `knowledge_timing` は既定値 `RETROSPECTIVE`（通常は操作不要、「当時知り得た情報」を明示したいときだけ1クリック切替）。
   - 証拠メタデータの `calibration_status` / `msa_status` は証拠種別が `DIRECT_MEASUREMENT`（測定データ）のときだけ展開表示する（写真や顧客文書に測定器IDを聞かない）。
   - 対策強度は `STRONG`/`MEDIUM`/`WEAK` の3択ラジオ（補助例つき）のみ追加し、例外理由欄は「弱対策のみ」で申請しようとした場合にのみ出現させる。
3. **「理由20文字以上」だけに頼らない形式突破（ダミー文字）抑止**
   - 文字数ガードは最低限の摩擦として残すが、承認レビュー（`approvals` タブ）の上部に **「例外・警告サマリ（弱対策のみ例外理由、個人帰属オーバーライド理由、事前基準改訂差分、単一仮説理由）」を自動抜粋して承認者（`APPR`）の目の前に出す**。承認者が一目でダミー記述を見抜き差し戻せる「社会的・職務分離レビュー」と組み合わせることで形骸化を防ぐ。
4. **入力支援テンプレートとワンクリック変換で思考負荷を「価値ある思考」に集中させる**
   - 反証条件や検証計画は白紙から書かせず、選択式ガイド（例：「良品と部品入替しても再現するか」「条件を再現しても不良が出なければ反証」）のプレースホルダ／チップ補助を提供する。
   - 既存の `logs`（観察事実）からワンクリックで仮説・イベントへ転記できる導線を整え、二重入力を排除する。
5. **警告疲れ（Alert Fatigue）を防ぐ「ブロック最小化・警告集約」**
   - 作業中の逐一ポップアップは避け、インラインの簡潔なバッジ表示＋承認ゲート直前の「次に行うこと／根拠サマリ」への集約表示を基本とする。
6. **運用モニタリングによる形骸化の早期検知（Stage 2〜3）**
   - `analytics`（品質分析）に将来的に「対策強度の構成比（強/中/弱）」「例外理由使用率」「事前基準の事後改訂率」「AI提案の採用率 vs 却下率」をチーム単位（個人別ではない）で可視化し、例外突破が多発している場合はガード設計や現場運用を見直す学習ループを回す。
