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
