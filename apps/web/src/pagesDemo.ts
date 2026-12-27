import fixtures from './demo-fixtures.json';

const users = [
  { id: 'user-lead', name: '山田（調査責任者）', role: 'LEAD' },
  { id: 'user-inv', name: '佐藤（調査担当）', role: 'INV' },
  { id: 'user-appr', name: '鈴木（承認者）', role: 'APPR' },
  { id: 'user-view', name: '高橋（閲覧）', role: 'VIEW' },
];
const sets = fixtures.sets as Record<string, Record<string, unknown[]>>;
export async function pagesDemoApi(url: string, options: RequestInit = {}): Promise<unknown> {
  if (options.method && options.method.toUpperCase() !== 'GET') throw new Error('公開デモは閲覧専用です。登録・更新はできません。');
  if (url === '/users') return structuredClone(users);
  if (url === '/cases') return structuredClone(fixtures.cases);
  const match = /^\/cases\/([^/]+)(?:\/([^/]+))?$/.exec(url);
  if (match) {
    const item = fixtures.cases.find(c => c.case_id === match[1]);
    if (!item) throw new Error('公開デモに該当するデータはありません。');
    if (!match[2]) return structuredClone({...item, estimate_end:item.occurred_at});
    if (match[2] === 'gates') return {errors:item.status === 'CLOSED' ? [] : ['効果確認・横展開の完了を確認してください']};
    if (Object.hasOwn(sets[item.case_id], match[2]) && match[2] !== 'links') return structuredClone(sets[item.case_id][match[2]]);
  }
  const dashboards: Record<string, unknown[]> = {notifications: fixtures.notifications, lessons:fixtures.lessons, audit:fixtures.audit, admin:users, analytics:fixtures.cases.map(c=>({status:c.status,severity:c.severity,count:1}))};
  if (url.startsWith('/dashboard/') && Object.hasOwn(dashboards,url.slice(11))) return structuredClone(dashboards[url.slice(11)]);
  throw new Error('公開デモに該当するデータはありません。');
}
