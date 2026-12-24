(() => {
  'use strict';
  const allowed = (b,id) => b?.kind==='FIT' && b.brand==='kcoffee' && !!id && b.review?.sent?.includes(id);
  const versions = (b,id) => b.proposals?.[id] || [];
  const dateTime = () => new Date().toLocaleString('zh-CN',{hour12:false});
  function seed(db){
    for(const [fitId,id,code,productName,material,qty,unit,sop] of [
      ['FT-KC-005','HW-A','HW-03','海盐奶盖基底','海盐奶盖原液','45','g','奶盖原液冷藏后轻打发，沿杯壁铺在拿铁表面。'],
      ['FT-KC-012','NS-B','NS-06','桂圆红茶基底','红茶浓缩液','35','ml','将红茶浓缩液与桂圆果浆搅匀，再加入轻乳。']
    ]){
      const b=db.records.find(x=>x.id===fitId);
      if(!allowed(b,id)||versions(b,id).length||b.responses?.[id])continue;
      const time=dateTime(), today=new Date().toLocaleDateString('sv-SE');
      (b.responses ||= {})[id]={status:'已参与',expectedAt:today,note:'',respondedAt:time};
      (b.proposals ||= {})[id]=[{id:code,vendorId:id,version:1,productName,sampleCode:code,materials:[{name:material,amount:qty,unit}],recipe:'',ingredients:'',sop,attachments:[],feedback:[],status:'已提交',submittedAt:time,shippedAt:today,sampleNote:'样品已送达'}];
    }
  }
  function tasks(db,user){
    const out=[];
    for(const b of db.records){
      if(b.author!==user||b.brand!=='kcoffee'||b.kind!=='FIT')continue;
      for(const id of b.review?.sent||[]){
        for(const v of versions(b,id)){
          if(v.status==='草稿')continue;
          out.push({id:`${b.id}-${id}-${v.id}-${v.version}`,page:'proposal',extra:{fitId:b.id,invite:id,version:v.version},title:v.productName,label:`供应商 DEMO · ${db.vendors?.[id]?.name||id} · ${v.sampleCode} · V${v.version}`,action:'查阅',due:b.deadline,done:v.status!=='已提交'});
        }
      }
    }
    return out;
  }
  function render(root){
    const N=window.NX, D=window.NXData, q=new URLSearchParams(location.search);
    const supplier=N.user==='supplier', page=N.page||q.get('page'), taskId=q.get('fitId'), vendor=supplier?N.vendor:q.get('invite');
    const e=N.esc, name=id=>D.vendors[id]?.name || id, fitName=b=>N.people[b.author]?.name || 'FIT', url=(p,extra={})=>e(N.link(p,extra));
    const btn=(action,label,cls='')=>`<button type="button" class="pp-btn ${cls}" data-pp="${action}">${label}</button>`;
    const link=(p,extra,label,cls='')=>`<a class="pp-btn ${cls}" href="${url(p,extra)}">${label}</a>`;
    const tag=s=>`<span class="pp-tag ${['已提交','已参与','已确认'].includes(s)?'good':s==='已放弃'?'quiet':''}">${e(s==='已确认'?'已查阅':s)}</span>`;
    const empty=msg=>`<div class="pp-empty">${e(msg)}</div>`;
    const back=()=>link(supplier?page:'research',supplier?{}:{fitId:taskId},'返回'+(supplier?'列表':'研发任务'));
    const errorBox='<div class="pp-error" role="alert"></div>';
    const text=(key,label,value='',type='text',extra='')=>`<label>${label}<input name="${key}" type="${type}" value="${e(value)}" ${extra}></label>`;
    const area=(key,label,value='',extra='')=>`<label>${label}<textarea name="${key}" rows="3" maxlength="2000" ${extra}>${e(value)}</textarea></label>`;
    const vLabel=v=>v.status==='草稿'?`草稿 V${v.version}`:`${v.sampleCode} · V${v.version}`;
    const rows=[];
    for(const b of N.loadRecords()){
      if(!supplier&&N.user!==b.author&&N.user!=='calvin')continue;
      for(const id of new Set(b.review?.sent||[])){
        if(!allowed(b,id)||(supplier&&id!==vendor))continue;
        const response=b.responses?.[id], list=versions(b,id).filter(v=>supplier||v.status!=='草稿');
        if(!supplier&&!list.length)continue;
        rows.push({b,id,response,list});
      }
    }
    const current=rows.find(r=>r.id===vendor&&r.b.id===taskId);
    const title=page==='invites'?'我的研发任务':supplier?'我的提案':'供应商提案';
    const shell=(html,caption=title,tools='')=>{root.innerHTML=`<div class="pp"><header class="pp-header"><div><small>${supplier?e(name(vendor)):'研发协同'}　/　${title}</small><h1>${e(caption)}</h1></div><div class="pp-actions">${tools}</div></header>${html}</div>`};
    const fail=msg=>{const node=root.querySelector('.pp-error');if(node){node.textContent=msg;node.scrollIntoView({block:'nearest'})}else N.toast(msg)};
    root.onclick=root.onsubmit=root.onchange=root.oninput=null;
    if(supplier&&!Object.hasOwn(D.vendors,vendor)||!supplier&&page==='invites'||taskId&&!current){shell(empty('当前没有可查看的受邀任务。'),title,back());return}
    if(!current){
      const items=rows.filter(r=>page==='invites'||r.response?.status==='已参与'||r.list.length);
      const status=r=>r.list.at(-1)?.status||(!r.response?'待应答':r.response.status==='已参与'?'待提案':r.response.status);
      shell(`<section class="pp-panel"><div class="pp-head"><h2>${items.length} 项${page==='invites'?'任务':'提案任务'}</h2><div class="pp-filters"><input type="search" id="pp-query" placeholder="搜索任务、编号或样品" aria-label="搜索任务"><select id="pp-status" aria-label="状态"><option value="">全部状态</option>${[...new Set(items.map(status))].map(s=>`<option value="${e(s)}">${e(s==='已确认'?'已查阅':s)}</option>`).join('')}</select></div></div><div class="pp-list"></div></section>`,title,supplier?link(page==='invites'?'proposal':'invites',{},page==='invites'?'我的提案':'我的研发任务'):'');
      function draw(){
        const term=root.querySelector('#pp-query').value.trim().toLowerCase(), filter=root.querySelector('#pp-status').value;
        root.querySelector('.pp-list').innerHTML=items.filter(r=>(!filter||status(r)===filter)&&[r.b.title,r.b.id,name(r.id),...r.list.flatMap(v=>[v.sampleCode,v.productName])].join(' ').toLowerCase().includes(term)).map(r=>{
          const b=r.b,v=r.list.at(-1),s=status(r),label=page==='invites'?(!r.response?'应答':'查看任务'):s==='待提案'?'填写提案':s==='草稿'?'继续编辑':s==='待修改'&&supplier?'修改提案':'查看提案';
          return `<a class="pp-row" href="${url(page,{fitId:b.id,invite:r.id})}"><span><strong>${e(b.title)}</strong><small>${e(b.id)} · ${e(supplier?fitName(b):name(r.id))}</small></span><span>${e(v?vLabel(v):'提案截止日')}<small>${e(v?.productName||b.deadline)}</small></span>${tag(s)}<span class="pp-go">${label} ${N.icon('chevron')}</span></a>`;
        }).join('')||empty(items.length?'没有匹配的任务。':page==='invites'?'暂无已下发的研发任务。':supplier?'在「我的研发任务」确认参与后，可在这里填写提案。':'暂无已提交的提案。');
      }
      root.oninput=draw;root.onchange=draw;draw();return;
    }
    const {b,id,response,list}=current, last=list.at(-1), isFit=!supplier&&N.user===b.author;
    const info=`<section class="pp-panel pp-info"><div class="pp-head"><h2>${e(b.id)}</h2>${tag(response?.status||'待应答')}</div><div class="pp-facts"><div><small>研发负责人</small>${e(fitName(b))}</div><div><small>提案截止日</small>${e(b.deadline)}</div><div><small>预计交样日</small>${e(response?.expectedAt||'—')}</div><div><small>供应商</small>${e(name(id))}</div></div><h3>研发要求</h3><p>${e(b.requirements)}</p>${response?.note?`<p>应答说明　${e(response.note)}</p>`:''}</section>`;
    function update(fn){
      const ok=N.update(db=>{
        const record=db.records.find(x=>x.id===b.id&&x.brand===N.brand);
        if(!allowed(record,id)||(supplier?N.vendor!==id:!isFit||record.author!==N.user))return false;
        const before=versions(record,id);
        if(JSON.stringify(record.responses?.[id])!==JSON.stringify(response)||JSON.stringify(before)!==JSON.stringify(versions(b,id)))return false;
        record.responses ||= {};record.proposals ||= {};record.proposals[id] ||= [];
        return fn(record,record.proposals[id],db);
      });
      if(!ok)fail('未能保存，请检查存储空间并刷新后核对最新任务。');
      return ok;
    }
    function reload(message){render(root);N.toast(message)}
    function log(record,action,note){(record.history ||= []).push({time:dateTime(),who:supplier?name(id):fitName(record),action,note})}
    if(page==='invites'||!response||response.status!=='已参与'){
      const body=response?`<section class="pp-panel"><div class="pp-head"><h2>${response.status==='已参与'?'提案进度':'已放弃本次任务'}</h2>${response.status==='已参与'?link('proposal',{fitId:b.id,invite:id},last?'查看提案':'填写提案','primary'):''}</div><p>${e(last?vLabel(last):response.respondedAt)}</p></section>`:
        `<form class="pp-panel pp-form" id="pp-answer"><h2>参与应答</h2><div class="pp-options"><label><input type="radio" name="answer" value="已参与" checked>确认参与</label><label><input type="radio" name="answer" value="已放弃">放弃参与</label></div>${text('expectedAt','预计交样日', '', 'date',`min="${N.today()}" required`)}${area('note','应答说明（选填）')}${errorBox}<div class="pp-actions"><button class="pp-btn primary">提交应答</button></div></form>`;
      shell(info+body,b.title,back());
      const form=root.querySelector('#pp-answer');if(!form)return;
      root.onchange=()=>{const date=form.elements.expectedAt;date.disabled=form.elements.answer.value==='已放弃';date.required=!date.disabled;date.parentElement.hidden=date.disabled};
      root.onsubmit=ev=>{ev.preventDefault();const status=form.elements.answer.value,expectedAt=status==='已参与'?form.elements.expectedAt.value:'',note=form.elements.note.value.trim();
        if(status==='已参与'&&(!expectedAt||expectedAt<N.today()))return fail('请选择有效的预计交样日。');
        if(update(record=>{record.responses[id]={status,expectedAt,note,respondedAt:dateTime()};log(record,'供应商应答',status+(expectedAt?' · '+expectedAt:''))}))reload('应答已提交');
      };return;
    }
    let chosen=list.find(v=>v.version===Number(q.get('version')))||last;
    const chips=()=>`<nav class="pp-versions" aria-label="提案版本">${list.map(v=>`<button type="button" data-pp="version" data-v="${v.version}" aria-pressed="${chosen===v}">${e(vLabel(v))}</button>`).join('')}</nav>`;
    const comments=v=>(v.feedback||[]).map(f=>`<div class="pp-feedback"><strong>${e(f.who)} · ${e(f.action)}</strong><small>${e(f.time)}</small><p>${e(f.note)}</p></div>`).join('');
    const files=(attachments,editable)=>attachments.map((a,i)=>`<div class="pp-file"><a download="${e(a.name)}" href="${e(a.data)}">${e(a.name)}</a><small>${Math.ceil(a.size/1024)} KB</small>${editable?btn('remove-file','移除','plain'):''}</div>`).join('');
    function detail(){
      const v=chosen;
      if(!v||v.status==='草稿'){editor(v);return}
      const feedback=isFit&&last===v&&v.status==='已提交'?`<form class="pp-panel pp-form" id="pp-feedback"><h2>FIT 查阅与反馈</h2><small>查阅只记录收件结果。产品选用和整杯确认在产品 DEMO 中办理。</small>${area('feedback','给供应商的意见')}${errorBox}<div class="pp-actions"><button class="pp-btn" value="revise">要求修改</button><button class="pp-btn primary" value="read">确认查阅</button></div></form>`:'';
      shell(info+`<section class="pp-panel">${chips()}<div class="pp-head"><h2>${e(v.productName)}</h2>${tag(v.status)}</div><small>样品编码 ${e(v.sampleCode)}　·　提交时间 ${e(v.submittedAt)}</small><h3>物料结构与用量</h3>${v.materials.map(m=>`<div class="pp-material"><span>${e(m.name)}</span><strong>${e(m.amount)} ${e(m.unit)}</strong></div>`).join('')}<h3>原料 SOP</h3><p>${e(v.sop)}</p>${v.ingredients?`<h3>原料配方明细</h3><p>${e(v.ingredients)}</p>`:''}<h3>送样记录</h3><p>${e(v.shippedAt||'未登记送样日期')}　${e(v.sampleNote)}</p>${files(v.attachments||[],false)}${comments(v)}${supplier&&last===v&&v.status==='待修改'?`<div class="pp-actions">${btn('revise','修改并补交新版','primary')}</div>`:''}</section>`+feedback,b.title,back());
    }
    const material=(m={})=>`<div class="pp-line">${text('item','物料名称',m.name,'text','maxlength="100" required')}${text('amount','用量',m.amount,'number','min="0.001" step="any" required')}${text('unit','单位',m.unit||'g','text','maxlength="12" required')}${btn('remove','删除','plain')}</div>`;
    let attached=[], editing;
    function editor(v){
      if(!supplier)return;
      const draft=v?.status==='草稿', source=v||{}, previous=draft?list.at(-2):v;
      editing=draft?v.version:(v?.version||0)+1;attached=[...(source.attachments||[])];
      shell(info+`<form class="pp-panel pp-form" id="pp-editor"><div class="pp-head"><h2>${editing===1?'填写提案':'补交提案'} · V${editing}</h2><small>提交后生成样品编码</small></div>${previous?comments(previous):''}
        ${text('productName','产品名称',source.productName,'text','maxlength="100" required')}
        <div><div class="pp-head"><h3>物料结构与用量</h3>${btn('add','＋ 添加物料','plain')}</div><div class="pp-lines">${(source.materials?.length?source.materials:[{}]).map(material).join('')}</div></div>
        ${area('sop','原料 SOP',source.sop,'required')}${area('ingredients','原料配方明细（选填）',source.ingredients)}
        ${text('shippedAt','送样日期',draft?source.shippedAt:response.expectedAt,'date')}${area('sampleNote','样品规格、批次与物流信息（选填）',draft?source.sampleNote:'')}
        <label>附件（合计不超过 1 MB）<input type="file" name="attachments" multiple></label><div class="pp-files">${files(attached,true)}</div>${errorBox}
        <div class="pp-actions">${list.length>1||v&&!draft?btn('previous','查看上一版'):''}<button class="pp-btn" formnovalidate value="draft">保存草稿</button><button class="pp-btn primary" value="submit">提交提案</button></div></form>`,b.title,back());
    }
    root.onclick=ev=>{
      const el=ev.target.closest('[data-pp]');if(!el)return;
      switch(el.dataset.pp){
        case 'version':chosen=list.find(v=>v.version===Number(el.dataset.v));detail();break;
        case 'revise':editor(chosen);break;
        case 'previous':chosen=list.find(v=>v.version===editing-1);detail();break;
        case 'add':root.querySelector('.pp-lines').insertAdjacentHTML('beforeend',material());break;
        case 'remove':if(root.querySelectorAll('.pp-line').length>1)el.closest('.pp-line').remove();else fail('至少保留一行物料。');break;
        case 'remove-file':attached.splice([...root.querySelectorAll('.pp-file')].indexOf(el.closest('.pp-file')),1);root.querySelector('.pp-files').innerHTML=files(attached,true);break;
      }
    };
    root.onchange=async ev=>{
      const el=ev.target;if(el.name!=='attachments')return;
      const batch=[...el.files], form=el.form;el.value='';
      if([...attached,...batch].reduce((n,a)=>n+a.size,0)>1048576)return fail('附件总大小超过 1 MB，请选择较小的文件。');
      const buttons=form.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);el.disabled=true;
      try{
        const additions=await Promise.all(batch.map(f=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:f.name,size:f.size,data:'data:application/octet-stream;base64,'+reader.result.split(',')[1]});reader.onerror=reject;reader.readAsDataURL(f)})));
        if(form.isConnected){attached.push(...additions);form.querySelector('.pp-files').innerHTML=files(attached,true);form.querySelector('[role=alert]').textContent=''}
      }catch{fail('附件读取失败，请重新选择。')}finally{buttons.forEach(b=>b.disabled=false);el.disabled=false}
    };
    root.onsubmit=ev=>{
      ev.preventDefault();const form=ev.target, data=new FormData(form),value=k=>String(data.get(k)||'').trim();
      if(form.id==='pp-feedback'&&isFit){
        const note=value('feedback'),revise=ev.submitter?.value==='revise';if(revise&&!note)return fail('请填写需要供应商修改的内容。');
        if(update((record,arr)=>{const v=arr.at(-1);if(!v||v.status!=='已提交'||chosen.id!==v.id)return false;
          v.status=revise?'待修改':'已确认';const action=revise?'要求修改':'确认查阅';
          (v.feedback ||= []).push({time:dateTime(),who:fitName(b),action,note});log(record,action,v.sampleCode+' · '+note);
        }))reload('已记录查阅结果');return;
      }
      if(form.id!=='pp-editor'||!supplier)return;
      const draft=ev.submitter?.value==='draft';
      const materials=[...form.querySelectorAll('.pp-line')].map(line=>{const get=k=>line.querySelector(`[name=${k}]`).value.trim();return {name:get('item'),amount:get('amount'),unit:get('unit')}});
      if(!draft&&(!value('productName')||!value('sop')||!materials.length||materials.some(m=>!m.name||!m.unit||!(+m.amount>0))))return fail('请填写产品名称、物料结构、有效用量、单位和原料 SOP。');
      if(update((record,arr,db)=>{
        if(record.responses[id]?.status!=='已参与')return false;
        const old=arr.at(-1);if(old&&!['草稿','待修改'].includes(old.status))return false;
        const prefix=id.split('-')[0],used=new Set(db.records.flatMap(r=>Object.values(r.proposals||{}).flat().map(p=>p.sampleCode)));
        let seq=1,code='';if(!draft){do{code=prefix+'-'+String(seq++).padStart(2,'0')}while(used.has(code))}
        const v={id:code||`${b.id}-${id}-V${editing}`,vendorId:id,version:editing,status:draft?'草稿':'已提交',submittedAt:draft?'':dateTime(),productName:value('productName'),materials,ingredients:value('ingredients'),recipe:value('ingredients'),sop:value('sop'),attachments:attached,feedback:[],sampleCode:code,shippedAt:value('shippedAt'),sampleNote:value('sampleNote')};
        if(old?.status==='草稿')arr.pop();arr.push(v);
        if(!draft)log(record,'提交供应商提案',`${code} · V${editing} · ${v.productName}`);
      })){
        const u=new URL(location.href);u.searchParams.delete('version');if(q.has('version'))location.href=u.href;else reload(draft?'草稿已保存':'已提交提案，等待 FIT 查阅');
      }
    };
    detail();
  }
  window.ProposalUI={seed,tasks,render};
})();
