(() => {
  'use strict';
  const $=s=>document.querySelector(s), D=NXData, main=$('#main'), popup=$('#popup'), drawer=$('#drawer');
  const q=new URLSearchParams(location.search), page=document.body.dataset.page==='brief'?'brief':q.get('page')||'workbench';
  const brand=Object.hasOwn(D.brands,q.get('brand'))?q.get('brand'):'kcoffee';
  const external=q.get('role')==='supplier'||q.get('user')==='supplier';
  const vendor=external?q.get('invite'):'';
  if(external && (brand!=='kcoffee'||!Object.hasOwn(D.vendors,vendor)||!['ideas','invites','proposal','admission'].includes(page))){location.replace('index.html?mode=supplier');return}
  const staff=brand==='kcoffee'?Object.keys(D.people):['lin','shen'];
  const user=external?'supplier':staff.includes(q.get('user'))?q.get('user'):staff[0];
  const fits=brand==='kcoffee'?D.fits:['lin'], me=external?{name:D.vendors[vendor].name,initial:D.vendors[vendor].name[0],role:'供应商'}:D.people[user],leader=user==='calvin';
  const dev=fits.includes(user),kc=brand==='kcoffee';
  const enabled={workbench:!external,brief:!external&&(dev||leader||user==='shen'),ideas:kc&&(external||dev||leader),reserve:kc&&(dev||leader||user==='shen'),research:kc&&(dev||leader),admission:kc&&(dev||leader||external||['qa','pcm'].includes(user)),invites:external,proposal:kc&&(external||dev||leader),demo:kc&&!external&&!user.startsWith('committee'),'demo-detail':kc&&!external&&!user.startsWith('committee'),npc:kc&&!external,'npc-detail':kc&&!external};
  if(!Object.hasOwn(enabled,page)||!enabled[page]){location.replace('workbench.html?'+new URLSearchParams({user,brand}));return}
  const name=id=>D.people[id]?.name||'—';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={
    home:'M3 10 12 3l9 7M5 9v12h14V9M9 21v-7h6v7',menu:'M3 6h18M3 12h18M3 18h18',brief:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h5',
    calendar:'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 15h3',search:'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    bell:'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',refresh:'M3 4v6h6M3 10a9 9 0 1 1 2 8',history:'M3 3v6h6M3 9a9 9 0 1 1 1 8M12 7v5l3 2',
    logout:'M10 4H4v16h6M15 7l5 5-5 5M9 12h11',check:'M5 12l4 4L19 6',done:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9M8 12l3 3 5-6',
    arrow:'M4 12h15M13 5l7 7-7 7',filter:'M4 5h16M7 12h10M10 19h4',close:'M5 5l14 14M19 5 5 19',plus:'M12 4v16M4 12h16',chevron:'M9 6l6 6-6 6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
    edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4M12 20h8',users:'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 11a4 4 0 0 0 0-8M18 14q4 1 4 6',
    late:'M12 3 2 21h20zM12 10v4m0 3v.2',tasks:'M5 4h14v17H5zM9 3h6v3H9zM8 13l3 3 5-6',coffee:'M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M7 3v2m4-2v2m4-2v2',archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4'
  };
  const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.brief}"></path></svg>`;
  const url=(where,who=user,which=brand)=>where+'.html?'+new URLSearchParams({brand:which,user:who});
  function update(mutator){
    const live=D.load();
    try{if(mutator(live)===false)return false}catch(error){toast(error.message||'保存未成功');return false}
    live.audit ||= [];
    live.audit.push({time:new Date().toISOString(),user,brand,action:'模块记录更新'});
    if(!store(D.KEY,live))return false;
    db=D.load();chrome();return true;
  }
  const moduleUrl=(page,extra={})=>(page==='brief'?'brief':'workbench')+'.html?'+new URLSearchParams({brand,user,page,...extra,...(external?{invite:vendor}:{})});
  function saveRecord(b){
    return update(live=>{
      const original=live.records.find(r=>r.id===b.id&&r.brand===brand&&r.kind==='FIT');
      if(!original||b.author!==original.author||b.parent!==original.parent)return false;
      if(external){
        if(!original.review?.sent.includes(vendor))return false;
        for(const field of ['proposals','responses'])if(b[field]?.[vendor])original[field][vendor]=b[field][vendor];
      }else{
        if(dev&&b.author!==user)return false;
        if(dev||leader||['qa','pcm','re','ci','shen'].includes(user))original.demos=b.demos||[];
        if(dev)original.proposals=b.proposals||{};
      }
      if(b.history?.length>original.history.length)original.history=b.history;
    });
  }
  const moduleContext={brand,user,vendor,page,params:q,people:D.people,brandName:D.brands[brand],esc,icon,toast,visible:()=>structuredClone(visible()),loadRecords:()=>D.load().records.filter(r=>r.brand===brand&&(!external||r.review?.sent.includes(vendor))),saveRecord,update,visit,refresh,link:moduleUrl,today:(n=0)=>localDate(n),openBrief:id=>{if(find(id))BriefUI.open(id);else toast('当前身份不可查看这份 Brief。')}};
  function moduleTasks(){
    if(!kc||external)return [];
    const out=[];
    for(const mod of [window.Collaboration,window.AdmissionUI,window.ProposalUI,window.DemoUI,window.NPCUI]){
      if(!mod?.tasks)continue;
      for(const t of mod.tasks(db,user)||[]){
        const source=db.records.find(r=>r.id===(t.extra?.fitId||t.recordId));
        const kind=({ideas:'创意',admission:'准入',proposal:'提案','demo-detail':'DEMO','npc-detail':'NPC'})[t.page]||'协同';
        out.push({...t,id:t.page+':'+t.id,b:{id:t.id,title:t.title,kind,author:t.author||source?.author||'',history:source?.history||[]},kind:'feature',done:!!t.done,due:t.due||'',label:t.label||t.title,action:t.action||'办理'});
      }
    }
    return out;
  }
  function renderModule(){
    const registry={ideas:'Collaboration',reserve:'Collaboration',research:'Collaboration',proposal:'ProposalUI',admission:'AdmissionUI',invites:'ProposalUI',demo:'DemoUI','demo-detail':'DemoUI',npc:'NPCUI','npc-detail':'NPCUI'};
    main.innerHTML='<div class="page-wrap" id="feature-root"></div>';
    document.body.dataset.screenLabel=page;
    document.title=labels[page]+' · NexTaste';
    window[registry[page]].render(main.firstElementChild);
  }
  const labels={workbench:'工作台',brief:'Brief 列表',ideas:'供应商创意提案',reserve:'研发储备',research:'研发任务',admission:'供应商管理',invites:'我的研发任务',proposal:'我的提案',demo:'产品 DEMO','demo-detail':'DEMO 详情',npc:'NPC 会议','npc-detail':'会议详情'};
  const personal=`nx.v7.${brand}.${user}`;
  let db=D.load(), timer, tab='open', scope='', cursor=0;
  const localDate=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  function toast(text){clearTimeout(timer);$('#toast').textContent=text;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,2400)}
  function preferences(){try{return JSON.parse(localStorage.getItem(personal))||{recent:[],read:[],seen:[]}}catch{return {recent:[],read:[],seen:[]}}}
  let pref=preferences();
  function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{toast('无法保存，请检查浏览器存储空间。');return false}}
  function visible(){return db.records.filter(b=>b.brand===brand && (leader?b.status!=='草稿':user==='shen'?b.kind==='MKT':user==='supplier'?false:b.author===user||b.owners.includes(user)))}
  const find=id=>visible().find(b=>b.id===id);
  function visit(id){if(!find(id))return;pref.recent=[id,...pref.recent.filter(x=>x!==id)].slice(0,6);store(personal,pref);recent()}
  function nextTaskNumber(parentId,records=db.records){
    const own=records.filter(x=>x.parent===parentId&&x.author===user);
    return own.reduce((max,x)=>Math.max(max,x.taskNo||0),own.length)+1;
  }
  const taskLabel=b=>b.parent?`子任务 ${String(b.taskNo||1).padStart(2,'0')}`:'';
  function save(b,approved=[]){
    const live=D.load(),i=live.records.findIndex(x=>x.id===b.id), old=live.records[i];
    if(b.brand!==brand || (old && (old.brand!==brand || old.kind!==b.kind || old.author!==b.author || old.history.length+1!==b.history.length)))return false;
    if(old && (old.parent!==b.parent || old.taskNo!==b.taskNo))return false;
    if(leader){
      if(!old)return false;
      if(b.kind==='MKT'){
        if(old.status!=='待初审'||!['已分配','已拒绝'].includes(b.status))return false;
        if(b.status==='已分配'&&(!b.owners.length||!b.owners.every(id=>fits.includes(id))))return false;
        b.assignmentDue=localDate(5);
      }else{
        if(old.status!=='待复审'||!['已退回','复审通过'].includes(b.status))return false;
        if(b.status==='复审通过'){
          if(JSON.stringify(old.suppliers)!==JSON.stringify(b.suppliers)||!D.decide(b,approved,b.history.at(-1).time))return false;
        }else b.revisionDue=localDate(3);
      }
    }else if(user==='shen'){
      if(old||brand!=='kcoffee'||b.kind!=='MKT'||b.author!==user||b.source!=='企划平台'||b.status!=='待初审'||!b.sourceKey||live.records.some(r=>r.brand===brand&&r.kind==='MKT'&&r.sourceKey===b.sourceKey))return false;
      b.due=localDate(1);
    }else{
      if(!fits.includes(user)||b.author!==user||b.kind!=='FIT'||(old&&!['草稿','已退回'].includes(old.status)))return false;
      if(b.parent){
        const parent=live.records.find(x=>x.id===b.parent&&x.brand===brand&&x.kind==='MKT');
        if(!parent||parent.status!=='已分配'||!parent.owners.includes(user)||parent.type!==b.type)return false;
        // Allocate within this FIT's assignment, using the latest saved siblings.
        if(!old)b.taskNo=nextTaskNumber(parent.id,live.records);
        b.source=parent.source; b.sourceKey=parent.sourceKey||parent.id; b.rate=parent.rate;
      }else if(b.type==='物料延展')return false;
    }
    if(b.status==='待复审'){
      if(D.applicationError(b))return false;
      delete b.review; b.due=localDate(2);
    }
    b.due ||= localDate(3);
    if(i<0)live.records.unshift(b);else live.records[i]=b;
    if(!store(D.KEY,live))return false;db=live;return true;
  }
  function tasks(){
    const list=visible(), out=[];
    for(const b of list){
      const add=(kind,label,action,done=false,due=b.due)=>out.push({id:kind+':'+b.id,b,kind,label:b.parent?`${taskLabel(b)} · ${label} · ${b.parent}`:label,action:done?'查看':action,done,due});
      if(leader){
        if(b.kind==='MKT')add('first','MKT Brief 初审','审批',b.status!=='待初审');
        else add('review',b.status==='待复审'?`研发申请复审 · ${b.suppliers.length} 家供应商`:'研发申请复审','复审',b.status!=='待复审');
      }else if(user==='shen'){
        if(b.status!=='待初审')add('feedback','初审结果 · '+b.status,'查阅',pref.seen.includes(b.id));
      }else if(b.kind==='MKT'){
        const count=list.filter(x=>x.parent===b.id&&x.author===user).length;
        add('assign',count?`研发分工 · ${count} 条子任务 · 可继续新建`:'研发分工 · 新建子任务','查看需求',count>0,b.assignmentDue||b.due);
      }else{
        const editable=['草稿','已退回'].includes(b.status);
        const step=b.status==='待复审'?'Calvin 审批中':b.review?`已下发 ${b.review.sent.length} 家${b.review.blocked.length?' · '+b.review.blocked.length+' 家暂未下发':''}`:b.status;
        add('fit',b.status==='已退回'?'按意见修改 FIT Brief':editable?'完善 FIT Brief':`申请进度 · ${step}`,'完善',!editable,b.status==='已退回'?b.revisionDue||b.due:b.due);
        if(b.sample&&!Object.values(b.proposals||{}).some(items=>items.some(p=>p.status!=='草稿')))add('sample','供应商 DEMO · '+b.sample.split(' · ')[0],'查阅',pref.seen.includes(b.id));
      }
    }
    out.push(...moduleTasks());
    return out;
  }
  const filters=[['open','待处理','tasks','',t=>!t.done],['today','今日到期','calendar','amber',t=>!t.done&&t.due===localDate()],['late','已超期','late','red',t=>!t.done&&!!t.due&&t.due<localDate()],['done','已完成','done','green',t=>t.done]];
  const noticeId=t=>t.id+'-'+t.b.history.length;
  const unread=t=>!pref.read.includes(noticeId(t));
  function notices(){return tasks().filter(t=>!t.done || (t.kind==='fit' && t.b.review)).sort((a,b)=>Number(unread(b))-Number(unread(a)))}
  function chrome(){
    const n=tasks().filter(t=>!t.done).length;
    $('#notice-dot').hidden=!notices().some(unread);
    const navItem=(key,k,count='')=>enabled[key]?`<a class="side-link ${page===key||page===key+'-detail'?'active':''}" href="${moduleUrl(key)}">${icon(k)}${labels[key]}${count!==''?`<span class="count">${count}</span>`:''}</a>`:'';
    const group=(title,items)=>items?`<div class="side-section">${title}</div>`+items:'';
    $('#primary-nav').innerHTML=external?group('供应商协同',navItem('invites','tasks')+navItem('proposal','coffee')+navItem('ideas','brief')+navItem('admission','users')):
      navItem('workbench','home',n)+`<button class="side-link" data-inbox>${icon('bell')}消息与提醒</button>`+
      group('Brief 管理',navItem('brief','brief',visible().length)+navItem('ideas','users')+navItem('reserve','archive'))+
      group('研发协同',navItem('research','tasks')+navItem('admission','users'))+group('研发与评审',navItem('demo','coffee')+navItem('npc','calendar'));
  }
  function noteRows(items){return items.map(t=>`<button class="notice-row" data-note="${esc(t.id)}"><i class="notice-dot ${unread(t)?'':'read'}"></i><span class="notice-copy"><strong>${esc(t.b.title)}</strong><small>${esc(t.label)} · ${esc(t.kind==='assign'?'Calvin 分配':t.kind==='sample'?'样品已送达':name(t.b.author))}</small></span>${icon('chevron')}</button>`).join('')||'<div class="empty-state">暂时没有待办提醒</div>'}
  function recent(){const el=$('#recent-list');if(!el)return;el.innerHTML=pref.recent.map(find).filter(Boolean).slice(0,3).map(b=>`<button class="recent-row" data-view="${esc(b.id)}"><span class="recent-mark">${icon(b.kind==='MKT'?'brief':'coffee')}</span><span class="recent-copy"><strong>${esc(b.title)}</strong><small>${esc(b.id)} · ${esc(b.status)}</small></span>${icon('chevron')}</button>`).join('')||`<div class="empty-state">${icon('history')}<p>查看过的 Brief 会保留在这里</p><a class="task-action" href="${url('brief')}">浏览 Brief 列表</a></div>`}
  function workbench(){
    const all=tasks(), today=localDate(), active=filters.find(f=>f[0]===tab), items=all.filter(active[4]);
    const rows=items.filter(t=>!scope||t.b.kind===scope), last=Math.max(0,Math.ceil(rows.length/6)-1);cursor=Math.min(cursor,last);
    main.innerHTML=`<div class="page-wrap"><div class="welcome-row"><div><h1>你好，${me.name}</h1><p>${D.brands[brand]}　/　${me.role}${leader?' · FIT FL':''}</p></div><span class="current-date">${icon('calendar')}${new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</span></div>
    <section class="metric-strip" aria-label="任务分类">${filters.map(([id,label,k,style,test])=>`<button class="metric-item" data-tab="${id}" aria-pressed="${tab===id}"><span class="metric-marker ${style}">${icon(k)}</span><span class="metric-copy"><span>${label}</span><strong>${all.filter(test).length}</strong></span></button>`).join('')}</section>
    <div class="workbench-grid"><section class="surface-panel"><div class="panel-heading"><h2>我的任务 <span>${active[1]}</span></h2><div class="toolbar-inline"><select id="scope" aria-label="任务筛选"><option value="">全部类型</option>${[...new Set(all.map(t=>t.b.kind))].map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div>
    <table class="task-table"><thead><tr><th>任务 / 项目</th><th class="task-hide-mobile">${leader?'发起人':'类型'}</th><th>截止日期</th><th>操作</th></tr></thead><tbody>${rows.slice(cursor*6,cursor*6+6).map(t=>`<tr><td><button class="task-title" data-task="${esc(t.id)}">${esc(t.b.title)}</button><small class="task-sub">${esc(t.label)}</small></td><td class="task-hide-mobile">${leader?name(t.b.author):t.b.kind}</td><td class="${t.done?'':t.due&&t.due<today?'late':t.due===today?'today':''}">${t.due===today?'今天':esc(t.due?.slice(5)||'—')}${!t.done&&t.due&&t.due<today?'<small>已超期</small>':''}</td><td><button class="task-action" data-task="${esc(t.id)}">${t.action}${icon('chevron')}</button></td></tr>`).join('')||'<tr><td colspan="4"><div class="empty-state">当前分类下没有任务</div></td></tr>'}</tbody></table>
    <div class="pager"><span>共 ${rows.length} 项</span><button data-step="-1" aria-label="上一页" ${cursor?'':'disabled'}>${icon('left')}</button>${cursor+1} / ${last+1}<button data-step="1" aria-label="下一页" ${cursor<last?'':'disabled'}>${icon('right')}</button></div></section>
    <div class="side-stack"><section class="surface-panel"><div class="panel-heading"><h2>消息与提醒</h2><button data-inbox>全部消息 ${icon('arrow')}</button></div><div class="notice-list">${noteRows(notices().slice(0,3))}</div></section><section class="surface-panel"><div class="panel-heading"><h2>最近访问</h2></div><div class="recent-list" id="recent-list"></div></section></div></div></div>`;
    $('#scope').value=scope;$('#scope').onchange=e=>{scope=e.target.value;cursor=0;workbench()};recent();
  }
  function refresh(){db=D.load();pref=preferences();chrome();if(page==='workbench')workbench();else if(page==='brief')window.BriefUI?.list();else renderModule()}
  function modal(title,html){popup.innerHTML=`<div class="drawer-head"><h2 id="pop-title">${esc(title)}</h2><button data-dismiss class="icon-btn" aria-label="关闭">${icon('close')}</button></div><div class="drawer-body">${html}</div>`;if(!popup.open)popup.showModal()}
  function viewTask(t){
    if(!t)return;popup.close();
    if(t.page){pref.read.push(noticeId(t));store(personal,pref);location.href=moduleUrl(t.page,t.extra);return}
    visit(t.b.id);
    if(unread(t)){pref.read.push(noticeId(t));store(personal,pref);refresh()}
    if(['sample','feedback'].includes(t.kind)){
      modal(t.label,`<h3>${esc(t.b.title)}</h3><p>${esc(t.b.sample||t.b.history.at(-1)?.note)}</p><div class="pop-actions"><button class="button-secondary" data-view="${esc(t.b.id)}">查看 Brief</button>${t.done?'':`<button class="button-primary" data-seen="${esc(t.b.id)}">确认已查看</button>`}</div>`);
    }else BriefUI.open(t.b.id);
  }
  function search(){
    modal('搜索 Brief 和任务','<input id="quick-search" type="search" aria-label="搜索" placeholder="名称、编号、任务或负责人"><div id="results"></div>');
    const box=$('#quick-search');box.oninput=()=>{
      const term=box.value.trim().toLowerCase();const all=tasks();
      const matchingTasks=all.filter(t=>t.page&&[t.b.title,t.label,t.id,t.b.kind,t.extra?.fitId,t.extra?.id,name(t.b.author)].join(' ').toLowerCase().includes(term));
      const taskResults=matchingTasks.map(t=>`<button class="recent-row" data-task="${esc(t.id)}"><span class="recent-copy"><strong>${esc(t.b.title)}</strong><small>${esc(t.label)} · ${t.done?'已完成':'待处理'}</small></span>${icon('chevron')}</button>`).join('');
      $('#results').innerHTML=taskResults+visible().map(b=>{const t=all.find(t=>t.b.id===b.id&&!t.done);if(![b.title,b.id,b.sourceKey,b.parent,b.type,b.source,name(b.author),...b.owners.map(name),...all.filter(x=>x.b.id===b.id).map(x=>x.label)].join(' ').toLowerCase().includes(term))return '';
        return `<button class="recent-row" ${t?`data-task="${esc(t.id)}"`:`data-view="${esc(b.id)}"`}><span class="recent-copy"><strong>${esc(b.title)}</strong><small>${esc(b.id)} · ${esc(t?.label||b.status)}</small></span>${icon('chevron')}</button>`}).join('')||'<div class="empty-state">未找到匹配的 Brief 或任务</div>';
    };box.oninput();box.focus();
  }
  function nav(on){document.body.classList.toggle('nav-open',on);$('#mobile-scrim').hidden=!on;$('#nav-toggle').setAttribute('aria-expanded',String(on))}
  function inbox(){modal('消息与提醒',noteRows(notices()))}
  document.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;const a=el.dataset;
    if('dismiss'in a)popup.close();
    if('inbox'in a){nav(false);inbox()}
    if(a.tab){tab=a.tab;scope='';cursor=0;workbench()}
    if(a.step){cursor+=Number(a.step);workbench()}
    if(a.task||a.note)viewTask(tasks().find(t=>t.id===(a.task||a.note)));
    if(a.view){popup.close();BriefUI.open(a.view)}
    if(a.seen){pref.seen.push(a.seen);store(personal,pref);popup.close();refresh();toast('已移至已完成')}
    if('reset'in a&&!external){const live=D.reset(D.load(),brand);if(!store(D.KEY,live))return;
      for(const who of staff){localStorage.removeItem(`nx.v7.${brand}.${who}`);localStorage.removeItem(`nx.v7.filter.${who}.${brand}`)}location.replace(url('workbench'))}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')nav(false);if(!external&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!drawer.open){e.preventDefault();search()}});
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  const bs=$('#brand-select'), us=$('#user-select');
  for(const [k,label] of Object.entries(D.brands))bs.add(new Option(label,k));bs.value=brand;
  for(const id of external?[]:staff)us.add(new Option(name(id)+' · '+D.people[id].role,id));us.value=user;
  $('#user-avatar').textContent=me.initial;$('.brand-lockup').href=url('workbench');
  if(external){
    bs.disabled=true;us.add(new Option(me.name,'supplier'));us.disabled=true;
    for(const sel of ['#global-search','#notification-button','#reset-session'])$(sel).hidden=true;
    $('.brand-lockup').href=moduleUrl('invites');
  }
  bs.onchange=()=>location.href=url('workbench',bs.value==='kcoffee'||['lin','shen'].includes(user)?user:'lin',bs.value);
  us.onchange=()=>{const params=new URLSearchParams(location.search);params.set('user',us.value);params.delete('brief');location.href=location.pathname.split('/').pop()+'?'+params};
  $('#global-search').onclick=search;$('#notification-button').onclick=inbox;
  $('#nav-toggle').onclick=()=>nav(!document.body.classList.contains('nav-open'));$('#mobile-scrim').onclick=()=>nav(false);
  $('#reset-session').onclick=()=>{nav(false);modal('重置当前品牌数据',`<p>将清除${D.brands[brand]}所有人员在此版本中新建的 Brief、供应商申请、提案、DEMO、会议及审批记录，恢复初始记录。其他品牌不受影响。</p><div class="pop-actions"><button data-dismiss class="button-secondary">取消</button><button data-reset class="button-danger">确认重置</button></div>`)};
  window.NX={...moduleContext,brand,user,nextTaskNumber,taskLabel,people:D.people,brandName:D.brands[brand],fits,esc,icon,toast,visible:()=>structuredClone(visible()),save,visit,refresh};
  document.addEventListener('DOMContentLoaded',()=>{
    if(kc){
      const live=D.load(); live.seededModules ||= {};
      for(const key of ['ProposalUI','DemoUI'])if(!live.seededModules[key]&&window[key]?.seed){window[key].seed(live);live.seededModules[key]=true;store(D.KEY,live)}
      db=D.load();
    }
    chrome();if(page==='workbench')workbench();else if(page!=='brief')renderModule();
    if(!external&&q.has('brief'))BriefUI.open(q.get('brief'));
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
  window.addEventListener('storage',e=>{if((e.key===D.KEY||e.key===personal)&&!drawer.open&&!popup.open)refresh()});
})();
