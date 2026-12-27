import assert from 'node:assert/strict';
import {pagesDemoApi} from '../src/pagesDemo';
const cases=await pagesDemoApi('/cases') as any[];
assert.equal(cases.length,4);
const totals:Record<string,number>={};
for(const c of cases){
 const keys=['containments','logs','events','hypotheses','verifications','causes','actions','effectiveness','evidence','yokoten','approvals','snapshots','lessons'];
 const sets:Record<string,any[]>={};
 for(const key of keys){sets[key]=await pagesDemoApi(`/cases/${c.case_id}/${key}`) as any[];assert.ok(Array.isArray(sets[key]));totals[key]=(totals[key]||0)+sets[key].length;}
 assert.ok(sets.events.length>=10);
 const hids=new Set(sets.hypotheses.map(h=>h.hypothesis_id));
 for(const v of sets.verifications) assert.ok(hids.has(v.hypothesis_id),v.verification_id);
 assert.ok(Array.isArray((await pagesDemoApi(`/cases/${c.case_id}/gates`) as any).errors));
}
for(const [k,n] of Object.entries({events:48,hypotheses:12,verifications:10,evidence:8,actions:8,yokoten:8,causes:8,effectiveness:4,approvals:4,logs:8}))assert.equal(totals[k],n,k);
const h=await pagesDemoApi('/cases/demo-expanded-2/hypotheses') as any[];
const v=await pagesDemoApi('/cases/demo-expanded-2/verifications') as any[];
assert.deepEqual(v.filter(x=>x.hypothesis_id===h[0].hypothesis_id).map(x=>x.verdict),['SUPPORTS','REFUTES','PLANNED']);
assert.ok(!v.some(x=>x.hypothesis_id===h[2].hypothesis_id));
for(const key of ['notifications','lessons','audit','analytics','admin'])assert.ok((await pagesDemoApi(`/dashboard/${key}`) as any[]).length>0,key);
await assert.rejects(pagesDemoApi('/cases/demo-expanded-1/triage',{method:'POST'}),/閲覧専用/);
await assert.rejects(pagesDemoApi('/cases/no-such-case'),/ありません/);
cases[0].title='changed';assert.notEqual((await pagesDemoApi('/cases') as any[])[0].title,'changed');
console.log('PASS: 公開デモ件数・仮説と検証の対応・書き込み拒否・データ独立性',totals);
