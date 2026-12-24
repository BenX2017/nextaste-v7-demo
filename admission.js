(() => {
  'use strict';
  const roles={calvin:'FIT FL',qa:'QA FL',pcm:'PCM FL'};
  const signers=Object.keys(roles);
  const canApply=u=>['lin','gu','xu','calvin'].includes(u);
  const now=()=>new Date().toLocaleString('zh-CN',{hour12:false});
  const current=(db,id)=>db.admissions.find(a=>a.vendor===id&&a.brand==='kcoffee');
  const isNew=v=>v.type==='新供应商';
  const listed=v=>v.listed??!!v.admitted;
  const kind=v=>isNew(v)?'新供应商开发':'清单外补充';
  const profile={
    'HW-A':['乳制品','94%','36%','A','A'], 'NS-B':['咖啡','91%','43%','A','B'],
    'CY-B':['风味原料','88%','29%','B','A'], 'QH-F':['乳制品','92%','32%','A','A'],
    'YL-E':['茶饮','89%','35%','B','B'], 'CC-X':['茶饮','85%','30%','B','A']
  };
  function status(v,a){
    if(v.admitted&&listed(v))return v.agreement?'已准入':'待签协议';
    if(!a)return isNew(v)?'待申请':'清单外';
    return a.status;
  }
  const pending=(a,u)=>a?.status==='待签批'&&signers.includes(u)&&!a.votes[u];
  function tasks(db,user){
    return (db.admissions||[]).filter(a=>a.brand==='kcoffee'&&db.vendors?.[a.vendor]&&current(db,a.vendor)===a&&(pending(a,user)||a.status==='已退回'&&a.author===user))
      .map(a=>({id:a.id,title:db.vendors[a.vendor].name,label:`${a.kind} · ${a.status==='已退回'?'修改重提':roles[user]+' 签批'}`,page:'admission',extra:{admit:a.vendor},author:a.author,action:a.status==='已退回'?'修改':'签批'}));
  }
  function release(db,id,v,stamp){
    let count=0;
    for(const b of db.records){
      const r=b.review;
      if(b.brand!=='kcoffee'||b.kind!=='FIT'||!['复审通过','研发中'].includes(b.status)||!r?.blocked?.includes(id)||!r.selected?.includes(id)||r.removed?.includes(id)||!b.suppliers?.includes(id)||r.sent.includes(id))continue;
      r.reasons ||= {};
      if(!v.admitted||!listed(v)||!v.agreement){r.reasons[id]=!v.admitted||!listed(v)?'待准入':'待签协议';continue;}
      r.blocked=r.blocked.filter(x=>x!==id);delete r.reasons[id];r.sent.push(id);
      r.sentAt ||= {};r.sentAt[id]=stamp;
      if(r.sent.length===1)r.time=stamp;
      b.history.push({time:stamp,who:'系统',action:'系统自动补发',note:`${v.name} 已满足准入与协议条件，按原审批名单补发邀请。`});count++;
    }
    return count;
  }
  let query='',filter='all',focusId='',initial=true;
  function render(root){
    const nx=window.NX, db=window.NXData.load(), esc=x=>nx.esc(x??''), me=nx.user, external=me==='supplier';
    const person=id=>nx.people[id]?.name||id;
    if(initial){focusId=nx.params.get('admit')||'';initial=false;}
    if(external)focusId=nx.vendor;
    const entries=Object.entries(db.vendors).filter(([id])=>!external||id===nx.vendor);
    const btn=(text,action,style='')=>`<button type="button" class="admission-button ${style?'admission-'+style:''}" data-adm="${action}">${text}</button>`;
    const tag=(s,tone='')=>`<span class="admission-tag admission-${tone||(s==='已准入'||s==='已同意'?'green':s==='已退回'?'red':'amber')}">${esc(s)}</span>`;
    const row=(k,val)=>`<div><dt>${k}</dt><dd>${esc(val||'—')}</dd></div>`;
    const field=(k,label,value='',opts='')=>`<label>${label}<input required name="${k}" value="${esc(value)}" maxlength="90" ${opts}></label>`;
    const actionLink=(id,label)=>`<button type="button" class="admission-link" data-admission-id="${esc(id)}">${esc(label)}</button>`;
    function header(){return `<div class="admission-header"><div><small>${esc(nx.brandName)} · 研发协同</small><h1>${external?'企业准入':'供应商管理'}</h1></div>${canApply(me)?btn(nx.icon('plus')+' 新供应商申请','new','primary'):''}</div>`;}
    function applications(id,v,a){
      const scores=profile[id]||[v.category||'其他','—','—','—','—'];
      const info=[row('业务方向',v.focus),row('供应商类型',v.type),row('新品开发清单',listed(v)?'清单内':'清单外'),row('适用协议',v.agreement?'已签署':'待签协议'),row('资质审核',v.admitted?'已通过':a?.qualified?'资料已提交':!isNew(v)?'已有资质':'待提交'),row('注册状态',v.registered||v.admitted||!isNew(v)?'已注册':'待注册')];
      if(!external)info.push(row('新品配合度',scores[1]),row('新品转化率',scores[2]),row('QA 质量等级',scores[3]),row('财务等级',scores[4]));
      const title=`<div class="admission-top"><div><small>${esc(id)} · ${esc(scores[0])}</small><h2>${esc(v.name)}</h2></div>${tag(status(v,a))}</div>`;
      const history=(v.admissionLog||[]).filter(h=>!external||h.shared).slice().reverse().map(h=>`<li><strong>${esc(h.action)}</strong><div>${esc(h.note)}</div><small>${esc(h.who)} · ${esc(h.time)}</small></li>`).join('');
      let block='';
      if(external){
        if(a?.status==='待提交资质')block+=`<form data-admission-form="qualify"><h3>企业注册与资质提交</h3><p>${esc(v.email)}</p>${field('license','营业执照或资质凭证编号',v.license,'placeholder="填写资质凭证编号"')}<label>资质附件（选填，仅登记文件名）<input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png"></label><button class="admission-button admission-primary">确认注册并提交资质</button></form>`;
        else if(!v.admitted)block+=`<p class="admission-note">${a?.status==='待签批'?'申请已进入三方签批，请等待审核结果。':a?.status==='已退回'?'申请已退回，请联系研发负责人核对。':'请等待研发负责人发起申请。'}</p>`;
        if(!v.agreement&&(v.registered||v.admitted||!isNew(v)))block+=`<form data-admission-form="sign"><h3>适用协议 · 大 TDA</h3>${field('agreementNo','已签署协议编号','','placeholder="填写已签署的协议编号"')}<label class="admission-check"><input type="checkbox" required name="confirm">确认本企业已完成协议签署</label><button class="admission-button admission-primary">确认签署</button></form>`;
        if(v.admitted&&v.agreement)block+=`<p class="admission-note">准入条件已满足。获批的邀请可在<a href="${esc(nx.link('invites'))}">我的研发任务</a>查看。</p>`;
      }else{
        if(a){
          block+=`<section><div class="admission-top"><h3>${esc(a.kind)}申请</h3><small>${esc(a.id)}</small></div><dl>${row('推荐人',a.recommender)}${row('申请人',person(a.author))}${row('联系邮箱',v.email)}${row('资质凭证',v.license)}${v.attachment?row('资质附件',v.attachment):''}</dl><p>${esc(a.purpose)}</p><h3>三方签批</h3>${signers.map(u=>{const vote=a.votes[u];return `<div class="admission-vote"><div><strong>${roles[u]} · ${esc(person(u))}</strong>${vote?`<p>${esc(vote.note)}</p><small>${esc(vote.time)}</small>`:''}</div>${tag(vote?.result||(a.status==='待签批'?'待签批':'未签批'),vote?'':'neutral')}</div>`}).join('')}</section>`;
          if(pending(a,me))block+=`<form data-admission-form="vote"><label>${roles[me]} 部门意见<textarea name="note" maxlength="500" placeholder="退回时请填写原因"></textarea></label><div class="admission-actions"><button name="vote" value="return" class="admission-button">退回修改</button><button name="vote" value="approve" class="admission-button admission-primary">同意签批</button></div></form>`;
          if(a.status==='待提交资质')block+='<p class="admission-note">等待供应商在「企业准入」中注册并提交资质。</p>';
        }
        if(!a&&!v.admitted&&canApply(me))block+=btn(isNew(v)?'发起新供应商申请':'发起补充供应商申请','apply','primary');
        if(a?.status==='已退回'&&a.author===me)block+=btn('修改并重新申请','apply','primary');
        if(!v.agreement)block+='<p class="admission-note">供应商须在「企业准入」中确认协议签署。</p>';
        const waiting=db.records.filter(b=>b.brand===nx.brand&&b.review?.blocked?.includes(id)&&(me==='calvin'||b.author===me));
        if(waiting.length)block+=`<section><h3>等待补发 · ${waiting.length} 项</h3>${waiting.map(b=>`<p>${esc(b.title)} · ${esc(b.id)}</p>`).join('')}</section>`;
      }
      return `${title}<dl>${info.join('')}</dl>${block}${history?`<section><h3>办理记录</h3><ol>${history}</ol></section>`:''}`;
    }
    function proposal(id){
      const v=db.vendors[id],a=current(db,id),fresh=!v||isNew(v);
      return `<form data-admission-form="apply"><h2>${fresh?'新供应商开发审批表':'新品开发补充供应商申请'}</h2>${field('name','供应商名称',v?.name,v?'readonly':'')}${field('focus','品类与原料',v?.focus)}${fresh?field('email','注册邀请邮箱',v?.email,'type="email"'):''}${field('recommender','推荐人',a?.recommender||person(me))}<label>开发目的<textarea required name="purpose" maxlength="500" placeholder="说明适用品类、开发需求及推荐理由">${esc(a?.purpose)}</textarea></label><p class="admission-note">${fresh?'供应商注册并提交资质后，':'清单外供应商需补充申请，'}由 FIT FL、QA FL、PCM FL 分别签批。准入及协议条件满足后，系统自动补发已获批的邀请。</p><button class="admission-button admission-primary">提交申请</button></form>`;
    }
    const list=()=>entries.filter(([id,v])=>{
      const a=current(db,id),state=status(v,a);
      return (filter==='all'||filter==='new'&&isNew(v)||filter==='outside'&&!listed(v)||filter==='todo'&&(pending(a,me)||a?.author===me&&state==='已退回')||filter==='hold'&&state!=='已准入')&&[id,v.name,v.focus,v.category,profile[id]?.[0]].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    });
    function rows(){
      const data=list();
      root.querySelector('.admission-count').textContent=`${data.length} 家`;
      root.querySelector('tbody').innerHTML=data.map(([id,v])=>{
        const a=current(db,id),state=status(v,a);
        const action=pending(a,me)?'签批':!a&&!v.admitted&&canApply(me)?'申请':'查看';
        return `<tr><td>${actionLink(id,v.name)}<small>${esc(id)} · ${esc(v.type)}</small></td><td>${esc(v.focus)}</td><td>${listed(v)?'清单内':'清单外'}</td><td>${a?`${Object.values(a.votes).filter(x=>x.result==='已同意').length} / 3`:'—'}</td><td>${v.agreement?'已签署':'待签协议'}</td><td>${tag(state)}</td><td>${actionLink(id,action)}</td></tr>`;
      }).join('')||'<tr><td colspan="7" class="admission-empty">没有符合条件的供应商</td></tr>';
    }
    root.innerHTML=`<div class="admission-page">${header()}${external?'':`<section class="admission-directory"><div class="admission-filters"><h2>供应商名录 <small class="admission-count"></small></h2><input type="search" aria-label="搜索供应商" placeholder="搜索名称、编号、品类或原料" value="${esc(query)}"><select aria-label="筛选供应商">${[['all','全部供应商'],['todo','待我办理'],['new','新供应商'],['outside','清单外'],['hold','准入或协议未完成']].map(([k,l])=>`<option value="${k}" ${k===filter?'selected':''}>${l}</option>`).join('')}</select></div><div class="admission-table"><table><thead><tr>${['供应商 / CPS 编号','品类与原料','开发清单','三方签批','适用协议','准入进度','操作'].map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody></tbody></table></div></section>`}<div class="admission-content"></div></div>`;
    const content=root.querySelector('.admission-content');
    if(!external){rows();root.querySelector('input[type=search]').oninput=e=>{query=e.target.value;rows()};root.querySelector('select').onchange=e=>{filter=e.target.value;rows()};}
    function show(id,apply=false){
      const v=db.vendors[id],a=current(db,id);
      if(external&&id!==nx.vendor||!apply&&!Object.hasOwn(db.vendors,id)||apply&&!canApply(me))return;
      focusId=id;
      const html=(apply?proposal(id):applications(id,v,a))+'<p role="alert" hidden></p>';
      if(external)content.innerHTML=html;
      else{
        const old=content.querySelector('dialog');if(old)old.close();
        content.innerHTML=`<dialog class="admission-dialog" aria-label="供应商准入"><header><strong>供应商管理</strong><button type="button" data-adm="close" aria-label="关闭">${nx.icon('close')}</button></header><div class="admission-body">${html}</div></dialog>`;
        const d=content.querySelector('dialog');d.oncancel=()=>{focusId=''};d.showModal();
      }
      content.querySelectorAll('form').forEach(form=>form.onsubmit=e=>{
        e.preventDefault();const data=new FormData(form),mode=form.dataset.admissionForm;
        const get=k=>String(data.get(k)||'').trim();
        const err=content.querySelector('[role=alert]');let message='',target=id,released=0;
        const fail=text=>{message=text;return false};
        const saved=nx.update(live=>{
          const stamp=now(),app=current(live,id);let vendor=live.vendors[id];
          if(nx.brand!=='kcoffee'||external&&id!==nx.vendor||app?.id!==a?.id)return fail('记录已变更，请刷新后重试。');
          const log=(action,note,shared=false)=>{vendor.admissionLog||=[];vendor.admissionLog.push({action,note,shared,time:stamp,who:external?vendor.name:person(me)})};
          if(mode==='apply'){
            if(!canApply(me)||vendor?.admitted||app&&(app.status!=='已退回'||app.author!==me))return fail('此申请已处理。');
            if(!get('name')||!get('focus')||!get('recommender')||!get('purpose'))return fail('请填写完整的供应商资料和开发目的。');
            if(!vendor){
              if(Object.values(live.vendors).some(x=>x.name.trim().toLowerCase()===get('name').toLowerCase()))return fail('该供应商已存在，请从名录查看或发起申请。');
              target='VN-'+Date.now().toString(36).toUpperCase();
              vendor=live.vendors[target]={name:get('name'),type:'新供应商',admitted:false,agreement:false,listed:false};
            }
            if(isNew(vendor)&&!get('email'))return fail('请填写注册邀请邮箱。');
            vendor.focus=get('focus');if(get('email'))vendor.email=get('email');
            const status=isNew(vendor)?'待提交资质':'待签批';
            live.admissions.unshift({id:'AP-'+Date.now().toString(36).toUpperCase(),brand:nx.brand,vendor:target,author:me,kind:kind(vendor),recommender:get('recommender'),purpose:get('purpose'),time:stamp,status,votes:{}});
            log(app?'重新提交申请':'提交'+kind(vendor)+'申请',get('purpose'));
          }else if(mode==='qualify'){
            if(!external||app?.status!=='待提交资质'||!get('license'))return fail('请核对资质信息及当前状态。');
            vendor.registered=true;vendor.license=get('license');vendor.attachment=data.get('attachment')?.name||'';
            app.qualified=true;app.status='待签批';log('注册并提交资质',vendor.license,true);
          }else if(mode==='sign'){
            if(!external||vendor.agreement||!get('agreementNo')||!data.has('confirm')||isNew(vendor)&&!vendor.admitted&&!vendor.registered)return fail('请核对协议编号和签署状态。');
            vendor.agreement=true;vendor.agreementNo=get('agreementNo');log('确认协议签署',vendor.agreementNo,true);
          }else if(mode==='vote'){
            if(!pending(app,me))return fail('当前身份无待签批事项。');
            const pass=e.submitter?.value==='approve';if(!pass&&!get('note'))return fail('请填写退回原因。');
            const result=pass?'已同意':'已退回';app.votes[me]={result,note:get('note'),time:stamp};log(`${roles[me]} ${result}`,get('note'));
            if(!pass)app.status='已退回';
            else if(signers.every(u=>app.votes[u]?.result==='已同意')&&(!isNew(vendor)||vendor.registered&&app.qualified)){
              app.status='已通过';vendor.admitted=true;vendor.listed=true;log('三方签批通过','已纳入新品开发供应商清单',true);
            }
          }else return false;
          released=release(live,target,vendor,stamp);if(released)log('系统自动补发',`已补发 ${released} 项提案邀请`,true);
          return true;
        });
        if(!saved){err.hidden=false;err.textContent=message||'未能保存，请刷新后重试。';err.scrollIntoView({block:'nearest'});return;}
        focusId=target;nx.refresh();nx.toast(released?`已保存，自动补发 ${released} 项邀请`:'已保存');
      });
    }
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.admissionId)show(b.dataset.admissionId);
      if(b.dataset.adm==='new')show('',true);
      if(b.dataset.adm==='close'){focusId='';content.querySelector('dialog').close()}
      if(b.dataset.adm==='apply')show(focusId,true);
    };
    if(focusId)show(focusId);
  }
  window.AdmissionUI={render,tasks};
})();
