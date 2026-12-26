(()=>{
'use strict';
const OWNER_EMAIL = 'harshitkaushal9129@gmail.com';
const $ = id => document.getElementById(id);
const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.KV_FIREBASE_CONFIG);
const db = app.database(), auth = firebase.auth();

let user = null, products = [], cart = [], meta = {}, myOrders = {}, favorites = new Set(), view = 'all';
let catalogueUnsub = null, metaUnsub = null, ordersUnsub = null;
let deferredPrompt = null, savedCart = null;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const off = p => Number(p.mrp) > Number(p.price) ? Math.round((1 - p.price / p.mrp) * 100) : 0;
function fillDelivery() { const d = read('kv_delivery_' + user?.uid, {}); for (const k of ['name', 'phone', 'address', 'state']) if (d[k]) $(k).value = d[k]; }
let recentlyViewed = [], compareIds = [], appliedCoupon = null;
try { recentlyViewed = JSON.parse(localStorage.getItem('kv_recent') || '[]'); } catch {}
try { compareIds = JSON.parse(localStorage.getItem('kv_compare') || '[]'); } catch {}

const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const available = p => Math.max(0, Number(p.stock || 0));
const SIZES = ['S','M','L','XL','XXL'];
const sized = p => SIZES.some(s => p.sizes?.[s] != null);
const left = (p, size) => sized(p) ? Math.max(0, Number(p.sizes?.[size] || 0)) : available(p);
const key = x => x.id + '|' + (x.size || '');
const picked = {};
const sizeRow = p => sized(p) ? `<div class="sizes">${SIZES.filter(s => p.sizes[s] != null).map(s => `<button type="button" class="size ${picked[p.id] === s ? 'on' : ''}" data-pick="${esc(p.id)}" data-size="${s}" ${left(p, s) ? '' : 'disabled'}>${s}</button>`).join('')}</div>` : '';

function toast(t) {
  $('toast').textContent = t;
  $('toast').style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').style.display = 'none'; }, 3000);
}

function loadFav() {
  try {
    favorites = new Set(JSON.parse(localStorage.getItem('kv_shop_favs_' + (user?.uid || 'guest')) || '[]'));
  } catch {
    favorites = new Set();
  }
}

function saveFav() {
  localStorage.setItem('kv_shop_favs_' + (user?.uid || 'guest'), JSON.stringify([...favorites]));
  render();
}

function setDrawerOpen(open) {
  if (!user) return;
  $('profileDrawer').hidden = !open;
  $('drawerBackdrop').hidden = !open;
  requestAnimationFrame(() => {
    $('profileDrawer').classList.toggle('open', open);
    $('drawerBackdrop').classList.toggle('open', open);
  });
}

// Profile drawer ka "My orders" card
function drawOrderCard() {
  const steps = ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
  const hindi = ['Order mil gaya', 'Order pakka ho gaya', 'Parcel pack ho gaya', 'Parcel raaste mein hai', 'Parcel pahunch gaya'];
  const list = Object.values(myOrders || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const o = list.find(x => !['Delivered', 'Cancelled'].includes(x.status)) || list[0];
  const card = $('drawerOrderCard');
  if (!card) return;
  if (!o) {
    card.innerHTML = '<span class="parcel-top"><b>My orders</b></span><strong>Pehla parcel abhi baaki hai 🎁</strong><small>Order karte hi yahan uska safar dikhega.</small>';
    return;
  }
  const at = Math.max(0, steps.indexOf(o.status || 'New'));
  const cancelled = o.status === 'Cancelled';
  card.innerHTML = `<span class="parcel-top"><b>My orders (${list.length})</b><span>Sab dekhein ›</span></span>
    <strong>${cancelled ? 'Order cancel ho gaya' : hindi[at]}</strong>
    <small>${esc(o.id)} · ${money(o.total)}</small>
    ${cancelled ? '' : `<span class="stitch" style="--p:${at / 4}" aria-hidden="true"><i></i><em>${at === 4 ? '🎉' : '📦'}</em></span>
    <span class="stitch-ends"><small>Dukaan</small><small>Aapka ghar</small></span>`}`;
}

function syncProfileUI() {
  drawOrderCard();
  const isOwner = Boolean(user?.email && user.email.toLowerCase() === OWNER_EMAIL);
  const name = user?.displayName || 'Customer';
  const initial = name.trim().charAt(0).toUpperCase() || 'K';
  const fallbackAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="#2c1b21"/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#f4b34d" font-family="sans-serif" font-size="40" font-weight="700">${initial}</text></svg>`
  )}`;
  const photo = user?.photoURL || fallbackAvatar;

  $('headerName').textContent = name.split(' ')[0];
  $('headerAvatar').src = photo;
  $('drawerName').textContent = name;
  $('drawerEmail').textContent = user?.email || 'No email';
  $('drawerUid').textContent = user?.uid || '—';
  $('drawerAvatar').src = photo;
  $('drawerRole').textContent = isOwner ? 'Store Owner · Admin' : 'Verified Member';
  $('drawerRole').classList.toggle('owner', isOwner);
  $('drawerAdminLink').hidden = !isOwner;

  $('drawerFavs').textContent = favorites.size;
  $('drawerOrders').textContent = Object.keys(myOrders || {}).length;
  $('drawerBag').textContent = cart.reduce((n, x) => n + x.qty, 0);

  if (user && !$('name').value) $('name').value = name;
}

function render() {
  const q = ($('search').value || '').toLowerCase();
  let list = products.filter(p =>
    p.active !== false &&
    available(p) > 0 &&
    (`${p.name} ${p.category} ${p.description} ${p.sku}`).toLowerCase().includes(q)
  );

  if (view === 'favorites') list = list.filter(p => favorites.has(p.id));
  if (view === 'recent') list = list.filter(p => recentlyViewed.includes(p.id)).sort((a,b)=>recentlyViewed.indexOf(a.id)-recentlyViewed.indexOf(b.id));
  if (view === 'compare') list = list.filter(p => compareIds.includes(p.id));
  const category = $('categoryFilter')?.value || 'all';
  const cap = $('priceFilter')?.value || 'all';
  if (category !== 'all') list = list.filter(p => (p.category || 'Clothing') === category);
  if (cap !== 'all') list = list.filter(p => Number(p.price || 0) <= Number(cap));
  const sort = $('sort').value;
  if (sort === 'low') list.sort((a, b) => a.price - b.price);
  if (sort === 'high') list.sort((a, b) => b.price - a.price);
  if (sort === 'off') list.sort((a, b) => off(b) - off(a));
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));

  $('resultCount').textContent = `${list.length} ${list.length === 1 ? 'piece' : 'pieces'} available to explore`;
  $('favCount').textContent = favorites.size;
  $('compareCount').textContent = compareIds.length;
  const cats = [...new Set(products.map(p=>p.category || 'Clothing'))].sort();
  const catSelect = $('categoryFilter');
  if (catSelect) { const current=catSelect.value || 'all'; catSelect.innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join(''); catSelect.value=cats.includes(current)?current:'all'; }
  const compared=compareIds.map(id=>products.find(p=>p.id===id)).filter(Boolean);
  $('comparePanel').hidden = !compared.length;
  $('compareItems').innerHTML = compared.map(p=>`<article><b>${esc(p.name)}</b><p>${esc(p.category||'Clothing')}</p><strong>${money(p.price)}</strong><p>MRP: ${money(p.mrp)}</p><p>Stock: ${available(p)}</p><button class="ghost" data-uncompare="${esc(p.id)}">Remove</button></article>`).join('');
  const recent=recentlyViewed.map(id=>products.find(p=>p.id===id)).filter(Boolean).slice(0,5);
  $('recentItems').innerHTML=recent.map(p=>`<article><img src="${esc(p.image||'')}" alt=""><b>${esc(p.name)}</b><span>${money(p.price)}</span><button class="ghost" data-add="${esc(p.id)}">Add to bag</button></article>`).join('') || '<p class="muted">Products you open will appear here.</p>';

  $('products').innerHTML = list.map(p => `
    <article class="product">
      <div class="image-wrap">
        <img data-view="${esc(p.id)}" tabindex="0" loading="lazy" src="${esc(p.image || 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=600')}" alt="${esc(p.name)}">
        <button class="heart ${favorites.has(p.id) ? 'saved' : ''}" data-fav="${esc(p.id)}" aria-label="Toggle favorite">${favorites.has(p.id) ? '♥' : '♡'}</button>
        ${off(p) ? `<span class="off-badge">${off(p)}% OFF</span>` : ''}
      </div>
      <small class="category">${esc(p.category || 'Clothing')} · ${esc(p.sku || '')}</small>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.description || 'A selected piece from our collection.')}</p>
      <div class="price-row">
        <span class="price">${money(p.price)}</span>
        ${Number(p.mrp) > Number(p.price) ? `<s class="mrp">${money(p.mrp)}</s>` : ''}
        <small class="stock-label">${available(p)} left</small>
      </div>
      ${sizeRow(p)}
      <div class="product-actions"><button class="add" data-add="${esc(p.id)}" type="button">Add to bag</button>
      <button class="compare-btn ${compareIds.includes(p.id)?'selected':''}" data-compare="${esc(p.id)}" type="button">${compareIds.includes(p.id)?'✓ Comparing':'⇄ Compare'}</button></div>
    </article>
  `).join('') || `<div class="empty">${view === 'favorites' ? 'No favorites saved yet. Tap the heart on a piece you love.' : 'No matching pieces available right now.'}</div>`;

  $('cartCount').textContent = cart.reduce((n, x) => n + x.qty, 0);
  $('cartItems').innerHTML = cart.map(x => `
    <div class="cart-line">
      <span><b>${esc(x.name)}${x.size ? ' · ' + esc(x.size) : ''}</b><br><small class="muted">${money(x.price)} each</small></span>
      <span><button data-remove="${esc(key(x))}" type="button">−</button> ${x.qty} <button data-plus="${esc(key(x))}" type="button">+</button></span>
    </div>
  `).join('') || '<p class="muted">Your bag is waiting for something special.</p>';

  const subtotal = cart.reduce((n, x) => n + x.qty * x.price, 0);
  if (appliedCoupon) {
    const c = meta.coupons?.[appliedCoupon.code];
    if (!c || c.active === false || !cart.length || subtotal < Number(c.minOrder || 0)) { appliedCoupon = null; $('couponMessage').textContent = 'Coupon removed. Please apply it again.'; }
    else appliedCoupon.discount = Math.min(subtotal, c.type === 'percent' ? subtotal * Math.min(100, Number(c.value || 0)) / 100 : Number(c.value || 0));
  }
  if (user && !savedCart) store('kv_cart_' + user.uid, cart.map(x => ({ id: x.id, qty: x.qty, size: x.size || '' })));
  $('clearBag').hidden = !cart.length;
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const total = Math.max(0, subtotal - discount);
  $('total').textContent = money(total) + (discount ? ` (saved ${money(discount)})` : '');
  const upi = 'upi://pay?pa=mandavikaushal913@okaxis&pn=Kaushal%20Vastralaya&am=' + total.toFixed(2) + '&cu=INR&tn=Online%20Order';
  $('upiQr').src = 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=' + encodeURIComponent(upi);
  $('upiBox').style.display = $('payment').value.startsWith('UPI') ? 'block' : 'none';
  if ($('storeName')) $('storeName').textContent = meta.storeName || 'KAUSHAL VASTRALAYA';

  window.KVOrders?.update(myOrders, products, Boolean(user));

  syncProfileUI();
}

function detachListeners() {
  if (catalogueUnsub) { db.ref('storefront/products').off('value', catalogueUnsub); catalogueUnsub = null; }
  if (metaUnsub) { db.ref('storefront/meta').off('value', metaUnsub); metaUnsub = null; }
  if (ordersUnsub && user) { db.ref('storeOrders/' + user.uid).off('value', ordersUnsub); ordersUnsub = null; }
}

function attachListeners(u) {
  detachListeners();
  catalogueUnsub = db.ref('storefront/products').on('value', s => { products = Object.values(s.val() || {});
    if (savedCart) {
      cart = savedCart.flatMap(i => { const p = products.find(p => p.id === i.id); return p && p.active !== false && left(p, i.size) ? [{ ...p, size: i.size || '', qty: Math.min(i.qty, left(p, i.size)) }] : []; });
      savedCart = null;
    }
    render(); });
  metaUnsub = db.ref('storefront/meta').on('value', s => { meta = s.val() || {}; render(); });
  ordersUnsub = db.ref('storeOrders/' + u.uid).on('value', s => { myOrders = s.val() || {}; render(); });
}

const googleProvider = () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
};

// Popup avoids the cross-domain storage blocking that breaks redirect sign-in.
function startGoogleRedirect() {
  $('authStatus').textContent = 'Opening Google sign-in…';
  auth.signInWithPopup(googleProvider()).catch(e => {
    $('authStatus').textContent = 'Sign-in failed: ' + e.message;
    toast('Google sign-in failed: ' + e.message);
  });
}
$('gateLogin').onclick = startGoogleRedirect;
if ($('gateRedirect')) $('gateRedirect').onclick = startGoogleRedirect;

// Surface any error returned after Google redirects back to this page.
auth.getRedirectResult().catch(e => {
  $('authStatus').textContent = 'Google sign-in failed: ' + e.message;
  toast('Google sign-in failed: ' + e.message);
});
$('logout').onclick = async () => {
  setDrawerOpen(false);
  await auth.signOut();
  toast('Signed out.');
};

auth.onAuthStateChanged(u => {
  detachListeners();
  user = u;
  myOrders = {};
  cart = [];
  appliedCoupon = null;
  savedCart = u ? read('kv_cart_' + u.uid, []) : null;
  $('checkout').reset();
  $('quickView').hidden = true;
  loadFav();
  if (u) fillDelivery();

  if (u) {
    document.body.classList.remove('locked');
    $('authGate').hidden = true;
    $('appShell').setAttribute('aria-hidden', 'false');
    $('authStatus').textContent = '';
    attachListeners(u);
    render();
  } else {
    setDrawerOpen(false);
    document.body.classList.add('locked');
    $('authGate').hidden = false;
    $('appShell').setAttribute('aria-hidden', 'true');
    $('authStatus').textContent = 'Sign in required to unlock Kaushal Vastralaya.';
    products = [];
    render();
  }
});

$('profileOpen').onclick = () => setDrawerOpen(true);
$('profileClose').onclick = () => setDrawerOpen(false);
$('drawerBackdrop').onclick = () => setDrawerOpen(false);
$('drawerBagBtn').onclick = () => { setDrawerOpen(false); $('cart').classList.add('open'); $('cart').scrollIntoView({ behavior: 'smooth' }); };
document.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => setDrawerOpen(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setDrawerOpen(false); });

$('search').oninput = render;
$('sort').onchange = render;
$('categoryFilter').onchange = render;
$('priceFilter').onchange = render;
$('payment').onchange = render;

document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  view = button.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('active', x.dataset.filter === view));
  render();
}));

document.addEventListener('click', e => {
  const fav = e.target.closest('[data-fav]');
  const cmp = e.target.closest('[data-compare]');
  const uncmp = e.target.closest('[data-uncompare]');
  const a = e.target.closest('[data-add]');
  const r = e.target.closest('[data-remove]');
  const pl = e.target.closest('[data-plus]');

  if (cmp || uncmp) {
    const id = (cmp || uncmp).dataset.compare || uncmp.dataset.uncompare;
    if (compareIds.includes(id)) compareIds = compareIds.filter(x=>x!==id);
    else if (compareIds.length >= 3) return toast('Compare up to 3 products at a time.');
    else compareIds.push(id);
    localStorage.setItem('kv_compare', JSON.stringify(compareIds)); render();
  }
  if (fav) {
    const id = fav.dataset.fav;
    favorites.has(id) ? favorites.delete(id) : favorites.add(id);
    saveFav();
  }
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    picked[pick.dataset.pick] = pick.dataset.size;
    render();
    if (!$('quickView').hidden) quickView(pick.dataset.pick);
  }
  if (a) {
    const p = products.find(x => x.id === a.dataset.add);
    if (!p || available(p) < 1) return toast('This product is currently out of stock.');
    const size = sized(p) ? (a.dataset.size || picked[p.id] || '') : '';
    if (sized(p) && !size) return toast('Pehle size chunein.');
    if (left(p, size) < 1) return toast('Yeh size stock mein nahi hai.');
    const x = cart.find(x => key(x) === p.id + '|' + size);
    recentlyViewed = [p.id, ...recentlyViewed.filter(id=>id!==p.id)].slice(0,12);
    localStorage.setItem('kv_recent', JSON.stringify(recentlyViewed));
    if (x) {
      if (x.qty >= left(p, size)) return toast('Only ' + left(p, size) + ' units available.');
      x.qty++;
    } else cart.push({ ...p, size, qty: 1 });
    render();
    toast('Added to your shopping bag.');
    if (a.dataset.buy) { $('quickView').hidden = true; $('cart').classList.add('open'); $('cart').scrollIntoView({ behavior: 'smooth' }); }
  }
  if (r) {
    const x = cart.find(x => key(x) === r.dataset.remove);
    if (!x) return;
    if (x.qty > 1) x.qty--;
    else cart = cart.filter(y => y !== x);
    render();
  }
  if (pl) {
    const x = cart.find(x => key(x) === pl.dataset.plus);
    const p = products.find(p => p.id === x?.id);
    if (!p || x.qty >= left(p, x.size)) return toast('Stock limit reached.');
    x.qty++;
    render();
  }
});

function quickView(id) {
  const p = products.find(p => p.id === id);
  if (!p) return;
  const box = $('qvBody'), same = !$('quickView').hidden && box.dataset.id === id, top = box.scrollTop;
  const img = x => esc(x.image || 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=600');
  const stock = available(p);
  const shots = [...new Set([p.image, ...Object.values(p.images || {})].filter(Boolean))];
  if (!shots.length) shots.push('https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=600');
  const slid = same ? box.querySelector('.pv-slides')?.scrollLeft || 0 : 0;
  const info = [['Category', p.category || 'Clothing'], ['SKU', p.sku], ['Sizes', sized(p) ? SIZES.filter(s => p.sizes[s] != null).join(', ') : ''], ['Stock', stock ? stock + ' available' : 'Out of stock']].filter(r => r[1]);
  const more = products.filter(x => x.id !== p.id && x.category === p.category && x.active !== false && available(x) > 0).slice(0, 6);
  box.dataset.id = id;
  box.innerHTML = `<div class="pv-top"><button class="ghost" data-qv-close type="button">← Back</button><button class="ghost" data-share="${esc(p.id)}" type="button">Share</button></div>
    <div class="pv-gallery"><div class="pv-slides">${shots.map((u, i) => `<img class="pv-img" src="${esc(u)}" alt="${esc(p.name)} ${i + 1}">`).join('')}</div>${shots.length > 1 ? `<span class="pv-count">1/${shots.length}</span>` : ''}</div>
    <section class="pv-card"><h2>${esc(p.name)}</h2>
      <p><span class="pv-price">${money(p.price)}</span> ${off(p) ? `<s>${money(p.mrp)}</s> <b class="pv-off">${off(p)}% off</b>` : ''}</p>
      ${p.rating ? `<p><span class="pv-rating">${Number(p.rating).toFixed(1)} ★</span> ${Number(p.reviewCount || 0)} reviews</p>` : ''}</section>
    ${sized(p) ? `<section class="pv-card"><h3>Size chunein</h3>${sizeRow(p)}</section>` : ''}
    <section class="pv-card"><h3>Product details</h3><table>${info.map(r => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td></tr>`).join('')}</table><p>${esc(p.description || '')}</p></section>
    <section class="pv-card"><h3>Payment</h3><p>Cash on Delivery aur UPI dono available.</p></section>
    ${more.length ? `<section class="pv-card fx-similar"><h3>Milte-julte products</h3><div class="pv-more">${more.map(x => `<button type="button" data-view="${esc(x.id)}"><img loading="lazy" src="${img(x)}" alt=""><span>${esc(x.name)}</span><b>${money(x.price)}</b></button>`).join('')}</div></section>` : ''}
    <div class="pv-bar"><button class="ghost" data-add="${esc(p.id)}" type="button" ${stock ? '' : 'disabled'}>Add to bag</button>
    <button class="cta" data-add="${esc(p.id)}" data-buy="1" type="button" ${stock ? '' : 'disabled'}>${stock ? 'Buy now' : 'Out of stock'}</button></div>`;
  const slides = box.querySelector('.pv-slides'), count = box.querySelector('.pv-count');
  slides.onclick = e => e.target.classList.toggle('zoom');
  slides.onscroll = () => { if (count) count.textContent = Math.round(slides.scrollLeft / slides.clientWidth) + 1 + '/' + shots.length; };
  if (!same && !history.state?.pv) history.pushState({ pv: 1 }, '');
  $('quickView').hidden = false;
  box.scrollTop = same ? top : 0;
  slides.scrollLeft = slid;
}
// Product card par kahin bhi click (button chhodkar) se page khule
$('products').addEventListener('click', e => {
  if (e.target.closest('button, a, input, select, [data-view]')) return;
  const id = e.target.closest('.product')?.querySelector('[data-view]')?.dataset.view;
  if (id) quickView(id);
});
// Phone ka back button product page band kare
window.addEventListener('popstate', () => { $('quickView').hidden = true; });
new MutationObserver(() => {
  const open = !$('quickView').hidden;
  document.body.style.overflow = open ? 'hidden' : '';
  if (!open && history.state?.pv) history.back();
}).observe($('quickView'), { attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('click', e => {
  const view = e.target.closest('[data-view]'), share = e.target.closest('[data-share]');
  if (view) quickView(view.dataset.view);
  if (e.target.closest('[data-qv-close]') || e.target.id === 'quickView') $('quickView').hidden = true;
  if (share) {
    const p = products.find(p => p.id === share.dataset.share);
    const text = `${p.name} - ${money(p.price)} | Kaushal Vastralaya ${location.href.split('#')[0]}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('quickView').hidden = true;
  if (e.key === 'Enter' && e.target.matches('[data-view]')) quickView(e.target.dataset.view);
});
$('clearBag').onclick = () => { if (confirm('Bag khali karein?')) { cart = []; render(); } };
$('toTop').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
  $('voiceSearch').hidden = false;
  $('voiceSearch').onclick = () => {
    const r = new Speech();
    r.lang = 'en-IN';
    r.onresult = e => { $('search').value = e.results[0][0].transcript.replace(/[.।]$/, ''); render(); };
    r.onerror = () => toast('Voice search kaam nahi kar paya.');
    r.start();
    toast('Boliye…');
  };
}

$('cartOpen').onclick = () => $('cart').classList.toggle('open');
$('cartClose2').onclick = () => $('cart').classList.remove('open');
$('clearCompare').onclick = () => { compareIds=[]; localStorage.setItem('kv_compare','[]'); render(); };
$('applyCoupon').onclick = () => {
  const code=$('couponCode').value.trim().toUpperCase(), coupons=meta.coupons || {};
  const found=coupons[code];
  if (!found || found.active === false) { appliedCoupon=null; $('couponMessage').textContent='Coupon not valid. Please check with the store.'; render(); return; }
  const subtotal=cart.reduce((n,x)=>n+x.qty*x.price,0), minimum=Number(found.minOrder||0);
  if (subtotal < minimum) { $('couponMessage').textContent=`Minimum order ${money(minimum)} required.`; return; }
  const discount=found.type==='percent' ? subtotal*Math.min(100,Number(found.value||0))/100 : Number(found.value||0);
  appliedCoupon={code,discount:Math.min(subtotal,discount)};
  $('couponMessage').textContent=`${code} applied — saving ${money(appliedCoupon.discount)}.`;
  render();
};

$('checkout').onsubmit = async e => {
  e.preventDefault();
  if (!user) return toast('Please sign in with Google before placing an order.');
  if (!cart.length) return toast('Your bag is empty.');
  for (const x of cart) {
    const p = products.find(p => p.id === x.id);
    if (!p || left(p, x.size) < x.qty) return toast('Stock changed for ' + x.name + '. Please update your bag.');
  }
  const total = cart.reduce((n, x) => n + x.qty * x.price, 0);
  const order = {
    id: 'ORD-' + Date.now().toString(36).toUpperCase(),
    customer: {
      uid: user.uid,
      email: user.email,
      name: $('name').value,
      phone: $('phone').value,
      address: $('address').value,
      state: $('state').value,
      pincode: $('pincode')?.value || ''
    },
    note: $('orderNote')?.value.trim() || '',
    giftWrap: Boolean($('giftWrap')?.checked),
    items: cart.map(x => ({ productId: x.id, sku: x.sku, name: x.name, size: x.size || '', qty: x.qty, price: x.price, gst: x.gst || 0 })),
    subtotal: cart.reduce((n,x)=>n+x.qty*x.price,0),
    discount: appliedCoupon?.discount || 0,
    couponCode: appliedCoupon?.code || null,
    total: Math.max(0, total - (appliedCoupon?.discount || 0)),
    paymentMethod: $('payment').value,
    paymentStatus: $('payment').value.startsWith('UPI') ? 'Awaiting manual verification' : 'COD - Pending',
    utr: $('payment').value.startsWith('UPI') ? $('utr').value.trim() : '',
    status: 'New',
    createdAt: Date.now()
  };
  try {
    await db.ref('storeOrders/' + user.uid + '/' + order.id).set(order);
    toast('Order placed: ' + order.id);
    store('kv_delivery_' + user.uid, order.customer && { name: order.customer.name, phone: order.customer.phone, address: order.customer.address, state: order.customer.state });
    cart = [];
    appliedCoupon = null;
    $('couponMessage').textContent = '';
    render();
    $('checkout').reset();
    fillDelivery();
    $('cart').classList.remove('open');
  } catch (err) {
    toast('Order failed: ' + err.message);
  }
};

// PWA Install + Service Worker
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

if (!isStandalone && isIos && $('installApp')) {
  $('installApp').hidden = false;
  $('installApp').textContent = 'Add to Home';
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  if ($('installApp')) $('installApp').hidden = false;
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  if ($('installApp')) $('installApp').hidden = true;
  toast('Kaushal Vastralaya app install ho gaya!');
});

if ($('installApp')) {
  $('installApp').onclick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice.outcome === 'accepted') $('installApp').hidden = true;
      return;
    }
    if (isIos) toast('Safari mein Share button → "Add to Home Screen" tap karein.');
  };
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
})();
