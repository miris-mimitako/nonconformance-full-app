import { lanes } from './model';

// 静的公開用の架空データ。実データや実行時データは含めない。
const caseId = 'pages-demo-case';
const created = '2026-12-01T00:00:00.000Z';
const demoCase = {
  case_id: caseId, case_number: 'DEMO-001', title: '部品の表面に傷を確認',
  problem_fact: '検査工程で部品表面に傷が見つかりました。',
  status: 'INVESTIGATING', severity: 'S3', track_type: 'FULL_8D', version: 1,
  owner_user_id: 'user-lead', occurred_at: '2026-12-03T00:00:00.000Z',
  estimate_end: '2026-12-05T00:00:00.000Z', detected_at: '2026-12-08T00:00:00.000Z',
  updated_at: '2026-12-10T00:00:00.000Z', created_at: created,
  reopen_count: 0, customer_impact: false, safety_regulatory: false,
};
const users = [
  { id: 'user-lead', name: '山田（調査責任者）', role: 'LEAD' },
  { id: 'user-inv', name: '佐藤（調査担当）', role: 'INV' },
  { id: 'user-appr', name: '鈴木（承認者）', role: 'APPR' },
  { id: 'user-view', name: '高橋（閲覧）', role: 'VIEW' },
];
const eventTitles = ['設計変更', '材料を受入', '加工開始', '設備点検', '工程内検査', '出荷準備', '発生時期の推定', '不具合を検出', '製造条件を確認', '材料を確認', '測定を実施', '検証を計画'];
const events = eventTitles.map((title, i) => ({
  event_id: `demo-event-${i + 1}`, case_id: caseId, title,
  lane_category: lanes[i % lanes.length], fact_type: i === 6 ? 'INFERENCE' : 'FACT',
  start_at: `2026-12-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
  end_at: null, created_at: created, source_system: 'MANUAL', description: '公開用の架空イベントです。',
}));
const sets: Record<string, unknown[]> = {
  containments: [{ description: '対象ロットを一時保留', created_at: created }],
  logs: [{ entry_type: 'FACT', body_markdown: '表面の傷を検査で確認', occurred_at: created, author_user_id: 'user-lead', created_at: created }],
  hypotheses: [{ hypothesis_id: 'demo-hypothesis', title: '加工時の接触', mechanism_desc: '加工条件が表面に影響した可能性', falsification_criteria: '接触がなくても傷が発生する', status: 'UNVERIFIED', created_at: created }],
  verifications: [], causes: [], actions: [], effectiveness: [], evidence: [], yokoten: [], approvals: [], snapshots: [], lessons: [], events,
};
const gates = ['発生原因が必要です', '流出原因が必要です', '完了対策が必要です', '効果確認の合格判定が必要です', '横展開の対象判定・適用先完了・適用外理由が必要です', '固定済み証拠が必要です'];
const dashboards: Record<string, unknown[]> = { notifications: [], lessons: [], audit: [], analytics: [], admin: users };

export async function pagesDemoApi(url: string, options: RequestInit = {}): Promise<unknown> {
  if (options.method && options.method.toUpperCase() !== 'GET') throw new Error('公開デモは閲覧専用です。登録・更新はできません。');
  if (url === '/users') return structuredClone(users);
  if (url === '/cases') return structuredClone([demoCase]);
  if (url === `/cases/${caseId}`) return structuredClone(demoCase);
  if (url === `/cases/${caseId}/gates`) return { errors: [...gates] };
  const casePrefix = `/cases/${caseId}/`;
  if (url.startsWith(casePrefix)) {
    const key = url.slice(casePrefix.length);
    if (Object.hasOwn(sets, key)) return structuredClone(sets[key]);
  }
  if (url.startsWith('/dashboard/')) {
    const key = url.slice('/dashboard/'.length);
    if (Object.hasOwn(dashboards, key)) return structuredClone(dashboards[key]);
  }
  throw new Error('公開デモに該当するデータはありません。');
}
