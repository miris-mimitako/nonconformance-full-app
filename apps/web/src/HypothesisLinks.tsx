import React,{useState} from 'react';
import {label} from './labels';
import type {R} from './model';

export function HypothesisLinks({hypotheses,verifications,caseId}:{hypotheses:R[],verifications:R[],caseId:string}){
 const [selected,setSelected]=useState('');
 const selectedId=selected.startsWith(caseId+'|')?selected.slice(caseId.length+1):'';
 const choose=(id:string)=>setSelected(caseId+'|'+id);
 const numbers=new Map(hypotheses.map((h,i)=>[h.hypothesis_id,`H${i+1}`]));
 const unmatched=verifications.filter(v=>!numbers.has(v.hypothesis_id));
 return <section className="link-view" aria-label="仮説と検証の対応">
  <p>仮説または検証を選択すると、対応するカードを強調します。番号はこの案件の表示順です。</p>
  <div className="link-columns"><div><h3>仮説</h3>{!hypotheses.length&&<p>仮説はまだありません。</p>}{hypotheses.map((h,i)=>{
   const related=verifications.filter(v=>v.hypothesis_id===h.hypothesis_id), count=(v:string)=>related.filter(r=>r.verdict===v).length;
   const pending=related.filter(r=>!['SUPPORTS','REFUTES','INCONCLUSIVE'].includes(r.verdict)).length;
   return <button type="button" key={h.hypothesis_id} aria-pressed={selectedId===h.hypothesis_id} className={'link-card '+(selectedId===h.hypothesis_id?'link-selected':'')} onClick={()=>choose(h.hypothesis_id)} onFocus={()=>choose(h.hypothesis_id)}>
    <strong className="link-heading"><span className="link-number">H{i+1}</span> {h.title}</strong><span>仮説状態：{label(h.status)}</span><span>{h.mechanism_desc}</span><span>反証条件：{h.falsification_criteria}</span>
    <span>対応する検証 {related.length}件：支持 {count('SUPPORTS')}・棄却 {count('REFUTES')}・判定不能 {count('INCONCLUSIVE')}・未検証 {pending}</span>
    {!related.length&&<b>対応する検証なし</b>}{count('SUPPORTS')>0&&count('REFUTES')>0&&<b>支持と棄却が混在</b>}
   </button>})}</div><div><h3>検証</h3>{!verifications.length&&<p>検証はまだありません。</p>}{verifications.map((v,i)=><button type="button" key={v.verification_id} aria-pressed={!!v.hypothesis_id&&selectedId===v.hypothesis_id} className={'link-card '+(v.hypothesis_id&&selectedId===v.hypothesis_id?'link-selected':'')} onClick={()=>choose(v.hypothesis_id)} onFocus={()=>choose(v.hypothesis_id)}>
    <strong className="link-heading"><span className="link-number">V{i+1}</span> → {numbers.get(v.hypothesis_id)||'対応仮説なし'}：{v.test_method}</strong><span>判定：{v.verdict==='INCONCLUSIVE'?'判定不能':v.verdict==='REFUTES'?'棄却':v.verdict==='PLANNED'?'未検証（計画）':label(v.verdict)}</span><span>条件：{v.repro_condition}</span><span>基準：{v.pass_fail_criteria}</span><span>結果：{v.actual_result||'未検証'}</span>
   </button>)}{unmatched.length>0&&<p>対応仮説を取得できない検証：{unmatched.length}件</p>}</div></div>
 </section>;
}
