const CHAIN={}, TASK={}, OBJ={};
STAGES.forEach(s=>s.chains.forEach(c=>{
  // 支线号按赛季表的顺序生成，和环节编号、存档 ID 分开。
  if(!s.pick&&!c.main)c.code??=s.id+'-'+(s.chains.filter(x=>!x.main).indexOf(c)+1);
  if(CHAIN[c.id])throw Error('任务线编号重复 '+c.id);
  c.s=s; CHAIN[c.id]=c;
  c.tasks.forEach((t,i)=>{
    t.id=c.id+(i+1); t.c=c; t.i=i;
    if(TASK[t.id])throw Error('任务编号重复 '+t.id);
    TASK[t.id]=t;
    t.o.forEach((o,j)=>{o.id=t.id+'.'+j; o.n=o.n||1; o.task=t; OBJ[o.id]=o});
    t.off=t.o.every(o=>KINDS[o.k].off);
    t.fight=t.o.some(o=>['pvp','bot','elite','guard','boss','act','bench','money'].includes(o.k)||o.min);
  });
}));
