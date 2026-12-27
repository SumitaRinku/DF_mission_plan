// 行动阶段按解锁顺序推进，契约可以跨阶段。先求各阶段短路线，再沿整条路线匹配契约。
// 单独补局可插入两份契约之间，所有必要契约必须排在最终任务之前。
const toItem=x=>({id:x.t.id,objs:x.use.map(j=>x.t.o[j].id)});
const itemGoals=item=>item.objs.map(id=>OBJ[id]);
const routeMaps=g=>MAPS.filter(m=>g.items.every(i=>itemGoals(i).every(o=>!o.m||o.m.includes(m))));
// 对固定的主支线路线做动态规划。每次只推进一份契约，完成后再选下一份。
// 每个位置比较留空、合排和提前补完当前契约。相同剩余状态共享后续解。
function contractPlan(s,base,first,keep){
  const left=sidesOf(contracts).filter(c=>!cd(s,c));
  const must=left.filter(c=>wantOf(s,c)==='must'), opt=left.filter(c=>wantOf(s,c)==='ok');
  const have=stars(s,contracts), reach=have+[...must,...opt].reduce((n,c)=>n+c.star,0);
  const short=reach<contracts.need;
  const sets=have>=contracts.need?[[]]:keep?[must.concat(opt.filter(c=>keep.includes(c.id)))]:
    short?[[...must,...opt]]:subsets(contracts.need-have,must,opt);
  const machines=new Map(), memo=new Map();
  const empty={extra:0,cost:0};
  const better=(a,b)=>a&&(!b||a.extra<b.extra||a.extra===b.extra&&a.cost<b.cost);
  const keyOf=cs=>cs.map(c=>c.id).sort().join(',');
  function choose(i,cs,forced){
    if(!cs.length)return empty;
    const key=[i,keyOf(cs),forced].join('/');
    if(memo.has(key))return memo.get(key);
    let best=null;
    for(const c of cs){
      if(cs.some(x=>x.id===s.accepted)&&c.id!==s.accepted)continue;
      if(!machines.has(c)){
        const mc=machine(s,c), t=c.tasks[0];
        // 各目标地图互斥时，剩余局数可直接相加，避免逐万枚举累计收益。
        mc.disjoint=c.tasks.length===1&&!t.once&&MAPS.every(m=>t.o.filter(o=>!o.m||o.m.includes(m)).length<=1);
        machines.set(c,mc);
      }
      const mc=machines.get(c);
      const r=solve(i,mc,mc.start,cs.filter(x=>x!==c),forced);
      if(better(r,best))best=r;
    }
    memo.set(key,best);
    return best;
  }
  function solve(i,mc,id,rest,forced){
    if(mc.nodes[id].end)return choose(i,rest,forced);
    const key=[i,mc.c.id,id,keyOf(rest),forced].join('/');
    if(memo.has(key))return memo.get(key);
    const slot=base[i];
    let best=null;
    if(slot){
      const {g,maps,fixed}=slot;
      for(const m of forced?[forced]:maps){
        const y=mc.step(id,m);
        if(!y||!fits(fixed,y,s.cap))continue;
        const next=solve(i+1,mc,y.to,rest,null);
        if(!next)continue;
        const map=g.m===ANY&&!y.local&&!forced?ANY:m;
        const cost=next.cost+.18+(map!==g.m ? .15 : 0)+.05*fixed.length+
          (y.t.once&&fixed.some(x=>x.t.once)?1.2:0)+.001*i;
        const r={extra:next.extra,cost,i,m:map,y,next};
        if(better(r,best))best=r;
      }
      const skip=solve(i+1,mc,id,rest,null);
      if(better(skip,best))best=skip;
    }
    // 单独进图也可以放在两份契约之间，给下一份留下更多可合排的局。
    if(mc.disjoint&&!forced){
      const n=mc.nodes[id].r.reduce((a,b)=>a+b,0);
      if(!best||n<=best.extra){
        const next=choose(i,rest,null);
        const r={extra:n+next.extra,cost:next.cost+n*.001*(base.length-i),i,mc,id,next};
        if(better(r,best))best=r;
      }
    }else if(!best||best.extra>0){
      const maps=forced?[forced]:[ANY,...MAPS];
      const seen=new Set();
      for(const m of maps){
        const y=mc.step(id,m);
        if(!y||seen.has(y.to))continue;
        seen.add(y.to);
        if(best&&!mc.disjoint&&1+mc.lb(y.to)>best.extra+base.length-i)continue;
        const next=solve(i,mc,y.to,rest,null);
        if(!next)continue;
        const r={extra:1+next.extra,cost:next.cost+.001*(base.length-i),i,m,y,next,solo:true};
        if(better(r,best))best=r;
      }
    }
    memo.set(key,best);
    return best;
  }
  let best=null;
  for(const cs of sets){
    const penalty=effort(s,cs)+cs.filter(c=>c.tasks.some(t=>t.fr)).length*.8-
      cs.filter(c=>c.tasks.some(t=>t.o.some(o=>s.p[o.id]))).length;
    if(best?.extra===0&&penalty>=best.cost)continue;
    const path=choose(0,cs,first);
    if(!path)continue;
    const r={path,extra:path.extra,cost:path.cost+penalty};
    if(better(r,best))best=r;
  }
  const collector=cur(s,mainOf(contracts)), now=collector?[collector.id]:[];
  if(!best)return {list:null,chosen:[],short,reach,now};
  const list=[],chosen=[];
  function append(i,m,y,solo){
    if(!chosen.includes(y.t.c.id))chosen.push(y.t.c.id);
    list.push({i,m,solo,items:[toItem(y)],pre:[],after:[]});
  }
  for(let step=best.path;step.next;step=step.next){
    const {mc,i}=step;
    if(!mc){append(i,step.m,step.y,step.solo);continue}
    let id=step.id;
    for(const m of [ANY,...MAPS]){
      let y;
      while((y=mc.step(id,m))){
        append(i,m,y,true);
        id=y.to;
      }
    }
  }
  return {list,chosen,short,reach,now,extra:best.extra};
}

// 只缓存行动路线。更改契约偏好、计数或本局勾选时不必重新搜索所有阶段。
const stageCache=new Map();
function actionPlan(s,st,first){
  const key=JSON.stringify([st.id,first,s.cap,s.rate,s.avoid,st.chains.map(c=>[s.want[c.id],c.tasks.flatMap(t=>t.o.map(o=>s.p[o.id]))])]);
  if(!stageCache.has(key)){
    if(stageCache.size>40)stageCache.clear();
    stageCache.set(key,stageDone(s,st)?{list:[],chosen:[],now:[],reach:stars(s,st),short:false}:plan(s,st.id,first,null,true));
  }
  return stageCache.get(key);
}
function campaign(s,first){
  const stage=STAGE(actionId(s)), last=actions.at(-1), final=mainOf(last).tasks.at(-1);
  const forced=first&&!needsContracts({...s,stage:stage.id})&&!stageDone(s,stage)?first:null;
  const parts=actions.filter(st=>st.id>=stage.id).map(st=>{
    const p=actionPlan(s,st,st===stage?forced:null);
    return {...p,st,list:p.list?.map(g=>({...g,items:g.items.slice(),pre:g.pre.slice()}))};
  });
  const current=parts[0];
  if(parts.some(p=>!p.list))return null;
  const slots=parts.flatMap(p=>p.list);
  const end=SEASON.beforeFinal?slots.findIndex(g=>g.items.some(i=>TASK[i.id]===final)):-1;
  const base=slots.slice(0,end<0?slots.length:end).map(g=>({
    g,maps:[...new Set([g.m,...routeMaps(g)])],
    fixed:g.items.map(i=>({t:TASK[i.id],areas:itemGoals(i).map(o=>o.a).filter(Boolean)}))
  }));
  const contract=contractPlan(s,base,first);
  if(!contract.list)return null;
  const before=new Map();
  for(const move of contract.list){
    const g=slots[move.i];
    if(move.solo){
      if(!before.has(g))before.set(g,[]);
      before.get(g).push(move);
    }else{
      g.m=move.m;
      g.items.push(...move.items);
    }
  }
  for(const p of parts)p.list=p.list.flatMap(g=>[...(before.get(g)||[]),g]);
  parts.at(-1).list.push(...(before.get(undefined)||[]));
  // 同一累计目标跨局时，后续预览只显示当局增量，最后一局按剩余量截断。
  const progress={...s.p};
  for(const part of parts)for(const g of part.list){
    g.amounts={};
    for(const o of g.items.flatMap(itemGoals)){
      const have=progress[o.id]||0;
      const amount=Math.min(o.n-have,o.task.once?o.n:rateOf(s,o.k));
      g.amounts[o.id]=amount;
      progress[o.id]=have+amount;
    }
  }
  const total=parts.reduce((n,p)=>n+p.list.length,0);
  const blocked=needsContracts({...s,stage:stage.id})&&!contract.extra;
  const result={...current,chosen:current.chosen.concat(contract.chosen),now:current.now.concat(contract.now),
    contract,parts,total,merged:contract.list.length-contract.extra,extra:contract.extra,blocked,
    incomplete:contract.short||parts.some(p=>p.short)};
  if(first&&result.list[0]?.m!==first)return null;
  return result;
}
