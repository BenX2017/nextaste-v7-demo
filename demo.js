/* P10/P11 · Whole-product DEMO versions and stage reviews.
   Loaded before app.js; all host context is read only when a page is rendered. */
(() => {
  'use strict';

  const STATUS = {
    draft:'草稿', leader:'待 Calvin 确认', rejected:'未通过', confirmed:'已确认',
    grade:'待分级审批', ci:'待 CI 调研', test:'内测中',
    panel:'待 Panel', panelReview:'待 Panel 审批', waiver:'待免测审批',
    ready:'Ready for NPC', reserve:'储备', failed:'Panel 未通过', stopped:'已停止', archived:'已归档', dropped:'本轮终止'
  };
  const STAGE_ORDER = ['Calvin 确认','概念初筛','分级审批','CI 问卷','内测','Panel','Ready for NPC'];
  const FITS = ['lin','gu','xu'];
  const VENDOR_NAMES = {'HW-A':'禾味食品','NS-B':'南山咖啡','CY-B':'春野食研','QH-F':'清禾乳业'};
  const escFallback = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone = value => JSON.parse(JSON.stringify(value));
  const now = () => new Date().toISOString();
  const today = () => new Date().toISOString().slice(0,10);
  const cleanList = value => Array.isArray(value) ? value : [];
  const latest = record => cleanList(record?.demos).at(-1);
  const eligible = b => b.brand==='kcoffee' && b.kind==='FIT' && FITS.includes(b.author) && ['复审通过','研发中'].includes(b.status);
  const specialists = {pcm:'PCM 成本核实',qa:'QA 质量与食安',re:'RE 门店操作'};
  const testing = [STATUS.ci,STATUS.test,STATUS.panel,STATUS.panelReview,STATUS.waiver,STATUS.failed];
  const proposalsFor = record => {
    const source = record?.proposals;
    if (Array.isArray(source)) return source.flatMap(item => ({...(item||{}), vendorId:item?.vendorId||item?.supplierId||''}));
    if (source && typeof source==='object') return Object.entries(source).flatMap(([vendorId,items])=>cleanList(items).map(item=>({...item,vendorId:item?.vendorId||vendorId})));
    return [];
  };
  const usableProposal = item => ['已提交','已确认'].includes(item?.status);
  const proposalLabel = item => `${window.NXData?.vendors?.[item.vendorId]?.name||VENDOR_NAMES[item.vendorId]||item.vendorName||item.vendorId||'供应商'} · ${item.sampleCode||item.id||'样品'} · V${item.version||1}`;
  const safeCost = demo => {
    const lines=cleanList(demo?.recipe);
    if(!lines.length) return {complete:false,total:null,unknown:1};
    let total=0,unknown=0;
    for(const line of lines){const qty=Number(line.qty),unit=Number(line.unitCost);if(!(qty>0)||unit<=0||line.unitCost===''||line.unitCost===null||line.unitCost===undefined||!Number.isFinite(qty)||!Number.isFinite(unit)){unknown++;continue;}total+=qty*unit;}
    return {complete:unknown===0,total:unknown===0?Number(total.toFixed(4)):null,unknown};
  };
  const ratioFor = demo => {
    const cost=safeCost(demo),price=Number(demo?.price);
    if(!cost.complete||demo?.price===''||!Number.isFinite(price)||price<=0)return null;
    return Number((cost.total/price*100).toFixed(2));
  };

  function seed(db) {
    if(!db||!Array.isArray(db.records)) return db;
    const examples=[
      {fitId:'FT-KC-012',id:'DM-FT-KC-012-V1',version:'V1',title:'桂圆红茶拿铁 · 茶香轻乳款',status:STATUS.ready,grade:'A',concept:'以红茶香气为主体，桂圆提供柔和回甘，轻乳保持入口清爽。',conceptApproved:true,ci:{questionnaire:'桂圆风味与红茶回甘接受度',result:'有效样本 126；风味接受度 82%',report:'CI-FT-KC-012.pdf',approved:true},tests:[{round:1,date:today(),result:'红茶香气清晰，桂圆甜感适中；冷热两种出品均通过。',report:'内测-第1轮.pdf'}],panel:{plan:'目标消费者盲测，常温及冰饮双场景',criteria:'整体喜好度≥75%，主要风味识别度≥70%',result:'整体喜好度 81%，风味识别度 78%',report:'Panel-FT-KC-012.pdf',approved:true,waived:false},leader:{decision:'通过',comments:'风味平衡明确，可进入概念筛选。',time:now()},prechecks:{pcm:{decision:'通过',comment:'原料成本依据已核实。'},qa:{decision:'通过',comment:'原料规格与质量文件齐备。'},re:{decision:'通过',comment:'冷热制作步骤可落地。'}},samples:[{vendorId:'NS-B',id:'NS-06',version:1,sampleCode:'NS-06',productName:'桂圆红茶基底'}],productName:'桂圆红茶拿铁',spec:'中杯 450 ml',price:'16',recipe:[{code:'RM-TEA-006',name:'南山红茶基底',qty:'35',unit:'ml',unitCost:'0.018',costSource:'SCDI'},{code:'RM-MILK-012',name:'清禾轻乳',qty:'80',unit:'ml',unitCost:'0.021',costSource:'SCDI'},{code:'RM-LONGAN-003',name:'桂圆果浆',qty:'20',unit:'ml',unitCost:'0.032',costSource:'SCDI'},{code:'RM-COFFEE-001',name:'意式浓缩咖啡',qty:'36',unit:'ml',unitCost:'0.028',costSource:'SCDI'}],ingredients:'红茶基底、清禾轻乳、桂圆果浆、意式浓缩咖啡。',sop:'1. 萃取双份浓缩并冷却至 65℃以下。\n2. 红茶基底与桂圆果浆搅匀，加入轻乳。\n3. 倒入咖啡并轻搅 2 次；冰饮版本按标准冰量出品。',createdAt:now()},
      {fitId:'FT-KC-005',id:'DM-FT-KC-005-V1',version:'V1',title:'海盐奶盖拿铁 · 首轮完整产品',status:STATUS.leader,grade:'',concept:'降低奶盖咸度，验证冷热两种出品的稳定性。',conceptApproved:false,ci:{questionnaire:'',result:'',report:'',approved:false},tests:[],panel:{plan:'',criteria:'',result:'',report:'',approved:false,waived:false},leader:{decision:'',comments:'',time:''},prechecks:{pcm:{decision:'待核实',comment:'单价尚未确认。'},qa:{decision:'待核实',comment:'等待乳制品批次规格。'},re:{decision:'通过',comment:'门店冷/热制作步骤可行。'}},samples:[{vendorId:'HW-A',id:'HW-03',version:1,sampleCode:'HW-03',productName:'海盐奶盖基底'}],productName:'海盐奶盖拿铁',spec:'中杯 450 ml',price:'18',recipe:[{code:'RM-ESP-001',name:'意式浓缩咖啡',qty:'36',unit:'ml',unitCost:'0.028',costSource:'SCDI'},{code:'RM-MILK-012',name:'清禾轻乳',qty:'100',unit:'ml',unitCost:'0.021',costSource:'SCDI'},{code:'RM-CREAM-003',name:'海盐奶盖基底',qty:'45',unit:'g',unitCost:'',costSource:'待 PCM 核价'}],ingredients:'意式浓缩咖啡、清禾轻乳、海盐奶盖基底。',sop:'萃取浓缩，轻乳与咖啡混匀。奶盖打至细腻发泡后沿杯壁注入，冷热两款分别检查持泡状态。',createdAt:now()}
    ];
    for(const sample of examples){
      const record=db.records.find(r=>r.id===sample.fitId&&r.kind==='FIT'&&r.brand==='kcoffee');
      if(!record||cleanList(record.demos).length)continue;
      sample.samples[0].proposalId=sample.samples[0].id;
      sample.events=[{action:'提交整杯 DEMO',who:sample.fitId==='FT-KC-012'?'顾雨桐':'林知味',time:now(),note:sample.samples[0].sampleCode}];
      if(sample.status===STATUS.ready){
        sample.leader.by='Calvin';sample.panel.passed=true;sample.panel.approver='沈禾';sample.ci.by='李若';
        for(const [who,action,note] of [['Calvin','整杯确认通过',sample.leader.comments],['沈禾','产品分级审批通过','A 级'],['李若','CI 问卷回收',sample.ci.result],['顾雨桐','内测通过',sample.tests[0].result],['沈禾','Panel 审批通过',sample.panel.result]])sample.events.push({who,action,time:now(),note});
      }
      sample.cost=safeCost(sample).total??undefined;sample.rate=ratioFor(sample)??undefined;
      record.demos=[clone(sample)];
      if(!Array.isArray(record.history))record.history=[];
      record.history.push({time:now(),who:sample.fitId==='FT-KC-012'?'顾雨桐':'林知味',action:'建立整杯 DEMO',note:`${sample.id} · ${sample.title}`});
    }
    return db;
  }


  function tasks(db,user){
    const out=[];
    for(const b of cleanList(db?.records).filter(eligible)){
      const d=latest(b),s=d?.status;
      const add=(key,label,done=false)=>out.push({id:`dm-${d?.id||b.id}-${key}`,title:d?.productName||b.title,label:`${label} · ${d?.version||b.id}`,page:'demo-detail',extra:{fitId:b.id,...(d?{demoId:d.id}:{})},due:b.due||'',done});
      if(user===b.author){
        if(!d)add('create','建立整杯 DEMO');
        else {
          const label=({[STATUS.draft]:'完善整杯 DEMO',[STATUS.rejected]:'按 Calvin 意见修订复呈',[STATUS.confirmed]:'概念初筛与产品分级',[STATUS.test]:'记录内测与选样',[STATUS.panel]:'提交 Panel 结果',[STATUS.failed]:'处理 Panel 未通过意见'})[s];
          if(label)add('owner',label);
        }
      }
      if(!d)continue;
      if(user==='calvin'&&s===STATUS.leader)add('confirm','首轮整杯 DEMO 确认');
      if(user==='shen'){
        const label=({[STATUS.grade]:'产品分级审批',[STATUS.panelReview]:'Panel 结果审批',[STATUS.waiver]:'免 Panel 申请审批'})[s];
        if(label)add('mkt',label);
      }
      if(user==='ci'&&s===STATUS.ci)add('ci','CI 问卷与结果');
      if(specialists[user]&&![STATUS.rejected,STATUS.ready,STATUS.reserve,STATUS.archived,STATUS.dropped,STATUS.stopped].includes(s)&&!d.prechecks?.[user]?.time&&d.prechecks?.[user]?.decision!=='通过')add(user,specialists[user]);
    }
    return out;
  }

  function render(root, NX=window.NX){
    const {user,brand,params,link,toast}=NX,esc=NX.esc||escFallback;
    const who=id=>NX.people[id]?.name||id;
    const all=NX.loadRecords(),person=FITS.includes(user),leader=user==='calvin',market=user==='shen';
    const records=all.filter(b=>b.brand===brand&&b.kind==='FIT'&&FITS.includes(b.author)&&(!person||user===b.author)&&(eligible(b)||latest(b)));
    const parent=b=>all.find(x=>x.id===b.parent);
    const source=b=>parent(b)?.title||b.source||'研发自建';
    const detailUrl=(b,d)=>link('demo-detail',{fitId:b.id,...(d?{demoId:d.id}:{})});
    const pageHeader=(title,sub,actions='')=>`<div class="demo-heading"><div><div class="demo-eyebrow">${esc(NX.brandName)} · 产品研发</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="demo-actions">${actions}</div></div>`;
    const btn=(text,action,cls='secondary')=>`<button type="button" class="demo-button ${cls}" data-demo-action="${action}">${text}</button>`;
    const badge=s=>`<span class="demo-badge ${s===STATUS.ready||s==='通过'?'ready':s===STATUS.rejected||s===STATUS.failed||s==='不通过'?'rejected':''}">${esc(s)}</span>`;
    const availableSamples=b=>proposalsFor(b).filter(p=>usableProposal(p)&&b.review?.sent?.includes(p.vendorId));
    const inOpenMeeting=(record,version,db=window.NXData.load())=>!!version&&cleanList(db.npcMeetings).some(m=>cleanList(m.items).some(i=>(i.factsheet?.fitBriefId||i.fitId)===record.id&&i.demoId===version.id&&i.approvalStatus!=='approved'));
    function listPage(){
      const entries=records.filter(b=>latest(b)||person&&eligible(b));
      root.innerHTML=`<div class="demo-wrap">${pageHeader('产品 DEMO','按需求查看各位 FIT 的整杯方案，点击产品可追溯样品、配方和测试记录。')}
        <section class="demo-filter"><label class="demo-search">产品、Brief 或负责人<input id="demo-query" type="search" placeholder="搜索名称、编号、样品码或负责人"></label><label>研发阶段<select id="demo-status"><option value="">全部阶段</option><option value="testing">测试中</option><option>尚未建立</option>${Object.values(STATUS).map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><span class="demo-count" aria-live="polite"></span></section>
        <section class="demo-panel"><div class="demo-table-scroll"><table class="demo-table"><thead><tr><th>整杯产品 / FIT Brief</th><th>负责人</th><th>版本</th><th>阶段</th><th>单杯成本 / Rate</th><th>操作</th></tr></thead><tbody id="demo-list-body"></tbody></table></div></section></div>`;
      const q=root.querySelector('#demo-query'),status=root.querySelector('#demo-status');
      const draw=()=>{
        const groups=new Map();let count=0;
        for(const b of entries){
          const d=latest(b),s=d?.status||'尚未建立';
          if(status.value&&(status.value==='testing'?!testing.includes(s):s!==status.value))continue;
          if(![b.title,b.id,b.parent,source(b),who(b.author),d?.productName,d?.id,d?.samples?.map(x=>x.sampleCode).join(' ')].join(' ').toLowerCase().includes(q.value.trim().toLowerCase()))continue;
          const key=b.parent||b.source;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b);count++;
        }
        root.querySelector('.demo-count').textContent=`${count} 项研发任务`;
        root.querySelector('#demo-list-body').innerHTML=[...groups.values()].map(group=>`<tr class="demo-group"><th colspan="6">${esc(source(group[0]))} ${esc(group[0].parent||'')} · ${group.length} 项</th></tr>`+group.map(b=>{
          const d=latest(b),cost=safeCost(d),rate=ratioFor(d),url=esc(detailUrl(b,d));
          return `<tr data-fit-id="${esc(b.id)}"><td><a href="${url}"><strong>${esc(d?.productName||b.title)}</strong></a><small>${esc(b.id)} · ${esc(b.category)}</small></td><td>${esc(who(b.author))}</td><td>${esc(d?.version||'—')}</td><td>${badge(d?.status||'尚未建立')}</td><td>${!d?'—':cost.complete?`¥${cost.total.toFixed(2)} · ${rate===null?'待补售价':rate+'%'}`:`待补成本（${cost.unknown} 项）`}</td><td><a class="demo-button ${d?'secondary':'primary'}" href="${url}">${d?'查看 DEMO':'建立 DEMO'}</a></td></tr>`;
        }).join('')).join('')||'<tr><td colspan="6"><div class="demo-empty">没有符合筛选条件的产品。FIT Brief 复审通过后可建立整杯方案。</div></td></tr>';
      };
      q.oninput=status.onchange=draw;draw();
    }
    if(NX.page!=='demo-detail')return listPage();
    const b=records.find(x=>x.id===params.get('fitId'));
    const current=latest(b),demoId=params.get('demoId'),demo=demoId?b?.demos?.find(x=>x.id===demoId):current;
    const canEditB=record=>eligible(record)&&record.author===user;
    if(!b||!demo&&(demoId||!canEditB(b))){root.innerHTML=`<div class="demo-empty">未找到当前身份可查看的产品版本。<a href="${esc(link('demo'))}">返回产品列表</a></div>`;return;}
    if(!demo)return openEditor(b,null,true);
    const locked=inOpenMeeting(b,demo);
    const editable=current.id===demo.id&&eligible(b)&&!locked&&![STATUS.stopped,STATUS.dropped,STATUS.archived].includes(demo.status);
    const own=editable&&b.author===user;
    const s=demo.status;
    const choices=[];
    const allow=(action,title,cls='primary')=>choices.push({action,title,cls});
    if(own){
      if(s===STATUS.draft){allow('edit','编辑草稿','secondary');allow('submit','提交 Calvin 确认');}
      if(s===STATUS.rejected)allow('fork','修订并复呈新版');
      if(s===STATUS.confirmed)allow('concept','概念初筛与分级');
      if(s===STATUS.test){allow('add-test','添加内测轮次');if(demo.tests?.length){allow('finish-tests','选送 Panel','secondary');allow('reserve','保留内测记录','secondary');if(['S','C'].includes(demo.grade))allow('waiver','申请免 Panel','secondary');}}
      if(s===STATUS.panel)allow('panel-save','提交 Panel 结果');
      if(own&&s===STATUS.failed)allow('retry-panel','重新安排 Panel 测试','secondary');
      if([STATUS.rejected,STATUS.failed].includes(s))allow('stop','停止本方案','danger');
      if([STATUS.confirmed,STATUS.test,STATUS.failed,STATUS.panel,STATUS.reserve,STATUS.ready].includes(s))allow('fork','创建新版本','secondary');
    }
    if(editable&&leader&&s===STATUS.leader)allow('leader','Calvin 确认整杯 DEMO');
    if(editable&&market&&[STATUS.grade,STATUS.panelReview,STATUS.waiver].includes(s))allow('approve',s===STATUS.grade?'审批产品分级':s===STATUS.waiver?'审批免测申请':'审批 Panel 结果');
    if(editable&&user==='ci'&&s===STATUS.ci)allow('ci-save',demo.ci?.sent?'回填 CI 结果':'设计并下发问卷');
    if(editable&&specialists[user]&&![STATUS.ready,STATUS.rejected,STATUS.reserve].includes(s))allow('check',specialists[user]);
    const cost=safeCost(demo),rate=ratioFor(demo),goal=parent(b)?.rate??b.rate;
    const kv=items=>`<div class="demo-kv">${items.map(([key,value])=>`<div><small>${key}</small><strong>${esc(value??'—')}</strong></div>`).join('')}</div>`;
    const panel=(title,body,wide=false)=>`<section class="demo-panel${wide?' span-all':''}"><div class="demo-panel-heading"><h3>${title}</h3></div>${body}</section>`;
    const title=demo.productName||b.title;
    const milestone=({[STATUS.confirmed]:1,[STATUS.grade]:2,[STATUS.ci]:3,[STATUS.test]:4,[STATUS.panel]:5,[STATUS.failed]:5,[STATUS.panelReview]:5,[STATUS.waiver]:5,[STATUS.ready]:7,[STATUS.archived]:7,[STATUS.dropped]:7,[STATUS.reserve]:5})[s]||0;
    const tests=cleanList(demo.tests);
    if(locked)choices.push({title:'已加入进行中的 NPC 会议 · 版本锁定',action:'locked',cls:'secondary'});
    const versionRecords=cleanList(b.demos);
    root.innerHTML=`<div class="demo-wrap">${pageHeader('DEMO 详情',`${source(b)} · ${b.title} · ${b.id}`,`<a class="demo-button secondary" href="${esc(link('demo'))}">返回产品列表</a>`+choices.map(c=>btn(c.title,c.action,c.cls)).join(''))}
      <div class="demo-hero"><div><div class="demo-eyebrow">${esc(demo.id)} · ${esc(b.category)}</div><h2>${esc(title)}</h2><p>${esc(demo.concept)}</p></div><div class="demo-hero-state">${badge(s)}<strong>${esc(demo.version)}</strong><span>${esc(who(b.author))} · ${editable?'当前版本':'只读版本'}</span></div></div>
      <nav class="demo-tabs" aria-label="产品档案分区">${[['overview','产品档案'],['recipe','整杯配方'],['tests','研发验证'],['history','版本与记录']].map(([id,text])=>`<button type="button" data-demo-tab="${id}">${text}</button>`).join('')}</nav>
      <div class="demo-stage-track">${STAGE_ORDER.map((x,i)=>`<div class="demo-phase ${i<milestone?'done':''}"><i>${i<milestone?'✓':i+1}</i>${x}</div>`).join('')}</div><div class="demo-grid" id="demo-section"></div></div>`;
    function section(tab){
      root.querySelectorAll('[data-demo-tab]').forEach(el=>el.classList.toggle('active',el.dataset.demoTab===tab));
      const slot=root.querySelector('#demo-section');
      const prechecks=`<div class="demo-checks">${Object.entries(specialists).map(([id,label])=>{const check=demo.prechecks?.[id];return `<div class="demo-check"><strong>${label}</strong><span>${esc(check?.decision||'待核实')}</span><small>${esc(check?.comment||'待反馈')}</small></div>`}).join('')}</div>`;
      const samples=cleanList(demo.samples).map(x=>`<div class="demo-sample"><strong>${esc(x.vendorId?window.NXData?.vendors?.[x.vendorId]?.name||VENDOR_NAMES[x.vendorId]||x.vendorId:'FIT 自行打样')}</strong><span>${esc(x.sampleCode)} · V${esc(x.version)}</span><small>${esc(x.productName)} ${esc(x.proposalId||'')}</small></div>`).join('');
      const history=cleanList(demo.events).slice().reverse().map(x=>`<div><strong>${esc(x.action)}</strong><small>${esc(x.who)} · ${esc(x.time?.replace('T',' ').slice(0,16))}</small><p>${esc(x.note)}</p></div>`).join('');
      if(tab==='overview')slot.innerHTML=panel('产品档案',kv([['MKT Brief',b.parent||'无关联'],['来源',b.source],['规格',demo.spec],['建议售价',demo.price?'¥'+demo.price:'待补售价'],['单杯成本',cost.complete?'¥'+cost.total.toFixed(2):'待补成本 · '+cost.unknown+' 项'],['测算 Rate',rate===null?'待补成本或售价':rate+'%'],['目标 Rate',goal==null||goal===''?'未提供':goal+'%'],['对比结果',rate==null||!goal?'待核实':rate>+goal?'超出目标 '+(rate-goal).toFixed(2)+' 个百分点':'符合目标']])+`<p class="demo-note">单杯成本按物料用量和单位价格计算，Rate 为成本占售价比例。</p>`)+panel('样品与来源',samples+`<p class="demo-note">${esc(demo.sampleNote||'')}</p><div class="demo-panel-heading gap-top"><h3>专业预检</h3></div>${prechecks}`)+panel('Calvin · 整杯确认',`${badge(demo.leader?.decision||'待确认')} ${esc(demo.leader?.comments||'')}<p class="demo-note">${esc(demo.leader?.time?.replace('T',' ').slice(0,16)||'确认通过后，FIT 可提交概念和分级。')}</p>${cleanList(demo.events).length?`<div class="demo-history">${cleanList(demo.events).slice(-3).reverse().map(x=>`<div><strong>${esc(x.action)}</strong><small>${esc(x.who)} · ${esc(x.time?.replace('T',' ').slice(0,16))}</small><p>${esc(x.note)}</p></div>`).join('')}</div>`:''}`,true);
      if(tab==='recipe')slot.innerHTML=panel('整杯配方',`<div class="demo-table-scroll"><table class="demo-recipe"><thead><tr><th>物料 Code</th><th>名称</th><th>用量</th><th>单位</th><th>单价</th><th>小计</th><th>来源</th></tr></thead><tbody>${demo.recipe.map(x=>`<tr><td>${esc(x.code||'新原料')}</td><td>${esc(x.name)}</td><td>${esc(x.qty)}</td><td>${esc(x.unit)}</td><td>${x.unitCost==null||x.unitCost===''?'待补':'¥'+esc(x.unitCost)}</td><td>${safeCost({recipe:[x]}).complete?'¥'+(x.qty*x.unitCost).toFixed(2):'待核价'}</td><td>${esc(x.costSource)}</td></tr>`).join('')}</tbody></table></div><div class="demo-recipe-summary"><p>${cost.complete?'单杯成本 ¥'+cost.total.toFixed(2):'待补成本'} · Rate ${rate===null?'待核实':rate+'%'}</p><h4>原料配方明细</h4><pre>${esc(demo.ingredients||'未提供')}</pre><h4>整杯操作 SOP</h4><pre>${esc(demo.sop)}</pre><small>${esc(demo.ebom||'')}</small></div>`,true);
      if(tab==='tests'){
        const ci=demo.ci||{},p=demo.panel||{};
        slot.innerHTML=demo.leader?.decision!=='通过'?panel('研发验证','<p>本版尚未获得 Calvin 确认，无法进入概念初筛、CI 和内测。</p>',true):panel('概念初筛与分级',kv([['概念',demo.screening||demo.concept],['分级',demo.grade||'待定'],['MKT 审批',demo.conceptApproved?'通过':'待确认']]))+panel('CI 问卷与结果',kv([['问卷',ci.questionnaire],['调研结果',ci.result],['报告',ci.report],['负责人',ci.by]]))+panel('内测记录',tests.map((t,i)=>`<article class="demo-test"><div><strong>第 ${i+1} 轮 · ${esc(t.date)}</strong><small>${esc(t.result)}</small></div><small>${esc(t.report)}</small></article>`).join('')||'暂无内测记录',true)+panel('Panel 测试',kv(p.waived?[['免测依据',p.waiverBasis],['批准人',p.approver],['审批意见',p.comment],['结论',p.waiverApproved?'已批准':p.returned?'已退回':'待审批']]:[['送测样品及理由',demo.selectedSample],['调研方案',p.plan],['判定标准',p.criteria],['结果',p.result],['Topline 报告',p.report],['MKT 审批',p.approved?'通过':p.returned?'已退回':'—'],['审批意见',p.comment]])+cleanList(p.attempts).map((a,i)=>`<p class="demo-note">第 ${i+1} 次未通过 · ${esc(a.result)} · ${esc(a.report)}</p>`).join(''),true);
      }
      if(tab==='history')slot.innerHTML=panel('版本记录',`<div class="demo-list-versions">${versionRecords.slice().reverse().map(d=>`<a class="demo-version ${d.id===demo.id?'selected':''}" href="${esc(detailUrl(b,d))}"><span><strong>${esc(d.version)} · ${esc(d.productName)}</strong><small>${esc(d.id)} · ${esc(d.changeReason||'首版')}</small></span>${badge(d.status)}</a>`).join('')}</div>${versionRecords.indexOf(demo)>0?btn('与上一版本对比','diff'):''}`)+panel('本版操作记录',`<div class="demo-history">${history}</div>`);
      slot.querySelector('[data-demo-action="diff"]')?.addEventListener('click',()=>showDiff(b,demo));
    }
    root.querySelectorAll('[data-demo-tab]').forEach(el=>el.onclick=()=>section(el.dataset.demoTab));
    root.querySelectorAll('[data-demo-action]').forEach(el=>el.onclick=()=>act(el.dataset.demoAction));
    section('overview');
    function openEditor(record,sourceDemo,asNew=false){
      const base=sourceDemo||{};
      const draft=asNew?newVersion(record,sourceDemo):clone(base);
      const pickables=availableSamples(record);
      const own=user===record.author;
      const sampleKey=p=>[p.vendorId,p.id,p.version].join('|');
      const references=[{id:'EB-KC-010 · V3',name:'经典轻乳拿铁',recipe:[['RM-ESP-001','意式浓缩咖啡','36','ml','0.028'],['RM-MILK-012','清禾轻乳','100','ml','0.021']]},{id:'EB-KC-012 · V2',name:'红茶轻乳拿铁',recipe:[['RM-TEA-006','南山红茶基底','35','ml','0.018'],['RM-MILK-012','清禾轻乳','80','ml','0.021']]}];
      if(!own||!canEditB(record)){NX.toast?.('当前角色或研发阶段不可编辑此版本。');return;}
      root.innerHTML=`<div class="demo-wrap">${pageHeader(asNew?(sourceDemo?'创建产品新版本':'建立整杯 DEMO'):'编辑整杯 DEMO',`${record.title} · ${record.id} · ${who(record.author)}`,btn(sourceDemo?'返回版本详情':'返回产品列表','cancel','secondary'))}
        <form id="demo-edit" class="demo-panel demo-form"><div class="demo-form-grid">
          <label>完整产品名称<input name="productName" required maxlength="100" value="${esc(draft.productName||record.title)}"></label>
          <label>产品规格<input name="spec" required maxlength="100" value="${esc(draft.spec||'')}" placeholder="如 中杯 450 ml"></label>
          <label>建议售价（元 / 杯）<input name="price" type="number" min="0.01" step="0.01" value="${esc(draft.price??'')}" placeholder="未确认时留空"></label>
          <label>来源样品 / 供应商提案<select name="sampleRef"><option value="">FIT 自行打样 / 不引用供应商提案</option>${pickables.map(p=>`<option value="${esc(sampleKey(p))}" ${draft.samples?.some(x=>x.vendorId===p.vendorId&&x.proposalId===p.id&&x.version===p.version)?'selected':''}>${esc(proposalLabel(p))}</option>`).join('')}</select></label>
          <label class="wide">样品编号<input name="sampleCode" required maxlength="80" value="${esc(draft.samples?.[0]?.sampleCode||'')}" placeholder="供应商样品码或 FIT 自制样品编号"></label>
          <label class="wide">样品来源说明<input name="sampleNote" maxlength="180" value="${esc(draft.sampleNote||'')}" placeholder="说明样品版本、供应商来源或自行打样批次"></label>
          ${draft.previous?`<label class="wide">修改原因<input name="changeReason" required maxlength="240" value="${esc(draft.changeReason||'')}"></label>`:''}
          <label class="wide">产品概念 / 完整产品说明<textarea name="concept" rows="3" required maxlength="1200">${esc(draft.concept||record.direction||'')}</textarea></label>
          <label class="wide">整杯操作 SOP<textarea name="sop" rows="4" required maxlength="2500">${esc(draft.sop||'')}</textarea></label>
          <label class="wide">原料配方明细（选填）<textarea name="ingredients" rows="3" maxlength="1600">${esc(draft.ingredients||'')}</textarea></label>
          <label class="wide">引用 eBOM 历史配方<select name="ebom"><option value="">不引用历史配方</option>${references.map(r=>`<option value="${r.id}" ${draft.ebom===r.id?'selected':''}>${r.id} · ${r.name}</option>`).join('')}</select></label>
          <div class="wide demo-form-note">选择历史版本后，将在下方补入尚未添加的对应物料及单价。</div>
        </div><div class="demo-panel-heading"><h3>整杯配方 · 物料及用量</h3><button type="button" class="demo-button secondary" data-demo-action="add-row">＋ 添加物料</button></div>
        <div class="demo-table-scroll"><table class="demo-recipe edit"><thead><tr><th>物料 Code</th><th>物料名称</th><th>用量</th><th>单位</th><th>单价（元）</th><th>成本来源 / 核价</th><th></th></tr></thead><tbody id="recipe-rows"></tbody></table></div>
        <div class="demo-form-note">未知单价请留空并标明待核价；总成本与 Rate 将显示待补，不按零成本处理。</div><div class="demo-form-error" role="alert"></div>
        <footer class="demo-form-actions">${btn('取消','cancel','secondary')}<button class="demo-button primary" type="submit">${asNew?'保存新版本':'保存 DEMO 草稿'}</button></footer></form></div>`;
      const form=root.querySelector('#demo-edit'),tbody=form.querySelector('#recipe-rows');
      const addRow=line=>{const tr=document.createElement('tr');tr.innerHTML=`<td><input aria-label="物料 Code" data-field="code" value="${esc(line?.code||'')}" placeholder="待关联"></td><td><input aria-label="物料名称" data-field="name" value="${esc(line?.name||'')}" placeholder="原料名称"></td><td><input aria-label="用量" data-field="qty" type="number" min="0" step="0.001" value="${esc(line?.qty??'')}"></td><td><input aria-label="单位" data-field="unit" value="${esc(line?.unit||'')}" placeholder="g/ml/个"></td><td><input aria-label="单价" data-field="unitCost" type="number" min="0" step="0.0001" value="${esc(line?.unitCost??'')}" placeholder="待补"></td><td><input aria-label="成本来源" data-field="costSource" value="${esc(line?.costSource||'待 PCM/SCDI 核价')}" placeholder="来源"></td><td><button type="button" class="demo-button danger compact" data-remove-row aria-label="移除物料">移除</button></td>`;tbody.appendChild(tr);tr.querySelector('[data-remove-row]').onclick=()=>tr.remove();};
      cleanList(draft.recipe).forEach(addRow);if(!draft.recipe?.length)addRow();
      const input=form.elements,sourcePick=input.sampleRef;
      const addMaterials=materials=>{
        const rows=[...tbody.querySelectorAll('tr')];
        for(const tr of rows)if(!['code','name','qty','unit','unitCost'].some(k=>tr.querySelector(`[data-field="${k}"]`).value.trim()))tr.remove();
        const names=new Set([...tbody.querySelectorAll('[data-field="name"]')].map(el=>el.value.trim()));
        for(const x of materials)if(!names.has(x.name)){addRow(x);names.add(x.name);}
      };
      const syncSource=()=>{
        const ref=pickables.find(x=>sampleKey(x)===sourcePick.value);
        input.sampleCode.readOnly=!!ref;
        if(ref){input.sampleCode.value=ref.sampleCode;input.sampleNote.value=proposalLabel(ref)+' · '+ref.productName;}
        return ref;
      };
      if(sourcePick.value)input.sampleCode.readOnly=true;
      sourcePick.onchange=()=>{
        const ref=syncSource();
        if(!ref){input.sampleCode.value='';input.sampleNote.value='';return;}
        if(!input.ingredients.value)input.ingredients.value=ref.ingredients||ref.recipe||'';
        addMaterials(cleanList(ref.materials).map(m=>({name:m.name,qty:m.amount,unit:m.unit,costSource:'待 PCM 核价'})));
      };
      input.ebom.onchange=()=>{
        const ref=references.find(x=>x.id===input.ebom.value);if(!ref)return;
        addMaterials(ref.recipe.map(([code,name,qty,unit,unitCost])=>({code,name,qty,unit,unitCost,costSource:'SCDI'})));
      };
      root.querySelector('[data-demo-action="add-row"]').onclick=()=>addRow();
      root.querySelectorAll('[data-demo-action="cancel"]').forEach(el=>el.onclick=()=>location.href=sourceDemo?detailUrl(record,sourceDemo):link('demo'));
      form.onsubmit=event=>{
        event.preventDefault();const values=new FormData(form),error=form.querySelector('[role=alert]');
        const productName=String(values.get('productName')||'').trim(),concept=String(values.get('concept')||'').trim(),sop=String(values.get('sop')||'').trim();
        if(!productName||!concept||!sop){error.textContent='请填写产品名称、产品说明和操作 SOP。';return;}
        const recipe=[...tbody.querySelectorAll('tr')].map(tr=>Object.fromEntries([...tr.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value.trim()]))).filter(x=>x.name||x.code||x.qty);
        if(!recipe.length){error.textContent='请至少填写一项配方物料和用量。';return;}
        if(recipe.some(x=>!x.name||!(Number(x.qty)>0)||!x.unit)){error.textContent='配方物料名称、用量和单位均为必填；单价可待核。';return;}
        const proposal=pickables.find(x=>sampleKey(x)===values.get('sampleRef'));
        const sampleCode=proposal?.sampleCode||String(values.get('sampleCode')||'').trim();
        if(recipe.some(x=>x.unitCost!==''&&+x.unitCost<=0)){error.textContent='单价须大于零，未知单价请留空。';return;}
        if(!sampleCode){error.textContent='请填写供应商样品编号或 FIT 自制样品编号。';return;}
        if(proposal&&!proposal.vendorId){error.textContent='来源提案缺少供应商信息，请先补齐来源。';return;}
        const candidate=asNew?newVersion(record,sourceDemo):clone(sourceDemo);
        Object.assign(candidate,{productName,spec:String(values.get('spec')||'').trim(),price:String(values.get('price')||'').trim(),concept,sop,ingredients:String(values.get('ingredients')||'').trim(),recipe,sampleNote:String(values.get('sampleNote')||'').trim(),samples:proposal?[{vendorId:proposal.vendorId,proposalId:proposal.id,id:proposal.id,version:proposal.version||1,sampleCode,productName:proposal.productName||proposal.sampleCode}]:[{vendorId:'',proposalId:'',id:sampleCode,version:1,sampleCode,productName:sampleCode}],status:STATUS.draft,updatedAt:now()});
        candidate.title=productName;candidate.changeReason=String(values.get('changeReason')||'').trim();candidate.ebom=String(values.get('ebom')||'');
        if(!candidate.spec||candidate.previous&&!candidate.changeReason){error.textContent='请填写规格及适用的修改原因。';return;}
        if(!asNew)candidate.prechecks={};
        if(!commit(candidate,asNew?'创建整杯版本':'保存草稿',candidate.changeReason||sampleCode,asNew))error.textContent='记录已变化，请刷新后重试。';
      };
    }
    function commit(target,action,note='',append=false){
      let changed=false;
      const ok=NX.update(live=>{
        const updated=live.records.find(x=>x.id===b.id&&x.brand===brand&&x.kind==='FIT');
        if(!updated||!eligible(updated)||updated.author!==b.author||JSON.stringify(latest(updated))!==JSON.stringify(current))return false;
        if(inOpenMeeting(updated,current,live))return false;
        const event={time:now(),who:who(user),action,note};
        target.cost=safeCost(target).total??undefined;target.rate=ratioFor(target)??undefined;
        updated.history ||= [];updated.demos ||= [];
        if(append||action==='保存草稿'||action==='提交 Calvin 确认'){
          for(const sample of cleanList(target.samples).filter(x=>x.vendorId)){
            const proposal=proposalsFor(updated).find(x=>x.vendorId===sample.vendorId&&x.id===sample.proposalId&&Number(x.version)===Number(sample.version));
            if(!proposal||!usableProposal(proposal)||!updated.review?.sent?.includes(sample.vendorId)||proposal.sampleCode!==sample.sampleCode)return false;
          }
        }
        target.events ||= [];target.events.push(event);target.updatedAt=event.time;
        updated.history.push({...event,note:`${target.id} · ${note}`});
        if(append)updated.demos.push(target);else updated.demos[updated.demos.length-1]=target;
        changed=true;return true;
      });
      if(!ok||!changed)return false;
      const url=detailUrl(b,target);
      if(location.href===new URL(url,location.href).href)NX.refresh();else location.href=url;
      return true;
    }
    function newVersion(record,prev){
      const n=cleanList(record.demos).length+1;
      return {id:`DM-${record.id}-V${n}`,version:`V${n}`,fitId:record.id,createdAt:now(),status:STATUS.draft,prechecks:{},tests:[],ci:{},panel:{},events:[],leader:{},grade:'',conceptApproved:false,previous:prev?.id||'',productName:prev?.productName||record.title,samples:prev?.samples||[],spec:prev?.spec,price:prev?.price,concept:prev?.concept||record.direction,sop:prev?.sop,recipe:prev?.recipe||[],ingredients:prev?.ingredients,sampleNote:prev?.sampleNote,ebom:prev?.ebom};
    }
    function act(action){
      const choice=choices.find(x=>x.action===action);if(!choice)return;
      if(action==='locked'){NX.toast?.('此版本正在进行 NPC 审批，已锁定。');return;}
      if(action==='edit'||action==='fork')return openEditor(b,demo,action==='fork');
      if(action==='retry-panel'){const t=clone(demo);t.panel.attempts||=[];t.panel.attempts.push({result:t.panel.result,report:t.panel.report,passed:false,time:t.panel.time});t.panel={...t.panel,plan:'',criteria:'',result:'',report:'',passed:false};t.status=STATUS.panel;if(!commit(t,'重新安排 Panel 测试','保留原失败记录'))NX.toast?.('版本已变化，请刷新后重试。');return;}
      const select=(label,key,options)=>`<label class="demo-field">${label}<select name="${key}" required><option value="">请选择</option>${options.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
      const area=(label,key,value='',required=true)=>`<label class="demo-field">${label}<textarea name="${key}" rows="3" maxlength="1000" ${required?'required':''}>${esc(value)}</textarea></label>`;
      const field=(label,key,value='',required=true)=>`<label class="demo-field">${label}<input name="${key}" maxlength="140" ${required?'required':''} value="${esc(value)}"></label>`;
      const decision=select('审批结论','decision',['通过','退回补充']);
      const dialog=document.querySelector('#popup'),p=demo.panel||{},ci=demo.ci||{};
      let fields='',submit=choice.title;
      if(action==='leader')fields=select('确认结果','decision',['通过','不通过'])+area('Comments · 简短意见','comments').replace('1000','200');
      if(action==='submit')fields='<p>提交后将锁定本版配方，由 Calvin 确认。后续调整需要创建新版本。</p>';
      if(action==='check'){
        fields=select('预检结果','decision',['通过','需补充','存在风险'])+area('核查意见与处理建议','comment',demo.prechecks?.[user]?.comment);
        if(user==='pcm')fields+=demo.recipe.map((x,i)=>x.unitCost===''||x.unitCost==null?`<label class="demo-field">${esc(x.name)} · 元 / ${esc(x.unit)}<input type="number" step="0.0001" min="0.0001" name="price${i}" placeholder="待核价"></label>`:'').join('');
      }
      if(action==='concept')fields=area('初筛概念','concept',demo.screening||demo.concept)+select('产品分级','grade',['S','A','B','C']);
      if(action==='approve')fields=`<p>${esc(s===STATUS.grade?`${demo.grade} 级 · ${demo.screening}`:s===STATUS.waiver?p.waiverBasis:`${p.plan} · ${p.criteria} · ${p.result} · ${p.report}`)}</p>`+decision+area('审批意见','comment','',s===STATUS.waiver);
      if(action==='ci-save')fields=ci.sent?`<p>${esc(ci.questionnaire)}</p>`+area('问卷结果','result')+field('CI 报告名（选填）','report','',false):area('问卷内容与目标人群','questionnaire');
      if(action==='add-test')fields=area(`第 ${tests.length+1} 轮内测结果`,'result')+field('报告名（选填）','report','',false);
      if(action==='finish-tests')fields=area('送测样品及理由','comment',demo.samples.map(x=>x.sampleCode).join('、'));
      if(action==='reserve'||action==='stop')fields=area(action==='reserve'?'本轮未送测原因':'停止本方案的原因','comment');
      if(action==='waiver')fields=area('免测适用依据','basis',p.waiverBasis)+field('参考报告名（选填）','report',p.report,false)+area('FIT 申请说明','comment');
      if(action==='panel-save')fields=area('调研方案','plan',p.plan)+area('判定标准','criteria',p.criteria)+area('测试结果','result',p.result)+field('Panel New Product Test Topline 报告名','report',p.report)+select('测试结论','decision',['通过','不通过']);
      if(['leader','approve'].includes(action))submit='确认提交';
      dialog.innerHTML=`<div class="drawer-head"><h2 id="pop-title">${choice.title}</h2><button data-demo-close class="icon-btn" aria-label="关闭">×</button></div><div class="drawer-body"><form id="stage-form" class="demo-form"><strong>${esc(title)} · ${esc(demo.version)} · ${esc(who(b.author))}</strong>${fields}<div class="demo-form-error" role="alert"></div><footer class="demo-form-actions"><button type="button" class="demo-button" data-demo-close>取消</button><button type="submit" class="demo-button primary">${submit}</button></footer></form></div>`;
      dialog.querySelectorAll('[data-demo-close]').forEach(el=>el.onclick=()=>dialog.close());dialog.showModal();
      const form=dialog.querySelector('form');
      form.onsubmit=e=>{
        e.preventDefault();const data=new FormData(form),get=k=>String(data.get(k)||'').trim(),error=text=>form.querySelector('[role=alert]').textContent=text;
        if([...form.querySelectorAll('[required]')].some(el=>!get(el.name)))return error('请填写所有必填项。');
        const t=clone(demo),time=now(),by=who(user),ok=get('decision')==='通过';let note=get('comment')||get('comments')||get('result')||get('basis')||get('questionnaire')||'';
        if(action==='submit')t.status=STATUS.leader;
        if(action==='leader'){
          if(get('decision')==='不通过'&&!note)return error('请填写 Calvin 的简短 Comments。');
          t.leader={decision:get('decision'),comments:note,time,by};t.status=ok?STATUS.confirmed:STATUS.rejected;note=get('decision')+' · '+note;
        }
        if(action==='check'){
          if(!note)return error('请填写预检结论。');
          t.prechecks ||= {};t.prechecks[user]={decision:get('decision'),comment:note,time,by};
          if(user==='pcm'){
            t.recipe.forEach((line,i)=>{if(get('price'+i)){line.unitCost=get('price'+i);line.costSource='PCM 核价';}});
            if(ok&&!safeCost(t).complete)return error('仍有缺价物料，请补充价格或选择需补充。');
          }
          note=get('decision')+' · '+note;
        }
        if(action==='concept'){t.screening=get('concept');t.grade=get('grade');t.status=STATUS.grade;note=t.grade+' 级 · '+t.screening;}
        if(action==='approve'){
          if(!ok&&!note)return error('请填写退回原因。');
          if(s===STATUS.grade&&ok&&['S','C'].includes(t.grade))t.prechecks={...(t.prechecks||{}),waiverEligibility:{decision:'S/C 级免测路径需有明确依据及 MKT 审批',approved:true,by,time}};
          if(s===STATUS.grade){t.conceptApproved=ok;t.status=ok?STATUS.ci:STATUS.confirmed;}
          else{
            if(ok&&(s===STATUS.panelReview?!p.passed:!p.waiverBasis||!['S','C'].includes(t.grade)))return error('当前测试结果或免测依据不符合报会条件。');
            t.panel={...p,approved:ok,waiverApproved:s===STATUS.waiver&&ok,approver:by,comment:note,time,returned:!ok};t.status=ok?STATUS.ready:s===STATUS.waiver?STATUS.test:STATUS.panel;
          }
          note=get('decision')+' · '+note;
        }
        if(action==='ci-save'){
          if(ci.sent&&!get('result'))return error('请填写 CI 调研结果。');
          if(ci.sent){t.ci={...ci,by,result:get('result'),report:get('report'),time,approved:true};t.status=STATUS.test;}
          else t.ci={by,questionnaire:get('questionnaire'),sent:true,sentAt:time};
        }
        if(action==='add-test')t.tests.push({round:tests.length+1,date:NX.today(),result:note,report:get('report'),by});
        if(action==='finish-tests'){t.status=STATUS.panel;t.selectedSample=note;t.panel={...(t.panel||{}),selectedAt:time,selectedBy:by,selectedSampleCodes:note};}
        if(action==='reserve'||action==='stop'){if(!note)return error('请说明本轮处理原因。');t.status=action==='reserve'?STATUS.reserve:STATUS.stopped;t.stopReason=note;}
        if(action==='waiver'){const basis=get('basis'),comment=get('comment');if(!basis||!comment)return error('请填写免测依据和申请说明。');t.panel={...(t.panel||{}),waived:true,waiverBasis:basis,waiverRequestedBy:by,waiverRequest:comment,report:get('report')};t.status=STATUS.waiver;note=basis+' · '+comment;}
        if(action==='panel-save'){
          t.panel={attempts:p.attempts||[],time,plan:get('plan'),criteria:get('criteria'),result:get('result'),report:get('report'),passed:ok};t.status=ok?STATUS.panelReview:STATUS.failed;note=get('decision')+' · '+note;
        }
        if(!commit(t,choice.title,note))return error('记录已变化或保存失败，请刷新后重试。');dialog.close();
      };
    }
    function showDiff(record,demo){
      const versions=cleanList(record.demos).slice().sort((a,b)=>Number(a.version.slice(1))-Number(b.version.slice(1)));
      const old=versions[versions.findIndex(x=>x.id===demo.id)-1];if(!old){NX.toast?.('当前为首版，没有更早版本可比较。');return;}
      const keys=[['productName','产品名称'],['concept','产品概念'],['spec','规格'],['ingredients','原料配方'],['sop','操作SOP'],['grade','产品分级']];
      const detail=keys.map(([key,label])=>`<tr class="${String(old[key]||'')!==String(demo[key]||'')?'changed':''}"><th>${label}</th><td>${esc(old[key]||'—')}</td><td>${esc(demo[key]||'—')}</td></tr>`).join('');
      const lines=Math.max(old.recipe?.length||0,demo.recipe?.length||0);const recipe=Array.from({length:lines},(_,i)=>{const a=old.recipe?.[i]||{},n=demo.recipe?.[i]||{};return `<tr class="${JSON.stringify(a)!==JSON.stringify(n)?'changed':''}"><th>物料 ${i+1}</th><td>${esc([a.code,a.name,a.qty,a.unit,a.unitCost].filter(x=>x!==undefined&&x!=='').join(' · ')||'—')}</td><td>${esc([n.code,n.name,n.qty,n.unit,n.unitCost].filter(x=>x!==undefined&&x!=='').join(' · ')||'—')}</td></tr>`}).join('');
      const dialog=document.querySelector('#popup');dialog.innerHTML=`<div class="drawer-head"><h2 id="pop-title">版本差异 · ${esc(old.version)} / ${esc(demo.version)}</h2><button data-demo-close class="icon-btn" aria-label="关闭">×</button></div><div class="drawer-body"><div class="demo-table-scroll"><table class="demo-diff"><thead><tr><th>字段</th><th>${esc(old.version)}</th><th>${esc(demo.version)}</th></tr></thead><tbody>${detail}${recipe}</tbody></table></div></div>`;dialog.showModal();dialog.querySelector('[data-demo-close]').onclick=()=>dialog.close();
    }
  }
  window.DemoUI={render,tasks,seed,STATUS};
})();
