const rows = [
  {key:'what', axis:'What', label:'何に', is:'軸受に焼付き', not:'同型の正常な軸受には焼付きなし', difference:'不具合品と正常品', change:'潤滑剤の切替', source:'点検記録 E-01'},
  {key:'where', axis:'Where', label:'どこで', is:'ラインAの組立機', not:'ラインBの組立機では発生なし', difference:'ラインAだけ旧型の供給装置', change:'Aの供給ノズルを交換', source:'設備台帳 E-02'},
  {key:'when', axis:'When', label:'いつ', is:'朝の稼働開始後30分以内', not:'午後の稼働中には発生なし', difference:'停止時間の長さ', change:'夜間停止の延長', source:'稼働ログ E-03'},
  {key:'extent', axis:'Extent', label:'どの程度', is:'直近5日で3件', not:'unknown（正常側の母数は未確認）', difference:'正常側の母数が未確認', change:'集計方法の変更なし', source:'日報 E-04'},
];
const candidates = [
  {id:'supply', name:'始動時の潤滑不足', description:'長時間停止後に潤滑剤が十分に供給されない', plan:'停止時間を揃えたラインA・Bで始動時の供給量を測定し、焼付き有無と照合する。'},
  {id:'material', name:'軸受材料の不良', description:'材料のばらつきが焼付きを引き起こす', plan:'同一ロットの正常品と不具合品を比較し、材料特性とロット履歴を確認する。'},
  {id:'nozzle', name:'ノズル交換後の供給偏り', description:'交換したノズルが供給位置に影響する', plan:'交換前後のノズルで供給位置と供給量を比較し、再現するか確認する。'},
];
const initial = {
  supply: ['ok','ok','ok','ok','ok','ok','ok','unknown'],
  material: ['ok','ok','no','ok','assume','ok','ok','unknown'],
  nozzle: ['ok','ok','ok','ok','assume','assume','ok','unknown'],
};
const choices = [['ok','✓ 説明可'],['no','✕ 矛盾・棄却'],['assume','△ 要仮定'],['unknown','? 未判定']];
let checks = structuredClone(initial);
let selected = candidates[0].id;
let activeAxis = rows[0].key;
const spec = document.querySelector('#specification');
const evaluation = document.querySelector('#evaluation');
const plan = document.querySelector('#plan');

function renderSpecification() {
  const tableRows = rows.map(r => `<tr><th scope="row">${r.axis}<small>${r.label}</small></th><td>${r.is}</td><td>${r.not}</td><td>${r.difference}</td><td>${r.change}</td><td>${r.source}</td></tr>`).join('');
  const r = rows.find(item => item.key === activeAxis);
  spec.innerHTML = `<p class="warning">⚠ Extent の IS NOT は unknown です。正常側の母数を確認してください。</p><div class="desktop-spec"><table><thead><tr><th>観点</th><th>IS<br><small>起きている</small></th><th>IS NOT<br><small>起きていない</small></th><th>Distinctions<br><small>区別</small></th><th>Changes<br><small>変化</small></th><th>証拠・出典</th></tr></thead><tbody>${tableRows}</tbody></table></div><div class="mobile-spec"><div class="axis-tabs" aria-label="観点を選択">${rows.map(item=>`<button type="button" data-axis="${item.key}" aria-pressed="${item.key===activeAxis}">${item.axis}</button>`).join('')}</div><div class="contrast-card"><h3>${r.axis} <small>${r.label}</small></h3><dl><dt>IS / 起きている</dt><dd>${r.is}</dd><dt>IS NOT / 起きていない</dt><dd>${r.not}</dd><dt>区別</dt><dd>${r.difference}</dd><dt>変化</dt><dd>${r.change}</dd><dt>証拠・出典</dt><dd>${r.source}</dd></dl></div></div>`;
}
function evaluate(candidate) {
  const values = checks[candidate.id];
  const count = value => values.filter(v => v === value).length;
  return {...candidate, contradictions:count('no'), assumptions:count('assume'), unknowns:count('unknown'), explained:count('ok'), eliminated:count('no') > 0};
}
function renderEvaluation() {
  const ranked = candidates.map(evaluate).sort((a,b) => Number(a.eliminated)-Number(b.eliminated) || a.unknowns-b.unknowns || a.assumptions-b.assumptions || candidates.findIndex(c=>c.id===a.id)-candidates.findIndex(c=>c.id===b.id));
  const surviving = ranked.filter(c=>!c.eliminated);
  const current = ranked.find(c=>c.id===selected);
  const assumptions = ranked.reduce((n,c)=>n+c.assumptions,0);
  const candidateCards = ranked.map((c,i)=>`<button type="button" class="candidate ${c.eliminated?'eliminated':'surviving'} ${c.id===selected?'selected':''}" data-candidate="${c.id}" aria-pressed="${c.id===selected}"><span class="candidate-top"><span>${c.eliminated?'—':`${surviving.indexOf(c)+1} 位`}</span><span class="status">${c.eliminated?'棄却':'保持'}</span></span><strong>${c.name}</strong><small>${c.description}</small><span class="candidate-count">矛盾 ${c.contradictions} · 仮定 ${c.assumptions} · 未判定 ${c.unknowns}</span></button>`).join('');
  const grid = rows.map((r,i)=>`<tr><th scope="row">${r.axis}<small>${r.label}</small></th>${['IS','IS NOT'].map((side,j)=>`<td><span class="fact">${j?r.not:r.is}</span><label><span class="sr-only">${current.name} ${r.axis} ${side} の判定</span><select data-index="${i*2+j}" class="judgment ${checks[selected][i*2+j]}">${choices.map(([value,label])=>`<option value="${value}" ${checks[selected][i*2+j]===value?'selected':''}>${label}</option>`).join('')}</select></label></td>`).join('')}</tr>`).join('');
  evaluation.innerHTML = `<div class="summary" aria-live="polite"><div><span>保持</span><strong>${surviving.length}</strong><small>候補</small></div><div><span>棄却</span><strong>${ranked.length-surviving.length}</strong><small>候補</small></div><div><span>要仮定</span><strong>${assumptions}</strong><small>判定</small></div></div><div class="candidate-list" aria-label="候補のランキング">${candidateCards}</div><div class="grid-heading"><div><span class="section-number">選択中の候補</span><h3>${current.name}</h3><p>${current.eliminated?'矛盾があるため棄却中':'矛盾なし・保持中'} · 仮定 ${current.assumptions} · 未判定 ${current.unknowns}</p></div><span class="status ${current.eliminated?'is-out':'is-in'}">${current.eliminated?'棄却':'保持'}</span></div><div class="evaluation-table"><table><thead><tr><th>観点</th><th>IS / 発生側</th><th>IS NOT / 対照側</th></tr></thead><tbody>${grid}</tbody></table></div>`;
  const best = surviving[0];
  plan.innerHTML = best ? `<div class="plan-card"><span class="section-number">最有力候補 · 暫定</span><h3>${best.name}</h3><p>仮定 ${best.assumptions}・未判定 ${best.unknowns}。まだ原因は確定していません。</p><h4>確認テスト計画</h4><p>${best.plan}</p></div>` : '<div class="warning">すべての候補が棄却されています。判定や新しい候補を見直してください。</div>';
}
spec.addEventListener('click', event => { const button=event.target.closest('[data-axis]'); if(button){ activeAxis=button.dataset.axis; renderSpecification(); spec.querySelector(`[data-axis="${activeAxis}"]`).focus(); } });
evaluation.addEventListener('click', event => { const button=event.target.closest('[data-candidate]'); if(button){ selected=button.dataset.candidate; renderEvaluation(); evaluation.querySelector(`[data-candidate="${selected}"]`).focus(); } });
evaluation.addEventListener('change', event => { const input=event.target.closest('[data-index]'); if(input){ const index=Number(input.dataset.index); checks[selected][index]=input.value; renderEvaluation(); evaluation.querySelector(`[data-index="${index}"]`).focus(); } });
document.querySelector('#reset').addEventListener('click', () => { checks=structuredClone(initial); selected=candidates[0].id; activeAxis=rows[0].key; renderSpecification(); renderEvaluation(); });
renderSpecification();
renderEvaluation();
