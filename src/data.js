// S12「微光」赛季任务数据
// 依据 kkrb.net 的 S12 赛季任务页整理（2026-12-27）。
// 换赛季时重写这个文件，然后运行 python tools/font.py 和 node build.mjs。
// 任务和目标的顺序决定它们的编号，已发布的赛季不要调换顺序，否则玩家的旧进度会对不上。
//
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

const SHARE=['', ['队友共享进度']];
const list=x=>x==null?undefined:[].concat(x);
const tagsOf=x=>[['使用',x.use],['条件',x.need],['地点',x.at],['携带',x.carry],['说明',x.note]].filter(y=>y[1]).map(([a,b])=>[a,list(b)]).concat(x.share?[SHARE]:[]);
const mk=(base,x={})=>{const {use,need,at,carry,note,share,...r}=x;return {...base,tags:tagsOf(x),...r}};
const go=(m,a,h,v,item,x)=>mk({k:'go',m:[m],a,h,v,item},x);
const out=(m,x)=>mk({k:'ex',ex:1,m:list(m),v:'撤离',h:'成功撤离'},x);
const kill=(k,n,h,x)=>mk({k,n,v:'击败',h},x);
const pvp=(n,x)=>kill('pvp',n,'敌方特战干员',x);
const cats=(q,c)=>({q,h:(q?q+'及以上':'任意品质')+'收集品'+(c.length>1?'，任一类别':''),slots:c.map(y=>[y,y])});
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

const STAGES=[
{id:1,name:'萤火初现',label:'第一阶段',need:6,chains:[
  {id:'1M',name:'萤火初现',main:1,tasks:[
    T('恢复出勤',[out(null,{min:30})]),
    T('初显锋芒',[kill('bot',5,'敌方士兵',{use:['突击步枪','轻机枪','射手步枪']})]),
    T('物资整备',[take('loot',3,PURPLE,[FUEL,INTEL,ELEC])]),
    T('前线侦察',[hand(2,PURPLE,[ELEC]),hand(2,PURPLE,[INTEL])]),
    T('失控脑机',[go(DAM,'坝顶','坝顶小屋','获取','黑市脑机交易单'),go(DAM,'坝顶','坝顶指挥所','回溯','作战终端')]),
    T('黑心博士',[go(AZ,'老科学院','老科学院控制中心','获取','患者医疗记录'),go(AZ,'老科学院','老科学院控制中心','回溯','作战终端'),out(AZ,{a:'老科学院',carry:'患者医疗记录'})],once),
    T('药师亚尼',[go(BKS,'老城区','老城区樱桃小镇民房','获取','药物采购单'),go(BKS,'老城区','老城区樱桃小镇民房','回溯','收音机'),go(BKS,'集市','巴克什集市餐厅','回溯','阿尔诺的曲谱')])]},
  {id:'1A',name:'配给运用作战',ring:'深度定制',star:3,tasks:[
    T('深度定制-1',[kill('bot',5,'敌方士兵',{use:'轻机枪'})]),
    T('深度定制-2',[kill('elite',5,'特殊兵种',{use:'冲锋枪'})]),
    T('深度定制-3',[pvp(2)],{gear:'3 级及以上阿萨拉风格护甲'}),
    T('深度定制-4',[pvp(2,{use:['突击步枪','射手步枪']})],{gear:'3 级及以下护甲'}),
    T('深度定制-5',[pvp(3)],{gear:'入局装备价值 40 万及以上'})]},
  {id:'1B',name:'再难告别',star:3,tasks:[
    T('再难告别-1',[go(DAM,'水泥厂','水泥厂入口岗亭','获取','怪异合照'),go(DAM,'水泥厂','水泥厂宿舍一楼','回溯','信笺')]),
    T('再难告别-2',[go(DAM,'行政楼西楼','行政楼西楼入口岗亭','获取','手工吊坠'),go(DAM,'行政楼西楼','行政楼西楼旁建筑工地','回溯','信笺')]),
    T('再难告别-3',[go(DAM,'野外','野外阿萨拉营地','回溯','信笺'),mk({k:'play',n:2,m:[DAM],v:'战局',h:'完成战局，不限胜负'},{use:'蝶'})],{op:'蝶',ok:'蝶'}),
    T('再难告别-4',[go(DAM,'野外','野外集装箱房','回溯','信笺'),go(DAM,'变电站','主变电站指定房间','放置','医疗道具类收集品',{q:BLUE,slots:[[MED,MED]],bring:'蓝色及以上医疗道具 1 件'}),go(DAM,'变电站','副变电站宿舍','放置','家居物品类收集品',{q:BLUE,slots:[[HOME,HOME]],bring:'蓝色及以上家居物品 1 件'})]),
    T('再难告别-5',[go(DAM,'游客中心','游客中心中央喷泉','回溯','信笺'),go(DAM,'游客中心','游客中心前台','获取','旧风铃'),out(DAM,{a:'游客中心',carry:'旧风铃'})],once)]},
  {id:'1C',name:'逃脱艺术：基础',ring:'战略转进',star:2,tasks:[
    T('战略转进-1',[out([DAM,AZ,BOW])]),
    T('战略转进-2',[out([DAM,AZ],{at:'付费撤离点'})]),
    T('战略转进-3',[money(65)]),
    T('战略转进-4',[out([BKS,SPACE,AZ],{min:55})]),
    T('战略转进-5',[out(null,{min:75}),mk({k:'loot',n:3,ex:1,v:'带出',h:'局内获取的防具或头盔，任意品质',slots:[['护甲','护甲'],['头盔','头盔']]})],once)]},
  {id:'1D',name:'保障有力',star:2,tasks:[
    T('保障有力：配件',craft('M157 火控光学系统')),
    T('保障有力：防护',craft('GN 重型头盔','精密头盔维修包')),
    T('保障有力：医疗',craft('感知强化剂','黑鹰野战胸挂')),
    T('保障有力：火力',craft('5.45x39mm BS')),
    T('保障有力：磐石',craft('高级护甲维修组合'))]}
]},
{id:2,name:'风中之焰',label:'第二阶段',need:12,chains:[
  {id:'2M',name:'风中之焰',main:1,tasks:[
    T('求医问诊',[go(DAM,'水泥厂','水泥厂地下通道房间','获取','破碎药物样本'),go(DAM,'建筑工地','建筑工地民房','回溯','收音机')]),
    T('静息之花',[mk({k:'loot',n:3,m:[AZ],v:'收集',...cats(PURPLE,[MED,INTEL])}),go(AZ,'海水处理区','海水处理区地下通道','回溯','病历本')]),
    T('拾取希望',[go(BKS,'蓝调山城','老城区蓝调山城民房','获取','亚尼日记-1'),go(BKS,'蓝调山城','老城区蓝调山城民房','回溯','录音带'),go(BKS,'蓝调山城','老城区蓝调山城边缘','回溯','阿尔诺的曲谱')]),
    T('封城',[go(AZ,'海水处理区','海水处理外围码头','回溯','录音带'),go(AZ,'海水处理区','海水处理外围码头','获取','亚尼日记-2')]),
    T('夺命父子',[go(DAM,'北部集装箱','北部集装箱区域','回溯','军情录音'),go(DAM,'北部集装箱','北部集装箱区域','获取','哈夫克证件'),out(DAM,{a:'北部集装箱',carry:'哈夫克证件'})],once),
    T('钟表匠克劳斯',[go(AZ,'火电站','应急火电站','获取','钟表匠档案'),go(AZ,'后处理厂','后处理厂','回溯','录音带'),act(2,null,{m:[AZ]})]),
    T('沙尘暴',[go(BKS,'老城区','老城区民房天台','回溯','作战电台'),go(BKS,'老城区','老城区民房天台','获取','自制防护面罩'),act(2,null,{m:[BKS]})]),
    T('潜伏',[out(null,{min:75}),take('gold',3,GOLD,[INTEL,ELEC])],once)]},
  {id:'2A',name:'披坚执锐',star:5,tasks:[
    T('统治力',[pvp(3)],{gear:'5 级及以上护甲与头盔'}),
    T('锋线前卫',[pvp(3,{use:['突击步枪','轻机枪'],need:'操控速度 65 及以上'})]),
    T('抵近射击',[pvp(3,{use:['冲锋枪','霰弹枪'],need:'装配爆闪手电'})]),
    T('咬紧牙关',[pvp(2,{need:'禁用止痛药品'})],fr),
    T('观光客',[out([BKS,SPACE]),out([DAM,AZ])],NAKED)]},
  {id:'2B',name:'寻味阿萨拉',star:4,tasks:[
    T('寻味阿萨拉-1',[go(DAM,'游客中心','游客中心接待室','回溯','收音机'),go(DAM,'游客中心','游客中心','回溯','收音机'),go(DAM,'行政楼','行政楼东侧仓库后方大垃圾箱旁','获取','传统烤肉菜单')]),
    T('寻味阿萨拉-2',[go(BKS,'蓝汀旅馆','蓝汀旅馆二楼','获取','私人菜谱'),go(BKS,'蓝汀旅馆','蓝汀旅馆','回溯','收音机'),go(BKS,'大浴场','大浴场一楼','获取','阿萨拉改良菜')]),
    T('寻味阿萨拉-3',[go(AZ,'运输仓库','运输仓库旁河岸石墩','获取','打开的牛肉罐头'),go(AZ,'运输仓库','运输仓库附近','回溯','收音机'),go(AZ,'运输仓库','河岸边运输仓库后方货架','获取','阿萨拉特色调料')]),
    T('寻味阿萨拉-4',[go(DAM,'军营','阿萨拉军营卡车旁','回溯','收音机'),go(DAM,'管道区域','管道区域道路尽头','获取','试吃份馅饼'),out(DAM,{a:'管道区域',carry:'试吃份馅饼'})],once),
    T('寻味阿萨拉-5',[go(AZ,'仿星器','仿星器研究所','回溯','阿尔诺的曲谱'),go(AZ,'老科学院','老科学院二楼会客处','回溯','收音机'),go(AZ,'老科学院','老科学院二楼会客处','获取','餐厅留言簿'),out(AZ,{a:'老科学院',carry:'餐厅留言簿'})],once)]},
  {id:'2C',name:'常胜冠军',star:4,tasks:[
    T('常胜冠军-1',[go(DAM,'军营','阿萨拉军营二楼','回溯','收音机'),go(DAM,'军营','军营通往行政楼的管道入口墙面','获取','搏击宣传单')]),
    T('常胜冠军-2',[go(DAM,'管道区域','管道区域','获取','空药瓶'),go(DAM,'管道区域','管道区域','获取','可疑收据'),go(DAM,'建筑工地','军营旁建筑工地小房间','回溯','卫星电话')]),
    T('常胜冠军-3',[go(DAM,'水泥厂','水泥厂旁桥下','回溯','卫星电话'),take('loot',3,BLUE,[INTEL,MED],{m:[DAM]})]),
    T('常胜冠军-4',[go(BKS,'大浴场','大浴场一楼会客处','回溯','收音机'),kill('bot',5,'敌方士兵',{m:[BKS],a:'老城区',at:'老城区',share:1})]),
    T('常胜冠军-5',[go(BKS,'阿萨拉营地','阿萨拉营地脚手架上方','回溯','摄像头'),go(BKS,'阿萨拉营地','阿萨拉营地','获取','冠军扳指'),out(BKS,{a:'阿萨拉营地',carry:'冠军扳指'})],once)]},
  {id:'2D',name:'搜索与歼灭',star:3,tasks:[
    T('搜索与歼灭-1',[give('核电池'),give('袖珍录像带')]),
    T('搜索与歼灭-2',[pvp(2,{use:['6.8x51 弹药武器','7.62x39 弹药武器']})],{op:'突击或侦察类干员',ok:'A'}),
    T('搜索与歼灭-3',[pvp(2,{use:['突击步枪','射手步枪'],need:'装配全息瞄准镜'})],{op:'突击或侦察类干员',ok:'A'}),
    T('搜索与歼灭-4',[pvp(2,{use:['威龙','疾风'],g:1}),money(100,{use:['骇爪','银翼'],g:2})],{op:'威龙或疾风，骇爪或银翼',ok:'A'}),
    T('搜索与歼灭-5',[act(3),out(null)],{...once,op:'突击或侦察类干员',ok:'A'})]},
  {id:'2E',name:'控制与保障',star:3,tasks:[
    T('控制与保障-1',[give('外接数据卡'),give('起舞的女郎挂饰')]),
    T('控制与保障-2',[pvp(2,{use:['5.45x39 弹药武器','9x39 弹药武器']})],{op:'工程或支援类干员',ok:'B'}),
    T('控制与保障-3',[act(1,'淘汰高价值目标'),act(1,'破坏物资室铁门'),act(2,'清理目标区域敌人')],{op:'工程或支援类干员',ok:'B'}),
    T('控制与保障-4',[out(null,{min:75,use:['液氮','牧羊人'],g:1}),mk({k:'heal',n:500,v:'治疗',h:'对队友造成治疗',unit:'点'},{use:['蜂医','蝶'],g:2})],{op:'液氮或牧羊人，蜂医或蝶',ok:'B'}),
    T('控制与保障-5',[bench(1),out(null)],{...once,op:'工程或支援类干员',ok:'B'})]},
  {id:'2F',name:'博物强识：基础收集',ring:'博物强识',star:3,tasks:[
    T('博物强识-1',[take('loot',5,PURPLE,[MED,TOOL])]),
    T('博物强识-2',[take('loot',3,PURPLE,[ART,HOME])]),
    T('博物强识-3',[take('loot',5,PURPLE,[ELEC])]),
    T('博物强识-4',[take('gold',5,GOLD,[FUEL,INTEL])]),
    T('博物强识-5',[take('gold',1,GOLD,[MED]),take('loot',2,PURPLE,[INTEL]),take('gold',1,GOLD,[ART])],fr)]},
  {id:'2G',name:'清洁工作',ring:'清道夫',star:2,tasks:[
    T('清道夫-1',[kill('bot',18,'敌方士兵',{share:1})]),
    T('清道夫-2',[kill('elite',10,'特殊兵种',{share:1})]),
    T('清道夫-3',[kill('elite',8,'阿萨拉卫队特殊兵种',{share:1}),kill('elite',8,'哈夫克特殊兵种',{share:1})]),
    T('清道夫-4',[kill('guard',6,'首领卫队',{share:1})]),
    T('清道夫-5',[kill('boss',1,'任意首领',{share:1})])]}
]},
{id:3,name:'暗夜传火',label:'第三阶段',need:14,chains:[
  {id:'3M',name:'暗夜传火',main:1,tasks:[
    T('特别响，非常近',[go(SPACE,'宿舍区','宿舍区房间','获取','钟表匠作战日志-1'),go(SPACE,'宿舍区','宿舍区房间','回溯','军情录音')]),
    T('旧钢琴',[go(AZ,'运输仓库','运输仓库前方塔吊旁车辆','获取','亚尼日记-3'),go(AZ,'运输仓库','运输仓库附近建筑','回溯','录音带'),go(AZ,'火电站','应急火电站','回溯','阿尔诺的曲谱')]),
    T('星光与篝火',[bench(1,[DAM,AZ,BOW]),out([BKS,SPACE],{need:'开局 15 分钟内'})]),
    T('破碎音符',[go(SPACE,'中控区','中控区二楼控制中心','回溯','军情录音'),go(SPACE,'中控区','中控区二楼仓库货架','获取','钟表匠作战日志-2'),go(SPACE,'中控区','中控区室外沙地','放置',SONIC,{buy:SONIC})]),
    T('对错难分',[go(BKS,'阿萨拉营地','阿萨拉营地','获取','罗米修斯的手写信'),go(BKS,'阿萨拉营地','阿萨拉营地','回溯','录音带'),out(BKS,{min:50})]),
    T('风沙里的琴音',[go(AZ,'海水处理区','海水处理区外围','回溯','哈夫克便携终端'),go(AZ,'海水处理区','海水处理区外围','放置',SONIC,{buy:SONIC}),go(AZ,'石棺','石棺核心区一楼','放置',SONIC,{buy:SONIC}),go(AZ,'乏燃料处理厂','乏燃料处理厂内部','放置',SONIC,{buy:SONIC})],once),
    T('侦察火力',[go(SPACE,'水平试车场','水平试车场建筑内','回溯','哈夫克便携终端'),go(SPACE,'水平试车场','水平试车场建筑内','获取','钟表匠作战日志-3'),go(SPACE,'码头','码头会客间','回溯','阿尔诺的曲谱'),kill('bot',5,'哈夫克士兵',{m:[SPACE],share:1})]),
    T('折返',[go(AZ,'老科学院','老科学院二楼控制中心','获取','作战录像带'),go(AZ,'老科学院','老科学院二楼控制中心','回溯','哈夫克便携终端'),out(AZ,{a:'老科学院',carry:'作战录像带'})],once)]},
  {id:'3A',name:'战斗专家：金枪客',ring:'金枪客',star:5,tasks:[
    T('金枪客-1',[gun('K437 突击步枪','后坐力控制 50 及以上','据枪稳定性 60 及以上')]),
    T('金枪客-2',[pvp(3,{use:'K437 突击步枪'})],{gear:'入局装备价值 75 万及以上'}),
    T('金枪客-3',[gun('AN94 突击步枪','装配任意枪管')]),
    T('金枪客-4',[pvp(3,{use:'AN94 突击步枪'})],{gear:'入局装备价值 75 万及以上'}),
    T('金枪客-5',[gun('PKM 通用机枪','后坐力控制 40 及以上')]),
    T('金枪客-6',[pvp(3,{use:'PKM 通用机枪'})],{gear:'入局装备价值 75 万及以上'}),
    T('金枪客-7',[pvp(1,{use:'K437 突击步枪',g:1}),pvp(1,{use:'AN94 突击步枪',g:2}),pvp(1,{use:'PKM 通用机枪',g:3})],fr)]},
  {id:'3B',name:'战斗专家：狙击精英',ring:'狙击精英',star:5,tasks:[
    T('狙击精英-1',[pvp(3,{use:['射手步枪','栓动狙击步枪']})]),
    T('狙击精英-2',[pvp(3,{use:'栓动狙击步枪',need:'装配可变倍率瞄准镜'})]),
    T('狙击精英-3',[pvp(3,{use:['M700 狙击步枪','杠杆式步枪','SKS 射手步枪','M14 射手步枪']})]),
    T('狙击精英-4',[pvp(3,{use:['射手步枪','栓动狙击步枪'],need:'距离 30 米以上'})]),
    T('狙击精英-5',[pvp(1,{use:'R93 狙击步枪',g:1}),pvp(1,{use:'M14 射手步枪',g:2}),pvp(1,{use:'手枪',g:3})],fr)]},
  {id:'3C',name:'博物馆幽灵',star:5,tasks:[
    T('博物馆幽灵-1',[go(BKS,'阿坦亚遗址','阿坦亚遗址附近','调查','指定地点'),go(BKS,'停车场','停车场附近','调查','指定地点'),go(BKS,'集市','巴克什集市附近','调查','指定地点')]),
    T('博物馆幽灵-2',[go(BKS,'博物馆','博物馆通向二楼的楼梯','回溯','摄像头'),go(BKS,'博物馆','博物馆地下机房','回溯','卫星电话')]),
    T('博物馆幽灵-3',[go(BKS,'博物馆','博物馆一楼圆桌','回溯','卫星电话'),mk({k:'skill',m:[BKS],v:'技能',h:'使用高级声波探测装置'},{use:'回响'}),go(BKS,'博物馆','博物馆后方民房窗边','回溯','望远镜')],{op:'回响',ok:'回响'}),
    T('博物馆幽灵-4',[go(BKS,'博物馆','集市旁大道大垃圾箱旁','获取','008 运行日志-1'),go(BKS,'博物馆','博物馆后方民房','回溯','军情录音')]),
    T('博物馆幽灵-5',[go(DAM,'行政楼','通向行政楼的关口处二楼房屋','回溯','收音机'),go(DAM,'行政楼','行政楼二楼走廊办公桌前','获取','008 运行日志-2'),go(AZ,'仿星器','仿星器研究所','回溯','阿尔诺的曲谱')])]},
  {id:'3D',name:'战斗专家：区域猎手',ring:'区域猎手',star:4,tasks:[
    T('区域猎手：行动开始',[pvp(3,{m:[DAM,BKS,AZ]})]),
    T('区域猎手：零号大坝',[pvp(3,{m:[DAM],a:'零号大坝东部',at:['主变电站','副变电站','游客中心']})]),
    T('区域猎手：巴别塔',[pvp(3,{m:[BKS],a:'巴别塔',at:'巴别塔区域'})]),
    T('区域猎手：AZ3',[pvp(3,{m:[AZ],a:'石棺',at:['石棺','汽轮机室','应急火电站','老科学院']})]),
    T('我心永恒',[pvp(2)],{...fr,gear:'不可装备护甲'})]},
  {id:'3E',name:'过河卒',star:4,tasks:[
    T('过河卒-1',[go(AZ,'废水堆放区','废水堆放区','回溯','卫星电话'),go(AZ,'水道','核电站水道附近','获取',CRYPT)]),
    T('过河卒-2',[go(AZ,'老科学院','老科学院一楼机房','放置',CRYPT,{buy:CRYPT}),go(AZ,'乏燃料处理厂','乏燃料处理厂一楼会客处','回溯','卫星电话')]),
    T('过河卒-3',[go(AZ,'运输仓库','运输仓库控制台','放置',CRYPT,{buy:CRYPT}),go(AZ,'运输仓库','运输仓库员工工作间','回溯','卫星电话')]),
    T('过河卒-4',[go(SPACE,'中控区','中控楼二楼会客处沙发旁','回溯','卫星电话'),go(SPACE,'中控区','中控楼前运输车内','获取','微型炸弹'),go(SPACE,'工业区','工业区轨道','放置','微型炸弹')],once),
    T('过河卒-5',[go(SPACE,'宿舍区','宿舍区指定房间','回溯','卫星电话'),go(SPACE,'宿舍区','宿舍区指定房间','获取','神秘留言'),out(SPACE,{a:'宿舍区',carry:'神秘留言'})],once)]},
  {id:'3F',name:'逃脱艺术：金蝉脱壳',ring:'金蝉脱壳',star:4,tasks:[
    T('逃脱艺术：自掏腰包',[out(NORTH,{n:2})]),
    T('逃脱艺术：金蝉脱壳',[out(DAM,{at:'维修通道撤离点（丢包）',note:'仅限机密行动'}),out(AZ,{at:['核岛防波堤','海水处理卸货区','石棺后方丢包点'],note:'石棺后方仅超临界行动开放'}),out(SPACE,{at:'试车场撤离点（丢包）'})]),
    T('逃脱艺术：接力棒',[out([DAM,BOW],{at:'任意拉闸撤离点'}),out(BKS,{at:['浴场拉闸撤离点','巴别塔前拉闸撤离点']}),out(SPACE,{at:'直升机拉闸撤离点'})]),
    T('逃脱艺术：大干一票',[out(AZ,{at:'石棺电梯撤离点',note:'需完成紧急停堆行动'}),out(BKS,{at:'巴别塔塔顶撤离点',note:'需上交身份牌'})]),
    T('逃脱艺术：唯我独尊',[out(SPACE,{at:['火箭撤离点','直升机拉闸撤离点'],note:'火箭撤离点需完成飞升者行动'}),out(AZ,{at:['石棺电梯撤离点','石棺后方撤离点'],note:'石棺电梯需完成紧急停堆行动'})],NAKED)]},
  {id:'3G',name:'博物强识：精致人生',ring:'精致人生',star:3,tasks:[
    T('精致人生-1',[take('loot',5,PURPLE,[ART,FUEL,MED])]),
    T('精致人生-2',[box(6,'弹药箱','大武器箱')]),
    T('精致人生-3',[take('gold',5,GOLD,[INTEL,HOME,ELEC])]),
    T('精致人生-4',[box(4,'手提箱')]),
    T('精致人生-5',[box(1,'小保险箱'),box(1,'航空储物箱'),box(1,'保险箱')],once)]},
  {id:'3H',name:'博物强识：风卷残云',ring:'拾荒者',star:3,tasks:[
    T('拾荒者-1',[box(6,'登山包','旅行包')]),
    T('拾荒者-2',[take('loot',6,PURPLE,[ART,TOOL,INTEL])]),
    T('拾荒者-3',[box(3,'水泥搅拌车')]),
    T('拾荒者-4',[take('gold',3,GOLD,[ART])]),
    T('拾荒者-5',[box(3,'垃圾箱'),box(4,'储物柜')])]}
]},
{id:4,name:'余烬不灭',label:'第四阶段',need:0,chains:[
  {id:'4M',name:'余烬不灭',main:1,tasks:[
    T('高压突围',[bench(1,[AZ,SPACE]),take('gold',3,GOLD,[ART,INTEL,ELEC],{m:[AZ,SPACE]})],once),
    T('星光初现',[go(AZ,'石棺','反应堆核心区','回溯','哈夫克便携终端'),go(AZ,'石棺','反应堆核心区','获取','完整药物样本'),kill('bot',5,'哈夫克士兵',{m:[AZ],a:'石棺',at:['石棺','汽轮机室']}),out(AZ,{a:'石棺'})],once),
    T('连根拔起',[bench(2,[AZ,BKS,SPACE]),out([AZ,BKS,SPACE],{n:2,min:100})],fr),
    T('凝固的血',[go(BKS,'巴别塔','巴别塔控制中心','获取','加密信件'),go(BKS,'巴别塔','巴别塔控制中心','回溯','作战终端'),out(BKS,{a:'巴别塔',carry:'加密信件'})],once),
    T('全线清剿',[kill('bot',6,'阿萨拉普通士兵',{m:[DAM,BOW,BKS]}),kill('elite',3,'阿萨拉特殊兵种',{m:[DAM,BOW,BKS]}),kill('bot',6,'哈夫克普通士兵',{m:[BKS,SPACE,AZ]}),kill('elite',3,'哈夫克特殊兵种',{m:[BKS,SPACE,AZ]}),pvp(2)],fr),
    T('治愈之声',[go(AZ,'仿星器','仿星器研究所','回溯','录音带'),go(AZ,'仿星器','仿星器研究所','放置','阿尔诺的治疗方案',{buy:'阿尔诺的治疗方案'}),go(AZ,'老科学院','老科学院','回溯','哈夫克便携终端'),go(AZ,'老科学院','老科学院','获取','实验脑机芯片'),out(AZ,{a:'老科学院',carry:'实验脑机芯片'})],fr)]}
]},
{id:5,name:'收集者委托与契约',label:'命运契约',need:2,pick:1,chains:[
  {id:'5M',name:'收集者委托',main:1,tasks:[T('收集者委托',[mk({k:'give',n:2,v:'上交',h:'完成收集者委托'},{note:'每日刷新一次'})])]},
  {id:'5A',name:'绝对零度：征服标杆',star:1,tasks:[T('绝对零度：征服标杆',[bench(2,NORTH),bench(1,[SPACE],{h:'飞升者行动或焰火行动'}),bench(1,[BKS],{h:'庇护者行动或折翼行动'}),bench(1,[TIDE],{h:'黑潮行动、诛星者行动或猎鸦人行动'})])]},
  {id:'5B',name:'生命线',star:1,tasks:[T('生命线',[bench(1,NORTH),pvp(3,{m:NORTH}),out(NORTH,{min:125})],once)]},
  {id:'5C',name:'擒贼擒王',star:1,tasks:[T('擒贼擒王',[kill('boss',3,'H1000、雷斯或赛伊德',{m:NORTH,share:1}),kill('boss',1,'德穆兰、哈德森或直升机驾驶员',{m:[SPACE,BKS],share:1}),kill('boss',1,'渡鸦或典狱长',{m:[TIDE],share:1})])]},
  {id:'5D',name:'勤俭持家：一体两面',star:1,tasks:[T('勤俭持家：一体两面',[money(300,{m:NORTH}),money(300,{m:[SPACE,BKS,TIDE]})],fr)]},
  {id:'5E',name:'神兵天降',star:1,tasks:[T('神兵天降',[pvp(1,{use:'突击步枪',g:1}),pvp(1,{use:'冲锋枪',need:'使用 RIP 弹药',g:2}),pvp(1,{use:'霰弹枪',need:'距离 15 米以内',g:3}),pvp(1,{use:'射手步枪',need:'装配可变倍率瞄准镜',g:4}),pvp(1,{use:'栓动狙击步枪',need:'爆头击败',g:5}),pvp(1,{use:'轻机枪',need:'装配大容量供弹具',g:6})],fr)]},
  {id:'5F',name:'行家里手：再临',star:1,tasks:[T('行家里手：再临',[skill(3,[BKS],'深蓝','钩爪枪命中敌方干员',1),skill(6,[BKS,SPACE,TIDE],'旅人','气雾针剂枪击中敌方干员',2),skill(8,[BKS,SPACE,TIDE],'银翼','脉冲手雷命中敌方干员',3),skill(3,[BKS,SPACE,TIDE],'野火','盾式破障器击中敌方干员',4),skill(2,[BKS],'蝶','蝶式救援无人机救起队友',5),skill(4,[BKS,SPACE,TIDE],'回响','复合型闪光弹命中敌方干员',6),bench(1,[AZ],{h:'紧急停堆行动',use:'液氮',g:7}),kill('boss',1,'赛伊德',{m:[DAM],use:'比特',g:8})],{op:'每项目标指定一名干员',ok:'*'})]},
  {id:'5G',name:'终局联系',star:1,tasks:[T('终局联系',[pvp(1,{need:'持有未破译的曼德尔砖',share:1}),act(1,'破译曼德尔砖'),out(null)],once)]}
]}
];

const AVOID={
  pvp:{name:'击败特战干员',test:(t,o)=>o.k==='pvp'},
  boss:{name:'击败首领与卫队',test:(t,o)=>o.k==='boss'||o.k==='guard'},
  op:{name:'指定干员',test:t=>!!t.op},
  naked:{name:'无武器撤离',test:t=>!!t.naked},
  give:{name:'上交物品与枪械',test:(t,o)=>o.k==='give'||o.k==='gun'},
  craft:{name:'特勤处制造',test:(t,o)=>o.k==='craft'}
};

const CHAIN={}, TASK={}, OBJ={};
STAGES.forEach(s=>s.chains.forEach(c=>{
  c.s=s; CHAIN[c.id]=c;
  c.tasks.forEach((t,i)=>{
    t.id=c.id+(i+1); t.c=c; t.i=i; TASK[t.id]=t;
    t.o.forEach((o,j)=>{o.id=t.id+'.'+j; o.n=o.n||1; o.task=t; OBJ[o.id]=o});
    t.off=t.o.every(o=>KINDS[o.k].off);
    t.fight=t.o.some(o=>['pvp','bot','elite','guard','boss','act','bench','money'].includes(o.k)||o.min);
  });
}));
