/* Shared state for P01–P03. All records and account selections stay in this browser. */
(() => {
  'use strict';
  const KEY = 'nextaste.v7.records';
  const vendors = {
    'HW-A': { name:'禾味食品', type:'老供应商', focus:'乳品与风味原料', admitted:true, agreement:true },
    'NS-B': { name:'南山咖啡', type:'老供应商', focus:'咖啡与茶基底', admitted:true, agreement:true },
    'CY-B': { name:'春野食研', type:'新供应商', focus:'花香与天然果浆', admitted:true, agreement:true },
    'QH-F': { name:'清禾乳业', type:'老供应商', focus:'轻乳与燕麦基底', admitted:true, agreement:true },
    'CC-X': { name:'青岚茶研', type:'老供应商', focus:'茶饮与冷萃', listed:false, admitted:false, agreement:true },
    'CC-D': { name:'澄川食品', type:'新供应商', focus:'植物基饮品', admitted:false, agreement:true },
    'YL-E': { name:'云岭茶业', type:'老供应商', focus:'茶饮与萃取液', admitted:true, agreement:false }
  };
  const hold = id => !vendors[id].admitted ? '待准入' : !vendors[id].agreement ? '待签协议' : '';
  const names = ids => ids.map(id => vendors[id].name).join('、');
  function applicationError(b) {
    if (!b.suppliers?.length || b.suppliers.some(id => !Object.hasOwn(vendors,id))) return '请至少指定一家供应商后再提交复审。';
    if (!b.requirements?.trim()) return '请填写发送给供应商的研发要求。';
    if (!b.deadline) return '请选择提案截止日期。';
    if (b.deadline > b.launch) return '提案截止日期不能晚于计划上市日期。';
    if ((b.costMin || b.costMax) && (!b.costMin || !b.costMax || +b.costMin < 0 || +b.costMax < +b.costMin)) return '请完整填写原料成本区间，最高成本不能低于最低成本。';
    return '';
  }
  // One approval authorizes dispatch. Keep eligibility, permission and actual delivery distinct.
  function decide(b, approved, time) {
    if (applicationError(b) || !approved.length || !approved.every(id=>b.suppliers.includes(id))) return false;
    const selected = b.suppliers.filter(id=>approved.includes(id));
    const removed = b.suppliers.filter(id=>!selected.includes(id));
    const blocked = selected.filter(id=>hold(id));
    const sent = selected.filter(id=>!hold(id));
    const reasons = Object.fromEntries(blocked.map(id=>[id,hold(id)]));
    b.review = { selected, removed, blocked, reasons, sent, time };
    const log = (who,action,note)=>b.history.push({time,who,action,note});
    log('Calvin','供应商提案资格',`同意 ${names(selected)}${removed.length?'。移除 '+names(removed):''}`);
    log('Calvin','FIT FL 授权下发','按获批名单自动下发');
    if (sent.length) log('系统','系统已下发', names(sent));
    for(const id of blocked) log('系统',reasons[id],`${vendors[id].name} 暂未下发。`);
    return true;
  }
  const people = {
    calvin: { name: 'Calvin', role: 'FIT研发Leader', initial: 'C' },
    lin: { name: '林知味', role: 'FIT 研发', initial: '林' },
    gu: { name: '顾雨桐', role: 'FIT 研发', initial: '顾' },
    xu: { name: '许清和', role: 'FIT 研发', initial: '许' },
    shen: { name: '沈禾', role: 'MKT 市场', initial: '沈' },
    qa:{name:'何谨',role:'QA FL',initial:'何'}, pcm:{name:'罗新野',role:'PCM FL',initial:'罗'},
    re:{name:'唐荟',role:'RE 营运',initial:'唐'}, ci:{name:'李若',role:'CI 调研',initial:'李'},
    pm:{name:'江雨',role:'PM',initial:'江'}, committee:{name:'章岳',role:'NPC 委员',initial:'章'},
    committee2:{name:'陈欣',role:'NPC 委员',initial:'陈'}
  };
  const brands = { kcoffee: '肯悦咖啡', kfc: '肯德基', ph: '必胜客' };
  const fits = ['lin', 'gu', 'xu'];
  const seed = [
    { id:'BR-KC-001', title:'桂花轻乳咖啡', brand:'kcoffee', kind:'MKT', source:'企划平台', sourceKey:'CP-KC-001', parent:'', category:'咖啡', type:'新品开发', launch:'2027-03-12', mode:'LTO', rate:28, series:'春季花香', tags:'桂花、咖啡、轻乳', direction:'桂花香气清晰、入口轻盈、保留咖啡回味。面向偏好花香且不喜过甜的消费者。', status:'待初审', owners:[], author:'shen', evidence:['桂花原料趋势呈上升','评论关注花香自然度','春季花香饮品关注度提升','同类花香奶咖竞品梳理待补','可关联历史桂花风味应用','春季上新主题'], history:[] },
    { id:'BR-KC-002', title:'节令糖浆燕麦拿铁', brand:'kcoffee', kind:'MKT', source:'企划平台', sourceKey:'CP-KC-002', parent:'', category:'咖啡', type:'物料延展', launch:'2027-04-20', mode:'LTO', rate:24, series:'物料延展', tags:'糖浆、节令饮品', direction:'评估现有节令糖浆在咖啡饮品中的延展应用及适用门店范围。', status:'待初审', owners:[], author:'shen', evidence:['沿用现有原料','消费者评论待补','市场趋势待补','相关产品比较待补','历史物料使用情况待核','节令主题'], history:[] },
    { id:'MKT-KFC-001', title:'青花椒鸡腿堡', brand:'kfc', kind:'MKT', source:'企划平台', sourceKey:'CP-KFC-018', parent:'', category:'汉堡', type:'新品开发', launch:'2027-03-25', mode:'LTO', rate:30, series:'地方风味', tags:'青花椒、春季', direction:'评估青花椒鲜麻风味与鸡腿产品的匹配度。', status:'待初审', owners:[], author:'shen', evidence:Array(6).fill('来源资料待核对'), history:[] },
    { id:'MKT-PH-001', title:'烟熏芝士蘑菇披萨', brand:'ph', kind:'MKT', source:'企划平台', sourceKey:'CP-PH-005', parent:'', category:'披萨', type:'新品开发', launch:'2027-04-14', mode:'LTO', rate:29, series:'季节限定', tags:'菌菇、芝士', direction:'验证烟熏芝士与蘑菇酱底的搭配。', status:'待初审', owners:[], author:'shen', evidence:Array(6).fill('来源资料待核对'), history:[] }
  ];
  // 已分配项目与独立 FIT 提案，业务日期在首次载入时确定。
  const day = offset => {
    const d = new Date(); d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  for (const b of seed) {
    b.history.push({time:day(-1)+' 15:30',who:'沈禾',action:'企划平台同步',note:b.sourceKey});
    if(b.brand!=='kcoffee'){b.status='已分配'; b.owners=['lin'];}
    b.due=day(b.id==='BR-KC-001'?0:1);
  }
  const samples=[
    ['003','柚香浮云美式','shen','待初审','新品开发','柚子果香与深烘咖啡保持平衡，冷饮静置后仍有清晰的层次。',-1],
    ['004','青梨冷萃','gu','待复审','新品开发','保留青梨的清甜与冷萃的茶感，比较两档果汁添加量。',0,'NexTaste'],
    ['005','海盐奶盖拿铁','lin','研发中','老品优化','降低奶盖咸度，验证冷热两种出品的稳定性。',1,'研发自建'],
    ['006','橘皮可可饮','shen','已分配','新品开发','保留可可醇厚感，以橘皮尾香收口。每位负责人独立提交完整饮品。',0,'企划平台',['lin','gu']],
    ['007','乌龙轻乳茶','xu','待复审','老品扩展','增加低糖口味，保留乌龙茶香和轻薄奶感。',2,'研发自建'],
    ['008','榛果燕麦澳白','lin','待复审','新品开发','比较榛果烘焙香与燕麦乳的搭配，避免掩盖咖啡风味。',3,'NexTaste'],
    ['009','玫瑰荔枝冷萃','lin','已退回','老品扩展','以玫瑰和荔枝拓展冷萃口味，补充两种出品规格。',-1,'NexTaste'],
    ['010','椰青冰美式','shen','已分配','紧急项目','验证椰青水在冰美式中的清爽口感与融冰变化。',2,'企划平台',['xu']],
    ['011','黑芝麻拿铁','lin','草稿','新品开发','选用细磨黑芝麻，比较不同浓度下的顺滑度。',4,'研发自建'],
    ['012','桂圆红茶拿铁','gu','研发中','新品开发','保留红茶香气，比较桂圆果肉和果浆两种口感。',0,'NexTaste'],
    ['013','柠檬冰茶','lin','已归档','老品优化','核对冰量调整后的酸甜平衡。',-4,'研发自建'],
    ['014','焦糖苹果拿铁','shen','已拒绝','新品开发','探索焦糖苹果的节日风味。',-3],
    ['015','茉莉椰乳拿铁','lin','研发中','老品扩展','验证茉莉茶香、椰乳与浓缩咖啡的平衡。',2,'NexTaste'],
    ['016','莓果气泡饮','shen','已分配','新品开发','使用莓果与气泡水打样，控制入口酸度。',3,'企划平台',['lin']],
    ['017','杏仁轻乳咖啡','lin','已归档','老品优化','核对杏仁香气强度及轻乳比例。',-5,'NexTaste'],
    ['018','抹茶燕麦拿铁','lin','已归档','老品扩展','比较燕麦乳与抹茶的适配度。',-6,'研发自建']
  ];
  for(const [num,title,author,status,type,direction,offset,source='企划平台',owners=author==='shen'?[]:[author]] of samples){
    const mkt=author==='shen', i=Number(num), category=/茶$/.test(title)?'茶饮':/饮$/.test(title)?'饮料':'咖啡';
    const b={id:(mkt?'BR':'FT')+'-KC-'+num,title,brand:'kcoffee',kind:mkt?'MKT':'FIT',source,
      sourceKey:mkt?'CP-KC-'+num:source==='NexTaste'?'NT-KC-'+num:'',parent:'',category,type,
      launch:'2027-0'+(3+i%4)+'-'+(10+i),mode:['LTO','全国上市','长线'][i%3],rate:23+i%7,
      series:['春日限定','轻乳系列','风味探索'][i%3],tags:category+'、'+title.slice(0,2),direction,status,owners,author,due:day(offset),
      evidence:[title.slice(0,2)+'风味原料应用记录','试饮反馈关注甜度和余味','季度'+category+'消费趋势','同品类规格及价格带对比','历史同类产品试饮反馈','季节风味讨论汇总'],
      history:[{time:day(-7)+' 09:15',who:people[author].name,action:mkt?'企划平台同步':status==='草稿'?'保存草稿':'提交复审',note:source}]};
    if(!['待初审','待复审','草稿'].includes(status)) b.history.push({time:day(-2)+' 14:20',who:'Calvin',action:status,note:status==='已退回'?'请补充两种规格的出品要求。':status==='已拒绝'?'本季已有同类风味，暂不重复立项。':owners.map(k=>people[k].name).join('、')});
    if(i===5||i===12)b.sample=i===5?'禾味食品 · HW-03｜两款奶盖样品已送达，请对比咸度及持泡时间。':'南山咖啡 · NS-06｜红茶基底已调整，请核对冷饮表现。';
    if (!mkt && ['待复审','已退回','草稿','研发中'].includes(status)) {
      b.requirements = direction + ' 请提供两款样品及配方说明。';
      b.deadline = day(14);
      b.suppliers = author==='gu' ? ['NS-B','CY-B'] : ['HW-A','CY-B'];
      if (status==='研发中') {
        b.history[1].action='复审通过';
        b.history[1].note='同意研发，按要求安排送样。';
        decide(b,[b.suppliers[0]],b.history[1].time);
      }
    }
    seed.push(b);
  }
  const originals=structuredClone(vendors);
  function initData(data){
    for(const b of data.records){
      b.history ||= []; b.owners ||= []; b.demos ||= []; b.proposals ||= {}; b.responses ||= {};
    }
    data.admissions ||= []; data.audit ||= [];
    data.npcMeetings ||= [{id:'NPC-KC-SPRING',brand:'kcoffee',title:'肯悦咖啡 · 春季饮品评审',date:day(7),type:'新品评审',category:'咖啡',owner:'shen',attendees:['calvin','lin','gu'],committee:['committee','committee2'],temporary:false,approvalRule:'any',archiveStatus:'open',items:[],history:[{actor:'shen',action:'创建会议',time:day(0),note:'等待 PM 选择已完成测试的整杯方案。'}]}];
    data.vendors={...structuredClone(originals),...data.vendors};
    data.npcRule ||= {standard:'any',temporary:'all'};
    for(const id of Object.keys(vendors))if(!data.vendors[id])delete vendors[id];
    Object.assign(vendors,structuredClone(data.vendors));
    data.ideas ||= [
      ['桂花乌龙茶液','春季花香、冷萃','HW-A','原料创意','低温浸泡乌龙茶，搭配桂花蒸馏液，减少浓缩咖啡中的涩感。','待评审'],
      ['白桃气泡冷萃','夏季、果咖','NS-B','产品创意','冷萃基底与白桃原汁分层，出杯前加入气泡水。','待评审'],
      ['青梅薄荷果浆','夏季、果咖','CY-B','原料创意','比较两种青梅浓度，保留清爽尾韵。','已入储备'],
      ['橙香燕麦拿铁','燕麦、轻乳','HW-A','产品创意','鲜橙皮清香搭配燕麦乳，验证冷热饮的稳定性。','已入储备'],
      ['黑糖海盐奶盖','奶盖、冬季','QH-F','产品创意','奶盖加入海盐，平衡焦糖的甜感。','已同步创意中心']
    ].map(([title,tags,vendor,kind,description,status],i)=>({id:'IDEA-00'+(i+1),brand:'kcoffee',title,tags,vendor,kind,category:kind==='产品创意'?'咖啡':'饮料',description,status,date:day(-i-1),comment:i>=2?'建议对比两组样品的香气与甜度。':'',reviewer:i>=2?'lin':''}));
    return data;
  }
  function load(){
    let data;
    try{data=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem('nextaste.v6.records')||'null')}catch{}
    if(![6,7].includes(data?.version)||!Array.isArray(data.records))data={records:structuredClone(seed),activity:[]};
    const fresh=data.version!==7;data.version=7;initData(data);
    if(fresh)try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}
    return data;
  }
  function reset(data,brand){
    data.records=data.records.filter(b=>b.brand!==brand).concat(structuredClone(seed.filter(b=>b.brand===brand)));
    if(brand==='kcoffee'){
      for(const k of ['ideas','admissions','audit','vendors','seededModules','npcRule'])delete data[k];
      data.npcMeetings=[{id:'NPC-KC-SPRING',brand:'kcoffee',title:'肯悦咖啡 · 春季饮品评审',date:day(7),type:'新品评审',category:'咖啡',owner:'shen',attendees:['calvin','lin','gu'],committee:['committee','committee2'],temporary:false,approvalRule:'any',archiveStatus:'open',items:[],history:[{actor:'shen',action:'创建会议',time:day(0),note:'等待 PM 选择已完成测试的整杯方案。'}]}];
    }
    return initData(data);
  }
  window.NXData={KEY,people,brands,fits,load,reset,vendors,hold,names,applicationError,decide,seed:structuredClone(seed)};
  load();
})();
