(() => {
  'use strict';
  const {user,vendor,esc:e,icon,link,brand,fits}=NX;
  const fit=fits.includes(user), supplier=user==='supplier';
  const button=(action,label,style='ghost')=>`<button type="button" class="b3-button ${style}" data-co="${action}">${label}</button>`;
  const badge=status=>`<span class="co-status ${/已入|已转|已确认|通过|已参与|已下发/.test(status)?'good':/待/.test(status)?'wait':''}">${e(status)}</span>`;
  const options=(items,first='')=>(first?`<option value="">${first}</option>`:'')+items.map(s=>`<option>${e(s)}</option>`).join('');
  const label=(title,control)=>`<label class="b3-form-field"><span>${title}</span>${control}</label>`;
  const field=(k,t,value='',attrs='required maxlength="80"')=>label(t,`<input name="${k}" value="${e(value)}" ${attrs}>`);
  const area=(k,t)=>label(t,`<textarea name="${k}" required rows="4" maxlength="1200"></textarea>`);
  const related=()=>NXData.load().ideas.filter(i=>i.brand===brand&&(!supplier||i.vendor===vendor));
  const person=id=>NX.people[id]?.name||'—';
  function render(root){
    const pool=NX.page==='reserve', research=NX.page==='research';
    const db=NXData.load(),company=id=>db.vendors[id]?.name||id;
    const list=research?NX.visible().filter(b=>b.kind==='FIT'):related().filter(i=>!pool||['已入储备','已转 Brief'].includes(i.status));
    const group=research?'研发协同':'Brief 管理',title=research?'研发任务':pool?'研发储备':'供应商创意提案';
    const notes=research?'按研发子任务跟踪复审、下发、供应商应答和送样。':pool?'查找已入库的创意，保留来源并转为 FIT Brief。':supplier?'提交产品或原料创意，跟踪评审进度。':'评审供应商主动提交的产品或原料创意。';
    const tags=Array.from(new Set(list.flatMap(i=>String(i.tags||'').split(/[、，,；;\s]+/)).filter(Boolean)));
    const statusList=[...new Set(list.map(i=>i.status))];
    root.innerHTML=`<div class="b3-page-header"><div><div class="b3-eyebrow">${NX.brandName}　/　${group}</div><h1>${title}</h1><p>${notes}</p></div>${supplier?button('new',icon('plus')+'提交创意','primary'):research&&fit?`<a class="b3-button primary" href="${link('brief')}">从 Brief 新建任务 ${icon('arrow')}</a>`:''}</div>
    <section class="b3-panel co-panel"><div class="co-bar"><label class="b3-search-field">${icon('search')}<input type="search" id="co-query" placeholder="${research?'任务名称、编号、MKT 编号或供应商':'创意名称、供应商、编号或关键词'}" aria-label="关键词"></label><select aria-label="${research?'研发人员':'创意类型'}" id="co-kind">${research?options([...new Set(list.map(b=>person(b.author)))],'全部负责人'):options(['产品创意','原料创意'],'全部类型')}</select>${research?'':`<select aria-label="标签" id="co-tag">${options(tags,'全部标签')}</select>`}<select aria-label="状态" id="co-status">${options(statusList,'全部状态')}</select>${button('reset','清除筛选')}</div><div id="co-list"></div></section>`;
    const $=s=>root.querySelector(s);
    function row(i){
      if(research){
        const sent=i.review?.sent||[], count=sent.reduce((n,id)=>n+(i.proposals?.[id]||[]).filter(p=>p.status!=='草稿').length,0);
        return `<tr><td><button data-co="open:${i.id}" class="co-name">${e(i.title)}</button><small>${e(i.id)} ${i.parent?' · '+e(i.parent):''}</small></td><td>${e(person(i.author))}<small>${i.parent?NX.taskLabel(i):e(i.source)}</small></td><td>${badge(i.status)}<small>${i.review?`已下发 ${sent.length} 家 · 暂缓 ${i.review.blocked.length} 家`:`候选 ${i.suppliers?.length||0} 家`}</small></td><td>${sent.filter(v=>i.responses?.[v]).length} / ${sent.length} 家<small>${count} 份提案版本</small></td><td>${e(i.deadline||'—')}</td><td>${button('open:'+i.id,'跟踪')}</td></tr>`;
      }
      return `<tr><td><button class="co-name" data-co="open:${i.id}">${e(i.title)}</button><small>${e(i.id)} · ${e(i.date)}</small></td><td>${e(i.kind)}<small>${e(i.category)}</small></td><td>${e(company(i.vendor))}</td><td>${e(i.tags||'—')}</td><td>${badge(i.status)}</td><td>${button('open:'+i.id,fit&&i.status==='待评审'?'评审':'查看')}${pool&&fit&&i.status==='已入储备'?button('convert:'+i.id,'转为 Brief'):''}</td></tr>`;
    }
    function draw(){
      const term=$('#co-query').value.trim().toLowerCase(),type=$('#co-kind').value,status=$('#co-status').value,tag=$('#co-tag')?.value;
      const rows=list.filter(i=>(!type||type===(research?person(i.author):i.kind))&&(!status||status===i.status)&&(!tag||i.tags.split(/[、，,；;\s]+/).includes(tag))&&[i.title,i.id,i.tags,i.description,i.parent,company(i.vendor),...(i.suppliers||[]).map(company)].join(' ').toLowerCase().includes(term));
      const columns=research?['研发任务 / 编号','负责人','审批与下发','应答 / 提案','提案截止','操作']:['创意名称 / 编号','类型 / 品类','供应商','标签','状态','操作'];
      $('#co-list').innerHTML=`<div class="co-scroll"><table><thead><tr>${columns.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>${rows.length?'':`<div class="empty-state">${list.length?'没有匹配的记录，请调整筛选条件。':research?'暂无研发任务，可从已分配的需求创建子任务。':'暂无相关创意'}</div>`}<footer>共 ${rows.length} 条</footer>`;
    }
    $('.co-bar').oninput=draw;draw();
    function panel(title,html,submit,handle){
      const d=document.querySelector('#drawer');d.className='b3-drawer co-dialog';
      d.innerHTML=`<div class="b3-drawer-shell"><header class="b3-drawer-header"><strong>${e(title)}</strong><button class="icon-btn" aria-label="关闭" data-co-close>${icon('close')}</button></header><div class="b3-drawer-content">${submit?`<form class="b3-form">${html}<div role="alert" class="b3-form-error"></div><footer class="b3-form-actions"><button class="b3-button primary" type="submit">${submit}</button></footer></form>`:html}</div></div>`;
      d.querySelector('[data-co-close]').onclick=()=>d.close();if(!d.open)d.showModal();
      if(submit)d.querySelector('form').onsubmit=ev=>{ev.preventDefault();const values=Object.fromEntries([...new FormData(ev.target)].map(([k,v])=>[k,typeof v==='string'?v.trim():v.name]));const fail=msg=>d.querySelector('[role=alert]').textContent=msg;
        if([...ev.target.querySelectorAll('[required]')].some(c=>!c.value.trim()))return fail('请补充必填项。');
        const msg=handle(values);if(msg)return fail(msg);d.close();render(root);NX.toast('已保存');
      };return d;
    }
    function propose(){
      panel('提交供应商创意',`<div class="b3-form-grid">${label('类型',`<select name="kind">${options(['产品创意','原料创意'])}</select>`)}${label('品类',`<select name="category">${options(['咖啡','饮料','茶饮','烘焙','甜品','其他'])}</select>`)}</div>${field('title','创意名称')}${field('tags','标签（以顿号分隔）','','maxlength="120"')}${area('description','创意说明和应用场景')}${label('附件名称（选填）','<input type="file" name="attachment">')}`,'提交评审',v=>NX.update(live=>{
        if(live.ideas.some(x=>x.vendor===vendor&&x.title===v.title&&x.brand===brand))throw Error('本企业已提交过同名创意');
        live.ideas.unshift({...v,id:'IDEA-'+Date.now().toString(36).toUpperCase(),brand,vendor,status:'待评审',date:NX.today()});
      })?'':'提交未成功，请检查是否重名。');
    }
    function inspect(i){
      const review=i.status==='待评审'&&fit;
      const meta=`<section class="b3-section"><div class="b3-section-heading"><h3>${e(i.title)}</h3>${badge(i.status)}</div><small>${e(i.id)}　${e(company(i.vendor))}　${e(i.date)}</small><p>${e(i.description)}</p><small>${e([i.kind,i.category,i.tags,i.attachment].filter(Boolean).join(' · '))}</small>${i.comment?`<p>${e(person(i.reviewer))}　${e(i.comment)}</p>`:''}</section>`;
      panel(review?'评审供应商创意':'创意详情',meta+(review?area('comment','评审意见')+label('创意去向','<select required name="target"><option value="">选择去向</option><option>纳入研发储备</option><option>同步至创意中心</option></select>'):!supplier&&i.briefId&&NX.visible().some(b=>b.id===i.briefId)?`<a class="b3-button ghost" href="${link('brief',{brief:i.briefId})}">查看 ${e(i.briefId)} →</a>`:''),review?'确认评审':'',v=>NX.update(live=>{
        const item=live.ideas.find(x=>x.id===i.id&&x.status==='待评审');if(!item)return false;
        Object.assign(item,{comment:v.comment,reviewer:user,reviewDate:NX.today(),status:v.target==='纳入研发储备'?'已入储备':'已同步创意中心'});
      })?'':'创意已处理，请刷新。');
    }
    function convert(i){
      panel('转为 FIT Brief',`<section class="b3-section"><strong>${e(i.id)} · ${e(i.title)}</strong><p>${e(i.description)}</p><small>${e(company(i.vendor))}　${e(i.tags)}</small></section>${field('title','Brief 名称',i.title)}${field('launch','计划上市日','','type="date" required')}${field('rate','目标成本 Rate（%）','','type="number" min="0" max="100" step="0.1" required')}`,'保存为草稿',v=>NX.update(live=>{
        const item=live.ideas.find(x=>x.id===i.id&&x.status==='已入储备');if(!item||live.records.some(b=>b.ideaId===i.id||b.source==='研发自建'&&b.brand===brand&&b.title===v.title))return false;
        const id='FT-KC-'+Date.now().toString(36).toUpperCase();
        live.records.unshift({id,brand,kind:'FIT',parent:'',source:'研发自建',sourceKey:i.id,ideaId:i.id,title:v.title,category:i.category,rate:Number(v.rate),type:'新品开发',launch:v.launch,mode:'LTO',series:'研发储备',tags:i.tags,owners:[user],author:user,status:'草稿',direction:i.description,evidence:[],suppliers:[],requirements:'',due:NX.today(3),history:[{time:NX.today(),who:person(user),action:'储备转建',note:i.id+' · '+company(i.vendor)}]});
        item.briefId=id;item.status='已转 Brief';
      })?'':'创意已转建或 Brief 名称重复，请核对。');
    }
    function track(b){
      const review=b.review;
      const rows=(b.suppliers?.length?b.suppliers:b.previousSuppliers||[]).map(id=>{
        const r=b.responses?.[id],versions=(b.proposals?.[id]||[]).filter(p=>p.status!=='草稿');
        const status=review?.sent.includes(id)?r?.status||'已下发':review?.removed.includes(id)?'已移除':review?.reasons[id]||b.status;
        return `<article><div><strong>${e(company(id))}</strong>　${badge(status)}<small>${e(db.vendors[id]?.type)}　${r?.expectedAt?'预计交样 '+e(r.expectedAt):''} ${e(r?.note||'')}</small></div><div>${versions.length?`<a class="b3-button ghost" href="${link('proposal',{fitId:b.id,invite:id})}">${e(versions.at(-1).sampleCode)} · ${e(versions.at(-1).status)} ${icon('chevron')}</a>`:'<small>尚无提案</small>'}</div></article>`;
      }).join('');
      const d=panel('研发任务跟踪',`<div class="co-track"><h2>${e(b.title)}</h2><small>${e(b.id)}　${e(person(b.author))}　${e(b.deadline||'未设截止日')}</small><p>${e(b.requirements||b.direction)}</p><div class="flow-links"><button class="b3-text-button" data-brief>${b.status==='待复审'&&!fit?'查看并复审':'查看 FIT Brief'} →</button>${b.parent?`<button data-parent>原始需求 · ${e(b.parent)} →</button>`:''}${review?`<a href="${link('demo-detail',{fitId:b.id})}">整杯研发 →</a>`:''}</div><section class="b3-section"><h3>供应商协同</h3>${rows||'尚未选择供应商'}</section><section class="b3-section"><h3>流转记录</h3>${[...b.history].reverse().map(h=>`<p><strong>${e(h.action)}</strong>　${e(h.note)}<small>${e(h.who)} · ${e(h.time)}</small></p>`).join('')}</section></div>`);
      d.querySelector('[data-brief]').onclick=()=>{d.close();NX.openBrief(b.id)};if(b.parent)d.querySelector('[data-parent]').onclick=()=>{d.close();NX.openBrief(b.parent)};
    }
    root.onclick=ev=>{const trigger=ev.target.closest('[data-co]');if(!trigger)return;const [action,id]=trigger.dataset.co.split(':'),item=list.find(x=>x.id===id);
      if(action==='new'&&supplier)propose();if(action==='reset'){for(const control of root.querySelectorAll('.co-bar input,.co-bar select'))control.value='';draw()}
      if(action==='open'&&item)research?track(item):inspect(item);if(action==='convert'&&fit&&pool&&item?.status==='已入储备')convert(item);
    };
    const selected=list.find(i=>i.id===NX.params.get(research?'fitId':'idea'));if(selected&&!document.querySelector('#drawer').open)(research?track:inspect)(selected);
  }
  function tasks(db,user){
    if(!fits.includes(user))return [];
    const out=db.ideas.filter(i=>i.brand===brand&&i.status==='待评审').map(i=>({id:i.id,title:i.title,label:'评审供应商创意',page:'ideas',extra:{idea:i.id},author:'supplier'}));
    return out;
  }
  window.Collaboration={render,tasks};
})();
