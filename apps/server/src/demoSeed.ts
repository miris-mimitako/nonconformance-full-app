import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

type Row = Record<string, any>;
type Run = (sql:string, params?:any[])=>Promise<void>;
type Rows = (sql:string, params?:any[])=>Promise<any[]>;
// 各案件をトランザクション単位で一度だけ追加し、既存案件・ユーザー入力を変更しない。
export async function seedDemo(root:string, run:Run, rows:Rows) {
 const fixture = JSON.parse(await readFile(path.join(root,'apps/web/src/demo-fixtures.json'),'utf8'));
 const tables:Record<string,string>={containments:'containments',logs:'timeline_logs',events:'events',hypotheses:'hypotheses',verifications:'verifications',causes:'rca_nodes',actions:'actions',links:'rca_action_links',effectiveness:'effectiveness_checks',evidence:'demo_evidence',yokoten:'yokoten_items',approvals:'approvals',snapshots:'case_snapshots',lessons:'lessons_learned'};
 async function insert(table:string,row:Row){const columns=Object.keys(row);await run(`insert into ${table} (${columns.join(',')}) values (${columns.map(()=>'?').join(',')})`,columns.map(k=>row[k]));}
 for(const item of fixture.cases as Row[]){
  if((await rows('select case_id from cases where case_id=? or case_number=?',[item.case_id,item.case_number])).length)continue;
  await run('BEGIN');
  try {
   await insert('cases',item);
   for(const [key,table] of Object.entries(tables))for(const row of fixture.sets[item.case_id][key])await insert(table,row);
   for(const note of fixture.notifications.filter((n:Row)=>n.case_id===item.case_id))await insert('notifications',note);
   const a=fixture.audit.find((v:Row)=>v.case_id===item.case_id);
   if(a){const prev=(await rows('select record_hash from audit_logs order by audit_id desc limit 1'))[0]?.record_hash||'GENESIS';const digest=createHash('sha256').update([prev,'demo',a.entity_type,a.entity_id,a.action,a.actor_user_id,a.after_json,a.created_at].join('|')).digest('hex');await insert('audit_logs',{tenant_id:'demo',...a,prev_hash:prev,record_hash:digest});}
   await run('COMMIT');
  }catch(e){await run('ROLLBACK');throw e}
 }
}
