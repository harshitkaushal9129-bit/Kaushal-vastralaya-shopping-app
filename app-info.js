(() => {
  'use strict';
  const INFO = { developer: 'Kaushalji', youtube: 'https://youtube.com/@devil_king.01r?si=3QkN826bob8v7rWs', instagram: '', whatsapp: '919129191898', phone: '+919129191898' };
  const $ = id => document.getElementById(id), db = firebase.database(), q = 'kv_alert';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const readAlerts = () => { try { const v = JSON.parse(localStorage.getItem(q) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  const writeAlerts = v => { try { localStorage.setItem(q, JSON.stringify(v)); } catch (_) {} };
  const links = [
    ['YouTube', INFO.youtube, '▶'],
    ['Instagram', INFO.instagram, '◎'],
    ['WhatsApp', INFO.whatsapp ? 'https://wa.me/' + INFO.whatsapp.replace(/\D/g, '') : '', '◉'],
    ['Call', INFO.phone ? 'tel:' + INFO.phone.replace(/[^+\d]/g, '') : '', '☎']
  ].filter(([, u]) => u);
  const linkHtml = (cls, empty) => links.length ? links.map(([n, u, i]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span>${i}</span>${cls ? `<b>${esc(n)}</b>` : esc(n)}</a>`).join('') : `<p class="${cls}">${empty}</p>`;
  document.body.insertAdjacentHTML('beforeend', `<div class="ai-float" aria-label="App shortcuts"><button type="button" id="aiOpen">⚡ App info</button><button type="button" id="devOpen">👨‍💻 Developer</button><button type="button" id="aiBell">🔔 Alerts</button></div><div id="aiModal" class="ai-modal" hidden role="dialog" aria-modal="true" aria-label="System and app information"><div class="ai-box"><div class="ai-head"><b>⚡ SYSTEM & APP INFO</b><button type="button" id="aiClose" aria-label="Close">✕</button></div><div class="ai-stats"><div>🔋 Battery<b id="aiBat">Unavailable</b></div><div>🕒 Clock<b id="aiClock">—</b></div><div>📅 Date<b id="aiDate">—</b></div></div><div class="ai-about"><div><h2>Kaushal Vastralaya</h2><p>A trusted clothing store offering thoughtfully selected styles for men, women and children.</p><small>Fashion with Trust • Style for Every You</small></div><img src="logo.svg" alt="Kaushal Vastralaya logo"></div><div class="ai-app-note"><b>Shopping made simple</b><span>Explore products, save favourites, compare styles, manage your bag and track your orders.</span></div><div class="ai-links">${linkHtml('ai-no-links', 'Developer social/contact links will appear here when configured.')}</div><button class="ai-profile-shortcut" type="button" id="aiToDeveloper">👨‍💻 View Developer Profile</button></div></div><div id="developerModal" class="dev-modal" hidden role="dialog" aria-modal="true" aria-label="Developer profile"><article class="dev-card"><header class="dev-header"><b>💻 DEVELOPER PROFILE</b><button type="button" id="devClose" aria-label="Close developer profile">✕</button></header><section class="dev-identity"><img src="developer.jpg" alt="Kaushalji, developer" onerror="this.onerror=null;this.src='logo.svg'"><div><h2>Kaushalji</h2><h3>Full Stack Web Developer &amp; Tech Educator</h3><p>Senior Trainer @ SNT Computer Institute</p></div></section><p class="dev-about">Passionate web developer and computer instructor dedicated to training students in IT, modern web technologies, and practical accounting systems.</p><h3 class="dev-section">🎓 ACADEMIC &amp; TECHNICAL CREDENTIALS</h3><div class="dev-grid"><div class="dev-item"><small>High School (10th)</small><strong>86% Marks</strong></div><div class="dev-item"><small>Intermediate (12th)</small><strong>76% Marks</strong></div><div class="dev-item"><small>ITI Certification</small><strong>COPA Trade</strong></div><div class="dev-item"><small>NIELIT Qualification</small><strong>O-Level (IT)</strong></div></div><div class="dev-special"><span>Specialization:</span><b>Tally Prime with Adv. Excel</b></div><h3 class="dev-section">⚡ TECHNICAL EXPERTISE</h3><div class="dev-skills"><span>HTML5 / CSS3</span><span>JavaScript</span><span>Angular JavaScript</span><span>Python</span><span>IoT</span><span>Photo Editing</span><span>AI</span><span>Tally ERP 9</span><span>Tally Prime</span><span>MS Office</span></div><h3 class="dev-section">🌐 CONNECT WITH DEVELOPER</h3><div class="dev-socials">${linkHtml('dev-no-links', 'Social media and contact links have not been added yet.')}</div><footer class="dev-footer"><span>Designed &amp; Developed by</span><b>KAUSHALJI</b><small>CREATIVITY • TECHNOLOGY • INNOVATION</small></footer></article></div><section id="aiSoon" class="ai-soon" hidden><h3>🔔 Stock availability alerts</h3><p>Out-of-stock products can be followed here. We will notify you when stock returns.</p><div id="aiSoonList"></div></section>`);
  let timer = null, productData = {}, detach = [];
  const tick = () => { const d = new Date(); $('aiClock').textContent = d.toLocaleTimeString('en-GB'); $('aiDate').textContent = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const close = id => { $(id).hidden = true; };
  const openDev = () => { close('aiModal'); $('developerModal').hidden = false; };
  $('aiOpen').addEventListener('click', () => {
    $('aiModal').hidden = false; tick(); clearInterval(timer); timer = setInterval(tick, 1000);
    navigator.getBattery?.().then(b => { const up = () => $('aiBat').textContent = Math.round(b.level * 100) + '%' + (b.charging ? ' · Charging' : ''); up(); b.addEventListener('levelchange', up); b.addEventListener('chargingchange', up); }).catch(() => $('aiBat').textContent = 'Unavailable');
  });
  $('aiClose').addEventListener('click', () => { close('aiModal'); clearInterval(timer); });
  $('devOpen').addEventListener('click', openDev);
  $('aiToDeveloper').addEventListener('click', openDev);
  $('devClose').addEventListener('click', () => close('developerModal'));
  $('aiModal').addEventListener('click', e => { if (e.target.id === 'aiModal') { close('aiModal'); clearInterval(timer); } });
  $('developerModal').addEventListener('click', e => { if (e.target.id === 'developerModal') close('developerModal'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { close('aiModal'); close('developerModal'); clearInterval(timer); } });
  async function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try { const r = await navigator.serviceWorker?.getRegistration(); r ? await r.showNotification(title, { body, icon: 'logo.svg', badge: 'logo.svg' }) : new Notification(title, { body, icon: 'logo.svg' }); return true; }
    catch (_) { return false; }
  }
  const hasNotif = 'Notification' in window;
  const updateBell = () => { $('aiBell').textContent = !hasNotif ? '🔔 Alerts unavailable' : Notification.permission === 'granted' ? '🔔 Alerts on' : '🔔 Enable alerts'; $('aiBell').disabled = !hasNotif; };
  $('aiBell').addEventListener('click', async () => {
    if (!hasNotif) return;
    try { if (await Notification.requestPermission() === 'granted') await notify('Kaushal Vastralaya', 'Notifications are enabled on this device.'); } catch (_) {}
    updateBell();
  });
  updateBell();
  function renderOutOfStock() {
    const items = Object.entries(productData).map(([k, p]) => ({ ...p, id: p.id || k })).filter(p => p.active !== false && !(Number(p.stock) > 0));
    const wanted = readAlerts();
    $('aiSoon').hidden = !items.length;
    $('aiSoonList').innerHTML = items.map(p => `<div class="ai-soon-row"><span>${esc(p.name || 'Unnamed product')}</span><button type="button" data-alert="${esc(p.id)}">${wanted.includes(String(p.id)) ? '✓ Alert added' : '🔔 Notify me'}</button></div>`).join('');
  }
  $('aiSoonList').addEventListener('click', async e => {
    const btn = e.target.closest('button[data-alert]'); if (!btn) return;
    const id = String(btn.dataset.alert), w = readAlerts();
    writeAlerts(w.includes(id) ? w.filter(v => v !== id) : [...w, id]);
    renderOutOfStock();
    if (hasNotif && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (_) {} updateBell(); }
  });
  firebase.auth().onAuthStateChanged(user => {
    detach.forEach(fn => fn()); detach = [];
    if (!user) return;
    const watch = (path, cb) => { const ref = db.ref(path), fn = ref.on('value', cb, err => console.warn('App info listener:', err)); detach.push(() => ref.off('value', fn)); };
    watch('storefront/products', async snap => {
      productData = snap.val() || {}; renderOutOfStock();
      for (const id of readAlerts()) {
        const p = productData[id];
        if (p && Number(p.stock) > 0 && p.active !== false) {
          writeAlerts(readAlerts().filter(v => v !== id));
          if (!await notify('Stock is back!', (p.name || 'Your product') + ' is now available.')) console.info('Stock is back:', p.name || id);
        }
      }
      renderOutOfStock();
    });
    let prev = null;
    watch('storeOrders/' + user.uid, snap => {
      const orders = snap.val() || {}, curr = {};
      Object.entries(orders).forEach(([k, o]) => { const st = o.status || 'New'; curr[k] = st; if (prev?.[k] && prev[k] !== st) notify('Order update', (o.id || k) + ': ' + st); });
      prev = curr;
    });
  });
})();
