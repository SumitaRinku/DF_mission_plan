// 行动阶段按解锁顺序推进，契约可以跨阶段。先求各阶段短路线，再沿整条路线匹配契约。
// 每条候选保留契约状态与实际分配的目标，最终任务之前才补排放不下的对局。
const toItem=x=>({id:x.t.id,objs:x.use.map(j=>x.t.o[j].id)});
const itemGoals=item=>item.objs.map(id=>OBJ[id]);
const routeMaps=g=>MAPS.filter(m=>g.items.every(i=>itemGoals(i).every(o=>!o.m||o.m.includes(m))));
function attachContracts(s,base,cs,cache,first,limit){
  const ms=cs.map(c=>{
    if(!cache.has(c))cache.set(c,machine(s,c));
    return cache.get(c);
  });
  // 每条线每局最多前进一步。已有更短解时，跳过无法追平的组合。
  if(ms.some(mc=>mc.lb(mc.start)>base.length+limit))return null;
  let layer=[{ids:ms.map(m=>m.start),moves:[],cost:0}];
  const done=x=>x.ids.every((id,k)=>ms[k].nodes[id].end);
  for(let i=0;i<base.length;i++){
    if(layer.some(done)&&i>1)break;
    const {g,maps,fixed}=base[i], next=new Map();
    const store=x=>{
      const key=x.ids.join(),old=next.get(key);
      if(!old||x.cost<old.cost)next.set(key,x);
    };
    for(const x of layer){
      store(x);
      for(const m of (first&&i===0?[first]:maps)){
        const xs=[];
        ms.forEach((mc,k)=>{
          const y=mc.step(x.ids[k],m);
          if(y&&fits(fixed,y,s.cap))xs.push({...y,k});
        });
        if(!xs.length)continue;
        const options=groups(xs,s.cap);
        if(xs.length>1)options.push(...xs.map(x=>[x]));
        for(const set of options){
          const ids=x.ids.slice();
          set.forEach(y=>ids[y.k]=y.to);
          const map=g.m===ANY&&!set.some(y=>y.local)?ANY:m;
          const cost=x.cost+(map!==g.m ? .15 : 0)+.05*fixed.length*set.length+
            1.2*Math.max(0,[...fixed,...set].filter(y=>y.t.once).length-1);
          store({ids,cost,moves:x.moves.concat({i,m:map,items:set.map(toItem)})});
        }
      }
    }
    const rank=x=>x.ids.reduce((n,id,k)=>n+ms[k].nodes[id].r.reduce((a,b)=>a+b,0),0)+x.cost*.01;
    layer=[...next.values()].sort((a,b)=>rank(a)-rank(b)).slice(0,10);
  }
  let best=null;
  for(const x of layer){
    const extra=[];
    if(!done(x)){
      const cap=best?best.extra.length:limit;
      if(x.ids.some((id,k)=>ms[k].lb(id)>cap))continue;
      const remaining=ms.map((mc,k)=>({...mc,start:x.ids[k]}));
      const maxSteps=x.ids.reduce((n,id,k)=>n+ms[k].nodes[id].r.reduce((a,b)=>a+b,0),0);
      const r=search(remaining,s.cap,24,base.length?null:first,Math.min(cap,maxSteps));
      if(!r)continue;
      for(let y=r;y.from;y=y.from)extra.unshift({m:y.m,items:y.set.map(toItem),pre:[],after:[]});
    }
    if(!best||extra.length<best.extra.length||extra.length===best.extra.length&&x.cost<best.cost)best={...x,extra};
    if(!extra.length)break;
  }
  return best;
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
  const left=sidesOf(contracts).filter(c=>!cd(s,c));
  const must=left.filter(c=>wantOf(s,c)==='must'), opt=left.filter(c=>wantOf(s,c)==='ok');
  const have=stars(s,contracts), reach=have+[...must,...opt].reduce((n,c)=>n+c.star,0);
  const short=reach<contracts.need;
  const sets=have>=contracts.need?[[]]:short?[[...must,...opt]]:subsets(contracts.need-have,must,opt);
  const cache=new Map();
  let best;
  for(const cs of sets){
    const r=attachContracts(s,base,cs,cache,first,best?.extra.length??Infinity);
    if(!r)continue;
    const score=r.cost+effort(s,cs)+.18*r.moves.length+cs.filter(c=>c.tasks.some(t=>t.fr)).length*.8-cs.filter(c=>c.tasks.some(t=>t.o.some(o=>s.p[o.id]))).length;
    if(!best||r.extra.length<best.extra.length||r.extra.length===best.extra.length&&score<best.score)best={...r,cs,score};
  }
  if(!best)return null;
  for(const move of best.moves){
    const g=base[move.i].g;
    g.m=move.m;
    g.items.push(...move.items);
  }
  const tail=parts.at(-1).list;
  const gate=SEASON.beforeFinal?tail.findIndex(g=>g.items.some(i=>TASK[i.id]===final)):-1;
  tail.splice(gate<0?tail.length:gate,0,...best.extra);
  const collector=cur(s,mainOf(contracts));
  const contract={short,reach,chosen:best.cs.map(c=>c.id),list:[...best.moves,...best.extra],now:collector?[collector.id]:[]};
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
  const blocked=needsContracts({...s,stage:stage.id})&&!best.extra.length;
  const result={...current,chosen:current.chosen.concat(contract.chosen),now:current.now.concat(contract.now),
    contract,parts,total,merged:best.moves.length,extra:best.extra.length,blocked,
    incomplete:short||parts.some(p=>p.short)};
  if(first&&result.list[0]?.m!==first)return null;
  return result;
}
