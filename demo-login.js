(() => {
  'use strict';
  const key = 'nextaste-demo-login-v1';
  const returnKey = 'nextaste-demo-return-v1';
  const active = () => {
    try { return sessionStorage.getItem(key) === '1'; } catch { return false; }
  };
  const signIn = (name, password) => {
    // Public demo only. The credentials and all site assets are public.
    if (name.trim() !== 'demo' || password !== 'NexTaste2026!') return false;
    sessionStorage.setItem(key, '1');
    return true;
  };
  const takeReturnTo = match => {
    try {
      const url = sessionStorage.getItem(returnKey);
      if (!url) return null;
      if (match && !match(url)) return null;
      sessionStorage.removeItem(returnKey);
      return url;
    } catch { return null; }
  };
  const signOut = () => {
    sessionStorage.removeItem(key);
    sessionStorage.removeItem(returnKey);
  };
  window.NXDemoLogin = {active, signIn, signOut, takeReturnTo};
  if (!document.currentScript.hasAttribute('data-require-login')) return;
  const check = () => {
    if (active()) return;
    document.documentElement.hidden = true;
    try { sessionStorage.setItem(returnKey, location.href); } catch {}
    const incoming = new URLSearchParams(location.search);
    const target = new URL('index.html', location.href);
    if (incoming.get('user') === 'supplier' && incoming.has('invite')) {
      target.searchParams.set('invite', incoming.get('invite'));
    }
    location.replace(target.href);
  };
  check();
  window.addEventListener('pageshow', check);
  document.addEventListener('click', event => {
    if (event.target.closest('[data-demo-logout]')) signOut();
  });
})();
