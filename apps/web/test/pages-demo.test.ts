import assert from 'node:assert/strict';
import {pagesDemoApi} from '../src/pagesDemo';

const cases = await pagesDemoApi('/cases') as any[];
assert.equal(cases.length, 1);
const id = cases[0].case_id;
const info = await pagesDemoApi(`/cases/${id}`) as any;
assert.equal(info.case_number, 'DEMO-001');
assert.equal((await pagesDemoApi('/users') as any[]).length, 4);
for (const key of ['containments','logs','events','hypotheses','verifications','causes','actions','effectiveness','evidence','yokoten','approvals','snapshots','lessons']) {
  assert.ok(Array.isArray(await pagesDemoApi(`/cases/${id}/${key}`)), key);
}
assert.equal((await pagesDemoApi(`/cases/${id}/events`) as any[]).length, 12);
assert.ok(Array.isArray((await pagesDemoApi(`/cases/${id}/gates`) as any).errors));
for (const key of ['notifications','lessons','audit']) assert.ok(Array.isArray(await pagesDemoApi(`/dashboard/${key}`)));
await assert.rejects(pagesDemoApi(`/cases/${id}/triage`, {method:'POST'}), /閲覧専用/);
await assert.rejects(pagesDemoApi('/cases/no-such-case'), /ありません/);
cases[0].title = 'changed';
assert.equal((await pagesDemoApi('/cases') as any[])[0].title, '部品の表面に傷を確認');
console.log('PASS: Pages demo GET routes, read-only guard, and isolated fixtures');
