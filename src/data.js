// 规划用的字段
//   m 可完成的地图（不写 = 任意地图）   a 区域，用来判断单局要跑几处
//   n 数量（默认 1）   k 类型，见 KINDS   ex 需成功撤离才计入
//   buy 进图前购买     bring 需携带进图
//   g 分组：同一环里不同组的目标不能在同一局完成（例如需要更换干员）
// 展示用的字段
//   v 动作，决定图标   h 标题   item 任务物品   q 品质   slots 物资格 [图标, 名称]
//   tags 条件标签 [[前缀, [标签]]]   min 单局收益下限（万）   unit 数量单位
// 任务字段
//   once 需单局完成   fr 撤离失败则重置   op 干员要求   ok 干员类别（判断冲突）
//   gear 装备要求     naked 不可携带武器、胸挂、背包

const DAM='零号大坝', BOW='长弓溪谷', AZ='AZ3', SPACE='航天基地', BKS='巴克什', TIDE='潮汐监狱', ANY='任意地图';
const MAPS=[DAM,AZ,BKS,SPACE,BOW,TIDE];
const MAPINFO={[DAM]:['机密','永夜'],[AZ]:['机密','超临界'],[BKS]:['机密','绝密'],[SPACE]:['机密','绝密'],[BOW]:['机密'],[TIDE]:['绝密'],[ANY]:['机密','绝密']};
// 官方地图工具的直达参数和默认打开的难度
const MAPTOOL={[DAM]:['daba','常规'],[BOW]:['cgxg','常规'],[SPACE]:['htjd','机密'],[BKS]:['bks','机密'],[TIDE]:['cxjy','绝密'],[AZ]:['az3','常规']};
const mapUrl=m=>`https://df.qq.com/cp/a20240729directory/?map=${MAPTOOL[m][0]}`;
// rate: 平均每局可推进的数量，用于估算局数
const KINDS={
  go:{name:'前往地点'}, ex:{name:'成功撤离'}, act:{name:'局内行动',rate:2}, bench:{name:'标杆行动',rate:1},
  loot:{name:'带出物资',rate:3}, gold:{name:'带出金色物资',rate:2}, box:{name:'搜索容器',rate:3}, money:{name:'累计收益',rate:50},
  bot:{name:'击败士兵',rate:6}, elite:{name:'击败特殊兵种',rate:3}, guard:{name:'击败首领卫队',rate:2}, boss:{name:'击败首领',rate:1},
  pvp:{name:'击败特战干员',rate:1}, skill:{name:'干员技能',rate:2}, play:{name:'完成战局',rate:1}, heal:{name:'治疗队友',rate:250},
  give:{name:'上交物品',off:1}, gun:{name:'上交改装枪械',off:1}, craft:{name:'特勤处制造',off:1}
};
const SONIC='声波定位装置', CRYPT='加密设备';
const BLUE='蓝色', PURPLE='紫色', GOLD='金色';
// 收集品类别
const ELEC='电子物品', INTEL='资料情报', FUEL='能源燃料', ART='工艺藏品', MED='医疗物品', TOOL='工具材料', HOME='家居物品';

const SHARE=['', ['与同任务队友共享进度']];
const list=x=>x==null?undefined:[].concat(x);
const tagsOf=x=>[['使用',x.use],['条件',x.need],['地点',x.at],['携带',x.carry],['说明',x.note]].filter(y=>y[1]).map(([a,b])=>[a,list(b)]).concat(x.share?[SHARE]:[]);
const mk=(base,x={})=>{const {use,need,at,carry,note,share,...r}=x;return {...base,tags:tagsOf(x),...r}};
const go=(m,a,h,v,item,x)=>mk({k:'go',m:[m],a,h,v,item},x);
const out=(m,x)=>mk({k:'ex',ex:1,m:list(m),v:'撤离',h:'成功撤离'},x);
const kill=(k,n,h,x)=>mk({k,n,v:'击败',h},x);
const pvp=(n,x)=>kill('pvp',n,'敌方特战干员',x);
const cats=(q,c)=>({q,h:(q?q+'及以上':'任意品质')+'收集品'+(c.length>1?'，类别任选':''),slots:c.map(y=>[y,y])});
const take=(k,n,q,c,x)=>mk({k,n,ex:1,v:'带出',...cats(q,c)},x);
const hand=(n,q,c)=>mk({k:'give',n,v:'上交',...cats(q,c)});
const give=name=>mk({k:'give',v:'上交',h:name});
const box=(n,...c)=>mk({k:'box',n,v:'搜索',h:'首次开启'+(c.length>1?'任一容器':''),slots:c.map(y=>[y,y])});
const act=(n,h,x)=>mk({k:'act',n,v:'行动',h:h||'任意局内行动'},x);
const bench=(n,m,x)=>mk({k:'bench',n,v:'标杆',h:'任意标杆行动',m},x);
const money=(n,x)=>mk({k:'money',n,ex:1,v:'收益',h:'累计带出收益',unit:'万'},x);
const craft=(...c)=>c.map(y=>mk({k:'craft',v:'制造',h:y}));
const gun=(h,...need)=>mk({k:'gun',v:'上交',h,tags:[]},{need});
const skill=(n,m,who,h,g)=>mk({k:'skill',n,m,g,v:'技能',h},{use:who,need:'绝密行动'});
const once={once:1}, fr={fr:1};
const T=(name,o,x)=>({name,o,...x});
const NAKED={...fr,naked:1,gear:'4 级及以上护甲与头盔，不可携带武器、胸挂、背包'};
const NORTH=[DAM,AZ,BOW];

const AVOID={
  pvp:{name:'击败特战干员',test:(t,o)=>o.k==='pvp'},
  boss:{name:'击败首领或卫队',test:(t,o)=>o.k==='boss'||o.k==='guard'},
  op:{name:'指定干员',test:t=>!!t.op},
  naked:{name:'无武器撤离',test:t=>!!t.naked},
  give:{name:'上交物品或枪械',test:(t,o)=>o.k==='give'||o.k==='gun'},
  craft:{name:'特勤处制造',test:(t,o)=>o.k==='craft'}
};
