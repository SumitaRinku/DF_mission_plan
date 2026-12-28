let hideDone=false;
const chainTag=c=>c.code?`<span class="chain-code" aria-label="支线 ${c.code}">${c.code}</span>`:'';
const taskTitle=t=>chainTag(t.c)+t.name;
const mapArt={[BKS]:1,[TIDE]:2,[SPACE]:3,[BOW]:4,[DAM]:5,[AZ]:6};
function overview(st){
  const s=A.s;
  const [count,max]=mainProgress(s,st);
  return `<section class="overview" style="--portrait:var(--p4_img${SEASON.portraits[st.id-1]||1})">
    <div class="season"><b>S${SEASON.id}</b> ${SEASON.name}赛季 <i></i> ${st.label}</div>
    <h2>${st.name}</h2>
    <div class="metrics">
      <span>${st.pick?'收集者委托':'主线进度'} <strong>${count}</strong> / ${max}</span>
      ${st.need?`<span>${st.pick?'命运契约':'支线星级'} <strong class="gold">${stars(s,st)}</strong> / ${st.need}</span>`:''}
    </div>
  </section>`;
}
let focusChain=null;
const kinds=c=>[...new Set(c.tasks.flatMap(t=>t.o.map(o=>KINDS[o.k].name)))].slice(0,4).join('、');
const contractTip=c=>{
  const t=c.tasks[0];
  return t.once?'单局完成':t.fr?'撤离失败重置':'跨局累计';
};
function contractStatus(c){
  if(cd(A.s,c))return '<span class="used">已完成</span>';
  const status=A.s.accepted===c.id?'accepted':A.s.locked?.includes(c.id)?'locked':'open';
  return `<select class="contract-status" data-contract="${c.id}" data-f="status${c.id}" data-status="${status}" aria-label="${c.name}接取状态">
    ${[['open','可接取'],['accepted','已接取'],['locked','未开放']].map(([v,label])=>`<option value="${v}" ${status===v?'selected':''}>${label}</option>`).join('')}
  </select>`;
}
const routeState=(c,p)=>cd(A.s,c)?'已完成':A.s.accepted===c.id?'已接取':A.s.locked?.includes(c.id)?'未开放':p.chosen.includes(c.id)?'已规划':wantOf(A.s,c)==='no'?'已跳过':'备选';
function choice(c){
  const w=wantOf(A.s,c);
  if(cd(A.s,c))return '<span class="used">已完成</span>';
  if(A.s.accepted===c.id||A.s.locked?.includes(c.id))return '';
  return `<div class="seg" role="group" aria-label="${c.name} 的规划意向">${[['must','必做'],['ok',hits(A.s,c).length?'可选':'自动'],['no','跳过']].map(([k,t])=>
    `<button data-want="${k}" data-c="${c.id}" aria-pressed="${w===k}" data-f="w${c.id}${k}">${t}</button>`).join('')}</div>`;
}
function rosterRow(c,active){
  const s=A.s,n=doneCount(s,c), t=c.tasks[n], name=c.main?'赛季主线':c.name;
  const sub=c.s.pick?(t&&P.chosen.includes(c.id)?'第 '+(P.chosen.indexOf(c.id)+1)+' 份，':'')+contractTip(c):c.main?`共 ${c.tasks.length} 环`:routeState(c,P);
  return `<div class="entry" data-active="${active}" data-id="${c.id}">
    <button data-inspect="${c.id}" data-f="inspect${c.id}" aria-pressed="${active}"><b>${chainTag(c)}${name} ${!c.main&&!c.s.pick?`<small class="gold">${c.star}★</small>`:''}</b>
      <span class="${t?'soft':'used'}">${sub}</span></button>
    ${c.s.pick?contractStatus(c):
      `<select data-f="jump${c.id}" data-jump="${c.id}" aria-label="${name}当前环节"><button><selectedcontent></selectedcontent></button>${c.tasks.map((x,i)=>`<option value="${i}" ${i===n?'selected':''}>${i+1}　${x.name}</option>`).join('')}<option value="${c.tasks.length}" ${!t?'selected':''}>已完成</option></select>`}
  </div>`;
}
function detail(c){
  const n=doneCount(A.s,c),t=c.tasks[n], contract=c.s.pick;
  return `<section class="detail chain ${contract?"contract":""} ${c.main?'main':''}">
    <div class="head"><h3><span class="type">${contract?'契约':c.main?'主线':'支线 '+c.code}</span>${contract?c.name:t?.name||c.name}</h3>
      ${contract||c.main?'':`<span class="gold">${c.star}★</span>`}</div>
    ${!c.main&&t?`<div class="intent"><span class="used">${routeState(c,P)}</span>${choice(c)}</div>`:''}
    ${contract?'':`<div class="rings" role="group" aria-label="${c.name}">${c.tasks.map((x,i)=>`<button data-ring="${i}" data-c="${c.id}" data-f="r${c.id}${i}" class="${i<n?'did':''}" aria-pressed="${i===n}" aria-label="第 ${i+1} 环，${x.name}" title="${x.name}">${i+1}</button>`).join('')}<button class="fin" data-ring="${c.tasks.length}" data-c="${c.id}" data-f="r${c.id}x" aria-pressed="${!t}">已完成</button></div>`}
    ${t?`<div class="now">${mapTag(t)}${limit(t)}${needs(t)}</div>
      ${t.o.map(o=>t.once||A.s.locked?.includes(c.id)?stillRow(o):fixRow(o)).join('')}`:'<p class="used">已完成</p>'}
    ${!A.s.locked?.includes(c.id)&&(contract||t?.once)?`<button class="quick" data-c="${c.id}" data-ring="${t?n+1:0}" data-f="complete${c.id}">${t?(contract?'完成契约':'完成本环'):'标记未完成'}</button>`:''}
  </section>`;
}
function collector(st){
  const [count,max]=mainProgress(A.s,st);
  return `<div class="collector"><b>${mainOf(st).name}</b><span class="soft small">完成次数</span><div class="seg">${Array.from({length:max+1},(_,i)=>`<button data-collector="${i}" data-f="count${i}" aria-pressed="${count===i}">${i}</button>`).join('')}</div>
</div>`;
}
function viewProg(){
  const st=STAGE(A.s.stage), visible=st.chains.filter(c=>(!st.pick||!c.main)&&(!hideDone||!cd(A.s,c)));
  const current=visible.find(c=>c.id===focusChain)||visible.find(c=>c.id===A.s.accepted)||visible.find(c=>P.chosen.includes(c.id))||visible[0];
  const hint=st.pick?'需完成 '+st.need+' 份。每次限接一份，可与主支线同步推进。':st.need?'选择当前环节后，前序环节自动标为完成。完成整条支线后计星。':'最终任务需先完成收集者委托和命运契约。';
  if(current)focusChain=current.id;
  return `${overview(st)}
    <div class="stages" style="--count:${STAGES.length}" role="group" aria-label="规划范围">${STAGES.map(x=>`<button style="--map:var(--p7-m1-${SEASON.scenes[x.id-1]||1})" data-stage="${x.id}" data-f="st${x.id}" aria-pressed="${x.id===st.id}"><b>${x.label}</b><span class="small">${x.pick?'收集者委托':x.name}</span></button>`).join('')}</div>
    ${st.pick?collector(st):''}
    <div class="section-title"><h2>${st.pick?'命运契约':'任务线进度'}</h2><p class="soft small">${hint}</p><button data-filter data-f="filter" aria-pressed="${hideDone}">仅看未完成</button></div>
    ${P.short?shortCard(st):''}
    <div class="workspace"><div class="roster">${visible.map(c=>rosterRow(c,c===current)).join('')||'<p class="used">本组任务已全部完成。</p>'}</div>
      ${current?detail(current):''}</div>
    <div class="row-btn utilities"><button data-reset>重置全部进度</button></div>`;
}
function placeDetail(){
  const detail=document.querySelector('.detail'), active=document.querySelector('.entry[data-active=true]');
  if(!detail||!active)return;
  const mobile=matchMedia('(max-width:820px)').matches;
  if(mobile&&active.nextElementSibling!==detail)active.after(detail);
  if(!mobile&&detail.parentElement===active.parentElement)active.parentElement.after(detail);
}
matchMedia('(max-width:820px)').addEventListener('change',placeDetail);

function viewSide(){
  const s=A.s, avail=STAGES.filter(st=>st.need&&(st.pick||st.id>=actionId(s)));
  const st=avail.find(x=>x.id===A.look)||avail.find(x=>x.id===s.stage)||avail[0];
  if(!st)return '<p>暂无可选支线。</p>';
  const p=st.pick?route.contract:route.parts.find(x=>x.st===st), sides=sidesOf(st), have=stars(s,st);
  const planned=sides.filter(c=>p.chosen.includes(c.id));
  const sum=planned.reduce((a,c)=>a+c.star,0), unit=st.pick?'项':'★';
  return `<div class="section-title"><h2>支线意向</h2></div>
    <div class="tabs">${avail.map(x=>`<button data-look="${x.id}" data-f="lk${x.id}" aria-pressed="${x===st}">${x.label}</button>`).join('')}</div>
    <div class="side">
      <section><div class="route"><b>${st.label}</b> 已完成 ${have}${unit}，计划完成 ${sum}${unit}，目标 ${st.need}${unit}
        <div class="forecast"><i style="width:${Math.min(100,have/st.need*100)}%"></i><i style="width:${Math.min(100,sum/st.need*100)}%"></i></div>
        ${p.short?`<p class="warn">还差 ${st.need-p.reach}${unit}，请${st.pick?'核对开放状态和意向':'恢复跳过的任务'}。</p>`:''}
      </div>
      ${st.pick?'<p class="small soft">未开放的契约不参与规划。切换契约保留已有进度。</p>':''}
      <ul class="pick">${sides.map(c=>pickRow(c,p)).join('')}</ul></section>
      <aside><section class="preferences"><h2>自动跳过</h2><p class="small">适用于所有阶段，单项设置优先。</p>
        <div class="checks">${Object.entries(AVOID).map(([k,a])=>`<label><input type="checkbox" data-avoid="${k}" data-f="a${k}" ${s.avoid.includes(k)?'checked':''}>${a.name}</label>`).join('')}</div>
        <button data-auto="${st.id}">重置本组意向</button></section>
        <details data-d="rate" ${openSet.has('rate')?'open':''}><summary>单局规划设置</summary>
        <p class="soft">单局区域上限</p><div class="seg">${[2,3,4,9].map(v=>`<button data-cap="${v}" data-f="cap${v}" aria-pressed="${s.cap===v}">${v===9?'不限':v+' 处'}</button>`).join('')}</div>
        <p class="soft">每局预计完成量</p><div class="rates">${Object.entries(KINDS).filter(([,v])=>v.rate).map(([k,v])=>`<label for="r-${k}">${v.name}${k==='money'?'（万）':''}</label><input type="number" id="r-${k}" min="1" max="999" data-rate="${k}" data-f="rate${k}" value="${rateOf(s,k)}">`).join('')}</div></details></aside>
    </div>`;
}
function pickRow(c,p){
  const state=routeState(c,p), skipped=state==='已跳过', why=skipped&&!A.s.want[c.id]?hits(A.s,c).map(k=>AVOID[k].name).join('、'):'';
  return `<li class="${skipped?'no':''}"><div><h3>${chainTag(c)}${c.name} ${c.s.pick?'':`<span class="gold">${c.star}★</span>`}</h3>
    <p class="soft small"><span class="${p.chosen.includes(c.id)?'used':''}">${state}</span>　${why||(c.s.pick?contractTip(c)+'，':'')+kinds(c)}</p></div>
    ${cd(A.s,c)?'':c.s.pick?`<div class="contract-controls">${contractStatus(c)}${choice(c)}</div>`:choice(c)}</li>`;
}
