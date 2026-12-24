(() => {
  'use strict';
  const $ = s => document.querySelector(s), params = new URLSearchParams(location.search);
  const {brands, people} = NXData;
  const brand = $('#brand-select'), user = $('#user-select'), vendor = $('#vendor');
  for (const [id, name] of Object.entries(brands)) brand.add(new Option(name,id));
  if (Object.hasOwn(brands,params.get('brand'))) brand.value=params.get('brand');
  function users(){
    const ids=brand.value==='kcoffee'?Object.keys(people):['lin','shen'];
    user.replaceChildren(...ids.map(id=>new Option(`${people[id].name} · ${people[id].role}${id==='calvin'?' (FIT FL)':''}`,id)));
    if(ids.includes(params.get('user')))user.value=params.get('user');
  }
  brand.onchange=users;users();
  $('#staff-form').onsubmit=e=>{e.preventDefault();const back=NXDemoLogin.takeReturnTo(u=>!u.includes('user=supplier'));if(back){location.href=back;return}location.href='workbench.html?'+new URLSearchParams({brand:brand.value,user:user.value})};
  const invites=NXData.vendors;
  const code=(params.get('invite')||'').toUpperCase();
  let chosen=code||'CY-B';
  const back='<button class="link" type="button" id="back">返回供应商登录</button>';
  function start(){
    if(!Object.hasOwn(invites,chosen)){
      vendor.innerHTML='<h2>邀请无效</h2><p>请向发出邀请的研发人员索取有效链接。</p><a href="index.html?mode=supplier">返回供应商登录</a>';return;
    }
    vendor.innerHTML=`<label>供应商账号<select id="supplier-select" ${code?'disabled':''}></select></label>
    <button class="primary" id="supplier-submit">登录供应商工作区 <span>→</span></button>
    <button class="link" id="register">首次注册与改密</button>`;
    const menu=$('#supplier-select');
    for(const id of code?[code]:Object.keys(invites))menu.add(new Option(invites[id].name,id));
    menu.value=chosen;menu.onchange=()=>{chosen=menu.value};
    $('#register').onclick=register;$('#supplier-submit').onclick=summary;
  }
  function register(){
    vendor.innerHTML=`<h2>绑定企业邀请</h2><form id="register-form"><label>企业名称<input readonly value="${invites[chosen].name.replaceAll('&','&amp;').replaceAll('"','&quot;')}"></label><label>受邀邮箱<input type="email" readonly value="${chosen.toLowerCase()}@example.com"></label><button class="primary">确认注册，设置密码</button>${back}</form>`;
    $('#back').onclick=start;
    $('#register-form').onsubmit=e=>{e.preventDefault();changePassword()};
  }
  function changePassword(){
    vendor.innerHTML=`<h2>首次登录修改密码</h2><form autocomplete="off" id="change-form"><label>新密码<input type="password" minlength="8" required placeholder="至少 8 位" autocomplete="new-password"></label><label>确认新密码<input type="password" required autocomplete="new-password"></label><p role="alert"></p><button class="link" type="button" id="generate">生成并填入随机密码</button><button class="primary">确认并登录</button>${back}</form>`;
    const [a,b]=vendor.querySelectorAll('input');
    $('#generate').onclick=()=>{a.value=b.value=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('');vendor.querySelector('[role=alert]').textContent=''};
    $('#back').onclick=start;
    $('#change-form').onsubmit=e=>{e.preventDefault();if(a.value!==b.value){vendor.querySelector('[role=alert]').textContent='两次输入的密码不一致。';return}a.value=b.value='';summary()};
  }
  function summary(){
    const tasks=NXData.load().records.filter(b=>b.brand==='kcoffee' && b.review?.sent.includes(chosen));
    const back=NXDemoLogin.takeReturnTo(u=>u.includes('user=supplier'));
    $('nav').hidden=true;
    vendor.innerHTML=`<h2 id="company-title"></h2><a class="primary" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="${(back||`workbench.html?user=supplier&page=invites&invite=${encodeURIComponent(chosen)}`).replaceAll('"','&quot;')}">进入我的研发任务 →</a><div class="invitations"></div><button id="exit">退出登录</button>`;
    $('#company-title').textContent=invites[chosen].name;
    const list=vendor.querySelector('.invitations');
    if(!tasks.length)list.textContent='暂无已下发的提案邀请';
    for(const b of tasks){
      const item=document.createElement('article');
      const line=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;item.append(el)};
      line('small','肯悦咖啡 · '+b.id);
      line('strong',b.title);
      line('div',b.requirements);
      line('div','研发负责人　'+people[b.author].name);
      line('div','提案截止日　'+b.deadline);
      list.append(item);
    }
    $('#exit').onclick=logout;
  }
  function switchTab(id){
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.authTab===id)));
    $('#staff-form').hidden=id!=='staff';vendor.hidden=id==='staff';vendor.replaceChildren();if(!vendor.hidden)start();
  }
  document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>switchTab(b.dataset.authTab));
  function showStep(focus = false) {
    const active = NXDemoLogin.active();
    $('#demo-auth').hidden = active;
    $('#role-picker').hidden = !active;
    if (active) {
      $('nav').hidden = false;
      switchTab(params.has('invite') || params.get('mode') === 'supplier' ? 'supplier' : 'staff');
      if (focus) $('#role-title').focus();
    }
  }
  function logout() {
    NXDemoLogin.signOut();
    location.replace('index.html');
  }
  $('#demo-auth').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget, error = $('#auth-error');
    try {
      if (!NXDemoLogin.signIn(form.elements.account.value, form.elements.password.value)) {
        error.textContent = '账号或密码不正确，请重试。';
        error.hidden = false;
        form.elements.password.select();
        return;
      }
    } catch {
      error.textContent = '浏览器无法保存本次会话，请允许站点存储后重试。';
      error.hidden = false;
      return;
    }
    form.reset();
    error.hidden = true;
    showStep(true);
  };
  $('#sign-out').onclick = logout;
  window.addEventListener('pageshow', event => { if (event.persisted) showStep(); });
  showStep();
})();
