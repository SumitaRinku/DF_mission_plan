// node test.mjs  规划算法和导入逻辑的测试
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {core as src} from './season.mjs';
const names='campaign,setContract,itemGoals,SEASON,selectTrack,actionId,mainProgress,needsContracts,contracts,STAGES,CHAIN,TASK,OBJ,KINDS,MAPS,ANY,AVOID,newState,plan,altMaps,settle,encode,decode,recognize,setRing,td,cd,cur,stars,stageDone,STAGE,mainOf,sidesOf,wantOf,doneCount,clash';
const X=vm.runInThisContext(`(()=>{${src}\nreturn {${names}}})()`);
const {STAGES,CHAIN,TASK,OBJ,KINDS,MAPS,ANY,AVOID,newState,plan,altMaps,settle,encode,decode,recognize,setRing,td,cd,cur,stars,stageDone,STAGE,mainOf,sidesOf}=X;
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));

// 每个赛季的通用约束
assert.equal(STAGES.at(-1),X.contracts);
assert.equal(STAGES.filter(st=>st.pick).length,1);
assert.equal(mainOf(X.contracts).tasks.length,1);
assert.equal(mainOf(X.contracts).tasks[0].o.length,1);
STAGES.forEach((st,i)=>{
  assert.equal(st.id,i+1);
  assert.equal(st.chains.filter(c=>c.main).length,1);
  assert(st.chains.every(c=>c.tasks.length&&c.tasks.every(t=>t.o.length)));
  assert(sidesOf(st).reduce((n,c)=>n+c.star,0)>=st.need);
  assert(!plan(newState(),st.id).short);
});
const probe=newState();
X.selectTrack(probe,STAGES[0].id);
setRing(probe,mainOf(STAGES[0]),1);
X.selectTrack(probe,X.contracts.id);
const imported=decode(encode(probe));
assert.equal(X.actionId(imported),STAGES[0].id);
assert.equal(X.doneCount(imported,mainOf(STAGES[0])),1);
assert.equal(decode(encode(probe).replace(/^S[0-9]+-/,'S0-')),null);
if(X.SEASON.id===12){
assert.equal(CHAIN['2A'].code,'2-1');
assert.equal(CHAIN['3E'].code,'3-5');
assert.equal(CHAIN['3H'].code,'3-8');
assert(!CHAIN['5B'].code&&!CHAIN['3M'].code);
// 数据完整性：和 kkrb.net 的环数、星数一致
assert.deepEqual(STAGES.map(s=>mainOf(s).tasks.length),[7,8,8,6,1]);
assert.deepEqual(STAGES.map(s=>sidesOf(s).reduce((n,c)=>n+c.tasks.length,0)),[20,35,42,0,7]);
assert.deepEqual(STAGES.map(s=>sidesOf(s).reduce((n,c)=>n+c.star,0)),[10,24,33,0,7]);
}
for(const o of Object.values(OBJ)){assert(KINDS[o.k],o.id);(o.m||[]).forEach(m=>assert(MAPS.includes(m),o.id))}

// 按计划一局局打完，每局都全做成，应当正好按预计局数收工
function playPerfect(s,label){
  const p0=plan(s,s.stage); assert(p0.list,label);
  const t0=performance.now(); plan(s,s.stage); const ms=performance.now()-t0;
  let n=0, guard=0;
  while(!stageDone(s,STAGE(s.stage))){
    assert(guard++<200,label+' 没有收敛');
    const p=plan(s,s.stage);
    if(p.now.length){p.now.forEach(id=>TASK[id].o.forEach(o=>s.p[o.id]=o.n));continue}
    const g=p.list[0]; assert(g,label+' 空计划');
    const tick={}; g.items.forEach(i=>i.objs.forEach(id=>{const o=OBJ[id];tick[id]=TASK[i.id].once?o.n:Math.min(o.n,s.rate[o.k]||KINDS[o.k].rate||1)}));
    s=settle(s,g,tick,true).s; n++;
  }
  console.log(label.padEnd(22),'预计',String(p0.list.length).padStart(2),'实打',String(n).padStart(2),`${ms.toFixed(0)}ms`,p0.chosen.filter(id=>!CHAIN[id].main).map(id=>CHAIN[id].name+CHAIN[id].star).join(' '));
  assert(n<=p0.list.length+1,label+' 实打比预计多');
  return s;
}
for(let i=1;i<=STAGES.length;i++){const s=newState();s.stage=i;playPerfect(s,`阶段${i} 默认`)}
if(X.SEASON.id===12){
for(let i=1;i<=3;i++){const s=newState();s.stage=i;s.avoid=['pvp'];const p=plan(s,i);assert(!p.short);p.chosen.forEach(id=>CHAIN[id].main||CHAIN[id].tasks.forEach(t=>t.o.forEach(o=>assert.notEqual(o.k,'pvp'))));playPerfect(s,`阶段${i} 不打玩家`)}
{const s=newState();s.stage=2;s.avoid=['pvp','boss'];const p=plan(s,2);assert(p.short);assert.equal(p.reach,11)}
{const s=newState();s.stage=3;s.want={'3B':'must'};const p=plan(s,3);assert(p.chosen.includes('3B'));playPerfect(s,'阶段3 必做狙击')}
{const s=newState();s.stage=2;s.want=Object.fromEntries(sidesOf(STAGE(2)).map(c=>[c.id,'must']));playPerfect(s,'阶段2 全部必做')}

// 上次那份第三阶段进度：应当还是 8 局左右
{const s=newState();s.stage=3;s.avoid=['pvp'];[['3M',3],['3C',3],['3E',1],['3F',1],['3G',4],['3H',4]].forEach(([c,i])=>setRing(s,CHAIN[c],i));
 s.cap=4;const p=plan(s,3);console.log('旧进度 预计',p.list.length);p.list.forEach((g,i)=>console.log(' ',i+1,g.m,g.items.map(x=>TASK[x.id].name).join(' + ')));assert(p.list.length<=8);
 const alt=altMaps(s,3,p.chosen);assert(alt.length>=2);console.log('  换图',alt.map(x=>x.m+x.n).join(' '))}

}
// 同一局里不能有冲突，也不能超过区域上限（单个任务本身超过除外）
for(const cap of [2,3,4,9])for(let i=1;i<=STAGES.length;i++){const s=newState();s.stage=i;s.cap=cap;plan(s,i).list.forEach(g=>{
  const a=new Set(g.items.flatMap(x=>x.objs.map(id=>OBJ[id].a).filter(Boolean)));
  const one=Math.max(...g.items.map(x=>new Set(x.objs.map(id=>OBJ[id].a).filter(Boolean)).size));
  assert(a.size<=Math.max(cap,one));
  g.items.forEach(x=>{x.objs.forEach(id=>{const o=OBJ[id];assert(!o.m||o.m.includes(g.m))});g.items.forEach(y=>assert(!X.clash({t:TASK[x.id]},{t:TASK[y.id]})||x===y))});
})}

// 随机翻车：做一半、撤离失败、换图，都要能重排到完成
let seed=7; const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
let rounds=0;
for(let r=0;r<60;r++){
  let s=newState();s.stage=1+r%STAGES.length;s.cap=2+r%3;if(X.SEASON.id===12&&r%2&&s.stage<4)s.avoid=['pvp'];
  let n=0;
  while(!stageDone(s,STAGE(s.stage))){
    assert(n++<600,'随机测试没收敛');
    const p=plan(s,s.stage); assert(p.list&&!p.short);
    if(p.now.length){p.now.forEach(id=>TASK[id].o.forEach(o=>s.p[o.id]=o.n));continue}
    const g=p.list[0], tick={}, out=rnd()>.3;
    g.items.forEach(i=>TASK[i.id].o.forEach(o=>{if(rnd()>.25)tick[o.id]=Math.ceil(rnd()*o.n)}));
    const q=settle(s,g,tick,out).s;
    g.items.forEach(({id})=>{const t=TASK[id];if(t.once&&!td(q,t))assert(t.o.every(o=>!q.p[o.id]))});
    s=q; rounds++;
    assert.deepEqual(decode(encode(s)).p,s.p);
  }
}
console.log('随机翻车',rounds,'局全部能重排到完成');

if(X.SEASON.id===12){
// 委托与契约并行记录。进度码覆盖所有阶段，不能因为查看契约就丢主线。
{
 const s=newState();
 setRing(s,CHAIN['1A'],4);assert.equal(stars(s,STAGE(1)),0);
 setRing(s,CHAIN['1A'],5);assert.equal(stars(s,STAGE(1)),3);
 X.selectTrack(s,4);setRing(s,CHAIN['4M'],5);
 assert(X.needsContracts(s));
 X.selectTrack(s,5);s.p['5M1.0']=2;setRing(s,CHAIN['5B'],1);
 const d=decode(encode(s));assert.deepEqual(d.p,s.p);
 X.selectTrack(d,4);assert(X.needsContracts(d));
 setRing(d,CHAIN['5G'],1);assert(!X.needsContracts(d));
 X.setContract(d,CHAIN['5D'],'accepted');d.p['5D1.0']=150;
 const failed=settle(d,{items:[]},{},false).s;
 assert(!failed.p['5D1.0']);assert(cd(failed,CHAIN['5B']));
 const mixed=recognize('破碎音符\n生命线 已完成','doing');
 assert.equal(mixed.stage,3);assert.equal(mixed.rings['5B'],1);
 const old='S12-'+Buffer.from(JSON.stringify({v:12,s:3,c:{'3M':3},k:3})).toString('base64url');
 assert.equal(X.doneCount(decode(old),CHAIN['3M']),3);
}
// 进度码往返；坏数据不崩
{const s=newState();s.stage=3;setRing(s,CHAIN['3M'],3);setRing(s,CHAIN['3C'],5);s.p['3H1.0']=2;s.want={'3B':'no'};s.avoid=['pvp'];s.rate={pvp:2};
 const c=encode(s),d=decode('https://x.y/#'+c);assert.equal(X.doneCount(d,CHAIN['3M']),3);assert(cd(d,CHAIN['3C']));assert.equal(d.p['3H1.0'],2);same([d.want,d.avoid,d.rate,d.stage],[s.want,s.avoid,s.rate,s.stage]);console.log('进度码长度',c.length);
 assert.equal(decode('S12-'+'A'.repeat(40)),null);assert.equal(decode('随便写点'),null);
 const evil='S12-'+Buffer.from(JSON.stringify({v:12,s:99,c:{'3M':1e9,zz:1},o:{'3H1.0':-5},w:{'3B':'<img>'},a:['toString','pvp'],k:'x',r:{pvp:'<b>'},d:'<script>'})).toString('base64url');
 const e=decode(evil);assert.equal(e.stage,5);assert(cd(e,CHAIN['3M']));same(e.want,{});same(e.avoid,['pvp']);assert.equal(e.due,newState().due)}

// 识别游戏文字
{const r=recognize('赛季主线 破碎音符 0/3\n过河卒-2\n博物馆幽灵－4 进行中\n精致人生 5\n拾荒者-5 0/2\n在航天基地机密行动中，前往中控区二楼控制中心内指定地点','doing');
 same(Object.entries(r.rings).sort(),Object.entries({'3M':3,'3E':1,'3C':3,'3G':4,'3H':4}).sort());assert.equal(r.stage,3)}
{const r=recognize('破碎音付\n旧钢琴 已完成','doing');assert.equal(r.rings['3M'],3)} // 认错一个字
{const r=recognize('过河卒-3','done');assert.equal(r.rings['3E'],3)}
{const r=recognize('博物强识：风卷残云 2','doing');assert.equal(r.rings['3H'],1)}
{assert.equal(recognize('今天天气不错\n去吃饭','doing'),null)}
}
for(const t of Object.values(TASK)){const r=recognize(t.name,'doing');assert(r,t.name);assert.equal(r.rings[t.c.id],t.i,t.name)}
// 每种收集品要求都应有符合最低品质和更高品质的带图示例
const catalogue=JSON.parse(fs.readFileSync(new URL('./src/items.json',import.meta.url),'utf8'));
const catalogueCode=fs.readFileSync(new URL('./src/catalogue.js',import.meta.url),'utf8');
const {taskItems,qualities}=vm.runInThisContext(`(ITEMS=>{${catalogueCode};return {taskItems,qualities}})`)(catalogue);
const grades=['蓝色','紫色','金色','红色'];
const keys=new Set();
for(const [id,name,c,q,note] of catalogue){
  assert(/^\d+$/.test(id)&&name&&c&&qualities.includes(q));
  assert(!/[<>"]/.test([name,c,note].join('')));
  const key=[id,name,c,q].join('/');
  assert(!keys.has(key),key);
  keys.add(key);
  if(id==='15110400014'&&note?.includes('原图缺失'))continue;
  const img=fs.readFileSync(new URL('./src/items/'+id+'.webp',import.meta.url));
  assert.equal(img.toString('ascii',8,12),'WEBP');
}
for(const o of Object.values(OBJ).filter(o=>o.q)){
  assert(o.slots?.length&&grades.includes(o.q),o.id);
  for(const [,name] of o.slots){
    const allowed=grades.slice(grades.indexOf(o.q));
    const rows=taskItems(name,o.q);
    same(rows,catalogue.filter(([,,c,q,note])=>!note&&c===name&&allowed.includes(q)));
    for(const q of allowed)assert(rows.some(r=>r[3]===q),name+q);
  }
}
assert(taskItems('电子物品','紫色').some(r=>r[1]==='间谍笔'));
assert(taskItems('资料情报','金色').some(r=>r[1]==='雷斯的乐谱本'));
assert(!taskItems('资料情报','紫色').some(r=>r[1]==='袖珍录像带'));
assert.equal(taskItems('电子物品','未知').length,0);
// 逐局执行跨阶段路线，检查并行契约、冲突、前置和预计总数。
if(X.SEASON.id===12){
  // 所有有序契约组合均逐局回放。已接取优先，未完成前不得穿插另一份。
  const pool=sidesOf(X.contracts);
  for(const first of pool)for(const second of pool){
    if(first===second)continue;
    let s=newState();
    s.want[first.id]='no';
    s.want[second.id]='must';
    X.setContract(s,first,'accepted');
    for(const c of pool)if(c!==first&&c!==second)X.setContract(s,c,'locked');
    s=decode(encode(s));
    assert.equal(s.accepted,first.id);
    assert.equal(s.locked.length,pool.length-2);
    const p=X.campaign(s);
    same(p.contract.chosen,[first.id,second.id]);
    assert.equal(p.total,p.parts.flatMap(part=>part.list).length);
    for(const g of p.parts.flatMap(part=>part.list)){
      const items=g.items.filter(x=>TASK[x.id].c.s.pick);
      assert(items.length<=1);
      if(!items.length)continue;
      const c=TASK[items[0].id].c;
      assert.equal(c,cd(s,first)?second:first);
      s=settle(s,{items},g.amounts,true).s;
      assert.equal(s.accepted,cd(s,c)?null:c.id);
    }
    assert(cd(s,first)&&cd(s,second));
  }
  {
    const s=newState(),a=CHAIN['5D'],b=CHAIN['5E'];
    s.p['5D1.0']=100;s.p['5E1.0']=1;
    X.setContract(s,a,'accepted');
    X.setContract(s,b,'accepted');
    assert.equal(s.accepted,b.id);
    assert.equal(s.p['5D1.0'],100);
    const failed=settle(s,{items:[]},{},false).s;
    assert.equal(failed.p['5D1.0'],100);
    assert(!failed.p['5E1.0']);
    assert.equal(failed.accepted,b.id);
    X.setContract(s,b,'locked');
    assert(!s.accepted);
    assert.equal(X.wantOf(s,b),'no');
    for(const c of pool)X.setContract(s,c,'locked');
    s.stage=4;setRing(s,CHAIN['4M'],5);
    const p=X.campaign(s);
    assert(p.blocked&&p.contract.short&&!p.contract.chosen.length);
    X.setContract(s,a,'open');
    assert.equal(X.wantOf(s,a),'ok');
    s.rate.money=1;
    assert.equal(X.campaign(s).extra,500);
  }
  for(const must of [[],['5F','5A'],['5D','5C'],['5E','5G']]){
    let s=newState(),runs=0,merged=0;
    s.want=Object.fromEntries(must.map(id=>[id,'must']));
    const start=X.campaign(s);
    const separate=STAGES.reduce((n,st)=>n+plan(s,st.id).list.length,0);
    assert(start.total<=separate);
    assert(start.merged>0);
    assert(must.every(id=>start.contract.chosen.includes(id)));
    for(let j=0;j<140;j++){
      const p=X.campaign(s);
      if(p.now.length){
        for(const id of p.now)for(const o of TASK[id].o)s.p[o.id]=o.n;
        continue;
      }
      if(stageDone(s,p.st)&&p.st!==STAGES.at(-2)){s.stage++;continue}
      if(!p.list.length)break;
      assert(!p.blocked);
      const g=p.list[0], tick={};
      const tasks=g.items.map(i=>TASK[i.id]);
      assert(tasks.filter(t=>t.c.s.pick).length<=1);
      if(tasks.some(t=>t.c.s.pick)&&tasks.some(t=>!t.c.s.pick))merged++;
      if(tasks.includes(mainOf(STAGES.at(-2)).tasks.at(-1)))assert(stageDone(s,X.contracts));
      for(const item of g.items){
        const t=TASK[item.id];
        assert.equal(cur(s,t.c),t);
        assert(tasks.every(other=>other===t||!X.clash({t},{t:other})));
        assert(new Set(X.itemGoals(item).map(o=>o.g).filter(Boolean)).size<=1);
        for(const o of X.itemGoals(item)){
          assert(!o.m||o.m.includes(g.m));
          assert.equal(g.amounts[o.id],Math.min(o.n-(s.p[o.id]||0),t.once?o.n:KINDS[o.k].rate||1));
          tick[o.id]=g.amounts[o.id];
        }
      }
      s=settle(s,g,tick,true).s;runs++;
    }
    assert(stageDone(s,X.contracts)&&stageDone(s,STAGES.at(-2)));
    assert.equal(runs,start.total);assert(merged>0);
    console.log('契约合排',must.join('+')||'默认','独立估算',separate,'合排',runs,'并行',merged);
  }
  const s=newState();
  s.want={'5A':'no','5E':'must'};
  X.selectTrack(s,X.contracts.id);
  const p=X.campaign(s);
  assert.equal(p.st.id,1);
  assert(!p.contract.chosen.includes('5A'));
  const g=p.list.find(g=>g.items.some(i=>i.id==='5E1'));
  assert(g);
  const bad=settle(s,g,{'5E1.0':1,'5E1.1':1},true);
  assert(!bad.s.p['5E1.1']);
  const forced=X.campaign(s,p.list[0].m);
  assert.equal(forced.list[0].m,p.list[0].m);
  s.stage=4;setRing(s,CHAIN['4M'],5);
  setRing(s,CHAIN['5B'],1);setRing(s,CHAIN['5G'],1);
  assert(X.campaign(s).blocked);
  s.p['5M1.0']=2;assert(!X.campaign(s).blocked);
}
console.log('全部通过');
