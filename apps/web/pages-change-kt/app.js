const isA = location.pathname.split('/').filter(Boolean).at(-1) === 'change-kt-a';
const events = [
  {id:'air', date:'12/15', name:'空調設定変更', type:'環境', color:'air', note:'対照期間内の変更。関連する候補は未登録。'},
  {id:'jig', date:'12/18', name:'治具交換', type:'設備', color:'jig', note:'ラインBの位置決め治具を交換。'},
  {id:'material', date:'12/19', name:'材料ロット変更', type:'材料', color:'material', note:'加工する材料ロットを変更。'},
  {id:'person', date:'12/19', name:'夜勤担当交代', type:'人', color:'person', note:'ラインB夜勤の担当者が交代。'},
  {id:'software', date:'12/20', name:'検査プログラム更新', type:'ソフト', color:'software', note:'流出系に関連。発生開始との同日内の前後は不明。'},
];
const rows = [
  {id:'what', label:'What', what:'何が', yes:'穴位置ずれ', no:'外観・他の寸法は正常', distinction:'穴位置だけが規格外', changes:['jig','software']},
  {id:'where', label:'Where', what:'どこで', yes:'ラインB', no:'ラインA', distinction:'ラインBのみ発生', changes:['jig','person']},
  {id:'when', label:'When', what:'いつ', yes:'12/20以降', no:'それ以前', distinction:'12/20を境に発生', changes:['air','jig','material','person','software']},
  {id:'extent', label:'Extent', what:'どの程度', yes:'特定ロットに集中', no:'全ロットではない', distinction:'ロットによる偏り', changes:['material','air']},
];
const candidates = [
  {id:'H1', name:'治具交換時の位置決め不良', event:'jig', kind:'発生系'},
  {id:'H2', name:'材料ロット硬度差', event:'material', kind:'発生系'},
  {id:'H3', name:'検査プログラム更新による検出漏れ', event:'software', kind:'流出系'},
  {id:'H4', name:'夜勤担当の手順逸脱', event:'person', kind:'発生系'},
];
// 一つの対（IS と IS NOT）について一つの判定を保持する。
const initial = {H1:['ok','ok','ok','ok'], H2:['ok','no','assume','ok'], H3:['assume','ok','no','ok'], H4:['ok','assume','assume','unknown']};
const choices = [['ok','✓ 説明可'],['no','✕ 矛盾'],['assume','△ 要仮定'],['unknown','? 未判定']];
let judgments = structuredClone(initial);
let selectedEvent = 'jig';
let selectedRow = 'where';
let selectedCandidate = 'H1';
let selectedEvents = ['jig','person'];
const root = document.querySelector('#app');
document.querySelector('#title').textContent = isA ? 'A案：変更から、対照へ。' : 'B案：対照から、変更へ。';
document.querySelector('#subtitle').textContent = isA ? 'タイムラインを起点に、変化と候補のつながりをたどります。' : 'IS / IS NOT の対照を起点に、変更と候補を照合します。';
document.querySelector('#other-view').href = isA ? '../change-kt-b/' : '../change-kt-a/';
document.querySelector('#other-view').textContent = isA ? 'B案へ →' : 'A案へ →';
document.title = `${isA ? 'A案' : 'B案'} | Change Analysis × KT`;

const eventFor = id => events.find(e=>e.id===id);
function score(candidate) {
  const values = judgments[candidate.id];
  const count = x => values.filter(v=>v===x).length;
  return {...candidate, contradictions:count('no'), assumptions:count('assume'), unknowns:count('unknown'), eliminated:count('no')>0};
}
function ranking() {
  return candidates.map(score).sort((a,b)=>Number(a.eliminated)-Number(b.eliminated) || a.unknowns-b.unknowns || a.assumptions-b.assumptions || candidates.findIndex(c=>c.id===a.id)-candidates.findIndex(c=>c.id===b.id));
}
function summary() {
  const ranked = ranking();
  const kept = ranked.filter(c=>!c.eliminated);
  const assumptions = ranked.reduce((n,c)=>n+c.assumptions,0);
  return `<div class="summary" aria-live="polite"><div><span>保持</span><strong data-count="kept">${kept.length}</strong><small>候補</small></div><div><span>棄却</span><strong data-count="out">${ranked.length-kept.length}</strong><small>候補</small></div><div><span>要仮定</span><strong data-count="assumptions">${assumptions}</strong><small>判定</small></div><div class="summary-note">順位は保持候補の未判定数、次に仮定数の少なさで算出。同数は H番号順。<br>H3は流出系であり、発生原因と同一視しません。</div></div>`;
}
function candidateCards() {
  const ranked = ranking(), kept = ranked.filter(c=>!c.eliminated);
  return `<div class="candidate-list">${ranked.map(c=>{const ev=eventFor(c.event);return `<button type="button" class="candidate ${c.eliminated?'out':'kept'} ${selectedCandidate===c.id?'active':''} ${isA && selectedEvent===c.event?'linked':''}" data-candidate="${c.id}" aria-pressed="${selectedCandidate===c.id}"><span class="candidate-top"><span>${c.eliminated?'棄却':`${kept.indexOf(c)+1} 位 · 保持`}</span><span class="kind ${c.kind==='流出系'?'escape':''}">${c.kind}</span></span><strong>${c.id} ${c.name}</strong><span class="event-ref ${ev.color}">${ev.date} ${ev.name}</span><small>矛盾 ${c.contradictions} · 仮定 ${c.assumptions} · 未判定 ${c.unknowns}</small></button>`}).join('')}</div>`;
}
function eventButton(e, active) {
  return `<button type="button" class="event ${e.color} ${active?'active':''}" data-event="${e.id}" aria-pressed="${active}"><span class="event-date">${e.date} <span class="event-type">${e.type}</span></span><strong>${e.name}</strong><small>${e.note}</small></button>`;
}
function select(candidate, rowIndex) {
  const row=rows[rowIndex], value=judgments[candidate.id][rowIndex];
  return `<label><span class="sr-only">${candidate.id} ${row.label} の対の判定</span><select class="verdict ${value}" data-check="${candidate.id}" data-index="${rowIndex}">${choices.map(([v,label])=>`<option value="${v}" ${v===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
}
function specTable() {
  return `<div class="scroll-table"><table class="spec"><thead><tr><th>観点</th><th>IS<br><small>発生側</small></th><th>IS NOT<br><small>対照側</small></th><th>区別</th><th>変化 / イベント</th></tr></thead><tbody>${rows.map(r=>`<tr class="${(!isA && selectedRow===r.id)||(isA && r.changes.includes(selectedEvent))?'highlight':''}"><th scope="row"><button class="row-button" type="button" data-row="${r.id}" aria-pressed="${selectedRow===r.id}">${r.label}<small>${r.what}</small></button></th><td>${r.yes}</td><td>${r.no}</td><td>${r.distinction}</td><td><div class="change-links">${r.changes.map(id=>{const e=eventFor(id);return `<button type="button" class="change-link ${e.color}" data-change="${id}" data-row="${r.id}">${e.date} ${e.name}</button>`}).join('')}</div></td></tr>`).join('')}</tbody></table></div>`;
}
function detailsA() {
  const e=eventFor(selectedEvent), linked=candidates.filter(c=>c.event===e.id);
  if (!linked.length) return `<div class="detail"><span class="overline">選択中 / ${e.date} ${e.type}</span><h3>${e.name}</h3><p>${e.note} この変更に対応する候補は未登録のため、説明可・矛盾は未判定です。</p></div>`;
  return `<div class="detail"><span class="overline">選択中 / ${e.date} ${e.type}</span><h3>${e.name}</h3><p>${e.note} 関連する候補と対を強調しています。</p>${linked.map(c=>{const assessments=rows.map((r,i)=>({r,v:judgments[c.id][i]}));const names=v=>assessments.filter(x=>x.v===v).map(x=>x.r.label).join('、')||'なし';return `<div class="detail-result"><strong>${c.id} ${c.name}（${c.kind}）</strong><p>説明できる対：${names('ok')} ／ 説明できない対：${names('no')}</p><p>要仮定：${names('assume')} ／ 未判定：${names('unknown')}</p></div>`}).join('')}</div>`;
}
function timelineA() {
  return `<section><div class="section-head"><div><span class="overline">01 / CHANGE TIMELINE</span><h2>変更を時系列にたどる</h2><p>変更を選択すると、対応する対と候補を強調します。横にスクロールできます。</p></div><span class="tag">時系列を起点にする</span></div><div class="timeline-scroll"><div class="timeline-horizontal"><div class="marker normal"><span>〜 12/14</span><strong>正常期間</strong><small>対照の基準</small></div>${events.map(e=>eventButton(e,selectedEvent===e.id)).join('')}<div class="marker onset"><span>12/20</span><strong>発生開始</strong><small>穴位置ずれ</small></div><div class="marker detection"><span>12/21</span><strong>検出</strong><small>検査で確認（架空）</small></div></div></div>${detailsA()}</section>`;
}
function timelineB() {
  const selected=rows.find(r=>r.id===selectedRow);
  return `<aside class="timeline-side"><span class="overline">EVIDENCE / 時系列</span><h3>変更と発生の前後</h3><p>選択中：${selected.label}（${selected.what}）<br>12/20以前は正常な対照期間。</p><div class="vertical-line"><div class="vertical-marker">〜 12/14　正常期間</div>${events.map(e=>eventButton(e,selectedEvents.includes(e.id))).join('')}<div class="vertical-marker onset">12/20　発生開始</div><div class="vertical-marker">12/21　検出（架空）</div></div></aside>`;
}
function gridA() {
  const c=candidates.find(x=>x.id===selectedCandidate);
  return `<div class="selected-grid"><h3>${c.id} ${c.name} <span class="kind ${c.kind==='流出系'?'escape':''}">${c.kind}</span></h3><p>この候補について、IS と IS NOT の各対を照合します。</p><div class="assessment-list">${rows.map((r,i)=>`<div class="assessment ${r.changes.includes(selectedEvent)?'highlight':''}"><div><strong>${r.label}</strong><small>IS：${r.yes} ／ IS NOT：${r.no}</small></div>${select(c,i)}</div>`).join('')}</div></div>`;
}
function gridB() {
  return `<div class="scroll-table matrix-scroll"><table class="matrix"><thead><tr><th>候補 / 判定</th>${rows.map(r=>`<th>${r.label}<small>${r.what}</small></th>`).join('')}</tr></thead><tbody>${candidates.map(c=>{const s=score(c);return `<tr class="${s.eliminated?'out-row':''}"><th scope="row">${c.id} ${c.name}<small>${c.kind} · ${s.eliminated?'棄却':'保持'}</small></th>${rows.map((r,i)=>`<td class="${r.id===selectedRow?'highlight':''}">${select(c,i)}</td>`).join('')}</tr>`}).join('')}</tbody></table></div><p class="hint">表の判定欄は左右にスクロールできます。各判定はIS／IS NOTの一対に対する評価です。</p>`;
}
function render() {
  const scrollPositions = [...root.querySelectorAll('.timeline-scroll, .scroll-table')].map(el=>el.scrollLeft);
  if (isA) root.innerHTML = `${timelineA()}<section><div class="section-head"><div><span class="overline">02 / CANDIDATES</span><h2>候補の状態と順位</h2><p>候補を選び、各対の判定を変更します。矛盾が一つでもあれば棄却です。</p></div></div>${summary()}${candidateCards()}${gridA()}</section><section><div class="section-head"><div><span class="overline">03 / CONTRAST</span><h2>IS / IS NOT 対照</h2><p>選択したイベントと関連する行を強調しています。</p></div></div>${specTable()}</section>`;
  else root.innerHTML = `<section><div class="section-head"><div><span class="overline">01 / CONTRAST</span><h2>IS / IS NOT から見比べる</h2><p>観点または変化を選ぶと、右側の変更イベントが連動します。</p></div><span class="tag">対照を起点にする</span></div><div class="compare-layout"><div>${specTable()}</div>${timelineB()}</div></section><section><div class="section-head"><div><span class="overline">02 / CANDIDATES × CONTRAST</span><h2>候補とすべての対を照合する</h2><p>矛盾が一つでもあれば棄却です。判定・順位は画面内で更新されます。</p></div></div>${summary()}${candidateCards()}${gridB()}</section>`;
  root.querySelectorAll('.timeline-scroll, .scroll-table').forEach((el,i)=>{el.scrollLeft=scrollPositions[i]||0;});
}
root.addEventListener('click', event=>{
  const target=event.target.closest('button'); if (!target) return;
  if (target.dataset.candidate) selectedCandidate=target.dataset.candidate;
  else if (target.dataset.change) {selectedRow=target.dataset.row; selectedEvent=target.dataset.change; selectedEvents=[selectedEvent];}
  else if (target.dataset.row) {selectedRow=target.dataset.row; selectedEvents=[...rows.find(r=>r.id===selectedRow).changes]; if(isA) selectedEvent=selectedEvents[0];}
  else if (target.dataset.event) {selectedEvent=target.dataset.event; selectedEvents=[selectedEvent]; const linked=candidates.find(c=>c.event===selectedEvent); if(isA && linked) selectedCandidate=linked.id;}
  else return;
  const attr = target.dataset.change ? `[data-change="${target.dataset.change}"][data-row="${target.dataset.row}"]` : target.dataset.candidate ? `[data-candidate="${target.dataset.candidate}"]` : target.dataset.event ? `[data-event="${target.dataset.event}"]` : `[data-row="${target.dataset.row}"]`;
  render(); root.querySelector(attr)?.focus({preventScroll:true});
});
root.addEventListener('change', event=>{const el=event.target.closest('[data-check]');if(!el)return; const id=el.dataset.check, index=Number(el.dataset.index);judgments[id][index]=el.value;render();root.querySelector(`[data-check="${id}"][data-index="${index}"]`)?.focus({preventScroll:true});});
document.querySelector('#reset').addEventListener('click',()=>{judgments=structuredClone(initial);selectedEvent='jig';selectedRow='where';selectedCandidate='H1';selectedEvents=['jig','person'];render();});
render();
