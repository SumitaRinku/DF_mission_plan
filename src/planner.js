// 进度状态与规划算法。不碰 DOM，node test.mjs 直接测这个文件。

const newState=()=>({stage:1,accepted:null,locked:[],p:{},want:{},avoid:[],cap:3,rate:{},due:SEASON.due});
const od=(s,o)=>(s.p[o.id]||0)>=o.n;
const td=(s,t)=>t.o.every(o=>od(s,o));
const cd=(s,c)=>c.tasks.every(t=>td(s,t));
const cur=(s,c)=>c.tasks.find(t=>!td(s,t));
const doneCount=(s,c)=>{const i=c.tasks.findIndex(t=>!td(s,t));return i<0?c.tasks.length:i};
const STAGE=id=>STAGES[id-1];
const mainOf=st=>st.chains.find(c=>c.main);
const sidesOf=st=>st.chains.filter(c=>!c.main);
const stars=(s,st)=>sidesOf(st).reduce((n,c)=>n+(cd(s,c)?c.star:0),0);
const stageDone=(s,st)=>cd(s,mainOf(st))&&stars(s,st)>=st.need;
const actions=STAGES.filter(st=>!st.pick), contracts=STAGES.find(st=>st.pick);
const actionId=s=>STAGE(s.stage).pick?(s.action||actions.at(-1).id):s.stage;
function selectTrack(s,id){
  s.action=STAGE(id).pick?actionId(s):id;
  s.stage=id;
}
const mainProgress=(s,st)=>{
  const main=mainOf(st);
  if(!st.pick)return [doneCount(s,main),main.tasks.length];
  const obj=main.tasks[0].o[0];
  return [s.p[obj.id]||0,obj.n];
};
function needsContracts(s){
  const last=actions.at(-1), main=mainOf(last);
  return SEASON.beforeFinal&&s.stage===last.id&&cur(s,main)===main.tasks.at(-1)&&!stageDone(s,contracts);
}
const rateOf=(s,k)=>s.rate[k]||KINDS[k].rate||1;

// 支线意向：手动选过的优先，否则看有没有踩到“不想碰的内容”
const hits=(s,c)=>s.avoid.filter(a=>c.tasks.some(t=>!td(s,t)&&t.o.some(o=>!od(s,o)&&AVOID[a].test(t,o))));
function setContract(s,c,status){
  if(!c?.s?.pick||c.main)return;
  s.locked=(s.locked||[]).filter(id=>id!==c.id);
  if(s.accepted===c.id)s.accepted=null;
  if(cd(s,c))return;
  if(status==='accepted')s.accepted=c.id;
  if(status==='locked')s.locked.push(c.id);
}
const wantOf=(s,c)=>s.locked?.includes(c.id)?'no':s.accepted===c.id?'must':s.want[c.id]||(hits(s,c).length?'no':'ok');

const clean=(s,t)=>t.o.forEach(o=>delete s.p[o.id]);
// 把一条线设到第 i 环（之前的算完成，这环和之后清零）
function setRing(s,c,i){c.tasks.forEach((t,j)=>{if(j<i)t.o.forEach(o=>s.p[o.id]=o.n);else if(j>i||td(s,t))clean(s,t)});if(cd(s,c))setContract(s,c,'open')}

// ---------- 单条线的状态机：只看“在这张图打一局后变成什么样” ----------
function machine(s,c){
  const nodes=[], index=new Map();
  const start=t=>t.o.map(o=>Math.ceil(o.n/rateOf(s,o.k)));
  function make(i,r,off){
    off=off||[];
    while(i<c.tasks.length&&(c.tasks[i].off||r.every(x=>x<=0))){
      if(c.tasks[i].off&&r.some(x=>x>0))off.push(c.tasks[i].id);
      i++; r=i<c.tasks.length?start(c.tasks[i]):[];
    }
    const key=i+':'+r.join(',');
    let id=index.get(key);
    if(id===undefined){id=nodes.length;index.set(key,id);nodes.push({id,i,r,end:i>=c.tasks.length,go:{},lb:-1})}
    return {id,off};
  }
  function step(n,m){
    if(n.end)return null;
    if(m in n.go)return n.go[m];
    const t=c.tasks[n.i], can=o=>!o.m||o.m.includes(m);
    let use=t.o.map((o,j)=>j).filter(j=>n.r[j]>0&&can(t.o[j]));
    let res=null;
    if(t.once){if(t.o.every(can))use=t.o.map((o,j)=>j);else use=[]}
    const gs=use.map(j=>t.o[j].g).filter(Boolean);
    if(gs.length){const g=Math.min(...gs);use=use.filter(j=>!t.o[j].g||t.o[j].g===g)}
    if(use.length){
      const r=n.r.slice(); use.forEach(j=>r[j]=t.once?0:r[j]-1);
      const nx=make(n.i,r);
      res={to:nx.id,off:nx.off,t,use,local:use.some(j=>t.o[j].m),
        areas:[...new Set(use.filter(j=>t.o[j].a).map(j=>t.o[j].a))]};
    }
    return n.go[m]=res;
  }
  function lb(id){
    const n=nodes[id]; if(n.end)return 0; if(n.lb>=0)return n.lb;
    let b=Infinity;
    for(const m of MAPS.concat(ANY)){const x=step(n,m);if(x)b=Math.min(b,1+lb(x.to))}
    return n.lb=b;
  }
  const i=c.tasks.findIndex(t=>!td(s,t));
  const first=i<0?make(c.tasks.length,[]):make(i,c.tasks[i].o.map(o=>Math.ceil(Math.max(0,o.n-(s.p[o.id]||0))/rateOf(s,o.k))));
  return {c,nodes,step:(id,m)=>step(nodes[id],m),lb,start:first.id,off:first.off};
}

// ---------- 同一局能不能一起做 ----------
function opClash(a,b){
  if(!a||!b||a===b)return false;
  if(a==='*'||b==='*')return true;
  const cls=x=>x==='蝶'?'B':x;
  return cls(a)!==cls(b);
}
const clash=(x,y)=>opClash(x.t.ok,y.t.ok)||(x.t.naked&&y.t.fight)||(y.t.naked&&x.t.fight);
function fits(set,x,cap){
  if(!set.length)return true;
  if(set.some(y=>clash(x,y)))return false;
  const a=new Set(x.areas); set.forEach(y=>y.areas.forEach(z=>a.add(z)));
  const before=new Set(set.flatMap(y=>y.areas));
  return a.size<=cap||a.size===before.size;
}
function groups(xs,cap){
  const all=[]; for(const x of xs)if(fits(all,x,cap))all.push(x);
  if(all.length===xs.length)return [all];
  const seen=new Set(), res=[];
  xs.forEach(seed=>{
    const set=[seed]; for(const x of xs)if(x!==seed&&fits(set,x,cap))set.push(x);
    const key=set.map(x=>x.k).sort().join();
    if(!seen.has(key)){seen.add(key);res.push(set)}
  });
  return res;
}

// ---------- 束搜索：给定要做的线，找局数最少的打法 ----------
function search(ms,cap,width,first,limit){
  const h=st=>{let a=0,b=0;st.forEach((id,k)=>{const l=ms[k].lb(id);b+=l;if(l>a)a=l});return [a,b]};
  const root={st:ms.map(m=>m.start),soft:0};
  let layer=[root];
  for(let d=0;d<=limit;d++){
    const end=layer.filter(x=>x.st.every((id,k)=>ms[k].nodes[id].end));
    if(end.length)return end.sort((a,b)=>a.soft-b.soft)[0];
    const next=new Map();
    for(const x of layer){
      let any=true;
      for(const m of MAPS.concat(ANY)){
        if(d===0&&first&&m!==first)continue;
        if(m===ANY&&!any&&first!==ANY)continue;
        const xs=[]; ms.forEach((mc,k)=>{const y=mc.step(x.st[k],m);if(y)xs.push({k,m:mc,...y})});
        if(!xs.length||(m!==ANY&&!xs.some(y=>y.local)))continue;
        if(m!==ANY)any=false;
        xs.sort((a,b)=>b.m.lb(x.st[b.k])-a.m.lb(x.st[a.k]));
        for(const set of groups(xs,cap)){
          if(m!==ANY&&!set.some(y=>y.local))continue;
          const st=x.st.slice(); set.forEach(y=>st[y.k]=y.to);
          const areas=new Set(set.flatMap(y=>y.areas)).size;
          const soft=x.soft+.02*Math.max(0,areas-1)**2+.03*Math.max(0,set.filter(y=>y.t.once).length-1)+(m===BOW||m===TIDE?.01:0);
          const key=st.join(), old=next.get(key);
          if(!old||soft<old.soft)next.set(key,{st,soft,from:x,m,set});
        }
      }
    }
    layer=[...next.values()];
    layer.forEach(x=>{const [a,b]=h(x.st);x.f=a+b*.12+x.soft});
    layer.sort((a,b)=>a.f-b.f); if(layer.length>width)layer.length=width;
    if(!layer.length)return null;
  }
  return null;
}

function subsets(need,must,opt){
  const base=must.reduce((n,c)=>n+c.star,0), res=[];
  if(base>=need)return [must];
  for(let b=1;b<1<<opt.length;b++){
    const pick=opt.filter((_,i)=>b>>i&1), sum=base+pick.reduce((n,c)=>n+c.star,0);
    if(sum>=need&&pick.every(c=>sum-c.star<need))res.push(must.concat(pick));
  }
  return res;
}
// 难度折算成“多打几局”，免得为了省一局去推荐难得多的支线
const effort=(s,cs)=>cs.reduce((n,c)=>n+c.tasks.filter(t=>!td(s,t)).reduce((k,t)=>k+(t.naked?2.5:0)+(t.once?.1:0)+t.o.reduce((e,o)=>e
  +(o.k==='pvp'?o.n*.2/rateOf(s,'pvp'):o.k==='boss'?.6:0)
  +(t.once?Math.max(0,o.n/rateOf(s,o.k)-1):0),0),0),0);

// first: 指定下一局的图
// 返回 {list, chosen, short, reach, now}
//   list  [{m, items:[{id,objs}], pre:[局外任务]}]   now 现在就能做的局外任务
function plan(s,stageId,first,keep,minimize=false){
  if(STAGE(stageId).pick)return contractPlan(s,[],first,keep);
  const st=STAGE(stageId), main=mainOf(st), left=sidesOf(st).filter(c=>!cd(s,c));
  const must=left.filter(c=>wantOf(s,c)==='must'), opt=left.filter(c=>wantOf(s,c)==='ok');
  const have=stars(s,st), sum=a=>a.reduce((n,c)=>n+c.star,0);
  const reach=have+sum(must)+sum(opt), short=reach<st.need;
  let sets=keep?[keep.map(id=>CHAIN[id])]:short?[must.concat(opt)]:subsets(st.need-have,must,opt);
  const mc=new Map(), M=c=>mc.get(c)||mc.set(c,machine(s,c)).get(c);
  const lbs=set=>Math.max(0,...set.map(c=>M(c).lb(M(c).start)));
  const mainLeft=cd(s,main)?[]:[main];
  sets=sets.map(x=>{const a=mainLeft.concat(x);return {a,l:lbs(a),t:a.reduce((n,c)=>n+M(c).lb(M(c).start),0),e:effort(s,x)}}).sort((x,y)=>x.l+x.e-y.l-y.e||x.t-y.t);
  let best=null;
  const run=(x,w,lim)=>{const r=search(x.a.map(M),s.cap,w,first,lim);if(!r)return null;let n=0;for(let y=r;y.from;y=y.from)n++;return {r,n,x}};
  const score=a=>a.n+a.r.soft+a.x.e;
  const better=(a,b)=>!b||(minimize&&a.n!==b.n?a.n<b.n:score(a)<score(b)-1e-9);
  for(const x of sets.slice(0,40)){
    if(best&&(minimize?x.l>best.n:x.l+x.e>=score(best)))continue;
    const r=run(x,10,minimize&&best?best.n:Math.max(99,x.t));
    if(r&&better(r,best))best=r;
  }
  if(!best)return {list:null,chosen:[],short,reach,now:[]};
  if(best.n){const r=run(best.x,90,best.n);if(r&&better(r,best))best=r}
  const list=[]; for(let y=best.r;y.from;y=y.from)list.unshift({m:y.m,items:y.set.map(z=>({id:z.t.id,objs:z.use.map(j=>z.t.o[j].id)})),after:y.set.flatMap(z=>z.off),pre:[]});
  list.forEach((g,i)=>{if(i)g.pre=list[i-1].after});
  // 主线排最前，方便看
  list.forEach(g=>g.items.sort((a,b)=>(TASK[b.id].c.main?1:0)-(TASK[a.id].c.main?1:0)));
  const chosen=best.x.a.map(c=>c.id);
  const now=best.x.a.map(c=>cur(s,c)).filter(t=>t&&t.off).map(t=>t.id);
  return {list,chosen,short,reach,now,last:list.length?list[list.length-1].after:[]};
}

// 换图备选：沿用已选支线，算出第一局换成每张图后的总局数
function altMaps(s,stageId,chosen){
  const keep=chosen.filter(id=>!CHAIN[id].main);
  return MAPS.map(m=>({m,p:plan(s,stageId,m,keep)})).filter(x=>x.p.list&&x.p.list.length&&x.p.list[0].m===x.m).map(x=>({m:x.m,n:x.p.list.length}));
}

// ---------- 结算一局 ----------
// tick: {目标id: 本局推进数}   out: 是否撤离成功
function settle(s,g,tick,out){
  const n=JSON.parse(JSON.stringify(s)), notes=[], got=[], touched=new Set();
  let active=s.accepted;
  g.items.forEach(({id,objs})=>{
    const t=TASK[id]; if(t!==cur(s,t.c))return;
    if(t.c.s.pick&&!t.c.main){
      if(s.locked?.includes(t.c.id)||active&&active!==t.c.id)return;
      if(objs.some(k=>tick[k]>0))active=n.accepted=t.c.id;
    }
    let any=false, lost=false; touched.add(id);
    t.o.forEach(o=>{
      const v=tick[o.id]||0; if(!v||od(s,o)||!objs.includes(o.id))return;
      if(o.ex&&!out){lost=true;return}
      n.p[o.id]=Math.min(o.n,(s.p[o.id]||0)+v); any=true;
    });
    if(td(n,t)){got.push(id);if(cd(n,t.c))setContract(n,t.c,'open');return}
    if(t.once){if(any)notes.push(`${t.name}：未在单局内完成，进度已重置`);clean(n,t)}
    else if(t.fr&&!out){if(any||t.o.some(o=>s.p[o.id]))notes.push(`${t.name}：撤离失败，进度已重置`);clean(n,t)}
    else if(any)notes.push(`${t.name}：部分完成，剩余目标已重新规划`);
    if(lost&&!t.once&&!t.fr)notes.push(`${t.name}：部分目标需成功撤离，本局未计入`);
  });
  if(!out){
    const affected=[...STAGE(actionId(s)).chains];
    if(active)affected.push(CHAIN[active]);
    for(const c of affected){
      const t=cur(n,c);
      if(t?.fr&&!touched.has(t.id)&&t.o.some(o=>n.p[o.id])){
        clean(n,t);
        notes.push(`${t.name}：撤离失败，进度已重置`);
      }
    }
  }
  return {s:n,notes,got};
}

// ---------- 进度码 ----------
// 只存每条线做到第几环、当前环的零碎进度和意向，几十到两百个字符
function encode(s){
  const c={}, o={};
  STAGES.forEach(st=>st.chains.forEach(ch=>{
    const i=doneCount(s,ch); if(i)c[ch.id]=i;
    const t=ch.tasks[i]; if(t)t.o.forEach(x=>{if(s.p[x.id])o[x.id]=s.p[x.id]});
  }));
  const d={v:SEASON.id,s:s.stage,action:actionId(s),accepted:s.accepted,locked:s.locked,c,o,w:s.want,a:s.avoid,k:s.cap,r:s.rate,d:s.due};
  const b=new TextEncoder().encode(JSON.stringify(d));
  return 'S'+SEASON.id+'-'+btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decode(text){
  const m=/S(\d+)-([A-Za-z0-9_-]{16,})/.exec(text.replace(/\s+/g,'')); if(!m||+m[1]!==SEASON.id)return null;
  let d; try{const b=atob(m[2].replace(/-/g,'+').replace(/_/g,'/'));d=JSON.parse(new TextDecoder().decode(Uint8Array.from(b,x=>x.charCodeAt(0))))}catch(e){return null}
  if(!d||typeof d!=='object'||d.v!==SEASON.id)return null;
  const s=newState(), int=(x,a,b)=>Number.isFinite(+x)?Math.max(a,Math.min(b,Math.round(+x))):a;
  s.stage=int(d.s,1,STAGES.length);
  if(d.action)s.action=int(d.action,1,actions.length);
  for(const k in d.c||{})if(CHAIN[k])setRing(s,CHAIN[k],int(d.c[k],0,CHAIN[k].tasks.length));
  for(const k in d.o||{})if(OBJ[k]&&cur(s,OBJ[k].task.c)===OBJ[k].task){const v=int(d.o[k],0,OBJ[k].n);if(v)s.p[k]=v}
  for(const k in d.w||{})if(CHAIN[k]&&['must','ok','no'].includes(d.w[k]))s.want[k]=d.w[k];
  for(const c of sidesOf(contracts)){
    if(Array.isArray(d.locked)&&d.locked.includes(c.id))setContract(s,c,'locked');
    else if(d.accepted===c.id)setContract(s,c,'accepted');
  }
  s.avoid=(Array.isArray(d.a)?d.a:[]).filter(a=>Object.hasOwn(AVOID,a));
  s.cap=int(d.k,2,9);
  for(const k in d.r||{})if(KINDS[k]&&KINDS[k].rate)s.rate[k]=int(d.r[k],1,999);
  if(/^\d{4}-\d\d-\d\d$/.test(d.d))s.due=d.d;
  return s;
}

// ---------- 从游戏文字里认任务 ----------
const norm=x=>x.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function near(a,b){ // 最多错一个字
  if(a===b)return true; if(Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,e=0;
  while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>b.length)i++;else if(a.length<b.length)j++;else{i++;j++}}
  return e+(a.length-i)+(b.length-j)<=1;
}
const NAMES=Object.values(TASK).flatMap(t=>{
  const r=[norm(t.name)], n=t.i+1;
  if(!t.c.main&&t.c.tasks.length>1)[t.c.ring,t.c.name].filter(Boolean).forEach(x=>{r.push(norm(x)+n);const y=x.split('：')[1];if(y)r.push(norm(y)+n)});
  return [...new Set(r)].map(k=>({k,t}));
}).sort((a,b)=>b.k.length-a.k.length);
// mode: 'doing' 贴的是正在做的任务  'done' 贴的是已完成的任务
function recognize(text,mode){
  const best={};
  const lines=text.split(/[\n\r\t|]+/);
  [...new Set(lines.concat(lines.flatMap(x=>x.split(/[,，;；、]+/))))].forEach(raw=>{
    const line=norm(raw); if(line.length<2)return;
    const mark=/已完成|已领取|已达成/.test(raw), body=line.replace(/已完成|已领取|已达成|进行中|未完成|可领取|赛季主线|赛季标准支线|赛季备用支线|任务/g,'');
    // 目标描述通常很长，短行才当作任务名；名字后面允许带 0/3 这样的进度
    const hit=NAMES.find(({k})=>{
      const at=body.indexOf(k);
      if(at>=0&&body.length<=k.length+8&&!(/\d$/.test(k)&&/^\d/.test(body.slice(at+k.length))&&!/\/|／/.test(raw)))return true;
      if(k.length<4)return false;
      const tail=/\d+$/.exec(k); // 数字编号不能认错
      if(tail){const b=/^(.*?)(\d+)$/.exec(body);return !!b&&b[2]===tail[0]&&near(b[1],k.slice(0,-tail[0].length))}
      return near(body,k);
    });
    if(!hit)return;
    const t=hit.t, i=t.i+(mark||mode==='done'?1:0), b=best[t.c.id];
    best[t.c.id]=b===undefined?i:Math.max(b,i);
  });
  const ids=Object.keys(best); if(!ids.length)return null;
  const stages=ids.map(id=>CHAIN[id].s).filter(st=>!st.pick);
  return {stage:stages.length?Math.max(...stages.map(st=>st.id)):contracts.id,rings:best};
}
