import type {R} from './model';
const dated=(r:R)=>r.created_at||r.fixed_at||r.requested_at;
export function isOld(r:R,epoch?:string){const at=dated(r);return !!(epoch&&at&&at<epoch)}
export function progress(sets:Record<string,R[]>,gates:string[],epoch?:string,epochUnknown=false){
 const current=(key:string)=>(sets[key]||[]).filter(r=>!isOld(r,epoch));
 if(epochUnknown)return Object.fromEntries(['triage','logs','hypotheses','verifications','causes','actions','effectiveness','yokoten','approvals'].map(k=>[k,'要確認']));
 const hs=current('hypotheses'),vs=current('verifications'),cs=current('causes'),as=current('actions'),es=current('effectiveness'),ys=current('yokoten'),aps=current('approvals');
 const classify=(has:boolean,complete:boolean,uncertain=false)=>!has?'未充足':complete?'充足':uncertain?'要確認':'未充足';
 return {
 triage:classify(!!current('containments').length,!gates.some(g=>g.includes('封じ込め'))),
 logs:classify(!!current('logs').length,current('logs').some(r=>r.entry_type==='FACT')),
 hypotheses:classify(!!hs.length,hs.some(h=>h.status==='REJECTED'||vs.some(v=>v.hypothesis_id===h.hypothesis_id&&!!v.actual_result&&['SUPPORTS','REFUTES'].includes(v.verdict))),true),
 verifications:classify(!!vs.length,vs.some(v=>!!v.actual_result&&['SUPPORTS','REFUTES'].includes(v.verdict)),true),
 causes:classify(!!cs.length,cs.some(c=>c.cause_stream==='OCCURRENCE')&&cs.some(c=>c.cause_stream==='ESCAPE')&&!gates.some(g=>g.includes('原因'))),
 actions:classify(!!as.length,as.some(a=>a.status==='COMPLETED')&&!gates.some(g=>g.includes('対策'))),
 effectiveness:classify(!!es.length,es.every(e=>e.verdict==='PASSED')&&!gates.some(g=>g.includes('効果'))),
 yokoten:classify(!!ys.length,!gates.some(g=>g.includes('横展開'))),
 approvals:classify(!!aps.length,aps.some(a=>a.status==='APPROVED'),true)};
}
