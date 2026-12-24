(() => {
  'use strict';

  const root = document.querySelector('#main');
  const drawer = document.querySelector('#drawer');
  if (!root || !drawer || !window.NX) return;

  const NX = window.NX;
  const DEFAULT_PAGE_SIZE = 10;
  const TYPES = ['新品开发', '老品优化', '老品扩展', '紧急项目', '物料延展'];
  const MODES = [
    { value: 'LTO', label: 'LTO 限时上市' },
    { value: '全国上市', label: '全国上市' },
    { value: '长线', label: '长线' }
  ];
  const STATUS = ['待初审', '已分配', '已拒绝', '草稿', '待复审', '复审通过', '研发中', '已退回', '已归档'];
  const SOURCE = ['企划平台', 'NexTaste', '研发自建'];
  const CATEGORIES = ['咖啡', '茶饮', '饮料', '烘焙', '甜品', '小食', '早餐', '汉堡', '披萨', '其他'];
  const EVIDENCE = ['原料趋势数据', '社媒评论数据', '市场趋势报告', '竞品对标报告', '原料历史表现', '热点趋势数据'];
  const fitIds = Array.isArray(NX.fits) ? NX.fits : ['lin'];
  const isFit = fitIds.includes(NX.user);
  const isLeader = NX.user === 'calvin' && NX.brand === 'kcoffee';
  const esc = value => typeof NX.esc === 'function' ? NX.esc(String(value ?? '')) : String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = (name, cls = '') => typeof NX.icon === 'function' ? NX.icon(name) : `<span class="b3-fallback-icon ${cls}" aria-hidden="true"></span>`;
  const personName = id => NX.people?.[id]?.name || id || '—';
  const personRole = id => NX.people?.[id]?.role || '';
  const all = () => { const items = NX.visible?.(); return Array.isArray(items) ? items.filter(b => b && b.brand === NX.brand) : []; };
  const state = { query: '', source: '', kind: '', status: '', category: '', month: '', type: '', page: 1, pageSize: 10, saved: false, visibleRows: [] };
  const today = () => new Date().toISOString().slice(0, 10);
  const stamp = () => new Date().toLocaleString('zh-CN', { hour12: false });
  const toast = message => { if (typeof NX.toast === 'function') NX.toast(message); };
  const statusClass = status => ({ '已分配': 'assigned', '已拒绝': 'rejected', '复审通过': 'passed', '待初审': 'pending', '待复审': 'review', '研发中': 'active', '已退回': 'returned', '已归档': 'archived', '草稿': 'draft' }[status] || 'draft');
  const iconButton = (name, label, action, cls = '') => `<button type="button" class="b3-icon-button ${cls}" data-b3-action="${action}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;
  const button = (label, action, cls = 'secondary', attrs = '') => `<button type="button" class="b3-button ${cls}" data-b3-action="${action}" ${attrs}>${label}</button>`;
  const pill = status => `<span class="b3-status b3-status-${statusClass(status)}">${esc(status || '—')}</span>`;
  const labelSelect = (name, label, options, value = '', placeholder = '全部') => `<label class="b3-filter-field"><span>${label}</span><select name="${name}" data-b3-filter="${name}"><option value="">${placeholder}</option>${options.map(v => { const val = typeof v === 'string' ? v : v.value; const text = typeof v === 'string' ? v : v.label; return `<option value="${esc(val)}"${val === value ? ' selected' : ''}>${esc(text)}</option>`; }).join('')}</select></label>`;
  const pageHeader = () => `<div class="b3-page-header"><div><div class="b3-eyebrow">${esc(NX.brandName || '')} · 产品研发</div><h1>Brief 列表</h1><p>统一查看 MKT 需求与 FIT 研发任务，跟踪评审、分配和研发进度。</p></div>${isFit ? button(`${icon('plus')}<span>新建Brief</span>`, 'create', 'primary') : (NX.user==='shen' && NX.brand==='kcoffee' ? button(`${icon('plus')}<span>新建Brief</span>`, 'create-mkt', 'primary') : '')}</div>`;

  function filterBriefs(items) {
    const q = state.query.trim().toLocaleLowerCase();
    return items.filter(b => {
      const haystack = [b.id, b.title, b.sourceKey, b.parent, NX.taskLabel(b), b.category, b.series, b.tags, b.direction, b.type, ...((b.owners || []).map(personName))].join(' ').toLocaleLowerCase();
      return (!q || haystack.includes(q)) && (!state.source || b.source === state.source) && (!state.kind || b.kind === state.kind) && (!state.status || b.status === state.status) && (!state.category || b.category === state.category) && (!state.month || String(b.launch || '').slice(0, 7) === state.month) && (!state.type || b.type === state.type);
    });
  }

  function ownershipText(b) { return (b.owners || []).map(personName).join('、') || (b.kind === 'MKT' ? '待分配' : personName(b.author)); }
  function typeText(b) { return b.type || '—'; }
  function rowHtml(b) {
    const sourceRef = b.sourceKey ? `${b.source} · ${b.sourceKey}` : b.source;
    const canOpen = true;
    return `<tr class="b3-row" data-b3-open="${esc(b.id)}" tabindex="0" role="button" aria-label="打开 ${esc(b.title)}">
      <td><span class="b3-title">${esc(b.title || '未命名 Brief')}</span><span class="b3-subline">${esc(b.id)} · ${b.kind === 'MKT' ? 'MKT Brief' : 'FIT Brief'}${b.parent?' · '+NX.taskLabel(b):''}</span></td>
      <td><span class="b3-category">${esc(b.category || '—')}</span></td>
      <td><span class="b3-source">${esc(b.kind || '—')}</span><span class="b3-subline">${esc(sourceRef || '无来源编号')}</span></td>
      <td>${esc(typeText(b))}</td>
      <td>${esc(b.launch || '—')}</td>
      <td>${esc(b.mode || '—')}</td>
      <td>${b.rate !== '' && Number.isFinite(Number(b.rate)) ? `${esc(b.rate)}%` : '—'}</td>
      <td><span class="b3-owner">${esc(ownershipText(b))}</span></td>
      <td>${pill(b.status)}${b.review?`<span class="b3-subline">${b.review.sent.length?'已下发 '+b.review.sent.length+' 家':''}${b.review.blocked.length?' 暂未下发 '+b.review.blocked.length+' 家':''}</span>`:''}</td>
      <td><button type="button" class="b3-row-open" data-b3-open="${esc(b.id)}">查看 ${icon('chevron')}</button></td>
    </tr>`;
  }

  function renderList(resultsOnly = false) {
    state.visibleRows = filterBriefs(all());
    const pageSize = state.pageSize || DEFAULT_PAGE_SIZE;
    const pageCount = Math.max(1, Math.ceil(state.visibleRows.length / pageSize));
    state.page = Math.min(Math.max(1, state.page), pageCount);
    const start = (state.page - 1) * pageSize;
    const rows = state.visibleRows.slice(start, start + pageSize);
    const fitOwnedMkt = all().filter(b => b.kind === 'MKT' && (b.owners || []).includes(NX.user));
    const needsAction = all().filter(b => b.kind === 'MKT' && b.status === '待初审').length;
    const heading = pageHeader();
    const markup = `${heading}
      <section class="b3-overview" aria-label="Brief 数量概览">
        <div class="b3-overview-item"><span class="b3-overview-mark all"></span><span>可见 Brief</span><strong>${all().length}</strong></div>
        <div class="b3-overview-item"><span class="b3-overview-mark review"></span><span>待初审</span><strong>${needsAction}</strong></div>
        <div class="b3-overview-item"><span class="b3-overview-mark assigned"></span><span>${isFit?'分配给我的 MKT Brief':'已分配的 MKT Brief'}</span><strong>${isFit?fitOwnedMkt.length:all().filter(x=>x.kind==='MKT'&&x.status==='已分配').length}</strong></div>
      </section>
      <section class="b3-panel">
        <div class="b3-toolbar-top"><div class="b3-panel-title"><h2>全部 Brief</h2><span class="b3-result-total">${state.visibleRows.length} 条</span></div><div class="b3-toolbar-actions">${button(`${icon('filter')}<span>清除筛选</span>`, 'reset', 'ghost')}${button(`${icon('history')}<span>保存筛选</span>`, 'save-filter', state.saved ? 'saved' : 'ghost')}</div></div>
        <div class="b3-filters">
          <label class="b3-search-field">${icon('search')}<input type="search" name="query" value="${esc(state.query)}" placeholder="搜索 Brief 名称、编号、创意方向或负责人" aria-label="搜索 Brief" data-b3-filter="query"></label>
          ${labelSelect('source','来源',SOURCE,state.source,'全部来源')}
          ${labelSelect('kind','Brief 类型',['MKT','FIT'],state.kind,'全部类型')}
          ${labelSelect('status','状态',STATUS,state.status,'全部状态')}
          ${labelSelect('category','品类',CATEGORIES,state.category,'全部品类')}
          <label class="b3-filter-field"><span>计划上市月份</span><input type="month" name="month" value="${esc(state.month)}" data-b3-filter="month"></label>
          ${labelSelect('type','项目类型',TYPES,state.type,'全部项目类型')}
        </div>
        <div class="b3-table-wrap"><table class="b3-table"><thead><tr><th>Brief / 编号</th><th>品类</th><th>Brief 类型 / 来源</th><th>项目类型</th><th>计划上市</th><th>上市方式</th><th>成本 Rate</th><th>负责人</th><th>状态</th><th></th></tr></thead><tbody>${rows.map(rowHtml).join('') || `<tr><td colspan="10"><div class="b3-empty"><span class="b3-empty-icon">${icon('brief')}</span><strong>没有符合条件的 Brief</strong><span>调整筛选条件，或新建一条 FIT Brief。</span>${isFit ? button(`${icon('plus')}<span>新建Brief</span>`, 'create', 'primary') : ''}</div></td></tr>`}</tbody></table></div>
        <footer class="b3-pagination"><span>显示 ${state.visibleRows.length ? start + 1 : 0}–${Math.min(start + pageSize, state.visibleRows.length)} 条，共 ${state.visibleRows.length} 条</span><div class="b3-page-controls">${iconButton('left','上一页','prev')}${Array.from({ length: pageCount }, (_,i) => { const n=i+1; return `<button class="b3-page-number${n===state.page?' current':''}" type="button" data-b3-action="page:${n}" aria-current="${n===state.page?'page':'false'}">${n}</button>`; }).join('')}${iconButton('right','下一页','next')}<select aria-label="每页条数" data-b3-action="page-size"><option value="10"${(state.pageSize||10)===10?" selected":""}>10 条/页</option><option value="20"${(state.pageSize||10)===20?" selected":""}>20 条/页</option><option value="50"${(state.pageSize||10)===50?" selected":""}>50 条/页</option></select></div></footer>
      </section>`;
    if (resultsOnly === true) {
      const next = document.createElement('template');
      next.innerHTML = markup;
      for (const selector of ['.b3-result-total', '.b3-table-wrap', '.b3-pagination']) {
        root.querySelector(selector).replaceWith(next.content.querySelector(selector));
      }
      root.querySelector('[data-b3-action="save-filter"]').classList.remove('saved');
    } else {
      root.innerHTML = markup;
      root.querySelectorAll('[data-b3-filter]').forEach(el => {
        const filter = event => {
          if (event.isComposing) return;
          state.saved = false;
          state[el.dataset.b3Filter] = el.value;
          state.page = 1;
          renderList(true);
        };
        el.addEventListener(el.type === 'search' ? 'input' : 'change', filter);
        if (el.type === 'search') el.addEventListener('compositionend', filter);
      });
    }
    root.querySelectorAll('[data-b3-open]').forEach(el => { el.addEventListener('click', event => { event.stopPropagation(); open(el.dataset.b3Open); }); el.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(el.dataset.b3Open); } }); });
    root.querySelectorAll('button[data-b3-action]').forEach(el => { el.onclick = () => handleListAction(el.dataset.b3Action); });
    root.querySelector('[data-b3-action="prev"]').disabled = state.page === 1;
    root.querySelector('[data-b3-action="next"]').disabled = state.page === pageCount;
    const pageSizeSelect = root.querySelector('[data-b3-action="page-size"]');
    if (pageSizeSelect) pageSizeSelect.addEventListener('change', () => { state.pageSize = Number(pageSizeSelect.value); state.page = 1; renderList(); });
  }

  function handleListAction(action) {
    if (action === 'create-mkt') { marketForm(); return; }
    if (action === 'create') { create(); return; }
    if (action === 'reset') { try { localStorage.removeItem(`nx.v7.filter.${NX.user}.${NX.brand}`); } catch {} state.saved=false; Object.assign(state, { query:'', source:'', kind:'', status:'', category:'', month:'', type:'', page:1 }); renderList(); return; }
    if (action === 'save-filter') {
      try { localStorage.setItem(`nx.v7.filter.${NX.user}.${NX.brand}`, JSON.stringify({ query:state.query, source:state.source, kind:state.kind, status:state.status, category:state.category, month:state.month, type:state.type })); state.saved = true; toast('筛选条件已保存'); }
      catch (_) { toast('筛选条件未能保存'); }
      renderList(); return;
    }
    if (action === 'prev') { state.page = Math.max(1, state.page - 1); renderList(); return; }
    if (action === 'next') { state.page = Math.min(Math.ceil(state.visibleRows.length / (state.pageSize || DEFAULT_PAGE_SIZE)) || 1, state.page + 1); renderList(); return; }
    if (action.startsWith('page:')) { state.page = Number(action.slice(5)); renderList(); }
  }

  function sourceFor(b) { return `${b.source || '—'}${b.sourceKey ? ` · ${b.sourceKey}` : ''}`; }
  function relatedHtml(b) {
    const records = all();
    const parent = b.parent ? records.find(x => x.id === b.parent) : null;

    const linked = parent ? `<div class="b3-related-row"><span>上游 MKT Brief</span><button type="button" class="b3-text-button" data-b3-open="${esc(parent.id)}">${esc(parent.title)} · ${esc(parent.id)}</button></div>` : '';
    return linked||'<div class="b3-related-empty">暂无关联 Brief 或研发任务</div>';
  }
  function subtasks(b) {
    const parent=b.kind==='MKT'?b:all().find(x=>x.id===b.parent);
    if(!parent||parent.status!=='已分配'||(!isLeader&&!canCreateFrom(parent)))return '';
    const createButton=canCreateFrom(parent)?button(`${icon('plus')}新建子任务`,'create:'+esc(parent.id),'primary'):'';
    if(b.parent)return `<div class="subtask-parent"><div><small>${NX.taskLabel(b)} · 关联 MKT Brief</small>${relatedHtml(b)}</div>${createButton}</div>`;
    const children=all().filter(x=>x.kind==='FIT'&&x.parent===parent.id);
    const rows=children.map(x=>{
      const vendorsList=x.suppliers?.length?names(x.suppliers):x.previousSuppliers?.length?'需重新选商':'未选择供应商';
      const result=x.review?`已下发 ${x.review.sent.length} 家${x.review.blocked.length?` · 暂缓 ${x.review.blocked.length} 家`:''}`:'';
      return `<button type="button" class="child-task" data-b3-open="${esc(x.id)}">
        <span class="child-name"><small>${esc(personName(x.author))} · ${NX.taskLabel(x)} · ${esc(x.id)}</small><strong>${esc(x.title)}</strong></span>
        <span class="child-vendors">${esc(vendorsList)}<small>${x.deadline?esc(x.deadline)+' 截止':'截止日未填写'}</small></span>
        <span class="child-state">${pill(x.status)}${result?`<small>${result}</small>`:''}</span>${icon('chevron')}</button>`;
    }).join('');
    return `<section class="b3-section child-group"><div class="child-head"><div><h3>${isLeader?'研发子任务':'我的研发子任务'} <span>${children.length}</span></h3>
      <small>${children.length?`${children.filter(x=>x.status==='待复审').length} 条待复审 · ${children.filter(x=>x.review?.sent.length).length} 条已下发`:isLeader?'等待 FIT 提交子任务':'可单独邀请一家供应商，也可一次邀请多家。'}</small></div>${createButton}</div>${rows}</section>`;
  }
  function detailHtml(b) {
    const evidence = Array.isArray(b.evidence) ? b.evidence : [];
    const leaderCanReview = isLeader && b.kind === 'MKT' && b.status === '待初审';
    const leaderCanReviewFit = isLeader && b.kind === 'FIT' && b.status === '待复审';
    const canEdit = isFit && b.kind === 'FIT' && b.author === NX.user && ['草稿','已退回'].includes(b.status);
    const canSubmit = canEdit && ['草稿','已退回'].includes(b.status);
    const assign = b.owners?.length ? b.owners.map(id => `<span class="b3-person-chip">${esc(personName(id))}</span>`).join('') : '<span class="b3-muted">尚未分配</span>';
    return `<div class="b3-detail">
      <div class="b3-detail-hero"><div><div class="b3-hero-meta"><span class="b3-type-tag ${b.kind === 'MKT' ? 'mkt' : 'fit'}">${b.kind === 'MKT' ? 'MKT Brief' : 'FIT Brief'}</span>${pill(b.status)}<span class="b3-id">${esc(b.id)}</span></div><h2>${esc(b.title || '未命名 Brief')}</h2><p>${esc(b.direction || '暂无开发方向')}</p></div><div class="b3-hero-actions">${canEdit ? button(`${icon('edit')}<span>编辑</span>`, 'edit', 'secondary') : ''}${canSubmit ? button('<span>提交复审</span>', 'submit', 'primary') : ''}</div></div>
      ${leaderCanReview ? `<div class="b3-review-callout"><span>${icon('users')}</span><div><strong>待 FIT研发Leader 初审</strong><p>通过后分配一位或多位 FIT，FIT 才能开始创建独立产品研发任务。</p></div><div class="b3-callout-actions">${button('<span>拒绝需求</span>', 'reject', 'danger')}${button('<span>通过并分配 FIT</span>', 'assign', 'primary')}</div></div>` : ''}
      ${subtasks(b)}
      ${b.kind==='FIT' ? fitDetails(b,leaderCanReviewFit) : ''}
      ${b.ideaId?`<p><a class="b3-text-button" href="${NX.link('reserve',{idea:b.ideaId})}">研发储备 · ${esc(b.ideaId)} ↗</a></p>`:''}
      ${b.review&&NX.brand==='kcoffee'?`<div class="flow-links"><a href="${NX.link('research',{fitId:b.id})}">跟踪供应商提案 ${icon('chevron')}</a><a href="${NX.link('demo-detail',{fitId:b.id})}">整杯研发 ${icon('chevron')}</a></div>`:''}

      <div class="b3-detail-grid"><div class="b3-detail-main">
        <section class="b3-section"><div class="b3-section-heading"><h3>Brief 基本信息</h3>${b.parent ? `<span class="b3-parent-ref">关联 MKT：${esc(b.parent)}</span>` : ''}</div><div class="b3-info-grid">
          ${infoCell('Brief 类型', b.kind === 'MKT' ? 'MKT Brief' : 'FIT Brief')}${infoCell('来源', b.source || '—')}${infoCell(b.kind === 'MKT' ? '来源编号' : '关联来源编号', b.sourceKey || '无')}${infoCell('品牌 / 品类', `${NX.brandName || b.brand} / ${b.category || '—'}`)}${infoCell('项目类型', b.type || '—')}${infoCell('计划上市', b.launch || '—')}${infoCell('上市方式', launchMode(b.mode))}${infoCell('成本 Rate', b.rate !== '' && Number.isFinite(Number(b.rate)) ? `${b.rate}%` : '—')}${infoCell('创意系列 / 标签', [b.series, b.tags].filter(Boolean).join(' / ') || '—')}${infoCell('创建人', personName(b.author))}
        </div></section>
        <section class="b3-section"><div class="b3-section-heading"><h3>创意方向与依据</h3></div><p class="b3-direction">${esc(b.direction || '暂无开发方向')}</p><div class="b3-evidence-grid">${EVIDENCE.map((label,i) => `<article class="b3-evidence"><span>${esc(label)}</span><p>${esc(evidence[i] || '暂未提供')}</p></article>`).join('')}</div></section>

      </div><aside class="b3-detail-side"><section class="b3-side-card"><div class="b3-section-heading"><h3>负责人</h3><span>${(b.owners || []).length} 人</span></div><div class="b3-people-list">${assign}</div></section><section class="b3-side-card"><div class="b3-section-heading"><h3>审批与流转记录</h3><span>${(b.history || []).length}</span></div>${historyHtml(b.history || [])}</section></aside></div>
    </div>`;
  }
  function infoCell(label, value) { return `<div class="b3-info-cell"><span>${esc(label)}</span><strong>${esc(value || '—')}</strong></div>`; }
  function launchMode(mode) { return ({ LTO:'LTO', '全国上市':'全国上市', '长线':'长线' }[mode] || mode || '—'); }
  function historyHtml(items) { return items.length ? `<ol class="b3-history">${items.slice().reverse().map(item => `<li><span class="b3-history-dot"></span><div><strong>${esc(item.action)}</strong><p>${esc(item.note || '')}</p><small>${esc(item.time || '')} · ${esc(item.who || '系统')}</small></div></li>`).join('')}</ol>` : '<div class="b3-related-empty">暂无审批记录</div>'; }
  function open(id) {
    const b = all().find(item => item.id === id);
    if (!b) { toast('Brief 不存在或当前无权查看'); return; }
    if (typeof NX.visit === 'function') NX.visit(id);
    drawer.innerHTML = `<div class="b3-drawer-shell"><header class="b3-drawer-header"><div><span class="b3-drawer-kicker">${esc(NX.brandName || '')} · Brief 详情</span><strong>${esc(b.id)}</strong></div>${iconButton('close','关闭详情','close')}</header><div class="b3-drawer-content" data-b3-detail-root>${detailHtml(b)}</div></div>`;
    drawer.querySelector('[data-b3-action="close"]').addEventListener('click', closeDrawer);
    drawer.querySelectorAll('[data-b3-open]').forEach(el => el.addEventListener('click', () => open(el.dataset.b3Open)));
    drawer.querySelectorAll('[data-b3-action]').forEach(el => el.addEventListener('click', () => handleDetailAction(el.dataset.b3Action, b)));
    if (!drawer.open) drawer.showModal();
    drawer.classList.add('b3-drawer');
  }
  function closeDrawer() { if (drawer.open) drawer.close(); }
  function actionRecord(b, action, note = '') {
    b.history = Array.isArray(b.history) ? b.history : [];
    b.history.push({ time: stamp(), who: personName(NX.user), action, note });
  }
  function persist(b, message, approved = [], showResult = false) {
    if (!NX.save(b, approved)) { closeDrawer(); NX.refresh(); toast('保存未成功，请刷新后核对最新记录。'); return; }
    closeDrawer();
    if (typeof NX.refresh === 'function') NX.refresh();
    if (showResult) open(b.id); else toast(message);
  }
  function handleDetailAction(action, b) {
    if (action === 'approve-fit') { reviewFit(b); return; }
    if (action === 'edit') { create('', b); return; }
    if (action === 'submit') { submitForReview(b); return; }
    if (action === 'assign') { assignmentForm(b); return; }
    if (action === 'reject') { rejectionForm(b); return; }
    if (action.startsWith('create:')) { create(action.slice(7)); }
  }
  const {vendors, names, hold, applicationError}=NXData;
  function vendorName(id) {
    const v=vendors[id];
    return `<span class="vendor-name"><strong>${esc(v.name)}</strong><small class="vendor-type ${v.type==='新供应商'?'new':''}">${v.type}</small></span>`;
  }
  function vendorPicker(b) {
    return `<section class="b3-section vendor-editor">
      <div class="b3-section-heading"><h3>提案邀请</h3><span>审批通过后，系统自动发送</span></div>
      <div class="b3-form-grid">
        <label class="b3-form-field b3-span-2"><span>供应商研发要求 <em>必填</em></span><textarea name="requirements" rows="3" maxlength="1200" placeholder="填写对外发送的风味、规格、样品及交付要求">${esc(b.requirements)}</textarea></label>
        <label class="b3-form-field"><span>提案截止日 <em>必填</em></span><input type="date" name="deadline" value="${esc(b.deadline)}"></label>
        <div class="b3-form-field"><span>原料成本区间（元 / 杯，仅内部可见）</span><div class="cost-pair">${['costMin','costMax'].map((k,i)=>`<input type="number" min="0" step="0.01" name="${k}" placeholder="${i?'最高':'最低'}" aria-label="${i?'最高':'最低'}成本" value="${esc(b[k])}">`).join(' 至 ')}</div></div>
      </div>
      <fieldset class="vendor-grid"><legend>指定提案供应商 <small>至少选择 1 家</small></legend>
      ${Object.entries(vendors).map(([id,v])=>`<label><input type="checkbox" name="suppliers" value="${id}" ${b.suppliers?.includes(id)?'checked':''}><span>${vendorName(id)}<small>${esc(v.focus)}${hold(id)?' · '+esc(hold(id)):''}</small></span></label>`).join('')}</fieldset>
    </section>`;
  }
  function fitDetails(b,canReview) {
    const r=b.review, submitted=b.history.findLast(h=>h.action==='提交复审');
    const returned=b.status==='已退回', pending=b.status==='待复审';
    const decision=b.history.findLast(h=>['复审通过','退回修改','已退回'].includes(h.action));
    const steps=[['发起申请',personName(b.author),submitted?.time],['Leader 审批','Calvin',submitted?.time],
      [returned?'已退回':r?'已同意':'待确认','Calvin',pending?'':decision?.time],
      [r?.blocked.length?(r.sent.length?'部分下发':'暂未下发'):returned?'未下发':r?'系统已下发':'系统下发',r?`已下发 ${r.sent.length} 家`:'自动发送',r?.sent.length?r.time:'']];
    const progress=submitted && (pending||returned||r)?`<section class="b3-section fit-track"><div class="b3-section-heading"><h3>申请进度</h3><span>${esc(personName(b.author))} · ${esc(b.id)}</span></div>
      <ol>${steps.map(([title,actor,time],i)=>{
        const style=i===2&&returned?'stop':(i===1&&pending||i===3&&r?.blocked.length)?'active':time?'done':'';
        return `<li class="${style}"><i>${style==='done'?icon('check'):i+1}</i><strong>${i===1&&pending?'审批中':title}</strong><span>${esc(actor)}</span><small>${esc(time||'')}</small></li>`;
      }).join('')}</ol>
      ${decision?.note&&!pending?`<p class="review-note">Calvin · ${esc(decision.note)}</p>`:''}</section>`:'';
    const removedAll=returned&&!b.suppliers?.length&&b.previousSuppliers?.length;
    const suppliers=removedAll?b.previousSuppliers:b.suppliers||[];
    return `${progress}<section class="b3-section fit-invite">
      <div class="b3-section-heading"><h3>${r?'供应商下发结果':'提案邀请'}</h3><span>截止日　${esc(b.deadline||'未填写')}</span></div>
      <p>${esc(b.requirements||'尚未填写研发要求')}</p>
      ${b.costMin&&b.costMax?`<small>内部原料成本　${esc(b.costMin)} – ${esc(b.costMax)} 元 / 杯</small>`:''}
      ${suppliers.map(id=>{
        const removed=removedAll||r?.removed.includes(id), sent=r?.sent.includes(id);
        const result=removed?'已移除 · 未下发':sent?'已同意 · 已下发':r?'已同意 · '+(r.reasons?.[id]||hold(id)):returned?'已退回 · 未下发':pending?'待审批':'未提交';
        return `<div class="vendor-row">${vendorName(id)}<span class="result ${removed?'removed':sent?'sent':''}">${result}</span></div>`;
      }).join('')||'<small>尚未指定供应商</small>'}
      ${r?.blocked.length?`<p class="review-note">${esc(r.blocked.map(id=>vendors[id].name+' '+(r.reasons?.[id]||hold(id))).join('、'))}，暂未下发。</p>`:''}
      ${canReview?`<div class="review-start"><strong>核对 FIT Brief 和供应商提案资格</strong>${button('开始复审','approve-fit','primary')}</div>`:''}
    </section>`;
  }
  function reviewFit(b){
    if(!isLeader||b.kind!=='FIT'||b.status!=='待复审')return;
    drawer.innerHTML=drawerShell('研发申请复审',`<form class="b3-form review-form" data-b3-form="review">
      <div><p class="b3-form-lead">${esc(b.title)}</p><small>${b.parent?`${esc(b.parent)} · ${NX.taskLabel(b)} · `:''}${esc(personName(b.author))}　·　${esc(b.id)}　·　提案截止 ${esc(b.deadline)}</small></div>
      <section class="b3-section"><h3>1　FIT Brief 审批</h3><p>${esc(b.direction)}</p><p>对外要求　${esc(b.requirements)}</p>
      <div class="decision-pick"><label><input type="radio" name="decision" value="pass" checked>通过</label><label><input type="radio" name="decision" value="return">退回修改</label></div></section>
      <section class="b3-section" id="qualification"><div class="b3-section-heading"><h3>2　供应商提案资格</h3><button type="button" class="b3-text-button" id="all-pass">全部同意</button></div>
      ${b.suppliers.map(id=>`<div class="vendor-row"><div>${vendorName(id)}<small>${hold(id)?hold(id)+'，暂不下发':'准入及协议已确认'}</small></div><button type="button" class="vendor-toggle" data-company="${id}" aria-pressed="true"></button></div>`).join('')}
      <p class="decision-summary" aria-live="polite"></p></section>
      <label class="b3-form-field"><span id="opinion"></span><textarea name="note" maxlength="500" rows="2" placeholder="填写审批意见，申请人可见"></textarea></label>
      <div class="b3-form-error" role="alert"></div><footer class="b3-form-actions">${button('取消','cancel-form')}<button type="submit" class="b3-button primary"></button></footer></form>`);
    drawer.querySelector('[data-b3-action=close]').onclick=closeDrawer;
    drawer.querySelector('[data-b3-action=cancel-form]').onclick=()=>open(b.id);
    const form=drawer.querySelector('form'), choices=[...form.querySelectorAll('[data-company]')];
    const selected=()=>choices.filter(el=>el.getAttribute('aria-pressed')==='true').map(el=>el.dataset.company);
    const returning=()=>form.elements.decision.value==='return'||!selected().length;
    function update(){
      const ids=selected(), back=returning(), eligible=ids.filter(id=>!hold(id));
      form.querySelector('#qualification').hidden=form.elements.decision.value==='return';
      for(const el of choices){
        const on=ids.includes(el.dataset.company);
        el.innerHTML=on?'<strong>同意</strong><span>移除</span>':'<strong>已移除</strong><span>恢复</span>';
        el.setAttribute('aria-label',`${on?'移除':'恢复'}${vendors[el.dataset.company].name}`);
      }
      form.querySelector('.decision-summary').textContent=!ids.length?'已全部移除，请退回原 FIT 重新选商。':`同意 ${ids.length} 家，移除 ${choices.length-ids.length} 家。${eligible.length?'通过后系统自动下发给'+names(eligible)+'。':'所选供应商尚未满足下发条件。'}`;
      form.querySelector('#opinion').textContent=back?'退回原因（必填）':'复审意见（选填）';
      form.querySelector('[type=submit]').textContent=back?'确认退回':'确认通过';
      form.querySelector('[role=alert]').textContent='';
    }
    for(const el of choices)el.onclick=()=>{el.setAttribute('aria-pressed',String(el.getAttribute('aria-pressed')!=='true'));update()};
    form.querySelector('#all-pass').onclick=()=>{choices.forEach(el=>el.setAttribute('aria-pressed','true'));update()};
    form.onchange=update;update();
    form.onsubmit=e=>{
      e.preventDefault();const note=form.elements.note.value.trim(),back=returning();
      if(back&&!note){form.querySelector('[role=alert]').textContent='请填写退回原因。';form.elements.note.focus();return;}
      b.status=back?'已退回':'复审通过';
      actionRecord(b,back?'退回修改':'复审通过',note);
      if(back&&!selected().length&&form.elements.decision.value==='pass'){
        b.history.at(-1).note+=`（全部移除 ${names(b.suppliers)}，请重新选商）`;
        b.previousSuppliers=b.suppliers;b.suppliers=[];
      }
      persist(b,b.status,back?[]:selected(),true);
    };
  }
  function marketForm(){
    if(NX.user!=='shen'||NX.brand!=='kcoffee')return;
    const suffix=Date.now().toString(36).toUpperCase();
    const b={id:'BR-KC-'+suffix,brand:NX.brand,kind:'MKT',source:'企划平台',sourceKey:'CP-KC-'+suffix,parent:'',author:NX.user,owners:[],status:'待初审',history:[],mode:'LTO',category:'咖啡',type:'新品开发'};
    drawer.innerHTML=drawerShell('企划平台 · 新建 MKT Brief',editorHtml(b,null,false));
    drawer.classList.add('b3-drawer');drawer.showModal();
    drawer.querySelectorAll('[data-b3-action]').forEach(el=>el.onclick=closeDrawer);
    const f=drawer.querySelector('form');
    f.onsubmit=e=>{
      e.preventDefault();const values=readEditor(new FormData(f)),err=f.querySelector('[role=alert]');
      if(!values.title||!values.direction||!values.mode||!values.category||!values.type||values.rate===''){err.textContent='请补全名称、开发方向、品类、项目类型、上市方式和单杯成本比例。';return;}
      if(sourceDuplicate(values.title,'','企划平台')){err.textContent='企划平台已有同名需求。';return;}
      Object.assign(b,values);actionRecord(b,'企划平台同步',b.sourceKey);persist(b,'已同步，等待 Calvin 初审');
    };
  }
  function assignmentForm(b) {
    if (!isLeader || b.kind !== 'MKT' || b.status !== '待初审') return;
    const available = brandFits();
    drawer.innerHTML = drawerShell('通过并分配 FIT', `<form class="b3-form" data-b3-form="assign"><p class="b3-form-lead">${esc(b.title)} · ${esc(b.id)}</p><p class="b3-form-hint">选择至少一位研发负责人。每位 FIT 将独立开发一款完整产品。</p><fieldset class="b3-check-list"><legend>分配 FIT</legend>${available.map(id => `<label><input type="checkbox" name="owners" value="${esc(id)}" ${(b.owners || []).includes(id) ? 'checked' : ''}><span class="b3-check-person"><strong>${esc(personName(id))}</strong><small>${esc(personRole(id))}</small></span></label>`).join('')}</fieldset><label class="b3-form-field"><span>初审意见</span><textarea name="note" rows="3" maxlength="500" placeholder="补充需求确认、分工重点或风险提示">${esc('')}</textarea></label><div class="b3-form-error" role="alert"></div><footer class="b3-form-actions"><button type="button" class="b3-button secondary" data-b3-action="cancel-form">取消</button><button type="submit" class="b3-button primary">确认分配</button></footer></form>`);
    wireDrawerForm(b, 'assign');
  }
  function rejectionForm(b) {
    if (!isLeader || b.kind !== 'MKT' || b.status !== '待初审') return;
    drawer.innerHTML = drawerShell('拒绝 MKT Brief', `<form class="b3-form" data-b3-form="reject"><p class="b3-form-lead">${esc(b.title)} · ${esc(b.id)}</p><p class="b3-form-hint">请填写拒绝原因，记录将保留在审批历史中。</p><label class="b3-form-field"><span>拒绝原因 <em>必填</em></span><textarea name="note" rows="5" maxlength="500" required placeholder="说明需求不予进入研发的原因"></textarea></label><div class="b3-form-error" role="alert"></div><footer class="b3-form-actions"><button type="button" class="b3-button secondary" data-b3-action="cancel-form">取消</button><button type="submit" class="b3-button danger">确认拒绝</button></footer></form>`);
    wireDrawerForm(b, 'reject');
  }
  function drawerShell(title, body) { return `<div class="b3-drawer-shell"><header class="b3-drawer-header"><div><span class="b3-drawer-kicker">${esc(NX.brandName || '')} · Brief 列表</span><strong>${esc(title)}</strong></div>${iconButton('close','关闭抽屉','close')}</header><div class="b3-drawer-content">${body}</div></div>`; }
  function wireDrawerForm(b, type) {
    drawer.classList.add('b3-drawer');
    drawer.querySelector('[data-b3-action="close"]').addEventListener('click', closeDrawer);
    drawer.querySelector('[data-b3-action="cancel-form"]').addEventListener('click', () => open(b.id));
    const form = drawer.querySelector('form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(form);
      const note = String(data.get('note') || '').trim();
      const error = form.querySelector('.b3-form-error');
      if (type === 'assign') {
        const owners = data.getAll('owners').map(String).filter(id => brandFits().includes(id));
        if (!owners.length) { error.textContent = '请至少选择一位 FIT。'; return; }
        b.owners = [...new Set(owners)];
        b.status = '已分配';
        actionRecord(b, 'Calvin 初审通过并分配 FIT', `${b.owners.map(personName).join('、')}${note ? `；${note}` : ''}`);
        persist(b, '已通过并分配 FIT');
      } else {
        if (!note) { error.textContent = '请填写拒绝原因。'; return; }
        b.owners = [];
        b.status = '已拒绝';
        actionRecord(b, 'Calvin 拒绝 MKT Brief', note);
        persist(b, '已拒绝该 Brief');
      }
    });
  }
  function brandFits() { return NX.brand === 'kcoffee' ? fitIds : fitIds.slice(0, 1); }
  function canCreateFrom(parent) { return isFit && parent?.kind === 'MKT' && parent.status === '已分配' && (parent.owners || []).includes(NX.user); }
  function create(parentId = '', editing = null) {
    if (!isFit) { toast('当前用户无权新建 FIT Brief'); return; }
    const parent = parentId ? all().find(b => b.id === parentId) : null;
    if (parentId && !canCreateFrom(parent)) { toast(parent?.type === '物料延展' ? '物料延展 Brief 由 MKT 发起' : '当前 Brief 不可创建研发任务'); return; }
    if (editing && !(editing.kind === 'FIT' && editing.author === NX.user && ['草稿','已退回'].includes(editing.status))) { toast('当前 Brief 不可编辑'); return; }
    const derived = Boolean(parent);
    const b = editing || {
      id: '', title: derived ? `${parent.title.slice(0,75)} · ${personName(NX.user)} · 子任务 ${String(NX.nextTaskNumber(parent.id)).padStart(2,'0')}` : '', brand: NX.brand, kind: 'FIT',
      source: derived ? '企划平台' : '研发自建', sourceKey: derived ? (parent.sourceKey || parent.id) : '', parent: derived ? parent.id : '',
      category: derived ? parent.category : '', type: derived ? parent.type : '新品开发', launch: derived ? parent.launch : '',
      mode: derived ? parent.mode : 'LTO', rate: derived ? parent.rate : '', series: derived ? parent.series : '', tags: derived ? parent.tags : '',
      direction: '', status: '草稿', owners: [NX.user], author: NX.user, evidence: derived ? (parent.evidence || Array(6).fill('')) : Array(6).fill(''), history: []
    };
    const editingMode = Boolean(editing);
    drawer.innerHTML = drawerShell(editingMode ? (b.parent?'编辑子任务':'编辑 FIT Brief') : derived ? '新建子任务 · FIT Brief' : '创建 FIT Brief', editorHtml(b, parent, editingMode));
    drawer.classList.add('b3-drawer');
    drawer.querySelector('[data-b3-action="close"]').addEventListener('click', closeDrawer);
    if (!drawer.open) drawer.showModal();
    const form = drawer.querySelector('form');
    drawer.querySelectorAll('[data-b3-action="cancel-form"]').forEach(el => el.addEventListener('click', () => editingMode ? open(editing.id) : derived ? open(parent.id) : closeDrawer()));
    form.addEventListener('input', () => { form.querySelector('.b3-form-error').textContent = ''; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const submitMode = event.submitter?.dataset.b3Submit === 'review';
      const data = new FormData(form);
      const values = { ...readEditor(data, b), suppliers:data.getAll('suppliers'),
        requirements:data.get('requirements').trim(),deadline:data.get('deadline'),costMin:data.get('costMin'),costMax:data.get('costMax') };
      const error = form.querySelector('.b3-form-error');
      const requiredError = validateEditor(values, b.id, submitMode) || (submitMode && applicationError(values));
      if (requiredError) { error.textContent = requiredError; return; }
      if (!b.parent && sourceDuplicate(values.title, b.id, b.source)) { error.textContent = '同一 Brief 来源下已有同名记录，请调整名称。'; return; }
      const record = { ...b, ...values, id: b.id || generateId(), brand: NX.brand, kind: 'FIT', source: editing ? editing.source : (derived ? '企划平台' : '研发自建'), sourceKey: editing ? editing.sourceKey : (derived ? (parent.sourceKey || parent.id) : ''), parent: derived ? parent.id : (editing?.parent || ''), owners: [NX.user], author: NX.user };
      record.history = Array.isArray(record.history) ? record.history : [];
      if (submitMode) { record.status = '待复审'; actionRecord(record, '提交复审', names(record.suppliers)); }
      else { record.status = editing?.status === '已退回' ? '已退回' : '草稿'; actionRecord(record, editingMode ? '保存 FIT Brief 修改' : '保存 FIT Brief 草稿', record.parent ? `关联 MKT Brief ${record.parent}` : record.source); }
      persist(record, submitMode ? '已提交至 Leader 复审' : 'Brief 草稿已保存', [], submitMode);
    });
  }
  function editorHtml(b, parent, editing) {
    const market=b.kind==='MKT';
    const lockedType = Boolean(parent || b.parent);
    const readOnly = lockedType || (editing && b.source === '企划平台');
    const evidence = Array.isArray(b.evidence) ? b.evidence : [];
    return `<form class="b3-form" data-b3-form="editor">
      ${market?`<div class="b3-parent-banner">${icon('brief')}<div><strong>${esc(NX.brandName)} · 企划平台</strong><small>源编号 ${b.sourceKey}　提交后同步至 Calvin 初审。</small></div></div>`:''}
      ${b.parent ? `<div class="b3-parent-banner">${icon('brief')}<div><small>关联 MKT Brief · ${esc(b.parent)}</small><strong>${esc((parent||all().find(x=>x.id===b.parent))?.title)}</strong></div></div>` : ''}
      <div class="b3-form-grid"><label class="b3-form-field b3-span-2"><span>${b.parent?'子任务名称':'Brief 名称'} <em>必填</em></span><input name="title" maxlength="100" required value="${esc(b.title)}" placeholder="填写完整产品名称"></label>
      ${editorSelect('category','品类',CATEGORIES,b.category,'请选择品类')}${editorSelect('type','项目类型',lockedType || market ? TYPES : TYPES.filter(type => type !== '物料延展'),b.type,'请选择项目类型',lockedType ? 'disabled' : '')}
      ${editorInput('launch','计划上市','date',b.launch,'required')}${editorSelect('mode','上市方式',MODES,b.mode,'请选择上市方式')}
      ${editorInput('rate','成本 Rate（%）','number',b.rate,'min="0" max="100" step="0.1" '+(market?'required':lockedType?'readonly':''))}${editorInput('series','创意系列','text',b.series,'maxlength="80"')}
      ${editorInput('tags','系列标签','text',b.tags,'maxlength="160"')}
      <label class="b3-form-field b3-span-2"><span>${market?'MKT':'FIT'} 开发方向 <em>必填</em></span><textarea name="direction" rows="4" maxlength="1200" required placeholder="说明完整产品构想、关键体验和需要验证的假设">${esc(b.direction)}</textarea></label></div>
      ${market?'':vendorPicker(b)}
      <details class="b3-form-evidence" ${market?'open':''}><summary>创意依据（选填）</summary><div class="b3-form-grid">${EVIDENCE.map((label,i) => `<label class="b3-form-field b3-span-2"><span>${esc(label)}</span><textarea name="evidence${i}" rows="2" maxlength="500" placeholder="补充${esc(label)}">${esc(evidence[i] || '')}</textarea></label>`).join('')}</div></details>
      ${readOnly ? `<div class="b3-form-hint">${esc(b.source)} 来源信息沿用原始 Brief${parent ? ` ${esc(parent.id)}` : ''}。</div>` : ''}
      <div class="b3-form-error" role="alert"></div><footer class="b3-form-actions"><button type="button" class="b3-button secondary" data-b3-action="cancel-form">取消</button>${market?'':'<button type="submit" class="b3-button secondary" formnovalidate data-b3-submit="draft">保存草稿</button>'}<button type="submit" class="b3-button primary" data-b3-submit="review">${market?'确认并同步':'提交复审'}</button></footer>
    </form>`;
  }
  function editorInput(name, label, type, value, attrs = '') { return `<label class="b3-form-field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`; }
  function editorSelect(name, label, options, value = '', placeholder = '请选择', attrs = '') { return `<label class="b3-form-field"><span>${label}</span><select name="${name}" ${attrs}><option value="">${placeholder}</option>${options.map(item => { const v = typeof item === 'string' ? item : item.value; const text = typeof item === 'string' ? item : item.label; return `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(text)}</option>`; }).join('')}</select></label>`; }
  function readEditor(data, existing = {}) {
    return { title:String(data.get('title') || '').trim(), category:String(data.get('category') || ''), type:String(data.get('type') || existing.type || ''), launch:String(data.get('launch') || ''), mode:String(data.get('mode') || ''), rate:data.get('rate') === '' ? '' : Number(data.get('rate')), series:String(data.get('series') || '').trim(), tags:String(data.get('tags') || '').trim(), direction:String(data.get('direction') || '').trim(), evidence:EVIDENCE.map((_,i) => String(data.get(`evidence${i}`) || '').trim()) };
  }
  function validateEditor(v, id, submitting) {
    if (!v.title) return '请填写 Brief 名称。';
    if (!v.category) return '请选择品类。';
    if (!v.type) return '请选择项目类型。';
    if (!v.direction && submitting) return '提交复审前请填写 FIT 开发方向。';
    if (!v.launch && submitting) return '提交复审前请填写计划上市日期。';
    if (!v.mode && submitting) return '提交复审前请选择上市方式。';
    if (v.rate !== '' && (!Number.isFinite(v.rate) || v.rate < 0 || v.rate > 100)) return '成本 Rate 须在 0 到 100 之间。';
    return '';
  }
  function sourceDuplicate(title, id, source) { return all().some(b => b.id !== id && b.source === source && String(b.title || '').trim().toLocaleLowerCase() === title.toLocaleLowerCase()); }
  function generateId() { return `FT-${brandCode()}-${Date.now().toString(36).toUpperCase()}`; }
  function brandCode() { return ({ kcoffee:'KC', kfc:'KFC', ph:'PH' }[NX.brand] || String(NX.brand || 'BR').toUpperCase().slice(0, 4)); }
  function submitForReview(b) {
    if (!isFit || b.kind !== 'FIT' || b.author !== NX.user || !['草稿','已退回'].includes(b.status)) return;
    const error=validateEditor(b,b.id,true)||applicationError(b);
    if(error){create('',b);const msg=drawer.querySelector('[role=alert]');msg.textContent=error;const pane=drawer.querySelector('.b3-drawer-content');pane.scrollTop=pane.scrollHeight;return;}
    b.status='待复审'; actionRecord(b,'提交复审',names(b.suppliers));persist(b,'已提交至 Leader 复审',[],true);
  }
  function init() {
    if (document.body?.dataset?.page !== 'brief') return;
    try { const saved = JSON.parse(localStorage.getItem(`nx.v7.filter.${NX.user}.${NX.brand}`) || 'null'); if (saved) { Object.assign(state, saved, { saved:true }); } } catch (_) { /* 无保存条件时采用默认列表 */ }
    renderList();
  }
  window.BriefUI = { list: renderList, open, create };
  init();
})();
