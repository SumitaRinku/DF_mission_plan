// 界面。所有进度在 A 里，改完就存、就重画。
const KEY='df-s12-plan-v1', $=id=>document.getElementById(id);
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
  const s=A.s, k=JSON.stringify([s.stage,s.want,s.avoid,s.cap,s.rate,STAGES.filter(x=>x.id>s.stage).map(st=>st.chains.map(c=>doneCount(s,c)))]);
  if(memo.k!==k)memo={k,v:STAGES.filter(st=>st.id>s.stage).reduce((n,st)=>{const p=stageDone(s,st)?{list:[]}:plan(s,st.id);return n+(p.list?p.list.length:0)},0)};
  return memo.v;
}

function draw(){
  P=plan(A.s,A.s.stage,A.map);
  if(!P.list||(A.map&&(!P.list[0]||P.list[0].m!==A.map))){A.map=null;P=plan(A.s,A.s.stage)}
  const key=document.activeElement&&document.activeElement.dataset?document.activeElement.dataset.f:null;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===A.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const msg=(A.msg||[]).concat(saveOk?[]:['当前浏览器无法保存数据，关闭页面后进度将丢失。请通过“分享”备份进度码。']);
  $('msg').innerHTML=msg.length?`<div class="note"><div class="wrap"><ul>${msg.map(m=>`<li>${m}</li>`).join('')}</ul>${A.hist.length?'<button data-undo data-f="undo">撤销</button>':''}<button data-ok data-f="ok">关闭</button></div></div>`:'';
  $('view').innerHTML={plan:viewPlan,prog:viewProg,side:viewSide}[A.tab]();
  $('next').innerHTML=A.ready?'':dock();
  if(key){const el=document.querySelector(`[data-f="${CSS.escape(key)}"]`);if(el)el.focus({preventScroll:true})}
  const c=document.querySelector('.band canvas'); if(c)contour(c,c.dataset.map);
}

function dock(){
  if(A.tab==='plan')return '';
  const p=A.tab==='prog';
  return `<div class="dock"><div class="wrap"><p>${p?'填写当前阶段与各任务线进度。':'选择支线后生成规划，后续可随时调整。'}</p>${p?'<button class="go" data-go="side">下一步：支线意向</button>':'<button class="go" data-go="plan">生成规划</button>'}</div></div>`;
}

// ---------- 进图规划 ----------
function viewPlan(){
  const st=STAGE(A.s.stage), g=P.list[0];
  return `<div class="plan"><div class="stack">${offCard()}${shortCard(st)}${stageDone(A.s,st)?doneCard(st):g?runCard(g):offOnly()}${logCard()}</div>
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
  const nx=STAGES[st.id], tip=st.id===4?'游戏内将发放顶级安全箱赛季权限卡。据多份攻略，解锁 3×3 安全箱还需完成 2 次收集者委托与 2 项命运契约，以游戏内说明为准。':'';
  return `<section class="finish"><h2>${nx?`${stLabel(st)}已完成`:'全部任务已完成'}</h2>${tip?`<p>${tip}</p>`:''}${nx?`<button class="go" data-stage="${nx.id}">进入${stLabel(nx)}</button>`:'<p>请前往游戏内领取 3×3 安全箱。</p>'}</section>`;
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
  return `<section class="run"><div class="band"><canvas data-map="${g.m}" aria-hidden="true"></canvas>${SCENE[g.m]?`<svg class="scene" viewBox="0 0 560 220" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${SCENE[g.m]}</svg>`:''}<h2>下一局</h2><p class="big">${g.m}</p><p class="diff">${MAPINFO[g.m].map(x=>`<span>${x}</span>`).join('')}</p></div>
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
const slots=o=>o.slots?`<span class="slots ${QCLASS[o.q]||''}">${o.slots.map(([i,n])=>`<span class="slot">${icon(i)}<span>${n}</span></span>`).join('')}</span>`:'';
function goalBody(o,ctx){
  const tags=o.tags.concat(ctx!=='run'&&o.m&&!oneMap(o.task)?[['地图',o.m]]:[]);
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

const CELLS=[[1,1],[1,0],[2,1],[2,0],[3,1],[3,0],[4,1],[5,1],[5,0]];
function boxCard(){
  const s=A.s, cells=CELLS.map(([id,m])=>{
    const st=STAGE(id), full=id<s.stage, max=m?(id===5?2:mainOf(st).tasks.length):st.need;
    const v=full?max:Math.min(max,m?(id===5?(s.p['5M1.0']||0):doneCount(s,mainOf(st))):stars(s,st));
    const name=id===5?(m?'收集者委托':'命运契约'):['一','二','三','四'][id-1]+'阶段'+(m?'主线':'★');
    return `<div class="cell ${v>=max?'full':''} ${id===s.stage?'here':''}"><i style="height:${v/max*100}%"></i><span>${name}</span><b class="num">${v}/${max}</b></div>`}).join('');
  const now=stageDone(s,STAGE(s.stage))?0:P.list.length, all=now+rest(), days=Math.ceil((new Date(s.due+'T23:59:59')-Date.now())/864e5);
  const per=days>0?Math.ceil(all/days*10)/10:0;
  return `<div class="box">${cells}</div><div class="sum"><p>${stLabel(STAGE(s.stage))}剩余 <b class="num">${now}</b> 局，赛季剩余 <b class="num">${all}</b> 局</p>
  <div class="due"><label for="due">目标完成日期</label><input type="date" id="due" data-due data-f="due" value="${s.due}"></div>
  <p>${all?(days>0?`剩余 ${days} 天，日均 ${per} 局`:'目标日期已过，请重新设置'):'无剩余行动'}</p>
  <p class="soft small">局数按每局目标全部完成估算。S12 赛季预计于 2027 年 1 月 20 日前后结束，以游戏内倒计时为准。</p></div>`;
}
function queue(){
  const q=stageDone(A.s,STAGE(A.s.stage))?[]:P.list.slice(1);
  if(!q.length)return '<p class="soft" style="margin-top:12px">本阶段无后续行动。</p>';
  return `<ol class="queue">${q.map((g,i)=>{
    const b=prep(g).filter(x=>x[0]==='购买'||x[0]==='干员').map(x=>x[1].replace('，研发部门军需处','')), pre=g.pre.map(id=>TASK[id].name);
    return `<li><span class="soft num">${i+2}</span>${MAPTOOL[g.m]?`<a href="${mapUrl(g.m)}" target="_blank" rel="noopener noreferrer" title="在官方地图工具中查看${g.m}">${g.m}</a>`:`<b>${g.m}</b>`}<div><p>${g.items.map(x=>TASK[x.id].name).join('、')}</p>${pre.length?`<p class="soft small">进图前完成：${pre.join('、')}</p>`:''}${b.length?`<p class="soft small">准备：${b.join('；')}</p>`:''}</div></li>`}).join('')}</ol>`;
}
function logCard(){
  if(!A.log.length)return '';
  return `<section><div class="head"><h2>行动记录</h2><button data-undo data-f="undo2" ${A.hist.length?'':'disabled'}>撤销上一步</button></div><ul class="log">${A.log.slice().reverse().slice(0,20).map(x=>`<li>${x}</li>`).join('')}</ul></section>`;
}

// ---------- 任务进度 ----------
function viewProg(){
  const st=STAGE(A.s.stage);
  return `<h2>当前阶段</h2><div class="stages">${STAGES.map(x=>`<button data-stage="${x.id}" data-f="st${x.id}" aria-pressed="${x.id===st.id}"><b>${x.label}</b><span class="small">${x.name}</span></button>`).join('')}</div>
  <h2>任务线进度</h2><p class="soft">选择进行中的环节，此前环节将标记为已完成。</p>
  <div class="chains">${st.chains.map(chainCard).join('')}</div>
  <div class="row-btn" style="margin-top:24px"><button data-undo data-f="undo3" ${A.hist.length?'':'disabled'}>撤销上一步</button><button data-reset data-f="reset">重置全部进度</button></div>`;
}
const kinds=c=>[...new Set(c.tasks.flatMap(t=>t.o.map(o=>KINDS[o.k].name)))].slice(0,5).join('、');
function chainCard(c){
  const n=doneCount(A.s,c), t=c.tasks[n], one=c.tasks.length===1;
  return `<section class="chain ${c.main&&c.tasks.length>1?'main':''}"><div class="head" style="margin:0"><h3>${c.main&&c.tasks.length>1?'主线：':''}${c.name}</h3>${c.main||one?'':`<span class="gold num">${c.star}★</span>`}</div>
  ${one?'':`<div class="rings" role="group" aria-label="${c.name}">${c.tasks.map((x,i)=>`<button data-ring="${i}" data-c="${c.id}" data-f="r${c.id}${i}" class="${i<n?'did':''}" aria-pressed="${i===n}" aria-label="第 ${i+1} 环，${x.name}" title="${x.name}">${i+1}</button>`).join('')}<button class="fin" data-ring="${c.tasks.length}" data-c="${c.id}" data-f="r${c.id}x" aria-pressed="${!t}">已完成</button></div>`}
  ${t?`${one?(limit(t)||oneMap(t)||needs(t)?`<div class="now">${mapTag(t)}${limit(t)}${needs(t)}</div>`:''):`<div class="now"><b>${t.name}</b>${mapTag(t)}${limit(t)}${needs(t)}</div>`}${t.o.map(o=>t.once?stillRow(o):fixRow(o)).join('')}${t.once&&one?`<button data-ring="1" data-c="${c.id}" data-f="r${c.id}x">标记为已完成</button>`:''}`:one?`<p class="used">已完成</p><button data-ring="0" data-c="${c.id}" data-f="r${c.id}x">恢复为未完成</button>`:''}</section>`;
}

// ---------- 支线意向 ----------
function viewSide(){
  const s=A.s, look=A.look&&A.look>=s.stage?A.look:s.stage===4?5:s.stage, st=STAGE(look), p=look===s.stage?P:plan(s,look);
  const avail=STAGES.filter(x=>x.id>=s.stage&&x.id!==4), have=stars(s,st), sides=sidesOf(st), total=sides.reduce((n,c)=>n+c.star,0);
  return `<div class="side"><div class="stack">
  <section><h2>排除内容</h2><p class="soft">包含所选内容的支线将自动跳过。</p><div class="checks">${Object.entries(AVOID).map(([k,a])=>`<label><input type="checkbox" data-avoid="${k}" data-f="a${k}" ${s.avoid.includes(k)?'checked':''}>${a.name}</label>`).join('')}</div></section>
  <section><h2>单局区域上限</h2><p class="soft">上限越低，单局任务越集中；上限越高，所需局数越少。</p><div class="seg" style="margin-top:12px">${[[2,'2 处'],[3,'3 处'],[4,'4 处'],[9,'不限']].map(([v,t])=>`<button data-cap="${v}" data-f="cap${v}" aria-pressed="${s.cap===v}">${t}</button>`).join('')}</div></section>
  <details data-d="rate" ${openSet.has('rate')?'open':''}><summary>估算参数</summary><p class="soft">填写平均每局完成量，用于估算局数。</p><div class="rates">${[['pvp','击败特战干员'],['bot','击败敌方士兵'],['elite','击败特殊兵种'],['loot','带出紫色物资'],['gold','带出金色物资'],['box','搜索指定容器'],['money','带出收益（万）']].map(([k,t])=>`<label for="r-${k}">${txt(t)}</label><input type="number" id="r-${k}" min="1" max="999" data-rate="${k}" data-f="rate${k}" value="${rateOf(s,k)}">`).join('')}</div></details>
  </div>
  <section><h2>支线选择</h2>${avail.length>1?`<div class="tabs">${avail.map(x=>`<button data-look="${x.id}" data-f="lk${x.id}" aria-pressed="${x.id===look}">${stLabel(x)}</button>`).join('')}</div>`:''}
  ${sides.length?`<div class="meter"><i style="width:${Math.min(100,p.reach/total*100)}%"></i><u style="left:${st.need/total*100}%"></u></div><p>解锁需要<b>${worth(st,st.need)}</b>，已获得${worth(st,have)}，可选支线合计${worth(st,p.reach)}。</p>
  ${p.short?`<div class="alert"><p>可选支线不足，还需恢复至少${worth(st,st.need-p.reach)}。</p>${addBack(st)}</div>`:''}
  <ul class="pick" style="margin-top:16px">${sides.map(c=>pickRow(c,p)).join('')}</ul>`:'<p>第四阶段无支线，依次完成 6 项主线任务即可。</p>'}</section></div>`;
}
function pickRow(c,p){
  const w=wantOf(A.s,c), full=cd(A.s,c), h=hits(A.s,c).filter(()=>!A.s.want[c.id]).map(a=>AVOID[a].name), n=doneCount(A.s,c);
  const why=full?'已完成':p.chosen.includes(c.id)?'已纳入规划':w==='no'?(h.length?`已跳过，包含${h.join('、')}`:'已跳过'):'备选';
  return `<li class="${w==='no'?'no':''}"><div><h3>${c.name} ${c.s.pick?'':`<span class="gold num">${c.star}★</span>`}</h3><p class="soft small">${kinds(c)}${n&&!full?`，进度 ${n}/${c.tasks.length}`:''}</p><p class="${p.chosen.includes(c.id)?'used':'soft small'}">${why}</p></div>
  ${full?'':`<div class="seg" role="group" aria-label="${c.name}">${[['must','必做'],['ok','可选'],['no','跳过']].map(([k,t])=>`<button data-want="${k}" data-c="${c.id}" data-f="w${c.id}${k}" aria-pressed="${w===k}">${t}</button>`).join('')}</div>`}</li>`;
}

// ---------- 等高线，每张图的纹理由图名决定，只是装饰 ----------
function contour(cv,name){
  const w=cv.clientWidth, h=cv.clientHeight, dpr=Math.min(2,devicePixelRatio||1); if(!w)return;
  cv.width=w*dpr; cv.height=h*dpr; const x=cv.getContext('2d'); x.scale(dpr,dpr);
  let seed=[...name].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,7); const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
  const hills=Array.from({length:9},()=>[rnd()*w*1.1,rnd()*h*1.6-h*.3,60+rnd()*150,rnd()*1.6-.5]);
  const f=(a,b)=>hills.reduce((n,[p,q,r,z])=>n+z*Math.exp(-((a-p)**2+((b-q)*1.5)**2)/(r*r)),0);
  const G=6, nx=Math.ceil(w/G)+1, ny=Math.ceil(h/G)+1, v=[]; for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)v.push(f(i*G,j*G));
  const grad=x.createLinearGradient(w*.25,0,w,0); grad.addColorStop(0,'rgba(15,247,150,0)'); grad.addColorStop(1,'rgba(15,247,150,.34)');
  x.strokeStyle=grad; x.lineWidth=1; x.beginPath();
  for(let L=-1;L<2;L+=.1)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const a=v[j*nx+i],b=v[j*nx+i+1],c=v[(j+1)*nx+i+1],d=v[(j+1)*nx+i], pt=[];
    const e=(p,q,x0,y0,x1,y1)=>{if((p<L)!==(q<L)){const t=(L-p)/(q-p);pt.push([(i+x0+(x1-x0)*t)*G,(j+y0+(y1-y0)*t)*G])}};
    e(a,b,0,0,1,0);e(b,c,1,0,1,1);e(c,d,1,1,0,1);e(d,a,0,1,0,0);
    for(let k=0;k+1<pt.length;k+=2){x.moveTo(...pt[k]);x.lineTo(...pt[k+1])}
  }
  x.stroke();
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
  if(has('tab'))goTab(d.tab);
  else if(has('go'))goTab(d.go);
  else if(has('undo'))undo();
  else if(has('ok'))A.msg=null;
  else if(has('stage')){if(+d.stage===A.s.stage)return;snap();A.s.stage=+d.stage;A.look=null;touch();A.msg=null;if(A.tab==='plan')scrollTo({top:0})}
  else if(has('ring')){snap();setRing(A.s,CHAIN[d.c],+d.ring);touch();A.msg=null}
  else if(has('want')){snap();const c=CHAIN[d.c];delete A.s.want[c.id];if(wantOf(A.s,c)!==d.want)A.s.want[c.id]=d.want;touch()}
  else if(has('cap')){snap();A.s.cap=+d.cap;touch()}
  else if(has('look'))A.look=+d.look;
  else if(has('map')){A.map=d.map;A.tick={}}
  else if(has('all'))P.list[0].items.forEach(({id})=>onMap(TASK[id],P.list[0].m).forEach(o=>{if(!od(A.s,o))setTick(o.id,o.n)}));
  else if(has('end'))finish(d.end==='1');
  else if(has('tickstep'))setTick(d.tickstep,(A.tick[d.tickstep]||0)+ +d.d);
  else if(has('fixstep'))setFix(d.fixstep,(A.s.p[d.fixstep]||0)+ +d.d);
  else if(has('reset')){if(!confirm('将重置全部进度与支线设置，重置后可撤销。是否继续？'))return;snap();const h=A.hist;A=fresh();A.hist=h}
  else return;
  save(); draw();
});
document.addEventListener('change',e=>{
  const t=e.target, d=t.dataset, has=k=>k in d;
  if(has('tick'))setTick(d.tick,t.checked?1:0);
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
addEventListener('resize',()=>{const c=document.querySelector('.band canvas');if(c)contour(c,c.dataset.map)});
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
    else{
      const r=recognize(text,mode);
      if(r){
        pending={r}; const st=STAGE(r.stage);
        const ids=Object.keys(r.rings).filter(id=>CHAIN[id].s.id===r.stage);
        html=`<p>已识别${stLabel(st)}的 ${ids.length} 条任务线，未列出的任务线保持不变。</p><ul>${ids.map(id=>{const c=CHAIN[id], i=r.rings[id];return `<li><span>${c.name}</span><span>${i>=c.tasks.length?'全部完成':'进行中：'+c.tasks[i].name}</span></li>`}).join('')}</ul>`;
      }else html='<p class="warn">未识别到任务名称。请每行填写一个任务名称，例如“过河卒-2”，或检查进度码是否完整。</p>';
    }
  }
  $('impres').innerHTML=html; $('impok').disabled=!pending;
}
function doImport(){
  if(!pending)return; snap();
  if(pending.s){A.s=pending.s;A.ready=true;A.tab='plan';A.log=[];A.msg=['进度已导入。']}
  else{A.s.stage=pending.r.stage;Object.entries(pending.r.rings).forEach(([id,i])=>{if(CHAIN[id].s.id===A.s.stage)setRing(A.s,CHAIN[id],i)});A.tab='prog';A.msg=['进度已导入，请核对各任务线。']}
  touch(); A.look=null; $('dlg-import').close(); scrollTo({top:0}); save(); draw();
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
