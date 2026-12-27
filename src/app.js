// 界面。所有进度在 A 里，改完就存、就重画。
const KEY=`df-s${SEASON.id}-plan-v1`, $=id=>document.getElementById(id);
const fresh=()=>({s:newState(),tick:{},map:null,log:[],msg:null,hist:[],ready:false,tab:'prog',look:null});
let A=fresh(), saveOk=true;
try{
  const x=JSON.parse(localStorage.getItem(KEY));
  if(x&&x.s&&x.s.p){A=Object.assign(fresh(),x);A.s=Object.assign(newState(),x.s);A.look=null}
}catch(e){}
const GKEY=`df-s${SEASON.id}-guide-v1`;
let guided=false;try{guided=localStorage.getItem(GKEY)==='1'}catch(e){}
const LEAD={
  prog:'<b>第 1 步 · 告诉我你做到哪了。</b>对照游戏里的赛季任务界面，在每条任务线选当前所处的环节，前面的环节会自动算作完成。刚开赛季什么都不用改。',
  side:'<b>第 2 步 · 选要做的支线。</b>默认“自动”，系统会挑局数最少的组合来凑够星数。想一定做选“必做”，不想做选“跳过”。不确定就保持默认。',
  plan:'<b>第 3 步 · 照清单进图。</b>下面是你这一局要做的所有目标。打完回来点“撤离成功/失败”，进度会自动结算，并安排下一局。'};
const GUIDE_STEPS=[['记录进度','在“任务进度”里选出每条任务线你当前做到哪一环。新赛季可以直接跳过。'],
  ['选择支线','在“支线意向”里决定要做哪些支线，不确定就保持“自动”。'],
  ['照着进图','在“进图规划”里看本局要去哪张图、做哪些目标。打完一局点撤离结果，系统会安排下一局。']];
function guideCard(){
  return `<div class="wrap"><section class="welcome"><div class="wh"><h2>第一次来？30 秒看懂这个页面</h2></div>
  <p class="wlead">这是《三角洲行动》S${SEASON.id}「${SEASON.name}」赛季任务的<b>规划工具</b>：帮你用最少的局数拿到 <b>3×3 安全箱</b>。它不会读取游戏数据，你只需要照着游戏内的任务手动勾选。</p>
  <ol class="wsteps">${GUIDE_STEPS.map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
  <div class="wact"><button class="go" data-guide="hide">明白了，开始使用</button><button data-open="guide">查看名词解释</button></div></section></div>`;
}
function guideBody(){
  const t=SEASON.id, gl=[
    ['3×3 安全箱','赛季任务的奖励，需要按顺序完成四个行动阶段才能解锁。权限只在当前赛季有效，到期后恢复普通容量。'],
    ['行动阶段','赛季任务分四个阶段，完成上一阶段才开放下一阶段。前三阶段各需完成该阶段“主线”，并凑够一定的“星数”。'],
    ['主线','每个阶段一条，按环节从头做到尾，必须全部完成。'],
    ['支线与星数（★）','每阶段有若干条支线，整条做完才获得对应星数。凑够目标星数即可，不必全做。前三阶段分别要 6★、12★、14★（据任务表整理，请以游戏内为准）。'],
    ['收集者委托','最终任务前要先完成 2 次收集者委托（上交收集品）。本工具记录你完成了几次。'],
    ['命运契约','最终任务前要先完成其中 2 个契约，共有 7 个可选。能否同时接取多份，以游戏内为准。'],
    ['局','从进图到撤离的一次完整战局。有些目标必须“单局完成”，阵亡或撤离失败会清零本局未完成的进度。赛季任务只在机密、绝密行动里计进度，普通行动不计。'],
    ['必做 / 自动 / 跳过','在“支线意向”里使用。“自动”由系统决定，“必做”一定安排，“跳过”不安排。'],
    ['进度码与分享','进度只保存在当前浏览器里。换设备时，用顶部“分享”复制进度码，在新设备上点“导入”粘贴。']];
  return `<ol class="wsteps">${GUIDE_STEPS.map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
  <h3>名词解释</h3><dl class="gloss">${gl.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
  <p class="small soft">任务要求和开放时间以游戏内为准。如果发现和游戏不一致，请以游戏为准，并手动修改本页进度。</p>`;
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(A));saveOk=true}catch(e){saveOk=false}};
const snap=()=>{const {hist,...r}=A;A.hist=hist.concat(JSON.stringify(r)).slice(-30)};
const touch=()=>{A.tick={};A.map=null};

const COLOR=[['紫色','purple'],['金色','gold'],['蓝色','blue']];
const txt=t=>COLOR.reduce((x,[w,c])=>x.replaceAll(w,`<span class="${c}">${w}</span>`),t);
const stLabel=st=>st.pick?st.name:st.label;
const worth=(st,n)=>st.pick?` ${n} 项`:` ${n}★`;
const openSet=new Set();
let P=null, route=null, routeKey='', alternatives=null;
function refreshRoute(){
  const key=JSON.stringify([A.s,A.map]);
  if(key===routeKey)return;
  route=campaign(A.s,A.map);
  if(!route){A.map=null;route=campaign(A.s)}
  routeKey=JSON.stringify([A.s,A.map]);
  alternatives=null;
  const ids=new Set(route.list[0]?.items.flatMap(i=>i.objs));
  for(const id of Object.keys(A.tick))if(!ids.has(id))delete A.tick[id];
}
function draw(){
  closePreview();
  refreshRoute();
  P=A.tab!=='plan'&&STAGE(A.s.stage).pick?route.contract:route;
  const key=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.f:null;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===A.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const msg=(A.msg||[]).concat(saveOk?[]:['无法保存本地进度。关闭页面前，请在“分享”中复制进度码。']);
  $('msg').innerHTML=msg.length?`<div class="note"><div class="wrap"><ul>${msg.map(m=>`<li>${m}</li>`).join('')}</ul>${A.hist.length?'<button data-undo data-f="undo">撤销</button>':''}<button data-ok data-f="ok">关闭</button></div></div>`:'';
  $('welcome').innerHTML=guided?'':guideCard();
  $('view').innerHTML=`<p class="lead">${LEAD[A.tab]}</p>`+{plan:viewPlan,prog:viewProg,side:viewSide}[A.tab]();
  placeDetail();
  $('next').innerHTML=dock();
  if(key){const el=document.querySelector(`[data-f="${CSS.escape(key)}"]`);if(el)el.focus({preventScroll:true})}
}

function dock(){
  if(A.tab==='plan')return settlementBar();
  return `<div class="dock"><div class="wrap"><p>${stLabel(STAGE(A.s.stage))}　${P.short?'可选任务不足':stageDone(A.s,STAGE(A.s.stage))?'已完成':`预计还需 ${P.list.length} 局`}</p>
    <button data-undo ${A.hist.length?'':'disabled'}>撤销</button>
    ${A.tab==='prog'?'<button data-tab="side">调整意向</button>':''}
    <button class="go" data-go="plan">查看规划</button></div></div>`;
}

// ---------- 进图规划 ----------
function shortCard(st,p=P){
  if(!p.short||stageDone(A.s,st))return '';
  return `<div class="alert"><p>${stLabel(st)}还差${worth(st,st.need-p.reach)}。请核对${st.pick?'契约状态和规划设置':'支线意向'}。</p>${addBack(st)}</div>`;
}
function addBack(st){
  const no=sidesOf(st).filter(c=>!cd(A.s,c)&&wantOf(A.s,c)==='no');
  const locked=no.filter(c=>A.s.locked?.includes(c.id));
  return (locked.length?`<button data-statuspage="locked">查看未开放契约</button>`:'')+no.filter(c=>!locked.includes(c)).map(c=>`<button data-want="ok" data-c="${c.id}">恢复 ${chainTag(c)}${c.name}${st.pick?'':worth(st,c.star)}</button>`).join('');
}
const big=o=>o.n>10||o.k==='money'||o.k==='heal';
function stepper(kind,o,shown,base,max){
  const lab=plain(o);
  if(big(o))return `<div class="step"><input type="number" inputmode="numeric" min="0" max="${max}" value="${shown-base}" data-${kind}num="${o.id}" data-f="${kind}n${o.id}" aria-label="${lab}"><span class="of num">${base?`已有 ${base}，`:''}共 ${o.n} ${o.unit||''}</span></div>`;
  return `<div class="step"><button data-${kind}step="${o.id}" data-d="-1" data-f="${kind}-${o.id}" aria-label="减一，${lab}" ${shown>base?'':'disabled'}>−</button><output class="num">${shown}/${o.n}</output><button data-${kind}step="${o.id}" data-d="1" data-f="${kind}+${o.id}" aria-label="加一，${lab}" ${shown<o.n?'':'disabled'}>+</button></div>`;
}
// 目标内容：标题、任务物品、物资格、条件标签
// 整个任务都在同一张图时，地图只在任务标题旁标一次
const oneMap=t=>t.o.every(o=>o.m&&o.m.join()===t.o[0].m.join())?t.o[0].m:null;
const mapTag=t=>{const m=oneMap(t);return m?`<span class="tags">${m.map(x=>`<span class="tag">${x}</span>`).join('')}</span>`:''};
const limit=t=>t.once?'<span class="once">单局完成</span>':t.fr?'<span class="once">撤离失败重置</span>':'';
const needs=t=>[['干员',t.op],['装备',t.gear]].filter(x=>x[1]).map(([k,v])=>`<span class="tags"><span class="pre">${k}</span><span class="tag">${v}</span></span>`).join('');
const QCLASS={紫色:'purple',金色:'gold',蓝色:'blue'};
const slots=o=>o.slots?`<span class="slots ${QCLASS[o.q]||''}">${o.slots.map(([i,n])=>{
  const attrs=o.q&&taskItems(n,o.q).length?` role="button" tabindex="0" data-category="${n}" data-quality="${o.q}" aria-label="查看${o.q}及以上${n}" aria-controls="preview" aria-expanded="false"`:'';
  return `<span class="slot"${attrs}>${icon(i)}<span>${n}</span></span>`;
}).join('')}</span>`:'';
function goalBody(o,ctx){
  const tags=o.tags.concat(ctx!=='run'&&o.m&&!oneMap(o.task)?[['地图',o.m]]:[]);
  if(o.task.c.s.pick&&ctx!=='run'&&!o.item&&!o.slots){
    const info=tags.map(([k,v])=>v.join(' / '));
    if(o.min)info.push('收益 ≥ '+o.min+' 万哈夫币');
    return `<span class="goal-main"><b class="goal-h">${txt(o.h)}${ctx==='still'&&(o.n>1||o.unit)?' ×'+o.n+(o.unit||''):''}</b>
      ${info.length?`<span class="soft small">${info.join('，')}</span>`:''}</span>`;
  }
  const line=tags.map(([k,v])=>`<span class="tags">${k?`<span class="pre">${k}</span>`:''}${v.map(x=>`<span class="tag">${x}</span>`).join('')}</span>`).join('');
  return `<span class="goal-main"><span class="goal-h">${txt(o.h)}${ctx==='still'&&(o.n>1||o.unit)?` ×${o.n}`:''}${ctx==='still'&&o.unit?o.unit:''}</span>
    ${o.item?`<span class="item">${o.q?`<span class="${QCLASS[o.q]}">${o.q}及以上</span> `:''}${o.item}</span>`:''}
    ${o.min?`<span class="tags"><span class="pre">单局收益</span><span class="tag money num">${o.min} 万哈夫币及以上</span></span>`:''}${slots(o)}${line}</span>`;
}
const tile=o=>`<span class="tile ${QCLASS[o.slots&&o.q]||''}">${icon(o.v)}<span>${o.v}</span></span>`;
const plain=o=>`${o.v}，${o.h}${o.item?'，'+o.item:''}${o.min?`，单局收益 ${o.min} 万及以上`:''}`;
function goalRow(o,{done,val,ctx,ctl}){
  const target=ctx==='run'?plannedAmount(o):0;
  const full=done||val>=o.n||(target&&marked(o));
  const hint=target&&target<o.n-(A.s.p[o.id]||0)?`<span class="used">本局目标 +${target}${o.unit||''}</span>`:'';
  const inner=tile(o)+`<span class="goal-copy">${goalBody(o,ctx)}${hint}</span>`+ctl;
  return ctl.includes('type="checkbox"')?`<label class="goal ${full?'on':''}">${inner}</label>`:`<div class="goal ${full?'on':''}">${inner}</div>`;
}
function tickRow(o){
  const had=A.s.p[o.id]||0, v=A.tick[o.id]||0, done=od(A.s,o);
  return goalRow(o,{done,val:had+v,ctx:'run',ctl:done?'<span class="goal-ok">已完成</span>':o.n>1?stepper('tick',o,had+v,had,o.n-had):`<input type="checkbox" data-tick="${o.id}" data-f="t${o.id}" aria-label="${plain(o)}" ${v?'checked':''}>`});
}
function fixRow(o){
  const v=A.s.p[o.id]||0;
  return goalRow(o,{val:v,ctx:'prog',ctl:o.n>1?stepper('fix',o,v,0,o.n):`<input type="checkbox" data-fix="${o.id}" data-f="f${o.id}" aria-label="${plain(o)}" ${v?'checked':''}>`});
}
const stillRow=o=>goalRow(o,{val:0,ctx:'still',ctl:''});

const CELLS=STAGES.flatMap(st=>st.need?[[st,true],[st,false]]:[[st,true]]);
function boxCard(){
  const s=A.s, cells=CELLS.map(([st,m])=>{
    const id=st.id, full=!st.pick&&id<actionId(s);
    const [value,max]=m?mainProgress(s,st):[stars(s,st),st.need];
    const v=full?max:Math.min(max,value);
    const name=st.pick?(m?mainOf(st).name:st.label):st.label.replace(/^第/,'')+(m?'主线':'★');
    return `<div class="cell ${v>=max?'full':''} ${(st.pick||id===actionId(s))?'here':''}"><i style="height:${v/max*100}%"></i><span>${name}</span><b class="num">${v}/${max}</b></div>`}).join('');
  const now=P.list.length, all=P.total, days=Math.ceil((new Date(s.due+'T23:59:59')-Date.now())/864e5);
  const per=days>0?Math.ceil(all/days*10)/10:0;
  return `<div class="box">${cells}</div><div class="sum"><p>${stLabel(P.st)}剩余 <b class="num">${now}</b> 局，赛季${P.incomplete?'可规划':'剩余'} <b class="num">${all}</b> 局</p>
  <div class="due"><label for="due">目标完成日期</label><input type="date" id="due" data-due data-f="due" value="${s.due}"></div>
  <p>${all?(days>0?`剩余 ${days} 天，日均 ${per} 局`:'目标日期已过，请调整日期'):'暂无待规划对局'}</p>
  <p class="soft small">预计局数按每局达标计算。S${SEASON.id} 预计于 ${SEASON.due} 结束，以游戏内倒计时为准。</p></div>`;
}
function logCard(){
  if(!A.log.length)return '';
  return `<section><div class="head"><h2>行动记录</h2><button data-undo data-f="undo2" ${A.hist.length?'':'disabled'}>撤销上一步</button></div><ul class="log">${A.log.slice().reverse().slice(0,20).map(x=>`<li>${x}</li>`).join('')}</ul></section>`;
}

// ---------- 操作 ----------
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
function setFix(id,v){
  const o=OBJ[id], c=o.task.c; snap();
  v=Math.max(0,Math.min(o.n,Math.round(v)||0)); if(v)A.s.p[id]=v;else delete A.s.p[id];
  if(!td(A.s,o.task))c.tasks.slice(o.task.i+1).forEach(t=>clean(A.s,t));
  if(cd(A.s,c))setContract(A.s,c,'open');
  if(A.tab!=='plan')touch();
  A.msg=null;
}
const setTick=(id,v)=>{const m=OBJ[id].n-(A.s.p[id]||0);A.tick[id]=Math.max(0,Math.min(m,Math.round(v)||0))};
function finish(out){
  const g=P.list[0], r=settle(A.s,g,A.tick,out);
  if(!Object.values(A.tick).some(Boolean)&&out&&!confirm('本局未记录进度，仍要结算吗？'))return;
  snap(); A.s=r.s; touch();hideMarked=false;
  refreshRoute();
  const st=route.st, fin=finishedStage(route), q=route.blocked?[]:route.list, left=q.length;
  A.msg=r.notes.map(x=>x+'。').concat(fin?`${stLabel(st)}已完成。`:left?`下一局${q[0].m===ANY?'地图不限':'前往'+q[0].m}，本阶段预计还需 ${left} 局。`:route.blocked?'请先完成收集者委托和命运契约。':'请检查局外任务与支线意向。');
  A.log.push(`第 ${A.log.length+1} 局，${g.m}，${out?'撤离成功':'撤离失败'}。${r.got.length?'已完成'+r.got.map(id=>TASK[id].name).join('、')+'。':'本局无新增完成项。'}`);
  scrollTo({top:0,behavior:calm()});
}
function undo(){const h=A.hist.slice(), x=h.pop(); if(x){const tab=A.tab, ready=A.ready;A=Object.assign(fresh(),JSON.parse(x),{hist:h,tab,ready,msg:null})}}
function goTab(t){if(t!==A.tab)A.msg=null;A.tab=t;if(t==='plan')A.ready=true;scrollTo({top:0})}

document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b)return; const d=b.dataset, has=k=>k in d;
  if(d.open==='atlas')return openAtlas();
  if(d.open==='guide'){$('guidebody').innerHTML=guideBody();return $('dlg-guide').showModal()}
  if(has('guide')){guided=true;try{localStorage.setItem(GKEY,'1')}catch(e){}return draw()}
  if(has('open'))return d.open==='import'?openImport(''):openShare();
  if(has('close'))return b.closest('dialog').close();
  if(has('copy'))return copy(b);
  if(b.id==='impok')return doImport();
  if(has('filter'))hideDone=!hideDone;
  else if(has('inspect')){focusChain=d.inspect}
  else if(has('statuspage')){selectTrack(A.s,contracts.id);focusChain=d.statuspage==='locked'?A.s.locked[0]:A.s.accepted||route.contract.chosen[0];hideDone=false;goTab('prog')}
  else if(has('accept')){snap();setContract(A.s,CHAIN[d.accept],'accepted');A.msg=null}
  else if(has('collector')){if(mainProgress(A.s,contracts)[0]===+d.collector)return;setFix(mainOf(contracts).tasks[0].o[0].id,+d.collector)}
  else if(has('auto')){snap();sidesOf(STAGE(+d.auto)).forEach(c=>delete A.s.want[c.id]);touch()}
  else if(has('tab'))goTab(d.tab);
  else if(has('go'))goTab(d.go);
  else if(has('undo'))undo();
  else if(has('ok'))A.msg=null;
  else if(has('stage')){if(+d.stage===A.s.stage)return;snap();const old=actionId(A.s);selectTrack(A.s,+d.stage);focusChain=null;hideDone=false;A.look=null;if(old!==actionId(A.s))touch();A.msg=null;if(A.tab==='plan')scrollTo({top:0})}
  else if(has('ring')){focusChain=d.c;snap();setRing(A.s,CHAIN[d.c],+d.ring);touch();A.msg=null}
  else if(has('want')){snap();const c=CHAIN[d.c];delete A.s.want[c.id];if(d.want!=='auto'&&wantOf(A.s,c)!==d.want)A.s.want[c.id]=d.want;touch()}
  else if(has('cap')){snap();A.s.cap=+d.cap;touch()}
  else if(has('look'))A.look=+d.look;
  else if(has('hidegoals'))hideMarked=!hideMarked;
  else if(has('fill'))fillRun(d.fill);
  else if(has('clear'))A.tick={};
  else if(has('end'))finish(d.end==='1');
  else if(has('tickstep'))setTick(d.tickstep,(A.tick[d.tickstep]||0)+ +d.d);
  else if(has('fixstep'))setFix(d.fixstep,(A.s.p[d.fixstep]||0)+ +d.d);
  else if(has('reset')){if(!confirm('重置全部进度、规划设置和行动记录？此操作可撤销。'))return;snap();const h=A.hist;A=fresh();A.hist=h;focusChain=null;hideDone=false}
  else return;
  save(); draw();
  if(has('inspect')&&matchMedia('(max-width:820px)').matches){
    document.querySelector('.entry[data-active=true]')?.scrollIntoView({block:'start'});
  }
});
// 输入累计量时保留输入框和焦点，避免点击结算触发失焦重绘，吞掉第一次点击。
document.addEventListener('input',e=>{
  const el=e.target, id=el.dataset.ticknum;
  if(!id)return;
  setTick(id,+el.value);
  el.closest('.goal').classList.toggle('on',marked(OBJ[id]));
  const btn=el.closest('.mission').querySelector('button[data-fill]');
  btn.textContent=runGoals().filter(o=>o.task.id===btn.dataset.fill).every(marked)?'清空本项':'按计划填入';
  $('next').innerHTML=settlementBar();save();
});
document.addEventListener('change',e=>{
  const t=e.target, d=t.dataset, has=k=>k in d;
  if(has('contract')){
    snap();
    setContract(A.s,CHAIN[d.contract],t.value);
    focusChain=d.contract;
    A.msg=null;
    touch();
  }
  else if(has('switchmap')){if(!changeMap(t.value)){t.value=route.list[0].m;return}}
  else if(has('jump')){snap();focusChain=d.jump;setRing(A.s,CHAIN[d.jump],+t.value);touch();A.msg=null}
  else if(has('tick'))setTick(d.tick,t.checked?1:0);
  else if(has('fix'))setFix(d.fix,t.checked?1:0);
  else if(has('ticknum')){setTick(d.ticknum,+t.value);t.value=A.tick[d.ticknum];save();return}
  else if(has('fixnum'))setFix(d.fixnum,+t.value);
  else if(has('avoid')){snap();A.s.avoid=t.checked?A.s.avoid.concat(d.avoid):A.s.avoid.filter(x=>x!==d.avoid);touch()}
  else if(has('rate')){const v=Math.round(+t.value);if(v>=1&&v<=999)A.s.rate[d.rate]=v;else delete A.s.rate[d.rate];touch()}
  else if(has('due')){if(!t.value)return;A.s.due=t.value}
  else if(t.name==='mode')return preview();
  else return;
  save(); draw();
});
document.addEventListener('toggle',e=>{const k=e.target.dataset&&e.target.dataset.d;if(k)e.target.open?openSet.add(k):openSet.delete(k)},true);

$('imp').addEventListener('input',preview);

// ---------- 导入和分享 ----------
let pending=null;
function openImport(text){$('imp').value=text;preview();$('dlg-import').showModal()}
function preview(){
  const text=$('imp').value, mode=document.querySelector('input[name=mode]:checked').value; pending=null;
  let html='';
  if(text.trim()){
    const s=decode(text);
    if(s){pending={s};html=`<p>进度码对应${stLabel(STAGE(actionId(s)))}。导入将替换任务进度和规划设置，并清空行动记录。操作可撤销。</p>`}
    else if(/S\d+-[A-Za-z0-9_-]{16,}/.test(text))html=`<p class="warn">进度码无效，请确认赛季为 S${SEASON.id}。</p>`;
    else{
      const r=recognize(text,mode);
      if(r){
        pending={r}; const st=STAGE(r.stage);
        const ids=Object.keys(r.rings).filter(id=>CHAIN[id].s.id===r.stage||CHAIN[id].s.pick);
        html=`<p>将更新以下任务线，其余进度保留。</p><ul>${ids.map(id=>{const c=CHAIN[id], i=r.rings[id];return `<li><span>${chainTag(c)}${c.name}</span><span>${i>=c.tasks.length?'全部完成':'当前环节为'+c.tasks[i].name}</span></li>`}).join('')}</ul>`;
      }else html='<p class="warn">未识别到有效内容。请检查进度码，或每行输入一个任务名称。</p>';
    }
  }
  $('impres').innerHTML=html; $('impok').disabled=!pending;
}
function doImport(){
  if(!pending)return; snap();
  if(pending.s){A.s=pending.s;A.ready=true;A.tab='plan';A.log=[];A.msg=['进度已导入。']}
  else{selectTrack(A.s,pending.r.stage);Object.entries(pending.r.rings).forEach(([id,i])=>{if(CHAIN[id].s.id===A.s.stage||CHAIN[id].s.pick)setRing(A.s,CHAIN[id],i)});A.tab='prog';A.msg=['已导入任务，请核对当前环节。']}
  focusChain=null;hideDone=false;touch(); A.look=null; $('dlg-import').close(); scrollTo({top:0}); save(); draw();
}
function openShare(){
  const code=encode(A.s), web=/^https?:$/.test(location.protocol), url=location.origin+location.pathname+'#'+code;
  $('sharebody').innerHTML=(web?`<p>分享链接</p><div class="code" id="c-url">${url}</div><button class="go" data-copy="c-url">复制链接</button>`:'')+
    `<p style="margin-top:16px">进度码</p><div class="code" id="c-code">${code}</div><button data-copy="c-code">复制进度码</button>`;
  $('dlg-share').showModal();
}
async function copy(b){
  const el=$(b.dataset.copy), old=b.dataset.old||(b.dataset.old=b.textContent);
  try{await navigator.clipboard.writeText(el.textContent);b.textContent='已复制'}
  catch(e){const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent=document.execCommand('copy')?'已复制':'复制失败，请手动复制'}
  setTimeout(()=>b.textContent=old,1800);
}
function fromLink(){
  const h=location.hash.slice(1); if(!h)return;
  const s=decode(h); history.replaceState(null,'',location.pathname+location.search); if(!s)return;
  if(!A.ready&&!Object.keys(A.s.p).length){A.s=s;A.ready=true;A.tab='plan';A.msg=['已载入分享进度，后续更改保存在本机。'];save();draw()}
  else openImport(h);
}
addEventListener('hashchange',fromLink);
draw(); fromLink();
