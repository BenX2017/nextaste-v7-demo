(() => {
  'use strict';

  const PEOPLE = {
    shen: '沈禾 · MKT', pm: '会议负责人 · PM', calvin: 'Calvin · FIT FL',
    lin: '林知味 · FIT', gu: '顾雨桐 · FIT', xu: '许清和 · FIT',
    committee: '审批领导', committee2: '审批领导 2'
  };
  const DECISIONS = [
    ['go for RGT', '进入后续验证'], ['put into pool', '入池储备'],
    ['dropped', '终止本轮'], ['others', '其他决定']
  ];

  const esc = value => typeof window.NX?.esc === 'function'
    ? NX.esc(String(value ?? ''))
    : String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  const personName = id => window.NX?.people?.[id]?.name || PEOPLE[id] || id || '—';
  const icon = key => typeof window.NX?.icon === 'function' ? NX.icon(key) : '';
  const toast = text => typeof window.NX?.toast === 'function' && NX.toast(text);
  const localDateTime = () => new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).format(new Date());
  const localDate = () => typeof window.NX?.today === 'function'
    ? NX.today() : new Date().toISOString().slice(0, 10);
  const statusNames = {
    waiting: '待审批', approved: '已通过', returned: '已退回',
    needsFit: '待 FIT 核对', ready: '待上会', filed: '已归档',
    draft: '待选产品'
  };

  let activeRoot = null;
  let activeDb = null;
  let activeUser = '';
  let activeBrand = '';
  let activeFilter = 'all';
  let activeSearch = '';

  function meetingsFrom(db) {
    if (!Array.isArray(db.npcMeetings)) db.npcMeetings = [];
    return db.npcMeetings;
  }
  function demosFrom(db) {
    return Array.isArray(db.records) ? db.records : [];
  }
  function latestDemo(record) {
    return Array.isArray(record?.demos) && record.demos.length
      ? record.demos[record.demos.length - 1] : null;
  }
  function productLabel(record, demo) {
    return `${demo?.title || record.title || '未命名产品'} · ${demo?.version || '未标记版本'}`;
  }
  function eligibleDemos(db, brand) {
    return demosFrom(db).filter(record => record.brand === brand && record.kind === 'FIT')
      .map(record => ({ record, demo: latestDemo(record) }))
      .filter(({ demo }) => demo?.status === 'Ready for NPC');
  }
  function meetingItems(meeting) {
    if (!Array.isArray(meeting.items)) meeting.items = [];
    return meeting.items;
  }
  function isTemporary(meeting) {
    return Boolean(meeting.temporary);
  }
  function isTemporaryType(type){return type==='临时申报'}
  function requiredRule(meeting) {
    return isTemporary(meeting) ? 'all' : (meeting.approvalRule === 'all' ? 'all' : 'any');
  }
  function approvalPeople(meeting) {
    const selected = Array.isArray(meeting.committee) ? meeting.committee : [];
    return [...new Set(selected.filter(id => ['committee','committee2'].includes(id)))];
  }
  function hasApprovedApproval(meeting, item) {
    const approvals = Array.isArray(item.approvals) ? item.approvals : [];
    const approved = new Set(approvals.filter(a => a.status === 'approved').map(a => a.approver));
    const members = approvalPeople(meeting);
    return members.length > 0 && (requiredRule(meeting) === 'all'
      ? members.every(id => approved.has(id))
      : members.some(id => approved.has(id)));
  }
  function visibleMeetings(db, user, brand) {
    return meetingsFrom(db).filter(meeting => meeting.brand === brand && (
      user === 'shen' || user === 'pm' ||
      meeting.owner === user || (meeting.attendees || []).includes(user) ||
      approvalPeople(meeting).includes(user) || meetingItems(meeting).some(item => item.fitId === user)
    ));
  }
  function load() {
    const db = window.NXData?.load?.();
    if (!db) return null;
    meetingsFrom(db);
    activeDb = db;
    activeUser = window.NX?.user || '';
    activeBrand = window.NX?.brand || 'kcoffee';
    return db;
  }
  function update(mutator) {
    if (typeof window.NX?.update !== 'function') {
      toast('NPC 数据服务尚未连接，请刷新后重试。');
      return false;
    }
    const ok = NX.update(db => {
      meetingsFrom(db);
      return mutator(db);
    });
    if (ok) {
      load();
      render(activeRoot);
    }
    return Boolean(ok);
  }
  function routeTo(route, params = {}) {
    if (typeof window.NX?.link === 'function') {
      location.href = NX.link(route, params);
      return;
    }
    const query = new URLSearchParams({ brand: activeBrand, user: activeUser, page: route, ...params });
    location.href = `${location.pathname}?${query}`;
  }
  function makeId() {
    const part = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `NPC-${localDate().replaceAll('-', '')}-${part}`;
  }
  function historyEntry(meeting, action, note = '', item = null) {
    if (!Array.isArray(meeting.history)) meeting.history = [];
    meeting.history.push({
      time: localDateTime(), actor: activeUser, action, note,
      fitId: item?.fitId || '', demoId: item?.demoId || ''
    });
  }
  function meetingStatuses(meeting) {
    const items = meetingItems(meeting);
    if (!items.length) return isTemporary(meeting) ? '临时申报 · 待选产品' : '待选产品';
    if (isTemporary(meeting) && meeting.archiveStatus === 'archived') return '已归档';
    if (items.some(item => item.approvalStatus === 'returned')) return '含退回意见';
    if (items.every(item => item.approvalStatus === 'approved')) return isTemporary(meeting)
      ? (meeting.archiveStatus === 'archived' ? '已归档' : '全部领导已通过 · 待补档')
      : '决议已生效';
    if (items.some(item => item.approvalStatus === 'approved')) return '部分产品已生效';
    if (items.some(item => item.decision)) return '决议待审批';
    return '会前准备';
  }
  function kindLabel(kind) {
    return ({ '新品开发': '新品开发', '老品优化': '老品优化', '老品扩展': '老品扩展',
      '紧急项目': '紧急项目', '物料延展': '物料延展' })[kind] || kind || '新品开发';
  }
  function displayDate(value) {
    if (!value) return '日期待定';
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
    }).format(date);
  }
  function statusPill(status) {
    return `<span class="npc-status npc-status-${esc(status).replace(/[^\p{L}\p{N}-]/gu, '')}">${esc(status || '—')}</span>`;
  }
  function header(title, description, action = '') {
    return `<header class="npc-heading"><div><span class="npc-eyebrow">NexTaste · 2.5 NPC</span><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${action}</header>`;
  }
  function iconButton(label, key = 'calendar') {
    return `<span class="npc-icon" aria-hidden="true">${icon(key)}</span>`;
  }
  function createButton(label, action, primary = false) {
    return `<button type="button" class="npc-button ${primary ? 'npc-button-primary' : ''}" data-npc="${action}">${primary ? iconButton('', 'plus') : ''}${esc(label)}</button>`;
  }
  function renderList(root, db) {
    const meetings = visibleMeetings(db,activeUser,activeBrand).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const mine = meetings.filter(m=>approvalPeople(m).includes(activeUser)&&m.items.some(i=>i.approvalStatus==='waiting'&&!i.approvals?.some(a=>a.approver===activeUser)));
    const history = meetings.flatMap(m=>m.items.filter(i=>i.decision).map(i=>({m,i})));
    const pool = eligibleDemos(db,activeBrand).filter(({record})=>['shen','pm','calvin'].includes(activeUser)||record.author===activeUser||meetings.some(m=>m.items.some(i=>i.recordId===record.id)));
    const archived = history.filter(({i})=>i.archiveStatus==='archived');
    const sections = {
      all:['全部会议',meetings], upcoming:['即将召开',meetings.filter(m=>m.date>=localDate()&&!m.items.some(i=>i.decision))],
      approval:['待我审批',mine], temporary:['临时申报',meetings.filter(isTemporary)],
      pool:['新品池',[...pool,...archived]], history:['历史决议',history]
    };
    if (!Object.hasOwn(sections,activeFilter)) activeFilter='all';
    const [heading,entries]=sections[activeFilter];
    root.innerHTML=`<div class="npc-wrap">
      ${header('NPC 会议管理','查看会议议程、报会版本与逐项审批结果。',activeUser==='shen'?createButton('创建会议','create',true):'')}
      <section class="npc-metrics">${Object.entries(sections).map(([id,[label,rows]])=>`<button class="npc-metric ${id===activeFilter?'is-active':''}" type="button" data-filter="${id}" aria-pressed="${id===activeFilter}"><span>${label}</span><strong>${rows.length}</strong></button>`).join('')}</section>
      <section class="npc-list-panel"><div class="npc-list-head"><div><h2>${heading}</h2><span id="npc-count"></span></div><label class="npc-search">${icon('search')}<input id="npc-list-search" type="search" value="${esc(activeSearch)}" placeholder="搜索会议、产品、版本或结论" aria-label="搜索会议、产品、版本或结论"></label></div>
      <div class="npc-meetings" id="npc-results"></div></section>
      <p class="npc-boundary">常规审批方式按本场设置。临时申报须全部指定领导通过后补档。Pre-NPC 是否必经待确认。</p></div>`;
    const search=root.querySelector('#npc-list-search'),results=root.querySelector('#npc-results');
    function filterRows(){
      const term=search.value.trim().toLowerCase();
      const filtered=entries.filter(row=>{
        const m=row.m||row,i=row.i,d=row.demo,r=row.record;
        const words=[m.title,m.id,m.date,m.type,m.category,...(m.attendees||[]).map(personName),r?.title,r?.id,r?.parent,d?.title,d?.version,d?.grade,personName(r?.author)];
        for(const x of i?[i]:m.items||[])words.push(x.factsheet?.title,x.factsheet?.mktBriefId,x.recordId,x.productVersion,x.decision,x.reason,x.feedback,personName(x.fitId),statusNames[x.approvalStatus]);
        return words.join(' ').toLowerCase().includes(term);
      });
      root.querySelector('#npc-count').textContent=`${filtered.length} ${activeFilter==='pool'?'款':activeFilter==='history'?'条':'场'}`;
      results.innerHTML=filtered.map(row=>row.demo?readyCard(row.record,row.demo,meetings):row.i?historyCard(row.m,row.i):meetingCard(row)).join('')||`<div class="npc-empty"><span class="npc-empty-mark">${icon('calendar')}</span><h3>${term?'没有匹配结果':activeFilter==='pool'?'暂无可报会或已归档产品':activeFilter==='history'?'暂无会议决议':activeFilter==='approval'?'暂无待你审批的决议':'暂无会议记录'}</h3><p>${term?'试试产品名、会议编号或版本号。':activeFilter==='pool'?'完成测试并标记为 Ready for NPC 后，可从会议中选品。':activeFilter==='history'?'会上记录产品结论后，可在这里查看审批进度和意见。':activeUser==='shen'?'点击「创建会议」安排产品评审。':'受邀会议或分配给你的事项会显示在这里。'}</p></div>`;
    }
    search.oninput=()=>{activeSearch=search.value;filterRows()};filterRows();
    root.querySelector('.npc-wrap').onclick=e=>{
      const button=e.target.closest('button'); if(!button)return;
      if(button.dataset.filter){activeSearch='';activeFilter=button.dataset.filter;render(root)}
      else if(button.dataset.npc)handleAction(button.dataset.npc);
    };
  }
  function readyCard(record,demo,meetings){
    const use=meetings.find(m=>m.items.some(i=>i.recordId===record.id&&i.demoId===demo.id));
    const url=use?link('npc-detail',{id:use.id}):link('demo-detail',{fitId:record.id,demoId:demo.id});
    return `<article class="npc-pool-card"><span class="npc-version-mark">${esc(demo.version)}</span><div><strong>${esc(demo.title||record.title)}</strong><small>${esc(record.id)} · ${esc(personName(record.author))} · ${esc(demo.grade)} 级</small><small>${use?'已列入 '+esc(use.title):'尚未列入会议'}</small></div>${statusPill('Ready for NPC')}<a class="npc-text-button" href="${esc(url)}">${use?'查看会议':'查看版本'} ${icon('arrow')}</a></article>`;
  }
  function historyCard(m,i){
    return `<button type="button" class="npc-history-card" data-npc="open:${esc(m.id)}"><span>${esc(m.date)}</span><span><strong>${esc(i.factsheet.title)} · ${esc(i.productVersion)}</strong><small>${esc(m.title)} · ${esc(personName(i.fitId))}</small></span><span><b>${esc(i.decision)}</b><small>${esc(i.reason)}</small></span>${statusPill(i.archiveStatus==='archived'?'已归档':statusNames[i.approvalStatus])}</button>`;
  }
  function meetingCard(meeting) {
    const items = meetingItems(meeting);
    const committee = approvalPeople(meeting);
    const selected = items.length;
    const badge = meetingStatuses(meeting);
    return `<button type="button" class="npc-meeting-card" data-npc="open:${esc(meeting.id)}" aria-label="查看 ${esc(meeting.title)}">
      <span class="npc-card-rail ${isTemporary(meeting) ? 'temporary' : ''}"></span>
      <span class="npc-date-tile"><strong>${esc(String(meeting.date||'—').slice(8,10)||'—')}</strong><small>${esc(String(meeting.date||'').slice(0,7))}</small></span>
      <span class="npc-card-copy"><span class="npc-card-kicker">${esc(meeting.category || '咖啡')}　·　${esc(kindLabel(meeting.type))}${isTemporary(meeting)?'　·　临时申报':''}</span><strong>${esc(meeting.title)}</strong><small>${esc(meeting.attendees?.map(personName).join('、') || '参会人待定')}　/　Committee ${esc(committee.map(personName).join('、')||'待指定')}</small></span>
      <span class="npc-card-count"><strong>${selected}</strong><small>款产品</small></span><span>${statusPill(badge)}</span>${iconButton('', 'chevron')}
    </button>`;
  }
  function handleAction(action) {
    if (action === 'create') return createMeeting();
    if (action.startsWith('open:')) return routeTo('npc-detail', { id: action.slice(5) });

    if (action === 'select-products') return productPicker();
    if (action === 'complete-archive') return archiveTemporary();
    if (action === 'add-temporary') return addTemporaryProduct();
    if (action === 'search-pool') {activeFilter='pool';return render(activeRoot);}
    if (action.startsWith('demo:')) {const [fitId,demoId]=action.slice(5).split('|');return routeTo('demo-detail',{fitId,demoId});}
  }
  function dialog(content) {
    let el = document.querySelector('#npc-dialog');
    if (!el) {
      el = document.createElement('dialog');
      el.id = 'npc-dialog';
      el.className = 'npc-dialog';
      document.body.append(el);
    }
    el.innerHTML = content;
    el.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => el.close()));
    if (!el.open) el.showModal();
    return el;
  }
  function drawerShell(kicker, title, body, footer = '') {
    return `<div class="npc-dialog-frame"><header class="npc-dialog-head"><div><span>${esc(kicker)}</span><h2>${esc(title)}</h2></div><button class="npc-close" type="button" data-close aria-label="关闭">${icon('close')}</button></header><div class="npc-dialog-content">${body}</div>${footer?`<footer class="npc-dialog-foot">${footer}</footer>`:''}</div>`;
  }
  function createMeeting() {
    if (activeUser !== 'shen') return toast('只有 MKT 可创建 NPC 会议。');
    const options = [
      ['lin','林知味 · FIT'], ['gu','顾雨桐 · FIT'], ['xu','许清和 · FIT'],
      ['calvin','Calvin · FIT FL'], ['pm','会议负责人 · PM'], ['committee','审批领导'], ['committee2','审批领导 2']
    ];
    const body = `<form class="npc-form" data-form="create">
      <section class="npc-form-section"><div class="npc-form-label"><strong>会议安排</strong><small>先建立会议信息；Ready 产品随后由 PM 加入。</small></div>
      <div class="npc-form-grid"><label class="npc-field npc-span-2"><span>会议名称 <em>必填</em></span><input name="title" required maxlength="100" placeholder="例如：肯悦咖啡 2027 春季新品评审"></label>
      <label class="npc-field"><span>会议日期 <em>必填</em></span><input name="date" type="date" required value="${esc(localDate())}"></label>
      <label class="npc-field"><span>品类</span><select name="category"><option>咖啡</option><option>茶饮</option><option>烘焙</option><option>其他</option></select></label>
      <label class="npc-field"><span>会议类型</span><select name="type"><option value="新品评审">新品评审</option><option value="概念评审">概念评审</option><option value="临时申报">临时申报</option></select></label>
      <label class="npc-field"><span>常规决议审批规则</span><select name="approvalRule"><option value="any">指定委员会任一成员通过</option><option value="all">指定委员会全部成员通过</option></select><small>仅适用于常规会议；尚未确认的制度规则，按场次显式配置。</small></label></div></section>
      <section class="npc-form-section"><div class="npc-form-label"><strong>参会人员</strong><small>可多选</small></div><div class="npc-check-grid">${options.filter(([id])=>id!=='committee'&&id!=='committee2'&&id!=='pm').map(([id,label])=>`<label><input type="checkbox" name="attendees" value="${id}"><span>${esc(personName(id))} · ${esc(NX.people[id]?.role||label)}</span></label>`).join('')}</div></section>
      <section class="npc-form-section"><div class="npc-form-label"><strong>审批 Committee</strong><small>临时申报始终要求全部指定领导通过</small></div><div class="npc-check-grid">${options.filter(([id])=>id==='committee'||id==='committee2').map(([id,label])=>`<label><input type="checkbox" name="committee" value="${id}"><span>${esc(personName(id))} · ${esc(NX.people[id]?.role||label)}</span></label>`).join('')}</div></section>
      <div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button type="submit" class="npc-button npc-button-primary">创建会议</button></div>
    </form>`;
    const modal = dialog(drawerShell('2.5 · NPC', '创建会议', body));
    modal.querySelector('[data-form=create]').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget, data = new FormData(form);
      const committee = data.getAll('committee').map(String);
      const err = form.querySelector('.npc-error');
      if(!String(data.get('title')).trim())return err.textContent='请填写会议名称。';
      if (!committee.length) return err.textContent = '请至少指定一名有审批权的 Committee 成员。';
      const meeting = {
        id: makeId(), brand: activeBrand, title: String(data.get('title')).trim(),
        date: String(data.get('date')), category: String(data.get('category')),
        type: String(data.get('type')), attendees: data.getAll('attendees').map(String),
        committee, owner: activeUser, items: [], history: [], temporary: data.get('type') === '临时申报',
        approvalRule: isTemporaryType(data.get('type')) ? 'all' : String(data.get('approvalRule')||activeDb.npcRule?.standard||'any'), archiveStatus: 'open'
      };
      const ok = update(db => {
        if (!Array.isArray(db.npcMeetings)) db.npcMeetings = [];
        db.npcMeetings.unshift(meeting);
        historyEntry(meeting, '创建会议', `Committee：${committee.map(personName).join('、')}`);
        return true;
      });
      if (ok) { modal.close(); activeFilter = 'all'; routeTo('npc-detail', { id: meeting.id }); }
    });
  }
  function productPicker() {
    const meeting = currentMeeting();
    if (!meeting || activeUser !== 'pm') return toast('只有 PM 可为会议选取 Ready 产品。');
    const ready = eligibleDemos(activeDb, activeBrand).filter(({record,demo}) =>
      !meetingItems(meeting).some(item => item.factsheet.fitBriefId === record.id && item.demoId === demo.id && item.productVersion === demo.version));

    const body = ready.length ? `<form class="npc-form" data-form="products"><p class="npc-form-intro">勾选 Ready for NPC 产品的最新完整版本，再生成会议专属 Fact Sheet。会议开始后应锁定本场使用的版本。</p>
      <div class="npc-ready-list">${ready.map(({record,demo}) => {
        const key = `${record.id}|${demo.id}|${demo.version}`;
        return `<label class="npc-ready-option"><input type="checkbox" name="demos" value="${esc(key)}" ><span class="npc-version-mark">${esc(demo.version || 'V1')}</span><span class="npc-ready-copy"><strong>${esc(productLabel(record,demo))}</strong><small>${esc(record.title)}　·　${esc(personName(record.author))}　·　${esc(record.id)}</small><small>${esc(demo.grade||'分级待核')}　·　${hasValue(demo.price)&&Number.isFinite(Number(demo.price))?`售价 ${esc(demo.price)}`:'售价待核'}　·　${hasValue(demo.cost)&&Number.isFinite(Number(demo.cost))?`成本 ${esc(demo.cost)}`:'成本待核'}</small></span><em>Ready for NPC</em></label>`;
      }).join('')}</div><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button type="submit" class="npc-button npc-button-primary">加入所选产品并生成 Fact Sheet</button></div></form>`
      : '<div class="npc-empty npc-empty-compact"><h3>当前没有可选产品</h3><p>Ready 条件：最新完整产品 DEMO 已由 Calvin 确认通过，并且完成必需测试或留存经批准的免测依据。</p><p>S、C 级免测规则目前仍待确认，未完成审批时仍需进行 Panel。</p></div>';
    const modal = dialog(drawerShell('会议选品', meeting.title, body));
    modal.querySelector('[data-form=products]')?.addEventListener('submit', event => {
      event.preventDefault();
      const keys = new Set(new FormData(event.currentTarget).getAll('demos').map(String));
      if (!keys.size) { event.currentTarget.querySelector('[role=alert]').textContent = '请至少选择一款 Ready 产品。'; return; }
      const ok = update(db => {
        const target = meetingsFrom(db).find(m => m.id === meeting.id && m.brand === activeBrand);
        if (!target || activeUser !== 'pm'||target.items.some(i=>i.decision)) return false;
        const currentReady = eligibleDemos(db, activeBrand);
        for (const key of keys) {
          const [fitId,demoId,version] = key.split('|');
          const source = currentReady.find(v => v.record.id === fitId && v.demo.id === demoId && String(v.demo.version) === version);
          if (!source || meetingItems(target).some(item => item.factsheet.fitBriefId===fitId && item.demoId===demoId && String(item.productVersion)===version)) return false;
          const item = buildMeetingItem(source.record,source.demo);
          target.items.push(item);
          historyEntry(target, '选入 Ready 产品并生成 Fact Sheet', `${productLabel(source.record,source.demo)} · ${fitId}`, item);
        }
        target.updatedAt = localDateTime();
        return true;
      });
      if (ok) modal.close(); else event.currentTarget.querySelector('[role=alert]').textContent='议程或版本已更新，请刷新后重选。';
    });
  }
  function addTemporaryProduct() {
    const meeting=currentMeeting();
    if(!meeting||!isTemporary(meeting)||!['shen','pm'].includes(activeUser))return toast('仅 MKT 或会议负责人可在临时申报中补录产品。');
    if(meetingItems(meeting).some(i=>i.decision))return toast('本场已有决议，暂不能追加产品。');
    const fits=['lin','gu','xu'].map(id=>`<option value="${id}">${esc(personName(id))}</option>`).join('');
    const modal=dialog(drawerShell('临时申报 · 前序资料补录','补录会上新增产品',`<form class="npc-form" data-form="temporary"><div class="npc-alert">临时申报不会伪造 Ready、CI、Panel 等前序通过记录。产品及缺项均单独标记，待全部指定领导审批通过后再由 PM 补档。</div><div class="npc-form-grid"><label class="npc-field npc-span-2"><span>产品名称 <em>必填</em></span><input name="title" required maxlength=100></label><label class="npc-field"><span>关联 MKT Brief 编号（可选）</span><input name="mktBriefId" maxlength=64 placeholder="如 BR-KC-001"></label><label class="npc-field"><span>产品负责人</span><select name="fitId">${fits}</select></label><label class="npc-field"><span>产品类型</span><select name="productType"><option>新品开发</option><option>老品优化</option><option>老品扩展</option><option>紧急项目</option><option>物料延展</option></select></label><label class="npc-field"><span>价格定位</span><input name="price"></label><label class="npc-field npc-span-2"><span>概念与申报原因</span><textarea name="concept" rows=3></textarea></label><label class="npc-field npc-span-2"><span>尚缺资料及补档责任</span><textarea name="missing" rows=3 required></textarea></label></div><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button class="npc-button npc-button-primary">加入临时申报议程</button></div></form>`));
    modal.querySelector('[data-form=temporary]').onsubmit=event=>{
      event.preventDefault();const f=Object.fromEntries(new FormData(event.currentTarget).entries());
      if(!f.title.trim()||!f.missing.trim()){event.currentTarget.querySelector('[role=alert]').textContent='请填写产品名称及尚缺资料。';return;}
      const ok=update(db=>{const m=meetingsFrom(db).find(x=>x.id===meeting.id);if(!m||!isTemporary(m)||meetingItems(m).some(i=>i.decision))return false;const id=`TEMP-${m.id}-${meetingItems(m).length+1}`;const item={fitId:f.fitId,productVersion:'临时申报',demoId:id,temporary:true,missing:f.missing.trim(),fitVerified:false,fitComments:'',comments:'',decision:'',reason:'',feedback:'',approvalStatus:'draft',approvals:[],factsheet:{title:f.title.trim(),version:'临时申报',temporary:true,fitBriefId:id,mktBriefId:f.mktBriefId.trim(),ownerId:f.fitId,productType:f.productType,price:f.price.trim(),concept:f.concept.trim(),missing:f.missing.trim(),tests:[],panel:{waived:false},recipe:[],samples:[]}};m.items.push(item);historyEntry(m,'临时申报 · 会上补录产品',`${f.title.trim()} · 待补 ${f.missing.trim()}`,item);return true;});if(ok)modal.close();
    };
  }
  function buildMeetingItem(record,demo) {
    const owner=record.author;
    return {
      fitId: owner, recordId: record.id, demoId: demo.id, productVersion: demo.version || 'V1',
      factsheet: buildFactSheet(record,demo), factsheetVersion: demo.version || 'V1',
      fitVerified: false, fitComments: '', comments: '', decision: '', reason: '', feedback: '',
      approvalStatus: 'draft', approvals: []
    };
  }
  function buildFactSheet(record,demo) {
    return {
      title: demo.title || record.title, version: demo.version || 'V1', fitId: record.author,
      owner: record.author, mktBriefId: record.parent || '', fitBriefId: record.id,
      concept: demo.concept || '', grade: demo.grade || '', productType: record.type || '',
      cost: demo.cost ?? '', price: demo.price ?? '', rate: demo.rate ?? '', sop: demo.sop || '',
      questionnaire: demo.ci?.questionnaire || '', ciResult: demo.ci?.result || '',
      tests: structuredCopy(demo.tests || []), panel: structuredCopy(demo.panel || {}),
      recipe: structuredCopy(demo.recipe || []), samples: structuredCopy(demo.samples || []),
      source: record.source || '', sourceKey: record.sourceKey || '', direction: record.direction || '',
      marketingComments: ''
    };
  }
  function structuredCopy(value) {
    try { return JSON.parse(JSON.stringify(value)); } catch (_) { return Array.isArray(value)?[]:{}; }
  }
  function currentMeeting() {
    const q = new URLSearchParams(location.search), id = q.get('id');
    return meetingsFrom(activeDb || load() || {}).find(m => m.id === id && m.brand === activeBrand) || null;
  }
  function updateItem(meetingId,itemId,callback) {
    return update(db => {
      const meeting = meetingsFrom(db).find(m => m.id === meetingId && m.brand === activeBrand);
      const item = meeting && meetingItems(meeting).find(i => itemKey(i) === itemId);
      if (!meeting || !item || !callback(meeting,item,db)) return false;
      meeting.updatedAt = localDateTime();
      return true;
    });
  }
  function itemKey(item) { return `${item.factsheet.fitBriefId}|${item.demoId}|${item.productVersion}`; }
  function renderDetail(root,db,meeting) {
    const items=meetingItems(meeting), isOwner=activeUser===meeting.owner || activeUser==='shen', isPM=activeUser==='pm';
    const committee=approvalPeople(meeting), pendingForMe=committee.includes(activeUser);



    const approved=items.filter(item=>item.approvalStatus==='approved');

    const selectedFit=items.some(item=>item.fitId===activeUser);
    root.innerHTML=`<div class="npc-wrap npc-detail-page">
      <a class="npc-back" href="${esc(link('npc'))}">${iconButton('','left')} 会议列表</a>
      ${header(meeting.title, `${displayDate(meeting.date)}　·　${esc(meeting.category)}　·　${esc(meeting.type)}${isTemporary(meeting)?'　·　临时申报':''}`)}
      <section class="npc-progressbar" aria-label="会议进度"><span class="${items.length?'is-done':''}">会议创建</span><i></i><span class="${items.length?'is-done':''}">选品与 Fact Sheet</span><i></i><span class="${items.some(i=>i.decision)?'is-done':''}">会议决议</span><i></i><span class="${approved.length===items.length&&items.length?'is-done':''}">${isTemporary(meeting)?'全部领导通过':'决议审批生效'}</span></section>
      ${meetingNotice(meeting,items)}
      ${meetingToolbar(meeting,{isOwner,isPM,hasReady:eligibleDemos(db,activeBrand).length>0})}
      ${items.length?items.map((item,index)=>itemCard(meeting,item,index,{isOwner,isPM,pendingForMe,selectedFit})).join(''):`<section class="npc-empty npc-detail-empty"><span class="npc-empty-mark">${icon('brief')}</span><h2>${isTemporary(meeting)?'临时申报 · 待补会议资料':'等待 PM 选择 Ready 产品'}</h2><p>Ready 表示可以选择报会，不代表已经列入本场会议。请先在会前核定本场要审议的产品与版本。</p></section>`}
      <section class="npc-audit-panel"><div class="npc-panel-title"><span>留痕</span><strong>会议操作记录</strong></div>${historyList(meeting.history||[])}</section>
      <section class="npc-policy-boundary"><strong>规则边界</strong><p>${isTemporary(meeting)?'临时申报：不伪造前序审批。只有所有指定领导都已通过后才可补档；补档由会议负责人单独完成。':'会签规则按本场会议显式配置。常规决议按任一委员通过或全体会签处理。'}</p><p>Pre-NPC 是否必经、S/C 级免 Panel 的审批人仍待确认；未有批准依据时不会标记 Ready for NPC。</p></section>
    </div>`;
    root.querySelectorAll('[data-npc]').forEach(button=>button.addEventListener('click',()=>detailAction(button.dataset.npc,meeting)));
    root.querySelectorAll('[data-item-open]').forEach(button=>button.addEventListener('click',()=>{root.querySelector(`[data-npc-card="${CSS.escape(button.dataset.itemOpen)}"]`)?.scrollIntoView({behavior:'smooth',block:'start'});}));
  }
  function link(route, params={}) {
    if (typeof window.NX?.link==='function') return NX.link(route,params);
    const q=new URLSearchParams(location.search);
    q.set('page',route);
    for (const [key,value] of Object.entries(params)) q.set(key,String(value));
    return `${location.pathname}?${q}`;
  }
  function detailAction(action,meeting) {
    if(action==='add-temporary')return addTemporaryProduct();
    if (action==='select-products') return productPicker();
    if (action.startsWith('decision:')) return openDecisionForm(meeting,action.slice(9));
    if (action.startsWith('verify:')) return openFitVerify(meeting,action.slice(7));
    if (action.startsWith('comments:')) return openComments(meeting,action.slice(9));
    if (action.startsWith('factsheet:')) return openFactsheet(meeting,action.slice(10));
    if (action.startsWith('approval:')) return openCommitteeApproval(meeting,action.slice(9));
    if (action==='complete-archive') return archiveTemporary(meeting);
  }
  function meetingNotice(meeting,items) {
    if (isTemporary(meeting)) {
      const allApproved=items.length>0&&items.every(i=>i.approvalStatus==='approved');
      return `<section class="npc-temp-banner"><span class="npc-temp-orbit">${icon('late')}</span><div><strong>临时申报例外路径</strong><p>本场标为临时申报，不写入未发生的前序 Ready 或测试记录。仅所有指定领导全部审批通过后，会议负责人可补齐会议归档资料。</p></div>${statusPill(allApproved?(meeting.archiveStatus==='archived'?'已归档':'全部领导已通过 · 待补档'):'未满足补档条件')}</section>`;
    }
    return `<section class="npc-context-strip"><span>${icon('users')}</span><span>参会：${esc(meeting.attendees.map(personName).join('、')||'待指定')}</span><span>Committee：${esc(approvalPeople(meeting).map(personName).join('、')||'待指定')}</span><span>${requiredRule(meeting)==='all'?'全体会签':'任一委员通过'}</span></section>`;
  }
  function meetingToolbar(meeting,{isOwner,isPM,hasReady}) {
    const pieces=[];
    if(isPM&&hasReady&&!meeting.items.some(i=>i.decision))pieces.push(createButton('选择 Ready 产品','select-products',true));
    if(isTemporary(meeting)&&['pm','shen'].includes(activeUser)&&!meetingItems(meeting).some(i=>i.decision))pieces.push(createButton('临时申报 · 补录产品','add-temporary',false));
    if(isTemporary(meeting)&&activeUser==='pm'&&meeting.archiveStatus!=='archived'&&meetingItems(meeting).length&&meetingItems(meeting).every(i=>i.approvalStatus==='approved'))pieces.push(createButton('完成会后补档','complete-archive',true));
    return `<div class="npc-detail-tools"><span>${meetingItems(meeting).length} 款已选产品 · ${esc(meeting.id)}</span><div>${pieces.join('')}</div></div>`;
  }
  function itemCard(meeting,item,index,{isOwner,isPM,pendingForMe,selectedFit}) {
    const fact=item.factsheet||{}, key=itemKey(item), demoStatus=item.decision?'已报会':'Factsheet 待核';
    const currentApproval=item.approvalStatus||'draft';
    const heading=`${fact.title||'产品待核'} · ${item.productVersion || 'V1'}`;
    const canVerify=activeUser===item.fitId&&!item.fitVerified;
    const canComments=activeUser==='shen'&&item.fitVerified&&['draft','returned'].includes(currentApproval);
    const canDecision=(activeUser==='shen'||(activeUser==='pm'&&meeting.owner===activeUser));
    const canApprove=pendingForMe&&currentApproval==='waiting'&&!(item.approvals||[]).some(a=>a.approver===activeUser);
    const decisionMark=item.decision?`<span class="npc-decision-token">${esc(item.decision)}</span>`:'';
    return `<article class="npc-product-card" data-npc-card="${esc(key)}">
      <header class="npc-product-head"><span class="npc-product-index">${String(index+1).padStart(2,'0')}</span><div class="npc-product-title"><span>${esc(meeting.category)}　/　${esc(personName(item.fitId))}　/　${esc(fact.productType||'整杯产品')}</span><h2>${esc(heading)}</h2><small>原 Brief ${esc(fact.fitBriefId)}${fact.mktBriefId?'　←　MKT '+esc(fact.mktBriefId):''}　·　产品负责人 ${esc(personName(item.fitId))}</small></div>${statusPill(item.approvalStatus==='approved'?'决议已生效':item.approvalStatus==='waiting'?'决议待审批':item.approvalStatus==='returned'?'待修改':'待记录')}</header>
      <section class="npc-factsheet"><div class="npc-factsheet-top"><div><span class="npc-eyebrow">NPC FACT SHEET　/　${esc(item.productVersion)}</span><h3>${esc(fact.title||'Fact Sheet')}</h3><p>${esc(fact.concept||'概念说明待完善')}</p></div><button type="button" class="npc-text-button" data-npc="factsheet:${esc(key)}">${icon('file')}查看 Fact Sheet</button></div>
      <dl class="npc-fact-grid">${factCell('产品类型',kindLabel(fact.productType))}${factCell('产品分级',fact.grade||'待核')}${factCell('成本 / 售价',hasValue(fact.cost)&&hasValue(fact.price)?`${fact.cost} / ${fact.price}`:'按授权查看')}${factCell('单杯成本率',hasValue(fact.rate)?`${fact.rate}%`:'待核')}${factCell('CI 结果',fact.ciResult||'报告待关联')}${factCell('测试状态',testSummary(fact))}</dl>
      <details class="npc-fact-details"><summary>展开测试依据与配方概览</summary>${testingSummary(fact)}${recipeSummary(fact)}</details>
      ${item.missing?`<p class="npc-alert">临时申报缺项及责任人　${esc(item.missing)}</p>`:''}<div class="npc-comments"><strong>Marketing Comments</strong><p>${esc(item.comments||fact.marketingComments||'待 MKT 或指定人员填写')}</p></div>
      </section>
      <div class="npc-decision-row"><div><span>会议业务结论</span><strong>${decisionMark||'尚未记录'}</strong></div><div><span>审批状态</span><strong>${esc(statusNames[currentApproval]||currentApproval)}</strong></div><div><span>决议依据</span><strong>${esc(item.reason||'尚未记录')}</strong></div></div>
      ${item.feedback?`<div class="npc-feedback">专家 / 会议反馈：${esc(item.feedback)}</div>`:''}
      ${(item.approvals||[]).length?`<div class="npc-approval-track">${approvalTrail(item,meeting)}</div>`:''}
      <footer class="npc-product-actions">${canVerify?`<button class="npc-button" data-npc="verify:${esc(key)}">FIT 核对 Fact Sheet</button>`:''}${canComments?`<button class="npc-button" data-npc="comments:${esc(key)}">${item.comments?'编辑':'填写'} Marketing Comments</button>`:''}${canDecision&&['draft','returned'].includes(currentApproval)&&item.fitVerified&&item.comments?.trim()?`<button class="npc-button npc-button-primary" data-npc="decision:${esc(key)}">记录会议决议</button>`:''}${canDecision&&!item.fitVerified?'<span class="npc-inline-hint">等待对应 FIT 核对 Fact Sheet。</span>':''}${canDecision&&item.fitVerified&&!item.comments?.trim()?'<span class="npc-inline-hint">请先填写 Marketing Comments。</span>':''}${canApprove?`<button class="npc-button npc-button-primary" data-npc="approval:${esc(key)}">审批决议</button>`:''}${currentApproval==='returned'&&canDecision?`<span class="npc-inline-hint">修改意见保留；FIT 核对新版后，可重新提交。</span>`:''}${isPM&&item.approvalStatus!=='approved'&&!hasValidReady(item)?`<span class="npc-inline-hint">Ready 条件变化，需 FIT 重新确认当前版本。</span>`:''}</footer>
    </article>`;
  }
  function hasValue(value) { return value!==undefined&&value!==null&&value!==''; }
  function factCell(label,value) { return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`; }
  function hasValidReady(item,db=activeDb) {
    if(item.temporary)return !!item.missing?.trim();
    const record=demosFrom(db).find(r=>r.id===item.factsheet.fitBriefId);
    const latest=latestDemo(record);
    return latest?.id===item.demoId&&String(latest?.version)===String(item.productVersion)&&latest?.status==='Ready for NPC';
  }
  function testSummary(fact) {
    const tests=Array.isArray(fact.tests)?fact.tests:[];
    const panel=fact.panel||{};
    if(panel.waived)return 'Panel 免测 · 依据已记录';
    if(panel.result)return `Panel ${panel.result}`;
    if(tests.length)return `${tests.length} 项测试已记录`;
    return '测试 / Panel 待关联';
  }
  function testingSummary(fact) {
    const panel=fact.panel||{},tests=Array.isArray(fact.tests)?fact.tests:[];
    const parts=[...(tests.map(t=>`<li>${esc(t.result||'测试结果待录')} ${t.report?`· ${esc(t.report)}`:''}</li>`)),
      `<li>Panel 计划：${esc(panel.plan||'待评估')}</li>`,`<li>判定标准：${esc(panel.criteria||'待评估')}</li>`,`<li>Panel 结果：${esc(panel.result||'待录')}</li>`];
    if(panel.report)parts.push(`<li>Panel 报告：${esc(panel.report)}</li>`);
    if(panel.waived)parts.push(`<li>免测依据：${esc(panel.waiverBasis||panel.waiverReason||'已记录')}　·　批准人 ${esc(panel.waiverApprover||'待核')}</li>`);
    return `<div class="npc-detail-block"><strong>CI / 消费者测试</strong><ul>${parts.join('')}</ul></div>`;
  }
  function recipeSummary(fact) {
    if(activeUser!==fact.owner&&activeUser!=='calvin')return '<p class="npc-rule-hint">配方和送样信息仅向对应研发负责人及 FIT FL 展示。</p>';
    const recipe=Array.isArray(fact.recipe)?fact.recipe:[],samples=Array.isArray(fact.samples)?fact.samples:[];
    return `<div class="npc-detail-block"><strong>配方与送样版本</strong>${recipe.length?`<div class="npc-recipe-table"><div><b>物料</b><b>用量</b><b>成本</b></div>${recipe.map(r=>`<div><span>${esc(r.name||r.code)}</span><span>${esc(r.qty)} ${esc(r.unit)}</span><span>${hasValue(r.unitCost)?esc(r.unitCost):hasValue(r.price)?esc(r.price):'—'}</span></div>`).join('')}</div>`:'<p>配方明细按授权范围展示或核对。</p>'}${samples.length?`<ul>${samples.map(s=>`<li>${esc(s.vendorId||'供应商')} · ${esc(s.id||'样品')} · ${esc(s.version||'版本待核')}</li>`).join('')}</ul>`:''}</div>`;
  }
  function approvalTrail(item,meeting) {
    const approvals=Array.isArray(item.approvals)?item.approvals:[];
    return `<ol class="npc-approval-list">${approvals.map(a=>`<li><span class="npc-approval-dot ${a.status==='approved'?'ok':a.status==='returned'?'return':''}"></span><strong>${esc(personName(a.approver))}</strong><span>${a.status==='approved'?'通过':a.status==='returned'?'退回':'待审'}</span><small>${esc(a.time||'')}</small>${a.note?`<p>${esc(a.note)}</p>`:''}</li>`).join('')}</ol>${item.approvalStatus==='waiting'?`<small class="npc-rule-hint">${requiredRule(meeting)==='all'?'须全部指定成员通过':'任一指定成员通过即可生效'}${isTemporary(meeting)?' · 临时申报强制全部通过':''}</small>`:''}`;
  }
  function openFactsheet(meeting,key) {
    const item=meetingItems(meeting).find(i=>itemKey(i)===key);
    if(!item)return;
    const fact=item.factsheet||{};
    dialog(drawerShell(`FACT SHEET　/　${item.productVersion}`,fact.title||'报会材料',`<div class="npc-factsheet-preview"><span class="npc-eyebrow">${esc(meeting.title)}　·　${esc(item.productVersion)}</span><h2>${esc(fact.title||'产品待核')}</h2><p>${esc(fact.concept||'')}</p><div class="npc-fact-grid">${factCell('MKT Brief',fact.mktBriefId||'研发自建')}${factCell('FIT Brief',fact.fitBriefId)}${factCell('产品负责人',personName(item.fitId))}${factCell('品类 / 类型',`${meeting.category} · ${kindLabel(fact.productType)}`)}${factCell('售价 / 成本率',hasValue(fact.price)?`${fact.price} · ${hasValue(fact.rate)?fact.rate+'%':'成本率待核'}`:'待核')} ${factCell('创意来源',[fact.source,fact.sourceKey].filter(Boolean).join(' · ')||'临时申报')}${factCell('CI 问卷',fact.questionnaire||'待补')}${activeUser===fact.owner||activeUser==='calvin'?factCell('SOP',fact.sop||'待补'):''}</div>${testingSummary(fact)}${recipeSummary(fact)}<label class="npc-field"><span>Marketing Comments</span><textarea readonly>${esc(item.comments||fact.marketingComments||'待填写')}</textarea></label></div>`));
  }
  function openFitVerify(meeting,key) {
    const item=meetingItems(meeting).find(i=>itemKey(i)===key);
    if(!item||item.fitId!==activeUser)return toast('仅负责该产品的 FIT 可核对 Fact Sheet。');
    const db=load(),record=demosFrom(db).find(r=>r.id===item.factsheet.fitBriefId),latest=latestDemo(record);
    const changed=!latest||latest.id!==item.demoId||String(latest.version)!==String(item.productVersion)||latest.status!=='Ready for NPC';
    if(!item.temporary&&changed)return toast('此 DEMO 版本已更新或 Ready 状态已变化，请按最新版本重新确认。');
    const body=`<form class="npc-form" data-form="verify"><div class="npc-alert">核对会前锁定的产品版本、配方、测试结论和送样信息。如需更换版本，请联系 PM 核实报会资料。</div><p class="npc-form-intro">${esc(item.factsheet?.title)} · ${esc(item.productVersion)} · FIT ${esc(personName(activeUser))}</p><label class="npc-field"><span>FIT 核对意见</span><textarea name="note" maxlength="800" rows="4" placeholder="记录字段核对、待补内容或确认说明">${esc(item.fitComments||'')}</textarea></label><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button type="submit" class="npc-button npc-button-primary">确认 Fact Sheet</button></div></form>`;
    const modal=dialog(drawerShell('FIT 核对','报会产品与版本',body));
    modal.querySelector('[data-form=verify]').onsubmit=event=>{
      event.preventDefault();const note=new FormData(event.currentTarget).get('note').trim();
      const ok=updateItem(meeting.id,key,(m,i,latestDb)=>{
        const latest=latestDemo(demosFrom(latestDb).find(r=>r.id===i.factsheet.fitBriefId));
        if(i.fitId!==activeUser||i.fitVerified||!hasValidReady(i,latestDb))return false;
        i.fitVerified=true;i.fitComments=note;i.fitVerifiedAt=localDateTime();historyEntry(m,'FIT 核对 Fact Sheet',note,i);return true;
      });
      if(ok)modal.close();
      else event.currentTarget.querySelector('[role=alert]').textContent='版本已变化或权限不符，重新打开最新材料核对。';
    };
  }
  function openComments(meeting,key) {
    if(activeUser!=='shen')return toast('只有 MKT 或本场指定人员可填写 Marketing Comments。');
    const item=meetingItems(meeting).find(i=>itemKey(i)===key);if(!item)return;
    if(!item.fitVerified)return toast('请等待对应 FIT 核对 Fact Sheet 后再填写 Comments。');
    const modal=dialog(drawerShell('MKT 意见','Marketing Comments',`<form class="npc-form" data-form="comments"><p class="npc-form-intro">意见将绑定到本场已选产品和版本。</p><label class="npc-field"><span>Marketing Comments</span><textarea name="comments" required maxlength="1200" rows="5">${esc(item.comments||'')}</textarea></label><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button class="npc-button npc-button-primary">保存意见</button></div></form>`));
    modal.querySelector('[data-form=comments]').onsubmit=event=>{event.preventDefault();const value=new FormData(event.currentTarget).get('comments').trim();const ok=updateItem(meeting.id,key,(m,i,latestDb)=>{if(activeUser!=='shen'||!value||!i.fitVerified||!['draft','returned'].includes(i.approvalStatus))return false;i.comments=value;historyEntry(m,'填写 Marketing Comments',value,i);return true});if(ok)modal.close();else event.currentTarget.querySelector('[role=alert]').textContent='请填写有效内容并确认状态。'};
  }
  function openDecisionForm(meeting,key) {
    if(activeUser!=='shen'&&activeUser!=='pm')return toast('只有 MKT 或会议负责人可记录会议决议。');
    const item=meetingItems(meeting).find(i=>itemKey(i)===key);if(!item)return;
    if(!item.fitVerified)return toast('请等待对应 FIT 核对 Fact Sheet。');
    if(!item.comments?.trim())return toast('请先填写 Marketing Comments。');
    if(!hasValidReady(item))return toast('该版本已不再是最新 Ready for NPC 版本，请重新核对选品。');
    const modal=dialog(drawerShell('会议决议','记录产品结论',`<form class="npc-form" data-form="decision"><p class="npc-form-intro">${esc(item.factsheet?.title)} · ${esc(item.productVersion)} · ${esc(personName(item.fitId))}</p><div class="npc-form-grid">
      <label class="npc-field npc-span-2"><span>业务结论 <em>必选</em></span><select name="decision" required><option value="">请选择结论</option>${DECISIONS.map(([v,label])=>`<option value="${esc(v)}" ${item.decision===v?'selected':''}>${esc(label)} (${esc(v)})</option>`).join('')}</select></label>
      <label class="npc-field npc-span-2"><span>结论原因 <em>必填</em></span><textarea name="reason" required maxlength="600" rows="3">${esc(item.reason||'')}</textarea></label>
      <label class="npc-field npc-span-2"><span>专家反馈 / 关注事项</span><textarea name="feedback" maxlength="1200" rows="4">${esc(item.feedback||'')}</textarea></label>
    </div><div class="npc-rule-note">业务结论先记录；经 Committee 审批生效前，产品不会标记为已归档。</div><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button class="npc-button npc-button-primary">保存结论并发起审批</button></div></form>`));
    modal.querySelector('[data-form=decision]').onsubmit=event=>{
      event.preventDefault();const d=Object.fromEntries(new FormData(event.currentTarget).entries());
      if(!d.decision||!d.reason.trim()){event.currentTarget.querySelector('[role=alert]').textContent='请填写业务结论及原因。';return;}
      if(d.decision==='others'&&!d.feedback.trim()){event.currentTarget.querySelector('[role=alert]').textContent='请说明其他结论的后续动作或责任人。';return;}
      const ok=updateItem(meeting.id,key,(m,i,latestDb)=>{
        if(activeUser!=='shen'||!['draft','returned'].includes(i.approvalStatus)||!i.fitVerified||!i.comments.trim()||!hasValidReady(i,latestDb))return false;
        i.round=(i.round||0)+1;i.decision=d.decision;i.reason=d.reason.trim();i.feedback=d.feedback.trim();i.approvalStatus='waiting';i.approvals=[];i.decisionAt=localDateTime();
        if(!approvalPeople(m).length)return false;
        historyEntry(m,'记录会议决议并发起审批',`${d.decision} · ${d.reason}`,i);return true;
      });
      if(ok)modal.close();else event.currentTarget.querySelector('[role=alert]').textContent='请检查委员会名单及必填项。';
    };
  }
  function openCommitteeApproval(meeting,key) {
    if(!approvalPeople(meeting).includes(activeUser))return toast('当前用户不是本场指定的 Committee 成员。');
    const item=meetingItems(meeting).find(i=>itemKey(i)===key);if(!item||item.approvalStatus!=='waiting')return toast('该决议当前没有待你处理的审批。');
    const namesSoFar=new Set((item.approvals||[]).filter(a=>a.status==='approved').map(a=>a.approver));
    if(namesSoFar.has(activeUser))return toast('你已完成本项审批。');
    const modal=dialog(drawerShell('NPC 决议审批','审议本场产品结论',`<form class="npc-form" data-form="approval"><p class="npc-form-intro">${esc(meeting.title)} · ${esc(item.factsheet?.title)} · ${esc(item.productVersion)}</p><div class="npc-decision-summary"><span>会议结论</span><strong>${esc(item.decision)}</strong><span>结论原因</span><p>${esc(item.reason)}</p><span>专家反馈</span><p>${esc(item.feedback||'无')}</p></div><div class="decision-pick"><label><input type="radio" name="vote" value="approve" checked>同意</label><label><input type="radio" name="vote" value="return">退回核对</label></div><label class="npc-field"><span>审批意见</span><textarea name="note" maxlength="600" rows="3"></textarea></label><div class="npc-error" role="alert"></div><div class="npc-inline-actions"><button type="button" class="npc-button" data-close>取消</button><button class="npc-button npc-button-primary">提交审批</button></div></form>`));
    modal.querySelector('[data-form=approval]').onsubmit=event=>{
      event.preventDefault();const form=new FormData(event.currentTarget), vote=form.get('vote'), note=String(form.get('note')||'').trim();
      if(vote==='return'&&!note){event.currentTarget.querySelector('[role=alert]').textContent='请填写退回原因。';return;}
      const ok=updateItem(meeting.id,key,(m,i,latestDb)=>{
        if(!approvalPeople(m).includes(activeUser)||i.approvalStatus!=='waiting'||(!i.temporary&&!hasValidReady(i,latestDb))||i.round!==item.round)return false;
        i.approvals=Array.isArray(i.approvals)?i.approvals:[];
        if(i.approvals.some(a=>a.approver===activeUser&&a.status==='approved'))return false;
        i.approvals.push({approver:activeUser,status:vote==='approve'?'approved':'returned',note,time:localDateTime()});
        if(vote==='return'){i.approvalStatus='returned';historyEntry(m,'Committee 退回决议',`${personName(activeUser)}：${note||'请复核记录'}`,i)}
        else if(hasApprovedApproval(m,i)){
          i.approvalStatus='approved';i.approvedAt=localDateTime();historyEntry(m,'决议审批通过',`${item.decision} · ${approvalPeople(m).filter(id=>i.approvals.some(a=>a.approver===id&&a.status==='approved')).map(personName).join('、')}`,i);
          if(!isTemporary(m))archiveDemo(m,i,latestDb);

          if(isTemporary(m)){m.archiveStatus='awaiting-completion';historyEntry(m,'全部领导审批通过 · 待补档','请会议负责人补全临时申报资料',i);}
        }else historyEntry(m,'Committee 同意',personName(activeUser),i);
        return true;
      });
      if(ok)modal.close();else event.currentTarget.querySelector('[role=alert]').textContent='审批状态已变化，请关闭后刷新。';
    };
  }
  function updateDemoStatus(meeting,item,db,status) {
    const record=demosFrom(db).find(r=>r.id===item.factsheet.fitBriefId);
    const demo=record?.demos?.find(d=>d.id===item.demoId&&String(d.version)===String(item.productVersion));
    if(demo){demo.status=status;demo.npcDecision=item.decision;demo.npcMeetingId=meeting.id;}
  }
  function archiveDemo(meeting,item,db) {
    updateDemoStatus(meeting,item,db,'已归档');
    item.archiveStatus='archived';item.archivedAt=localDateTime();
  }
  function archiveTemporary(meeting) {
    if(!isTemporary(meeting)||activeUser!=='pm')return toast('仅会议负责人可完成临时申报补档。');
    const items=meetingItems(meeting),allApproved=items.length>0&&items.every(i=>i.approvalStatus==='approved');
    if(!allApproved)return toast('必须全部指定领导审批通过后才能补档。');
    const ok=update(db=>{const m=meetingsFrom(db).find(x=>x.id===meeting.id);if(!m||m.brand!==activeBrand||!isTemporary(m)||!m.items.length||!m.items.every(i=>i.approvalStatus==='approved'&&hasApprovedApproval(m,i)))return false;const incomplete=meetingItems(m).filter(i=>i.archiveStatus!=='archived');if(!incomplete.length)return true;for(const item of incomplete){item.archiveStatus='archived';item.archivedAt=localDateTime();updateDemoStatus(m,item,db,'已归档');historyEntry(m,'临时申报补档完成',`会后补齐 ${item.factsheet?.title} ${item.productVersion}`,item)}m.archiveStatus='archived';return true;});
    if(ok)toast('临时申报补档已记录。');
  }
  function historyList(history) {
    if(!history.length)return '<p class="npc-history-empty">会议创建后，此处会按时间保留选品、核对、意见和审批记录。</p>';
    return `<ol class="npc-history">${history.slice().reverse().map((entry,index)=>`<li><span class="npc-history-mark">${icon(index===0?'check':'history')}</span><div><strong>${esc(entry.action)}</strong><p>${esc(entry.note||'')}</p><small>${esc(entry.time||'')}　·　${esc(personName(entry.actor))}${entry.fitId?`　·　${esc(entry.fitId)}`:''}</small></div></li>`).join('')}</ol>`;
  }
  function render(root) {
    if(!root)root=document.querySelector('#main');
    if(!root)return;
    const db=load();
    if(!db){root.innerHTML='<div class="npc-empty"><h2>NPC 数据服务尚未就绪</h2><p>请稍后刷新重试。</p></div>';return;}
    activeRoot=root;
    const query=new URLSearchParams(location.search),page=query.get('page')||document.body?.dataset?.page||'npc';
    if(page==='npc-detail'){
      const meeting=meetingsFrom(db).find(m=>m.id===query.get('id')&&m.brand===activeBrand);
      if(!meeting){root.innerHTML=`<div class="npc-empty"><h2>未找到这场会议</h2><p>会议可能已删除，或当前账号没有访问权限。</p><a class="npc-button" href="${esc(link('npc'))}">返回会议列表</a></div>`;return;}
      if(!visibleMeetings(db,activeUser,activeBrand).some(m=>m.id===meeting.id)){root.innerHTML='<div class="npc-empty"><h2>无权查看此会议</h2><p>请联系会议负责人确认参会或审批权限。</p></div>';return;}
      renderDetail(root,db,meeting);return;
    }
    renderList(root,db);
  }
  function tasks(db,user) {
    const all=meetingsFrom(db||{}), own=all.filter(m=>m.brand===(window.NX?.brand||'kcoffee'));
    const result=[];
    for(const meeting of own){
      for(const item of meetingItems(meeting)){
        const id=itemKey(item),title=item.factsheet?.title||'报会产品';
        if(user==='shen'&&item.fitVerified&&item.comments&&['draft','returned'].includes(item.approvalStatus))result.push({id:`npc-decide-${meeting.id}-${id}`,title:`${item.approvalStatus==='returned'?'修改决议':'记录决议'} · ${title}`,label:`${meeting.title} · ${item.productVersion}`,page:'npc-detail',extra:{id:meeting.id}});
        if(item.fitId===user&&!item.fitVerified)result.push({id:`npc-fit-${meeting.id}-${id}`,title:`核对 Fact Sheet · ${title}`,label:`NPC ${meeting.title} · ${item.productVersion}`,page:'npc-detail',extra:{id:meeting.id}});
        if((user==='shen'||(user==='pm'&&meeting.owner===user))&&!item.comments&&item.fitVerified)result.push({id:`npc-mkt-${meeting.id}-${id}`,title:`填写 Marketing Comments · ${title}`,label:`NPC ${meeting.title} · ${item.productVersion}`,page:'npc-detail',extra:{id:meeting.id}});
        if(approvalPeople(meeting).includes(user)&&item.approvalStatus==='waiting'&&!item.approvals?.some(a=>a.approver===user&&a.status==='approved'))result.push({id:`npc-approval-${meeting.id}-${id}`,title:`审批 NPC 决议 · ${title}`,label:`${meeting.temporary?'临时申报 · 全部领导审批':'委员会审批'} · ${item.decision||'待记录'}`,page:'npc-detail',extra:{id:meeting.id}});
      }
      if(user==='pm'&&!meetingItems(meeting).length&&eligibleDemos(db,meeting.brand).length)result.push({id:`npc-select-${meeting.id}`,title:`选择 Ready 产品 · ${meeting.title}`,label:'生成本场 Fact Sheet',page:'npc-detail',extra:{id:meeting.id}});
      if(user==='pm'&&isTemporary(meeting)&&meetingItems(meeting).length&&meetingItems(meeting).every(i=>i.approvalStatus==='approved')&&meeting.archiveStatus!=='archived')result.push({id:`npc-archive-${meeting.id}`,title:`完成临时申报补档 · ${meeting.title}`,label:'全部领导已通过',page:'npc-detail',extra:{id:meeting.id}});
    }
    return result.map(task=>{
      const meeting=own.find(m=>m.id===task.extra.id),item=meeting?.items.find(i=>task.id.endsWith(itemKey(i)));
      return {...task,due:meeting?.date,author:meeting?.owner,recordId:item?.recordId,parentId:item?.factsheet?.mktBriefId||item?.recordId};
    });
  }
  function selectFilter(filter='all') { activeFilter=filter;render(activeRoot); }
  window.NPCUI={render,tasks,selectFilter,meetings:()=>visibleMeetings(load()||{},activeUser,activeBrand)};
})();
