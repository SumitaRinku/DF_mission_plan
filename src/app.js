// 界面。所有进度在 A 里，改完就存、就重画。
const KEY=`df-s${SEASON.id}-plan-v1`, $=id=>document.getElementById(id);
const fresh=()=>({s:newState(),tick:{},map:null,log:[],msg:null,hist:[],ready:false,tab:'prog',look:null});
let A=fresh(), saveOk=true;
try{
  const x=JSON.parse(localStorage.getItem(KEY));
  if(x&&x.s&&x.s.p){A=Object.assign(fresh(),x);A.s=Object.assign(newState(),x.s);A.look=null}
}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(A));saveOk=true}catch(e){saveOk=false}};
const snap=()=>{const {hist,...r}=A;A.hist=hist.concat(JSON.stringify(r)).slice(-30)};
const touch=()=>{A.tick={};A.map=null};

const COLOR=[['紫色','purple'],['金色','gold'],['蓝色','blue']];
const txt=t=>COLOR.reduce((x,[w,c])=>x.replaceAll(w,`<span class="${c}">${w}</span>`),t);
const stLabel=st=>st.pick?st.name:st.label;
const worth=(st,n)=>st.pick?` ${n} 项`:` ${n}★`;
const openSet=new Set();
let P=null, memo={k:'',v:null};

// 后面几个阶段还要多少局
function rest(){
  const s=A.s, k=JSON.stringify(s);
  const remaining=STAGES.filter(st=>st.id!==s.stage&&(st.pick||st.id>=actionId(s)));
  if(memo.k!==k)memo={k,v:remaining.reduce((n,st)=>n+(stageDone(s,st)?0:plan(s,st.id).list?.length||0),0)};
  return memo.v;
}

function draw(){
  closePreview();
  if(A.tab==='plan'&&needsContracts(A.s)){
    selectTrack(A.s,contracts.id);touch();A.look=null;
    A.msg=[...(A.msg||[]).filter(m=>!m.includes('下一局：')),'最终任务前，先完成收集者委托和命运契约。完成后可返回主线。'];save();
  }
  P=plan(A.s,A.s.stage,A.map);
  if(!P.list||(A.map&&(!P.list[0]||P.list[0].m!==A.map))){A.map=null;P=plan(A.s,A.s.stage)}
  const key=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.f:null;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===A.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const msg=(A.msg||[]).concat(saveOk?[]:['当前浏览器无法保存数据，关闭页面后进度将丢失。请通过“分享”备份进度码。']);
  $('msg').innerHTML=msg.length?`<div class="note"><div class="wrap"><ul>${msg.map(m=>`<li>${m}</li>`).join('')}</ul>${A.hist.length?'<button data-undo data-f="undo">撤销</button>':''}<button data-ok data-f="ok">关闭</button></div></div>`:'';
  $('view').innerHTML={plan:viewPlan,prog:viewProg,side:viewSide}[A.tab]();
  placeDetail();
  $('next').innerHTML=dock();
  if(key){const el=document.querySelector(`[data-f="${CSS.escape(key)}"]`);if(el)el.focus({preventScroll:true})}
}

function dock(){
  if(A.tab==='plan')return '';
  return `<div class="dock"><div class="wrap"><p>${stLabel(STAGE(A.s.stage))} · ${P.short?'可选任务不足，请调整意向':stageDone(A.s,STAGE(A.s.stage))?'已完成':`预计还需 ${P.list.length} 局`}</p>
    <button data-undo ${A.hist.length?'':'disabled'}>撤销</button>
    ${A.tab==='prog'?'<button data-tab="side">调整意向</button>':''}
    <button class="go" data-go="plan">查看规划</button></div></div>`;
}

// ---------- 进图规划 ----------
function viewPlan(){
  const st=STAGE(A.s.stage), g=P.list[0];
  const track=st.pick?`<div class="head"><h2>${st.label}</h2><button data-stage="${actionId(A.s)}">返回${STAGE(actionId(A.s)).label}</button></div>`:'';
  return `<div class="plan"><div class="stack">${!stageDone(A.s,st)&&!needsContracts({...A.s,stage:actionId(A.s)})?track:''}${offCard()}${shortCard(st)}${stageDone(A.s,st)?doneCard(st):g?runCard(g):offOnly()}${logCard()}</div>
  <aside class="stack"><section>${boxCard()}</section><section><h2>后续行动</h2>${queue()}</section></aside></div>`;
}
function shortCard(st){
  if(!P.short||stageDone(A.s,st))return '';
  return `<div class="alert"><p>${stLabel(st)}需要${worth(st,st.need)}，当前可选支线合计${worth(st,P.reach)}，无法达成解锁条件。</p>${addBack(st)}</div>`;
}
function addBack(st){
  const no=sidesOf(st).filter(c=>!cd(A.s,c)&&wantOf(A.s,c)==='no');
  return no.map(c=>`<button data-want="ok" data-c="${c.id}">恢复${c.name}，${worth(st,c.star).trim()}</button>`).join('');
}
function offCard(){
  if(!P.now.length||stageDone(A.s,STAGE(A.s.stage)))return '';
  return `<section class="off"><h2>局外任务</h2>${P.now.map(id=>{const t=TASK[id];return `<div class="task"><h3>${t.name}</h3>${t.o.map(o=>fixRow(o)).join('')}</div>`}).join('')}</section>`;
}
const offOnly=()=>`<section class="finish"><h2>当前无需进图</h2><p>完成上方局外任务后，将继续生成规划。</p></section>`;
function doneCard(st){
  const last=actions.at(-1);
  const nx=st.pick?STAGE(actionId(A.s)):actions[st.id];
  const done=actionId(A.s)===last.id&&stageDone(A.s,last)&&stageDone(A.s,contracts);
  const target=nx||contracts;
  return `<section class="finish"><h2>${done?'全部任务已完成':stLabel(st)+'已完成'}</h2>${done?'<p>请前往游戏内确认 3×3 安全箱奖励。</p>':`<button class="go" data-stage="${target.id}">${st.pick?'返回':'进入'}${stLabel(target)}</button>`}</section>`;
}

function prep(g){
  const buy={}, L=[];
  g.items.forEach(({id})=>{
    const t=TASK[id];
    t.o.filter(o=>!od(A.s,o)&&(!o.m||o.m.includes(g.m))).forEach(o=>{if(o.buy)buy[o.buy]=(buy[o.buy]||0)+1;if(o.bring)L.push(['携带',o.bring])});
    if(t.op)L.push(['干员',t.op]); if(t.gear)L.push(['装备',t.gear]);
  });
  const b=Object.entries(buy).map(([k,v])=>`${k} ×${v}`).join('、');
  if(b)L.unshift(['购买',`${b}，研发部门军需处`]);
  if(g.items.some(({id})=>TASK[id].fr))L.push(['注意','撤离失败将重置任务进度']);
  else if(g.items.some(({id})=>TASK[id].o.some(o=>o.ex&&!od(A.s,o)&&(!o.m||o.m.includes(g.m)))))L.push(['注意','部分目标需成功撤离后计入']);
  return L;
}
const onMap=(t,m)=>t.o.filter(o=>!o.m||o.m.includes(m));
function toolLink(m){
  if(!MAPTOOL[m])return '';
  return `<a class="maptool" href="${mapUrl(m)}" target="_blank" rel="noopener noreferrer"><b>查看${m}地图</b><span>官方地图工具，含容器点位与撤离点${MAPTOOL[m][1]==='常规'?'。默认显示常规难度，请自行切换':''}</span></a>`;
}
function runCard(g){
  const L=prep(g), alts=g.m===ANY?[]:altMaps(A.s,A.s.stage,P.chosen);
  return `<section class="run"><div class="band" style="--map:var(--${mapArt[g.m]?'p7-m1-'+mapArt[g.m]:'p3_img1'})"><h2>下一局</h2><p class="big">${g.m}</p><p class="diff">${MAPINFO[g.m].map(x=>`<span>${x}</span>`).join('')}</p></div>
  <div class="body">${toolLink(g.m)}${L.length?`<ul class="prep">${L.map(([a,b])=>`<li><b>${a}</b> ${txt(b)}</li>`).join('')}</ul>`:''}
  ${g.items.map(({id})=>{const t=TASK[id];return `<div class="task"><header><h3>${t.name}</h3>${limit(t)}</header>${onMap(t,g.m).map(tickRow).join('')}</div>`}).join('')}
  <div class="end"><button data-all data-f="all">全选</button><button class="go" data-end="1" data-f="end1">撤离成功</button><button data-end="0" data-f="end0">撤离失败</button></div>
  <p class="soft small" style="margin-top:10px">勾选本局已计入进度的目标，并提交撤离结果，后续规划将自动更新。</p>
  ${alts.length>1?`<div class="alt"><span>更换地图</span>${alts.map(x=>`<button data-map="${x.m}" data-f="map${x.m}" aria-pressed="${x.m===g.m}">${x.m}，共 ${x.n} 局</button>`).join('')}</div>`:''}
  </div></section>`;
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
const limit=t=>t.once?'<span class="once">需单局完成</span>':t.fr?'<span class="once">撤离失败则重置</span>':'';
const needs=t=>[['干员',t.op],['装备',t.gear]].filter(x=>x[1]).map(([k,v])=>`<span class="tags"><span class="pre">${k}</span><span class="tag">${v}</span></span>`).join('');
const QCLASS={紫色:'purple',金色:'gold',蓝色:'blue'};
const slots=o=>o.slots?`<span class="slots ${QCLASS[o.q]||''}">${o.slots.map(([i,n])=>{
  const attrs=o.q&&ITEMS[n]?` role="button" tabindex="0" data-category="${n}" data-quality="${o.q}" aria-label="查看${o.q}及以上${n}示例" aria-controls="preview" aria-expanded="false"`:'';
  return `<span class="slot"${attrs}>${icon(i)}<span>${n}</span></span>`;
}).join('')}</span>`:'';
function goalBody(o,ctx){
  const tags=o.tags.concat(ctx!=='run'&&o.m&&!oneMap(o.task)?[['地图',o.m]]:[]);
  if(o.task.c.s.pick&&ctx!=='run'&&!o.item&&!o.slots){
    const info=tags.map(([k,v])=>v.join(' / '));
    if(o.min)info.push('收益 ≥ '+o.min+' 万哈夫币');
    return `<span class="goal-main"><b class="goal-h">${txt(o.h)}${ctx==='still'&&o.n>1?' ×'+o.n:''}</b>
      ${info.length?`<span class="soft small">${info.join(' · ')}</span>`:''}</span>`;
  }
  const line=tags.map(([k,v])=>`<span class="tags">${k?`<span class="pre">${k}</span>`:''}${v.map(x=>`<span class="tag">${x}</span>`).join('')}</span>`).join('');
  return `<span class="goal-main"><span class="goal-h">${txt(o.h)}${ctx==='still'&&o.n>1?` ×${o.n}`:''}${ctx==='still'&&o.unit?o.unit:''}</span>
    ${o.item?`<span class="item">${o.q?`<span class="${QCLASS[o.q]}">${o.q}及以上</span> `:''}${o.item}</span>`:''}
    ${o.min?`<span class="tags"><span class="pre">单局收益</span><span class="tag money num">${o.min} 万哈夫币及以上</span></span>`:''}${slots(o)}${line}</span>`;
}
const tile=o=>`<span class="tile ${QCLASS[o.slots&&o.q]||''}">${icon(o.v)}<span>${o.v}</span></span>`;
const plain=o=>`${o.v}，${o.h}${o.item?'，'+o.item:''}${o.min?`，单局收益 ${o.min} 万及以上`:''}`;
function goalRow(o,{done,val,ctx,ctl}){
  const full=done||val>=o.n, inner=tile(o)+goalBody(o,ctx)+ctl;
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
    return `<div class="cell ${v>=max?'full':''} ${id===s.stage?'here':''}"><i style="height:${v/max*100}%"></i><span>${name}</span><b class="num">${v}/${max}</b></div>`}).join('');
  const now=stageDone(s,STAGE(s.stage))?0:P.list.length, all=now+rest(), days=Math.ceil((new Date(s.due+'T23:59:59')-Date.now())/864e5);
  const per=days>0?Math.ceil(all/days*10)/10:0;
  return `<div class="box">${cells}</div><div class="sum"><p>${stLabel(STAGE(s.stage))}剩余 <b class="num">${now}</b> 局，赛季剩余 <b class="num">${all}</b> 局</p>
  <div class="due"><label for="due">目标完成日期</label><input type="date" id="due" data-due data-f="due" value="${s.due}"></div>
  <p>${all?(days>0?`剩余 ${days} 天，日均 ${per} 局`:'目标日期已过，请重新设置'):'无剩余行动'}</p>
  <p class="soft small">局数按每局目标全部完成估算。S${SEASON.id} 赛季预计于 ${SEASON.due}前后结束，以游戏内倒计时为准。</p></div>`;
}
function queue(){
  const q=stageDone(A.s,STAGE(A.s.stage))?[]:P.list.slice(1);
  if(!q.length)return '<p class="soft" style="margin-top:12px">本阶段无后续行动。</p>';
  return `<ol class="queue">${q.map((g,i)=>{
    const b=prep(g).filter(x=>x[0]==='购买'||x[0]==='干员').map(x=>x[1].replace('，研发部门军需处','')), pre=g.pre.map(id=>TASK[id].name);
    const gate=SEASON.beforeFinal&&!stageDone(A.s,contracts)&&g.items.some(x=>TASK[x.id]===mainOf(actions.at(-1)).tasks.at(-1));
    if(gate)pre.unshift('完成委托与契约');
    return `<li><span class="soft num">${i+2}</span>${MAPTOOL[g.m]?`<a href="${mapUrl(g.m)}" target="_blank" rel="noopener noreferrer" title="在官方地图工具中查看${g.m}">${g.m}</a>`:`<b>${g.m}</b>`}<div><p>${g.items.map(x=>TASK[x.id].name).join('、')}</p>${pre.length?`<p class="soft small">进图前完成：${pre.join('、')}</p>`:''}${b.length?`<p class="soft small">准备：${b.join('；')}</p>`:''}</div></li>`}).join('')}</ol>`;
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
  touch(); A.msg=null;
}
const setTick=(id,v)=>{const m=OBJ[id].n-(A.s.p[id]||0);A.tick[id]=Math.max(0,Math.min(m,Math.round(v)||0))};
function finish(out){
  const g=P.list[0], before=P.list.length, r=settle(A.s,g,A.tick,out);
  if(!Object.values(A.tick).some(Boolean)&&out&&!confirm('未勾选任何目标，本局不会计入进度。是否继续？'))return;
  snap(); A.s=r.s; touch();
  const st=STAGE(A.s.stage), fin=stageDone(A.s,st), q=fin?[]:plan(A.s,A.s.stage).list, left=q.length;
  A.msg=r.notes.map(x=>x+'。').concat(fin?`${stLabel(st)}已完成。`:left?`${left<before?'':'规划已更新，'}本阶段剩余 ${left} 局，下一局：${q[0].m}。`:'本阶段无需再进图，请完成剩余局外任务。');
  A.log.push(`第 ${A.log.length+1} 局，${g.m}，${out?'撤离成功':'撤离失败'}。${r.got.length?'完成：'+r.got.map(id=>TASK[id].name).join('、')+'。':'无任务完成。'}`);
  scrollTo({top:0,behavior:calm()});
}
function undo(){const h=A.hist.slice(), x=h.pop(); if(x){const tab=A.tab, ready=A.ready;A=Object.assign(fresh(),JSON.parse(x),{hist:h,tab,ready,msg:null})}}
function goTab(t){if(t!==A.tab)A.msg=null;A.tab=t;if(t==='plan')A.ready=true;scrollTo({top:0})}

document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b)return; const d=b.dataset, has=k=>k in d;
  if(has('open'))return d.open==='import'?openImport(''):openShare();
  if(has('close'))return b.closest('dialog').close();
  if(has('copy'))return copy(b);
  if(b.id==='impok')return doImport();
  if(has('filter'))hideDone=!hideDone;
  else if(has('inspect')){focusChain=d.inspect}
  else if(has('collector')){if(mainProgress(A.s,contracts)[0]===+d.collector)return;setFix(mainOf(contracts).tasks[0].o[0].id,+d.collector)}
  else if(has('auto')){snap();sidesOf(STAGE(+d.auto)).forEach(c=>delete A.s.want[c.id]);touch()}
  else if(has('tab'))goTab(d.tab);
  else if(has('go'))goTab(d.go);
  else if(has('undo'))undo();
  else if(has('ok'))A.msg=null;
  else if(has('stage')){if(+d.stage===A.s.stage)return;snap();selectTrack(A.s,+d.stage);focusChain=null;hideDone=false;A.look=null;touch();A.msg=null;if(A.tab==='plan')scrollTo({top:0})}
  else if(has('ring')){focusChain=d.c;snap();setRing(A.s,CHAIN[d.c],+d.ring);touch();A.msg=null}
  else if(has('want')){snap();const c=CHAIN[d.c];delete A.s.want[c.id];if(d.want!=='auto'&&wantOf(A.s,c)!==d.want)A.s.want[c.id]=d.want;touch()}
  else if(has('cap')){snap();A.s.cap=+d.cap;touch()}
  else if(has('look'))A.look=+d.look;
  else if(has('map')){A.map=d.map;A.tick={}}
  else if(has('all'))P.list[0].items.forEach(({id})=>onMap(TASK[id],P.list[0].m).forEach(o=>{if(!od(A.s,o))setTick(o.id,o.n)}));
  else if(has('end'))finish(d.end==='1');
  else if(has('tickstep'))setTick(d.tickstep,(A.tick[d.tickstep]||0)+ +d.d);
  else if(has('fixstep'))setFix(d.fixstep,(A.s.p[d.fixstep]||0)+ +d.d);
  else if(has('reset')){if(!confirm('将重置全部进度与支线设置，重置后可撤销。是否继续？'))return;snap();const h=A.hist;A=fresh();A.hist=h;focusChain=null;hideDone=false}
  else return;
  save(); draw();
  if(has('inspect')&&matchMedia('(max-width:820px)').matches){
    document.querySelector('.entry[data-active=true]')?.scrollIntoView({block:'start'});
  }
});
document.addEventListener('change',e=>{
  const t=e.target, d=t.dataset, has=k=>k in d;
  if(has('jump')){snap();focusChain=d.jump;setRing(A.s,CHAIN[d.jump],+t.value);touch();A.msg=null}
  else if(has('tick'))setTick(d.tick,t.checked?1:0);
  else if(has('fix'))setFix(d.fix,t.checked?1:0);
  else if(has('ticknum'))setTick(d.ticknum,+t.value);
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
    if(s){pending={s};html=`<p>已识别进度码，当前处于${stLabel(STAGE(s.stage))}。导入后将覆盖现有进度与支线设置，可撤销。</p>`}
    else if(/S\d+-[A-Za-z0-9_-]{16,}/.test(text))html=`<p class="warn">进度码无效或不属于 S${SEASON.id}，请核对赛季。</p>`;
    else{
      const r=recognize(text,mode);
      if(r){
        pending={r}; const st=STAGE(r.stage);
        const ids=Object.keys(r.rings).filter(id=>CHAIN[id].s.id===r.stage||CHAIN[id].s.pick);
        html=`<p>已识别${stLabel(st)}的 ${ids.length} 条任务线，未列出的任务线保持不变。</p><ul>${ids.map(id=>{const c=CHAIN[id], i=r.rings[id];return `<li><span>${c.name}</span><span>${i>=c.tasks.length?'全部完成':'进行中：'+c.tasks[i].name}</span></li>`}).join('')}</ul>`;
      }else html='<p class="warn">未识别到任务名称。请每行填写一个任务名称，例如“过河卒-2”，或检查进度码是否完整。</p>';
    }
  }
  $('impres').innerHTML=html; $('impok').disabled=!pending;
}
function doImport(){
  if(!pending)return; snap();
  if(pending.s){A.s=pending.s;A.ready=true;A.tab='plan';A.log=[];A.msg=['进度已导入。']}
  else{selectTrack(A.s,pending.r.stage);Object.entries(pending.r.rings).forEach(([id,i])=>{if(CHAIN[id].s.id===A.s.stage||CHAIN[id].s.pick)setRing(A.s,CHAIN[id],i)});A.tab='prog';A.msg=['进度已导入，请核对各任务线。']}
  focusChain=null;hideDone=false;touch(); A.look=null; $('dlg-import').close(); scrollTo({top:0}); save(); draw();
}
function openShare(){
  const code=encode(A.s), web=/^https?:$/.test(location.protocol), url=location.origin+location.pathname+'#'+code;
  $('sharebody').innerHTML=(web?`<p>分享链接</p><div class="code" id="c-url">${url}</div><button class="go" data-copy="c-url">复制链接</button>`:'')+
    `<p style="margin-top:16px">进度码，可在“导入”中使用</p><div class="code" id="c-code">${code}</div><button data-copy="c-code">复制进度码</button>`;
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
  if(!A.ready&&!Object.keys(A.s.p).length){A.s=s;A.ready=true;A.tab='plan';A.msg=['已载入分享的进度，后续进度将保存在当前浏览器。'];save();draw()}
  else openImport(h);
}
addEventListener('hashchange',fromLink);
draw(); fromLink();
