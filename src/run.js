// 每次只操作排局器交给本局的目标。局外环节未完成时，后续目标只能预览。
let hideMarked=false;
const finishedStage=p=>stageDone(A.s,p.st)&&(p.st!==actions.at(-1)||stageDone(A.s,contracts));
const unlocked=item=>cur(A.s,TASK[item.id].c)===TASK[item.id];
const activeRun=()=>route.blocked?null:route.list[0];
const plannedAmount=o=>route.list[0].amounts[o.id];
const runGoals=()=>activeRun()?.items.filter(unlocked).flatMap(itemGoals)||[];
const taskKind=t=>t.c.s.pick?'契约':t.c.main?'主线':'支线';
const marked=o=>(A.tick[o.id]||0)>=plannedAmount(o);
function fillRun(id){
  const goals=runGoals().filter(o=>!id||o.task.id===id);
  const clear=id&&goals.every(marked);
  goals.forEach(o=>setTick(o.id,clear?0:Math.max(A.tick[o.id]||0,plannedAmount(o))));
}
function settlementBar(){
  if(!activeRun())return '';
  const goals=runGoals(), count=goals.filter(marked).length, any=goals.some(o=>A.tick[o.id]);
  if(!goals.length)return '';
  return `<div class="dock settle"><div class="wrap">
    <p>本局达标 <b class="used">${count} / ${goals.length}</b> <span class="soft small">按实际完成量结算</span></p>
    <button data-fill="" data-f="fill">按计划填入</button><button data-clear data-f="clear" ${any?'':'disabled'}>清空</button>
    <button data-end="0" data-f="end0">撤离失败</button><button class="go" data-end="1" data-f="end1">撤离成功</button>
  </div></div>`;
}
function changeMap(m){
  if(m===route.list[0].m)return false;
  if(Object.values(A.tick).some(Boolean)&&!confirm('换图会清空本局未结算的记录，是否继续？'))return false;
  A.map=m;A.tick={};return true;
}
function mapSelect(g){
  if(alternatives===null){
    alternatives=[{m:g.m,n:route.total}];
    for(const m of MAPS){
      if(m===g.m)continue;
      const p=campaign(A.s,m);
      if(p&&p.list[0]?.m===m)alternatives.push({m,n:p.total});
    }
  }
  if(alternatives.length<2)return '';
  return `<label class="switch">换图<select data-switchmap aria-label="更换地图，显示赛季预计总局数">${alternatives.map(({m,n})=>`<option value="${m}">${m} · 共 ${n} 局</option>`).join('')}</select></label>`;
}
function prep(g){
  const buys=new Map(), lines=new Set();
  g.items.forEach(item=>{
    const t=TASK[item.id];
    itemGoals(item).forEach(o=>{
      if(o.buy)buys.set(o.buy,(buys.get(o.buy)||0)+1);
      if(o.bring)lines.add('携带 '+o.bring);
      if(o.g&&t.op)lines.add('干员 '+(o.tags.find(([k])=>k==='使用')?.[1].join(' / ')||t.op));
    });
    if(t.op&&!itemGoals(item).some(o=>o.g))lines.add('干员 '+t.op);
    if(t.gear)lines.add(t.gear);
  });
  if(buys.size)lines.add('研发部门军需处购买 '+[...buys].map(([k,v])=>k+' ×'+v).join('、'));
  return [...lines];
}
function runBanner(g){
  const goals=g.items.flatMap(itemGoals), areas=[...new Set(goals.map(o=>o.a).filter(Boolean))];
  const tags=goals.flatMap(o=>o.tags.flatMap(([,v])=>v));
  const diff=tags.includes('绝密行动')?['绝密']:tags.includes('仅限机密行动')?['机密']:MAPINFO[g.m];
  return `<header class="band" style="--map:var(--${mapArt[g.m]?'p7-m1-'+mapArt[g.m]:'p3_img1'})">
    <div><div class="run-label">${route.st.label}　/　本局行动</div>
    <h2 class="big">${g.m}</h2><div class="diff">${diff.map(d=>`<span>${d}</span>`).join('')} <b>${g.items.length} 个任务 · ${goals.length} 项目标</b></div></div>
    <div class="map-actions">${MAPTOOL[g.m]?`<a href="${mapUrl(g.m)}" target="_blank" rel="noopener noreferrer">官方地图 ↗</a>`:''}${mapSelect(g)}</div>
  </header>
  ${areas.length?`<div class="areas"><b>涉及区域</b>${areas.map(a=>`<span>${a}</span>`).join('')}</div>`:''}`;
}
function taskBlock(item){
  const t=TASK[item.id], goals=itemGoals(item), ready=unlocked(item);
  const all=goals.every(marked), kind=taskKind(t);
  const visible=goals.filter(o=>!hideMarked||!marked(o));
  return `<section class="mission" data-kind="${kind}">
    <header><span class="type">${kind}</span><h3>${t.name}</h3>${limit(t)}
      ${ready?`<button data-fill="${item.id}" data-f="fill${item.id}">${all?'取消勾选':'本局达标'}</button>`:''}</header>
    ${ready?(visible.map(tickRow).join('')||'<p class="used">本局计划已达标</p>'):`<p class="gold small">先完成局外任务「${cur(A.s,t.c).name}」才可推进</p>${goals.map(stillRow).join('')}`}
  </section>`;
}
function offCard(){
  if(!route.now.length)return '';
  const required=route.now.filter(id=>!TASK[id].c.s.pick);
  const locked=activeRun()?.items.some(i=>!unlocked(i));
  const open=locked||route.blocked||openSet.has('off');
  return `<details class="outside" data-d="off" ${open?'open':''}><summary>局外任务 · ${route.now.length} <span class="soft small">${locked?'有本局前置，请先完成':required.length?'含 '+required.length+' 项行动任务':'收集者委托'}</span></summary>
    ${route.now.map(id=>{const t=TASK[id];return `<section><h3>${t.name}</h3>${t.o.map(fixRow).join('')}</section>`}).join('')}</details>`;
}
function queue(){
  const q=route.list.slice(route.blocked?0:1);
  if(!q.length)return '<p class="soft">本阶段暂无后续对局。</p>';
  return q.map((g,i)=>{
    const number=i+(route.blocked?1:2), key='run'+number, pre=g.pre.map(id=>TASK[id].name);
    if(SEASON.beforeFinal&&!stageDone(A.s,contracts)&&g.items.some(x=>TASK[x.id]===mainOf(actions.at(-1)).tasks.at(-1)))pre.unshift('完成委托与契约');
    return `<details class="future" data-d="${key}" ${openSet.has(key)?'open':''}>
      <summary><span class="num">${String(number).padStart(2,'0')}</span><b>${g.m}</b><span class="soft small">${g.items.length} 个任务</span>
        <span class="preview-names">${g.items.map(x=>TASK[x.id].name).join(' · ')}</span></summary>
      ${pre.length?`<p class="gold small">进图前完成 ${pre.join('、')}</p>`:''}
      ${prep(g).map(x=>`<p class="soft small">${x}</p>`).join('')}
      ${g.items.map(item=>{const t=TASK[item.id];return `<section><b>${taskKind(t)} · ${t.name}</b>${limit(t)}${itemGoals(item).map(o=>stillRow({...o,n:g.amounts[o.id]})).join('')}</section>`}).join('')}
    </details>`;
  }).join('');
}
function doneCard(){
  const next=actions[route.st.id];
  return `<section class="finish"><h2>${next?route.st.label+'已完成':'安全箱任务已完成'}</h2>
  ${next?`<button class="go" data-stage="${next.id}">进入${next.label}</button>`:'<p>请前往游戏内确认 3×3 安全箱奖励。</p>'}</section>`;
}
function viewPlan(){
  const g=activeRun(), p=route, tools=g?prep(g):[];
  const done=finishedStage(p);
  const contractNames=p.contract.chosen.map(id=>CHAIN[id].name);
  return `<div class="plan">
    <div class="stack">
      ${g?runBanner(g):''}
      ${shortCard(p.st,p)}${shortCard(contracts,p.contract)}
      ${tools.length?`<div class="kit"><b>入局准备</b>${tools.map(x=>`<p>${txt(x)}</p>`).join('')}</div>`:''}
      ${offCard()}
      ${g?`<div class="run-tools"><b>本局清单</b><span class="soft small">${g.items.filter(x=>TASK[x.id].fr).length?'撤离失败会重置部分进度':'按游戏内实际进度勾选'}</span><button data-hidegoals aria-pressed="${hideMarked}">${hideMarked?'显示全部':'隐藏达标项'}</button></div>`:''}
      ${done?doneCard():p.blocked?'<section class="finish"><h2>最终任务待解锁</h2><p>请先完成收集者委托和命运契约。</p></section>':g?g.items.map(taskBlock).join(''):'<p>暂无可排对局，请核对局外任务或调整支线意向。</p>'}
      ${logCard()}
    </div>
    <aside class="stack">
      <section class="brief"><div class="head"><h2>赛季规划</h2><button data-tab="side">调整意向</button></div>
        <div class="stats"><div><b>${p.list.length}</b>本阶段局数</div><div><b>${p.total}</b>${p.incomplete?'可排局数':'赛季剩余局数'}</div><div><b>${p.merged}</b>契约并行局数</div></div>
        <p class="soft small">${contractNames.length?'同步推进 · '+contractNames.join('、'):stars(A.s,contracts)>=contracts.need?'契约已达标':'尚未选择契约'}</p>
        ${p.extra?`<p class="gold small">还需单独安排 ${p.extra} 局契约</p>`:''}
        <details data-d="box" ${openSet.has('box')?'open':''}><summary>安全箱进度与目标日期</summary>${boxCard()}</details>
      </section>
      <section class="upcoming"><h2>后续行动</h2>${queue()}</section>
    </aside>
  </div>`;
}
