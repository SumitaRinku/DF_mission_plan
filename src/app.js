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
const worth=(st,n)=>st.pick?`${n} 个`:`${n}★`;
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
  const msg=(A.msg||[]).concat(saveOk?[]:['浏览器不让这个页面保存数据，关掉后进度会丢。可以先用“分享”存一份进度码。']);
  $('msg').innerHTML=msg.length?`<div class="note"><div class="wrap"><ul>${msg.map(m=>`<li>${m}</li>`).join('')}</ul>${A.hist.length?'<button data-undo data-f="undo">撤销</button>':''}<button data-ok data-f="ok">知道了</button></div></div>`:'';
  $('view').innerHTML={plan:viewPlan,prog:viewProg,side:viewSide}[A.tab]();
  $('next').innerHTML=A.ready?'':dock();
  if(key){const el=document.querySelector(`[data-f="${CSS.escape(key)}"]`);if(el)el.focus({preventScroll:true})}
  const c=document.querySelector('.band canvas'); if(c)contour(c,c.dataset.map);
}

function dock(){
  if(A.tab==='plan')return '';
  const p=A.tab==='prog';
  return `<div class="dock"><div class="wrap"><p>${p?'填好当前阶段和每条线的进度，下一步挑支线。':'挑好了就可以排局，之后随时能回来改。'}</p>${p?'<button class="go" data-go="side">下一步，挑支线</button>':'<button class="go" data-go="plan">生成规划</button>'}</div></div>`;
}

// ---------- 进图规划 ----------
function viewPlan(){
  const st=STAGE(A.s.stage), g=P.list[0];
  return `<div class="plan"><div class="stack">${offCard()}${shortCard(st)}${stageDone(A.s,st)?doneCard(st):g?runCard(g):offOnly()}${logCard()}</div>
  <aside class="stack"><section>${boxCard()}</section><section><h2>后面的局</h2>${queue()}</section></aside></div>`;
}
function shortCard(st){
  if(!P.short||stageDone(A.s,st))return '';
  return `<div class="alert"><p>${stLabel(st)}要${worth(st,st.need)}，现在允许做的支线最多只有${worth(st,P.reach)}，做完也过不了关。</p>${addBack(st)}</div>`;
}
function addBack(st){
  const no=sidesOf(st).filter(c=>!cd(A.s,c)&&wantOf(A.s,c)==='no');
  return no.map(c=>`<button data-want="ok" data-c="${c.id}">加回${c.name}，${worth(st,c.star)}</button>`).join('');
}
function offCard(){
  if(!P.now.length||stageDone(A.s,STAGE(A.s.stage)))return '';
  return `<section class="off"><h2>不用进图就能做</h2>${P.now.map(id=>{const t=TASK[id];return `<div class="task"><h3>${t.name}</h3>${t.o.map(o=>fixRow(o)).join('')}</div>`}).join('')}</section>`;
}
const offOnly=()=>`<section class="finish"><h2>暂时不用进图</h2><p>把上面的事做完，勾上之后就会排出后面的局。</p></section>`;
function doneCard(st){
  const nx=STAGES[st.id], tip=st.id===4?'游戏里会给一张顶级安全箱赛季权限卡。多份攻略提到，正式拿到 3×3 还要完成 2 次收集者委托和 2 个命运契约，具体条件看游戏内说明。':'';
  return `<section class="finish"><h2>${nx?`${stLabel(st)}打完了`:'全部任务都打完了'}</h2>${tip?`<p>${tip}</p>`:''}${nx?`<button class="go" data-stage="${nx.id}">开始${stLabel(nx)}</button>`:'<p>3×3 安全箱可以去游戏里领了。</p>'}</section>`;
}

function prep(g){
  const buy={}, L=[];
  g.items.forEach(({id})=>{
    const t=TASK[id];
    t.o.filter(o=>!od(A.s,o)&&(!o.m||o.m.includes(g.m))).forEach(o=>{if(o.buy)buy[o.buy]=(buy[o.buy]||0)+1;if(o.bring)L.push(['带上',o.bring])});
    if(t.op)L.push(['干员',t.op]); if(t.gear)L.push(['装备',t.gear]);
  });
  const b=Object.entries(buy).map(([k,v])=>`${k} ${v} 个`).join('，');
  if(b)L.unshift(['先买',`${b}，在研发部门军需处`]);
  if(g.items.some(({id})=>TASK[id].fr))L.push(['注意','撤离失败会清零，打得稳一点']);
  else if(g.items.some(({id})=>TASK[id].o.some(o=>o.ex&&!od(A.s,o)&&(!o.m||o.m.includes(g.m)))))L.push(['注意','这局有目标要撤离成功才算']);
  return L;
}
const onMap=(t,m)=>t.o.filter(o=>!o.m||o.m.includes(m));
function runCard(g){
  const L=prep(g), alts=g.m===ANY?[]:altMaps(A.s,A.s.stage,P.chosen);
  return `<section class="run"><div class="band"><canvas data-map="${g.m}" aria-hidden="true"></canvas><h2>下一局</h2><p class="big">${g.m}</p><p>${MAPINFO[g.m]}</p></div>
  <div class="body">${L.length?`<ul class="prep">${L.map(([a,b])=>`<li><b>${a}</b> ${txt(b)}</li>`).join('')}</ul>`:''}
  ${g.items.map(({id})=>{const t=TASK[id];return `<div class="task"><header><h3>${t.name}</h3>${t.once?'<span class="once">必须一局做完</span>':''}</header>${onMap(t,g.m).map(tickRow).join('')}</div>`}).join('')}
  <div class="end"><button data-all data-f="all">全部勾上</button><button class="go" data-end="1" data-f="end1">撤离成功</button><button data-end="0" data-f="end0">撤离失败</button></div>
  <p class="soft small" style="margin-top:10px">打完后勾上游戏里真正算了进度的目标，再点结果，后面的局会重新排。</p>
  ${alts.length>1?`<div class="alt"><span>这局换张图打</span>${alts.map(x=>`<button data-map="${x.m}" data-f="map${x.m}" aria-pressed="${x.m===g.m}">${x.m}，总共 ${x.n} 局</button>`).join('')}</div>`:''}
  </div></section>`;
}
const big=o=>o.n>10||o.k==='money'||o.k==='heal';
function stepper(kind,o,shown,base,max){
  const lab=o.t.replace(/"/g,'');
  if(big(o))return `<div class="step"><input type="number" inputmode="numeric" min="0" max="${max}" value="${shown-base}" data-${kind}num="${o.id}" data-f="${kind}n${o.id}" aria-label="${lab}"><span class="of num">${base?`加上之前 ${base}，共`:'共'} ${o.n}</span></div>`;
  return `<div class="step"><button data-${kind}step="${o.id}" data-d="-1" data-f="${kind}-${o.id}" aria-label="减一，${lab}" ${shown>base?'':'disabled'}>−</button><output class="num">${shown}/${o.n}</output><button data-${kind}step="${o.id}" data-d="1" data-f="${kind}+${o.id}" aria-label="加一，${lab}" ${shown<o.n?'':'disabled'}>+</button></div>`;
}
function tickRow(o){
  const had=A.s.p[o.id]||0, v=A.tick[o.id]||0;
  if(od(A.s,o))return `<div class="row was"><input type="checkbox" checked disabled aria-label="已完成"><span>${txt(o.t)}，之前已完成</span></div>`;
  if(o.n>1)return `<div class="row ${had+v>=o.n?'on':''}"><span>${txt(o.t)}</span>${stepper('tick',o,had+v,had,o.n-had)}</div>`;
  return `<label class="row ${v?'on':''}"><input type="checkbox" data-tick="${o.id}" data-f="t${o.id}" ${v?'checked':''}><span>${txt(o.t)}</span></label>`;
}
function fixRow(o){
  const v=A.s.p[o.id]||0;
  if(o.n>1)return `<div class="row ${v>=o.n?'on':''}"><span>${txt(o.t)}</span>${stepper('fix',o,v,0,o.n)}</div>`;
  return `<label class="row ${v?'on':''}"><input type="checkbox" data-fix="${o.id}" data-f="f${o.id}" ${v?'checked':''}><span>${txt(o.t)}</span></label>`;
}

const CELLS=[[1,1],[1,0],[2,1],[2,0],[3,1],[3,0],[4,1],[5,1],[5,0]];
function boxCard(){
  const s=A.s, cells=CELLS.map(([id,m])=>{
    const st=STAGE(id), full=id<s.stage, max=m?(id===5?2:mainOf(st).tasks.length):st.need;
    const v=full?max:Math.min(max,m?(id===5?(s.p['5M1.0']||0):doneCount(s,mainOf(st))):stars(s,st));
    const name=id===5?(m?'收集者委托':'命运契约'):['一','二','三','四'][id-1]+'阶段'+(m?'主线':'★');
    return `<div class="cell ${v>=max?'full':''} ${id===s.stage?'here':''}"><i style="height:${v/max*100}%"></i><span>${name}</span><b class="num">${v}/${max}</b></div>`}).join('');
  const now=stageDone(s,STAGE(s.stage))?0:P.list.length, all=now+rest(), days=Math.ceil((new Date(s.due+'T23:59:59')-Date.now())/864e5);
  const per=days>0?Math.ceil(all/days*10)/10:0;
  return `<div class="box">${cells}</div><div class="sum"><p>${stLabel(STAGE(s.stage))}还要 <b class="num">${now}</b> 局，整个赛季还要 <b class="num">${all}</b> 局</p>
  <div class="due"><label for="due">想在这天前做完</label><input type="date" id="due" data-due data-f="due" value="${s.due}"></div>
  <p>${all?(days>0?`还有 ${days} 天，平均每天 ${per} 局。`:'这个日期已经过了，换一个。'):'没有要打的局了。'}</p>
  <p class="soft small">局数按每局都做成来算，失手就会多几局。S12 预计 2027 年 1 月 20 日前后结束，以游戏内倒计时为准。</p></div>`;
}
function queue(){
  const q=stageDone(A.s,STAGE(A.s.stage))?[]:P.list.slice(1);
  if(!q.length)return '<p class="soft" style="margin-top:12px">这个阶段没有别的局了。</p>';
  return `<ol class="queue">${q.map((g,i)=>{
    const b=prep(g).filter(x=>x[0]==='先买'||x[0]==='干员').map(x=>x[1].replace('，在研发部门军需处','')), pre=g.pre.map(id=>TASK[id].name);
    return `<li><span class="soft num">${i+2}</span><b>${g.m}</b><div><p>${g.items.map(x=>TASK[x.id].name).join('，')}</p>${pre.length?`<p class="soft small">进图前先做完${pre.join('，')}</p>`:''}${b.length?`<p class="soft small">准备${b.join('，')}</p>`:''}</div></li>`}).join('')}</ol>`;
}
function logCard(){
  if(!A.log.length)return '';
  return `<section><div class="head"><h2>打过的局</h2><button data-undo data-f="undo2" ${A.hist.length?'':'disabled'}>撤销上一步</button></div><ul class="log">${A.log.slice().reverse().slice(0,20).map(x=>`<li>${x}</li>`).join('')}</ul></section>`;
}

// ---------- 任务进度 ----------
function viewProg(){
  const st=STAGE(A.s.stage);
  return `<h2>你现在打到第几阶段</h2><div class="stages">${STAGES.map(x=>`<button data-stage="${x.id}" data-f="st${x.id}" aria-pressed="${x.id===st.id}"><b>${x.label==='契约'?'收尾':x.label}</b><span class="small">${x.name}</span></button>`).join('')}</div>
  <h2>每条线做到哪了</h2><p class="soft">点正在做的那一环，前面的环会算作已完成。没开始的不用管。</p>
  <div class="chains">${st.chains.map(chainCard).join('')}</div>
  <div class="row-btn" style="margin-top:24px"><button data-undo data-f="undo3" ${A.hist.length?'':'disabled'}>撤销上一步</button><button data-reset data-f="reset">清空所有进度</button></div>`;
}
const kinds=c=>[...new Set(c.tasks.flatMap(t=>t.o.map(o=>KINDS[o.k].name)))].slice(0,5).join('、');
function chainCard(c){
  const n=doneCount(A.s,c), t=c.tasks[n], one=c.tasks.length===1;
  return `<section class="chain ${c.main&&c.tasks.length>1?'main':''}"><div class="head" style="margin:0"><h3>${c.main&&c.tasks.length>1?'主线：':''}${c.name}</h3>${c.main||one?'':`<span class="gold num">${c.star}★</span>`}</div>
  ${one?'':`<div class="rings" role="group" aria-label="${c.name}">${c.tasks.map((x,i)=>`<button data-ring="${i}" data-c="${c.id}" data-f="r${c.id}${i}" class="${i<n?'did':''}" aria-pressed="${i===n}" aria-label="正在做第 ${i+1} 环，${x.name}" title="${x.name}">${i+1}</button>`).join('')}<button class="fin" data-ring="${c.tasks.length}" data-c="${c.id}" data-f="r${c.id}x" aria-pressed="${!t}">做完了</button></div>`}
  ${t?`${one?'':`<p><b>${t.name}</b>${t.once?' <span class="once">必须一局做完</span>':''}</p>`}${t.o.map(o=>t.once?`<p class="row was"><span>${txt(o.t)}${o.n>1?` ×${o.n}`:''}</span></p>`:fixRow(o)).join('')}${t.once&&one?`<button data-ring="1" data-c="${c.id}" data-f="r${c.id}x">标记为做完</button>`:''}`:one?`<p class="used">做完了</p><button data-ring="0" data-c="${c.id}" data-f="r${c.id}x">改回没做</button>`:''}</section>`;
}

// ---------- 支线意向 ----------
function viewSide(){
  const s=A.s, look=A.look&&A.look>=s.stage?A.look:s.stage===4?5:s.stage, st=STAGE(look), p=look===s.stage?P:plan(s,look);
  const avail=STAGES.filter(x=>x.id>=s.stage&&x.id!==4), have=stars(s,st), sides=sidesOf(st), total=sides.reduce((n,c)=>n+c.star,0);
  return `<div class="side"><div class="stack">
  <section><h2>不想碰的内容</h2><p class="soft">勾上后，带这些内容的支线会自动跳过。</p><div class="checks">${Object.entries(AVOID).map(([k,a])=>`<label><input type="checkbox" data-avoid="${k}" data-f="a${k}" ${s.avoid.includes(k)?'checked':''}>${a.name}</label>`).join('')}</div></section>
  <section><h2>一局最多跑几个区域</h2><p class="soft">数字小打得稳，数字大局数少。</p><div class="seg" style="margin-top:12px">${[[2,'2 个'],[3,'3 个'],[4,'4 个'],[9,'不限']].map(([v,t])=>`<button data-cap="${v}" data-f="cap${v}" aria-pressed="${s.cap===v}">${t}</button>`).join('')}</div></section>
  <details data-d="rate" ${openSet.has('rate')?'open':''}><summary>按我的水平估算局数</summary><p class="soft">填平均一局能做到多少，局数会算得更准。</p><div class="rates">${[['pvp','击败玩家'],['bot','击败人机士兵'],['elite','击败特殊兵种'],['loot','带出紫色物资'],['gold','带出金色物资'],['box','开到指定容器'],['money','带出收益（万）']].map(([k,t])=>`<label for="r-${k}">${txt(t)}</label><input type="number" id="r-${k}" min="1" max="999" data-rate="${k}" data-f="rate${k}" value="${rateOf(s,k)}">`).join('')}</div></details>
  </div>
  <section><h2>支线</h2>${avail.length>1?`<div class="tabs">${avail.map(x=>`<button data-look="${x.id}" data-f="lk${x.id}" aria-pressed="${x.id===look}">${stLabel(x)}</button>`).join('')}</div>`:''}
  ${sides.length?`<div class="meter"><i style="width:${Math.min(100,p.reach/total*100)}%"></i><u style="left:${st.need/total*100}%"></u></div><p>过关要 <b>${worth(st,st.need)}</b>，已经拿到 ${worth(st,have)}，愿意做的加起来 ${worth(st,p.reach)}。</p>
  ${p.short?`<div class="alert"><p>不够过关，至少再加回 ${worth(st,st.need-p.reach)}。</p>${addBack(st)}</div>`:''}
  <ul class="pick" style="margin-top:16px">${sides.map(c=>pickRow(c,p)).join('')}</ul>`:'<p>第四阶段没有支线，按顺序做完 6 个主线就行。</p>'}</section></div>`;
}
function pickRow(c,p){
  const w=wantOf(A.s,c), full=cd(A.s,c), h=hits(A.s,c).filter(()=>!A.s.want[c.id]).map(a=>AVOID[a].name), n=doneCount(A.s,c);
  const why=full?'已经做完':p.chosen.includes(c.id)?'规划会做这条':w==='no'?(h.length?`跳过，因为有${h.join('、')}`:'跳过'):'备选，够★就不做';
  return `<li class="${w==='no'?'no':''}"><div><h3>${c.name} ${c.s.pick?'':`<span class="gold num">${c.star}★</span>`}</h3><p class="soft small">${kinds(c)}${n&&!full?`，已做 ${n}/${c.tasks.length} 环`:''}</p><p class="${p.chosen.includes(c.id)?'used':'soft small'}">${c.s.pick?why.replace('够★','够数'):why}</p></div>
  ${full?'':`<div class="seg" role="group" aria-label="${c.name}">${[['must','一定做'],['ok','可以做'],['no','不做']].map(([k,t])=>`<button data-want="${k}" data-c="${c.id}" data-f="w${c.id}${k}" aria-pressed="${w===k}">${t}</button>`).join('')}</div>`}</li>`;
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
  if(!Object.values(A.tick).some(Boolean)&&out&&!confirm('一个目标都没勾，这局就不会算任何进度。确定要记录吗？'))return;
  snap(); A.s=r.s; touch();
  const st=STAGE(A.s.stage), fin=stageDone(A.s,st), q=fin?[]:plan(A.s,A.s.stage).list, left=q.length;
  A.msg=r.notes.map(x=>x+'。').concat(fin?`${stLabel(st)}打完了。`:left?`${left<before?'':'计划已重排，'}这个阶段还要 ${left} 局，下一局去${q[0].m}。`:'这个阶段不用再进图了，把局外的事做完就行。');
  A.log.push(`第 ${A.log.length+1} 局，${g.m}，${out?'撤离成功':'撤离失败'}。${r.got.length?'完成'+r.got.map(id=>TASK[id].name).join('，')+'。':'没有做完整环。'}`);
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
  else if(has('reset')){if(!confirm('清空所有进度和支线选择？清空后还可以撤销。'))return;snap();const h=A.hist;A=fresh();A.hist=h}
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
    if(s){pending={s};html=`<p>这是一份进度码，停在${stLabel(STAGE(s.stage))}。导入后会替换你现在的进度和支线选择，可以撤销。</p>`}
    else{
      const r=recognize(text,mode);
      if(r){
        pending={r}; const st=STAGE(r.stage);
        const ids=Object.keys(r.rings).filter(id=>CHAIN[id].s.id===r.stage);
        html=`<p>认出${stLabel(st)}的 ${ids.length} 条线，没列出来的线保持不变：</p><ul>${ids.map(id=>{const c=CHAIN[id], i=r.rings[id];return `<li><span>${c.name}</span><span>${i>=c.tasks.length?'全部做完':'正在做'+c.tasks[i].name}</span></li>`}).join('')}</ul>`;
      }else html='<p class="warn">没认出任务名。每行放一个任务名试试，比如“过河卒-2”，或者检查进度码有没有复制全。</p>';
    }
  }
  $('impres').innerHTML=html; $('impok').disabled=!pending;
}
function doImport(){
  if(!pending)return; snap();
  if(pending.s){A.s=pending.s;A.ready=true;A.tab='plan';A.log=[];A.msg=['进度已导入。']}
  else{A.s.stage=pending.r.stage;Object.entries(pending.r.rings).forEach(([id,i])=>{if(CHAIN[id].s.id===A.s.stage)setRing(A.s,CHAIN[id],i)});A.tab='prog';A.msg=['进度已导入，核对一下下面每条线，不对的直接点一下改掉。']}
  touch(); A.look=null; $('dlg-import').close(); scrollTo({top:0}); save(); draw();
}
function openShare(){
  const code=encode(A.s), web=/^https?:$/.test(location.protocol), url=location.origin+location.pathname+'#'+code;
  $('sharebody').innerHTML=(web?`<p>链接，打开就能看</p><div class="code" id="c-url">${url}</div><button class="go" data-copy="c-url">复制链接</button>`:'')+
    `<p style="margin-top:16px">进度码，在“导入”里粘贴</p><div class="code" id="c-code">${code}</div><button data-copy="c-code">复制进度码</button>`;
  $('dlg-share').showModal();
}
async function copy(b){
  const el=$(b.dataset.copy), old=b.dataset.old||(b.dataset.old=b.textContent);
  try{await navigator.clipboard.writeText(el.textContent);b.textContent='已复制'}
  catch(e){const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent=document.execCommand('copy')?'已复制':'没复制成功，请手动选中复制'}
  setTimeout(()=>b.textContent=old,1800);
}
function fromLink(){
  const h=location.hash.slice(1); if(!h)return;
  const s=decode(h); history.replaceState(null,'',location.pathname+location.search); if(!s)return;
  if(!A.ready&&!Object.keys(A.s.p).length){A.s=s;A.ready=true;A.tab='plan';A.msg=['已打开分享的进度，接着打就会记在你的浏览器里。'];save();draw()}
  else openImport(h);
}
addEventListener('hashchange',fromLink);
draw(); fromLink();
