// 比較のためA/Bと同一の判定を使用。値は保存も送信もしない。
const initial = {H1:['ok','ok','ok','ok'], H2:['ok','no','assume','ok'], H3:['assume','ok','no','ok'], H4:['ok','assume','assume','unknown']};
const pairs = [
  {id:'what', label:'What', short:'何が', yes:'穴位置ずれ', no:'外観・他の寸法は正常', diff:'穴位置だけが規格外', same:'対象部品の詳細な共通条件は未確認', events:['E1','E4']},
  {id:'where', label:'Where', short:'どこで', yes:'ラインB', no:'ラインA', diff:'ラインBのみ発生', same:'共通条件は仮置き・要確認', events:['E1','E3']},
  {id:'when', label:'When', short:'いつ', yes:'12/20以降', no:'それ以前', diff:'12/20を境に発生', same:'観察期間の連続性は未確認', events:['E0','E1','E2','E3','E4']},
  {id:'extent', label:'Extent', short:'どの程度', yes:'特定ロットに集中', no:'全ロットではない', diff:'ロットによる偏り', same:'母数・評価範囲は未確認', events:['E2','E0']},
];
const events = [
  {id:'E0', groupId:'G1', date:'12/15', name:'空調設定変更', category:'環境', shape:'○', color:'air', row:1, col:1, candidate:null, note:'候補未登録（未判定）。対照期間内の変更ですが、無関係とは確定していません。'},
  {id:'E1', groupId:'G2', date:'12/18', name:'治具交換', category:'設備', shape:'●', color:'jig', row:0, col:2, candidate:'H1', note:'ラインBの位置決め治具を交換。'},
  {id:'E2', groupId:'G3', date:'12/19', name:'材料ロット変更', category:'材料', shape:'◆', color:'material', row:1, col:2, candidate:'H2', note:'加工する材料ロットを変更。共通レーンの配置はデモ上の仮置きです。'},
  {id:'E3', groupId:'G2', date:'12/19', name:'夜勤担当交代', category:'人', shape:'▲', color:'person', row:0, col:2, candidate:'H4', note:'ラインB夜勤の担当者が交代。'},
  {id:'E4', groupId:'G4', date:'12/20', name:'検査プログラム更新', category:'ソフト', shape:'■', color:'software', row:3, col:3, candidate:'H3', note:'流出・検出系。発生開始と同日のため、前後は不明です。'},
];
const groups = [
  {id:'G1', row:1, col:1, periodLabel:'12/15', laneLabel:'共通条件', eventIds:['E0']},
  {id:'G2', row:0, col:2, periodLabel:'12/18–19', laneLabel:'ラインB', eventIds:['E1','E3']},
  {id:'G3', row:1, col:2, periodLabel:'12/19', laneLabel:'共通条件', eventIds:['E2']},
  {id:'G4', row:3, col:3, periodLabel:'12/20', laneLabel:'流出・検出', eventIds:['E4']},
];
const candidates = [
  {id:'H1', name:'治具交換時の位置決め不良', event:'E1', kind:'発生系'},
  {id:'H2', name:'材料ロット硬度差', event:'E2', kind:'発生系'},
  {id:'H3', name:'検査プログラム更新による検出漏れ', event:'E4', kind:'流出系'},
  {id:'H4', name:'夜勤担当の手順逸脱', event:'E3', kind:'発生系'},
];
const verdicts = {ok:{symbol:'✓',label:'説明可'}, no:{symbol:'✕',label:'矛盾'}, assume:{symbol:'△',label:'要仮定'}, unknown:{symbol:'?',label:'未判定'}};
let judgments = structuredClone(initial);
let selection = null;
let expandedGroups = new Set();
let updateMessage = '';
const root = document.querySelector('#app');
const byId = (array,id)=>array.find(item=>item.id===id);
function score(c) {
  const values = judgments[c.id];
  const count = v=>values.filter(x=>x===v).length;
  return {...c, contradictions:count('no'), assumptions:count('assume'), unknowns:count('unknown'), explained:count('ok'), eliminated:count('no')>0};
}
function derived() {
  const all = candidates.map(score);
  const kept = all.filter(c=>!c.eliminated).sort((a,b)=>a.unknowns-b.unknowns || a.assumptions-b.assumptions || a.id.localeCompare(b.id));
  const best = kept[0];
  const tied = best ? kept.filter(c=>c.unknowns===best.unknowns && c.assumptions===best.assumptions) : [];
  const leader = tied.length===1 && best.unknowns<4 ? best : null;
  const unknown = all.reduce((n,c)=>n+c.unknowns,0), assumptions=all.reduce((n,c)=>n+c.assumptions,0);
  const queue = ['unknown','assume'].flatMap(v=>[...kept,...all.filter(c=>c.eliminated)].flatMap(c=>judgments[c.id].map((x,i)=>x===v?{candidate:c,pair:pairs[i],value:v}:null).filter(Boolean)));
  return {all, kept, tied, leader, unknown, assumptions, queue};
}
function rankFor(c,d) {
  if(c.eliminated) return '棄却';
  const before=d.kept.filter(x=>x.unknowns<c.unknowns || (x.unknowns===c.unknowns && x.assumptions<c.assumptions)).length;
  const equals=d.kept.filter(x=>x.unknowns===c.unknowns && x.assumptions===c.assumptions).length;
  return `${equals>1?'同率':''}${before+1}位・保持`;
}
function highlightedEvent(id) {
  if (!selection) return false;
  if(selection.type==='event') return selection.id===id;
  if(selection.type==='candidate') return byId(candidates,selection.id).event===id;
  return byId(pairs,selection.id).events.includes(id);
}
function eventNode(e,d) {
  const c=e.candidate?d.all.find(x=>x.id===e.candidate):null;
  return `<button type="button" class="event ${e.color} ${highlightedEvent(e.id)?'selected':''}" data-event="${e.id}" aria-pressed="${selection?.type==='event' && selection.id===e.id}"><span>${e.shape} ${e.id} · ${e.date} <small>${e.category}</small></span><strong>${e.name}</strong><small>${c?`${c.id} ${c.kind} · ${rankFor(c,d)}`:'候補未登録（未判定）'}</small>${c?`<small>W / Wh / Wn / Ex：${judgments[c.id].map(v=>verdicts[v].symbol).join(' ')}</small>`:''}${e.id==='E4'?'<small>⇄ 同日前後不明</small>':''}</button>`;
}
function groupStats(group,d) {
  const items=group.eventIds.map(id=>byId(events,id));
  const ids=[...new Set(items.map(e=>e.candidate).filter(Boolean))];
  const scored=ids.map(id=>d.all.find(c=>c.id===id));
  return {items,scored,kept:scored.filter(c=>!c.eliminated),out:scored.filter(c=>c.eliminated),assumptions:scored.reduce((n,c)=>n+c.assumptions,0),unknowns:scored.reduce((n,c)=>n+c.unknowns,0)};
}
function groupCapsule(group,d) {
  const stats=groupStats(group,d), open=expandedGroups.has(group.id);
  const active=stats.items.some(e=>highlightedEvent(e.id));
  const status=[stats.kept.length?`保${stats.kept.length}(${stats.kept.map(c=>`${c.id} ${rankFor(c,d).split('・')[0]}`).join('・')})`:'',stats.out.length?`棄${stats.out.length}(${stats.out.map(c=>c.id).join('・')})`:'',!stats.scored.length?'候補未登録（未判定）':'',`△仮${stats.assumptions}`,`?未${stats.unknowns}`,group.id==='G4'?'流出・⇄前後不明':''].filter(Boolean).join(' ');
  return `<div class="group ${group.id==='G1'?'unregistered':''} ${active?'linked':''}" data-group-container="${group.id}"><button type="button" class="group-toggle" data-group="${group.id}" aria-expanded="${open}" aria-controls="detail-${group.id}"><span>${open?'▼ 畳む':'▶ 展開'} ${group.id} · ${stats.items.length}件 · ${group.periodLabel}</span><strong>${stats.items.map(e=>`${e.shape}${e.category} ${e.id} ${e.name}`).join(' / ')}</strong><small>${status}</small></button><div class="group-details" id="detail-${group.id}" ${open?'':'hidden'}>${open?stats.items.map(e=>eventNode(e,d)).join(''):''}</div></div>`;
}
function summary(d) {
  const leaderText = d.leader ? `暫定首位：${d.leader.id} ${d.leader.name}` : d.kept.length===0 ? '最有力なし・候補を再検討' : d.tied.length>1 ? `同率首位：${d.tied.map(c=>c.id).join('・')}（単独の最有力なし）` : '最有力なし・判定を確認';
  const reason=d.leader ? `${d.leader.kind} · 説明可${d.leader.explained}/4、仮定${d.leader.assumptions}、未判定${d.leader.unknowns}。` : '未判定・仮定の数を比較した暫定の整理です。';
  const q=d.queue.slice(0,3).map(x=>`${x.candidate.id} ${x.pair.label} ${verdicts[x.value].label}${x.candidate.eliminated?'（棄却中）':''}`).join(' ／ ')||'未判定・要仮定の判定はありません';
  return `<section class="summary"><div class="summary-case"><span class="eyebrow">CASE / 一目サマリー</span><h2>ラインBで穴位置ずれ、ラインAでは未発生。</h2><p>発生開始 <b>12/20</b>　/　検出 <b>12/21（架空）</b></p></div><div class="metrics" aria-live="polite"><div><span>保持</span><strong data-count="kept">${d.kept.length}</strong><small>候補</small></div><div><span>棄却</span><strong data-count="out">${4-d.kept.length}</strong><small>候補</small></div><div><span>要仮定</span><strong data-count="assume">${d.assumptions}</strong><small>判定</small></div><div><span>未判定</span><strong data-count="unknown">${d.unknown}</strong><small>判定</small></div></div><div class="summary-next"><span class="eyebrow">暫定の整理</span><strong data-leader>${leaderText}</strong><p>${reason}</p><p><b>次の確認：</b><span data-queue>${q}</span></p></div><p class="disclaimer">全4候補・16判定の集計です。H3は流出系として別枠表示。順位は根拠の代わりにならず、原因は確定していません。</p></section><div class="mobile-summary" aria-hidden="true">保持 ${d.kept.length} · 棄却 ${4-d.kept.length} · 要仮定 ${d.assumptions} · 未判定 ${d.unknown}</div>`;
}
function chart(d) {
  const heads=['〜12/14<br>正常基準','12/15–17<br>対照期間','12/18–19<br>変更集中','12/20<br>発生開始','12/21<br>検出（仮）'];
  const lanes=[['ラインB','IS / 発生側'],['共通条件','A・B（仮置き）'],['ラインA','IS NOT / 対照側'],['流出・検出','別枠 / H3']];
  return `<section class="chart-panel"><div class="panel-title"><div><span class="eyebrow">01 / WHEN × WHERE</span><h2>変化と対照のタイムライン</h2></div><div class="group-controls"><span data-expanded>展開 ${expandedGroups.size}/4</span><button type="button" data-open-all>すべて展開</button><button type="button" data-close-all>すべて折り畳む</button></div></div><div class="chart-scroll" tabindex="0" aria-label="タイムライン。横スクロールできます"><div class="chart"><div class="axis-title">WHERE ↓<br>WHEN →</div>${heads.map((h,i)=>`<div class="time-head phase-${i}">${h}</div>`).join('')}${lanes.map(([label,sub],row)=>`<div class="lane-label ${row===3?'escape-lane':''}"><strong>${label}</strong><small>${sub}</small></div>${heads.map((_,col)=>{const group=groups.find(g=>g.row===row&&g.col===col);let extra='';if(row===0&&col===3)extra='<span class="phenomenon">発生：穴位置ずれ<br>特定ロット集中</span>';if(row===2&&col===0)extra='<span class="normal-label">穴位置ずれ未発生 →</span>';if(row===3&&col===4)extra='<span class="detection-label">検出 →</span>';return `<div class="cell phase-${col} ${row===3?'escape-lane':''} ${col===3?'onset-line':''} ${col===4?'detection-line':''}">${group?groupCapsule(group,d):''}${extra}</div>`}).join('')}`).join('')}</div></div><p class="chart-note">●設備　◆材料　▲人　■ソフト　○環境 ｜ E4と発生開始は同日・前後不明。共通レーンは比較用の仮置きです。</p></section>`;
}
function contrasts() {
  return `<section class="contrasts"><div class="panel-title"><div><span class="eyebrow">02 / CONTRAST</span><h2>何が同じで、何が違うか</h2></div><span class="hint">共通条件の未確認は「同じ」と断定しません</span></div><div class="pair-grid">${pairs.map(p=>{const active=selection?.type==='pair'&&selection.id===p.id || selection?.type==='event'&&p.events.includes(selection.id) || selection?.type==='candidate'&&pairs[selection.index]?.id===p.id;return `<article class="pair ${active?'selected':''}"><button type="button" data-pair="${p.id}" class="pair-title" aria-pressed="${selection?.type==='pair'&&selection.id===p.id}">${p.label} <small>${p.short}</small></button><p>● IS　${p.yes}</p><p>○ NOT　${p.no}</p><p class="difference">≠ ${p.diff}</p><p class="same">＝ ${p.same}</p><div class="chips">${p.events.map(id=>{const e=byId(events,id);return `<button type="button" data-event="${id}" class="chip ${e.color}">${e.shape} ${id}</button>`}).join('')}</div></article>`}).join('')}</div></section>`;
}
function board(d) {
  const candidateCard=c=>`<div class="candidate ${c.eliminated?'out':'kept'} ${(selection?.type==='candidate'&&selection.id===c.id)||(selection?.type==='event'&&selection.id===c.event)?'selected':''}" data-card="${c.id}"><button type="button" data-candidate="${c.id}" class="candidate-name"><span>${rankFor(c,d)} · ${c.id}</span> ${c.name}</button><div class="card-bottom"><span class="event-id">${c.event} · ${c.kind}</span><div class="badges">${pairs.map((p,i)=>{const v=judgments[c.id][i];const active=(selection?.type==='pair'&&selection.id===p.id)||(selection?.type==='candidate'&&selection.id===c.id&&selection.index===i);return `<button type="button" class="badge ${v} ${active?'selected':''}" data-badge="${c.id}" data-index="${i}" aria-label="${c.id} ${p.label} ${verdicts[v].label} を編集">${['W','Wh','Wn','Ex'][i]} ${verdicts[v].symbol}</button>`}).join('')}</div></div></div>`;
  const grouped=kind=>d.all.filter(c=>c.kind===kind).sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||a.unknowns-b.unknowns||a.assumptions-b.assumptions||a.id.localeCompare(b.id)).map(candidateCard).join('');
  return `<aside class="board"><div class="panel-title"><div><span class="eyebrow">03 / CANDIDATES</span><h2>候補と4対の判定</h2></div><span class="hint">バッジを押して編集</span></div><p class="legend">W: What / Wh: Where / Wn: When / Ex: Extent<br>✓ 説明可　✕ 矛盾　△ 要仮定　? 未判定</p><h3>発生系</h3>${grouped('発生系')}<h3 class="escape-heading">流出・検出系 <small>発生系と別枠</small></h3>${grouped('流出系')}<div class="details" id="details">${details(d)}</div></aside>`;
}
function details(d) {
  if(!selection) return '<span class="eyebrow">DETAIL / 全体表示</span><p>イベント・対照・候補を選ぶと関連情報を表示します。判定バッジから直接変更できます。</p><p>E0は候補未登録（未判定）。関連なしとは確定していません。</p>';
  if(selection.type==='event') {const e=byId(events,selection.id), c=e.candidate?d.all.find(x=>x.id===e.candidate):null;return `<button type="button" class="clear" data-clear>選択解除</button><span class="eyebrow">EVENT / ${e.id} ${e.date}</span><h3>${e.shape} ${e.name} · ${e.category}</h3><p>${e.note}</p>${c?`<p>関連候補：${c.id} ${c.name}（${rankFor(c,d)}）</p><button type="button" class="link-button" data-candidate="${c.id}">候補の判定を見る →</button>`:''}`;}
  if(selection.type==='pair') {const p=byId(pairs,selection.id);return `<button type="button" class="clear" data-clear>選択解除</button><span class="eyebrow">CONTRAST / ${p.label}</span><h3>${p.short}を比較</h3><p>● ${p.yes} ／ ○ ${p.no}</p><p>≠ ${p.diff} ／ ＝ ${p.same}</p><p>関連変更：${p.events.join('、')}。バッジから候補ごとの判定を変更できます。</p>`;}
  const c=d.all.find(x=>x.id===selection.id), e=byId(events,c.event);
  return `<button type="button" class="clear" data-clear>選択解除</button><span class="eyebrow">CANDIDATE / ${c.kind}</span><h3>${c.id} ${c.name}</h3><p>${rankFor(c,d)} · ${e.id} ${e.name} · 矛盾${c.contradictions} / 仮定${c.assumptions} / 未判定${c.unknowns}</p><div class="editor">${pairs.map((p,i)=>{const v=judgments[c.id][i];return `<label class="edit-row ${selection.index===i?'active':''}"><span>${p.label} <small>${p.yes} ／ ${p.no}</small></span><select data-edit="${c.id}" data-index="${i}" aria-label="${c.id} ${p.label} の判定">${Object.entries(verdicts).map(([key,item])=>`<option value="${key}" ${key===v?'selected':''}>${item.symbol} ${item.label}</option>`).join('')}</select></label>`}).join('')}</div>`;
}
function render() {
  const scroll=root.querySelector('.chart-scroll')?.scrollLeft||0;
  const d=derived();
  const leader=d.leader?`${d.leader.id} 暫定首位`:d.tied.length>1?'同率首位':'首位なし';
  const summaryHtml=summary(d).replace(`· 未判定 ${d.unknown}</div>`,`· 未判定 ${d.unknown} · ${leader} · 展開 ${expandedGroups.size}/4</div>`);
  root.innerHTML=`${summaryHtml}<div class="layout"><div class="left">${chart(d)}${contrasts()}</div>${board(d)}</div><div class="feedback" role="status" aria-live="polite">${updateMessage}</div>`;
  root.querySelector('.chart-scroll').scrollLeft=scroll;
}
root.addEventListener('click',e=>{
  const el=e.target.closest('button'); if(!el)return;
  let selector='';
  if(el.dataset.group){const id=el.dataset.group;expandedGroups.has(id)?expandedGroups.delete(id):expandedGroups.add(id);updateMessage=`${id} を${expandedGroups.has(id)?'展開':'折り畳み'}ました。展開 ${expandedGroups.size}/4。`;render();root.querySelector(`[data-group="${id}"]`)?.focus({preventScroll:true});return;}
  if(el.hasAttribute('data-open-all')||el.hasAttribute('data-close-all')){const open=el.hasAttribute('data-open-all');expandedGroups=new Set(open?groups.map(g=>g.id):[]);updateMessage=`${open?'すべて展開':'すべて折り畳み'}ました。展開 ${expandedGroups.size}/4。`;render();root.querySelector(open?'[data-open-all]':'[data-close-all]')?.focus({preventScroll:true});return;}
  if(el.dataset.badge){selection={type:'candidate',id:el.dataset.badge,index:Number(el.dataset.index)};expandedGroups.add(byId(events,byId(candidates,selection.id).event).groupId);selector=`[data-edit="${selection.id}"][data-index="${selection.index}"]`;}
  else if(el.dataset.event){selection={type:'event',id:el.dataset.event};if(el.classList.contains('chip'))expandedGroups.add(byId(events,selection.id).groupId);selector=el.classList.contains('chip')?`.chip[data-event="${selection.id}"]`:`.event[data-event="${selection.id}"]`;}
  else if(el.dataset.pair){selection={type:'pair',id:el.dataset.pair};selector=`[data-pair="${selection.id}"]`;}
  else if(el.dataset.candidate){selection={type:'candidate',id:el.dataset.candidate,index:0};expandedGroups.add(byId(events,byId(candidates,selection.id).event).groupId);selector=`[data-candidate="${selection.id}"]`;}
  else if(el.hasAttribute('data-clear')){selection=null;}
  else return;
  updateMessage='';render();if(selector)root.querySelector(selector)?.focus({preventScroll:!el.dataset.badge});
});
root.addEventListener('change',e=>{const el=e.target.closest('[data-edit]');if(!el)return;const id=el.dataset.edit,i=Number(el.dataset.index);judgments[id][i]=el.value;selection={type:'candidate',id,index:i};const c=score(byId(candidates,id));updateMessage=`${id} ${pairs[i].label} を ${verdicts[el.value].label} に変更。${c.eliminated?'棄却':'保持'}、全体の集計と順位を更新しました。`;render();root.querySelector(`[data-edit="${id}"][data-index="${i}"]`)?.focus({preventScroll:true});});
document.querySelector('#reset').addEventListener('click',()=>{judgments=structuredClone(initial);selection=null;expandedGroups=new Set();updateMessage='初期状態（展開0/4）に戻しました。';render();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selection){selection=null;updateMessage='選択を解除しました。';render();}});
render();
