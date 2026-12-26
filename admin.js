(() => {
'use strict';

const $ = id => document.getElementById(id);
const OWNER = 'harshitkaushal9129@gmail.com';
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const MAX_SWIPE = 4;
const FIELDS = {
  newName: 'name', newPrice: 'price', newMrp: 'mrp', newCategory: 'category',
  newSku: 'sku', newStock: 'stock', newDescription: 'description', newBadge: 'badge',
  newReviews: 'reviewCount'
};

const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.KV_FIREBASE_CONFIG);
const auth = app.auth(), db = app.database();
const refProd = p => db.ref('storefront/products' + (p ? '/' + p : ''));
const refOrd = p => db.ref('storeOrders' + (p ? '/' + p : ''));

let catalogue = {}, allOrders = {}, activeTab = 'active', cart = [];
let editId = null, opened = {}, saving = false, mainPhoto = '', swipe = [];

const num = v => Number(v || 0);
const money = n => '₹' + num(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const discounted = p => num(p.offerPrice || p.salePrice || p.price);
const setMsg = m => { $('message').textContent = m; };
const isSized = item => { const s = catalogue[item.productId]?.sizes; return !!s && !Array.isArray(s); };
const stockKey = () => [$('newStock').value, ...SIZES.map(s => $('size' + s).value)].join('|');

function say(m) {
  const t = $('toast');
  t.textContent = m;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function validImageUrl(v) {
  try { const u = new URL(String(v).trim()); return u.protocol === 'https:' || u.protocol === 'http:'; }
  catch { return false; }
}

function showAdmin(user) {
  $('who').textContent = user.email || 'Admin';
  $('loginPanel').hidden = true;
  $('adminPanel').hidden = false;

  refProd().on('value', s => { catalogue = s.val() || {}; renderProducts(); fillBillItems(); updateStats(); });
  refOrd().on('value', s => { allOrders = s.val() || {}; renderOrders(); updateStats(); });
}

// erp=true: ERP ne abhi ye sale import nahi ki, isliye erpStock bhi saath badlo.
async function adjust(items, sign, erp) {
  const done = [];
  try {
    for (const x of items) {
      const r = await refProd(x.productId).transaction(p => {
        if (!p) return p;
        const q = sign * num(x.qty);
        const hasSize = !!(x.size && p.sizes && p.sizes[x.size] != null);
        const next = num(p.stock) + q;
        const nextSize = hasSize ? num(p.sizes[x.size]) + q : 0;
        if (next < 0 || (hasSize && nextSize < 0)) return;
        p.stock = next;
        if (erp && p.erpStock !== undefined) p.erpStock = num(p.erpStock) + q;
        if (hasSize) p.sizes[x.size] = nextSize;
        return p;
      });
      if (!r.committed || (sign < 0 && !r.snapshot.exists())) throw Error(x.name + ' ka stock kam hai');
      done.push(x);
    }
  } catch (e) {
    if (done.length) await adjust(done, -sign, erp);
    throw e;
  }
}

function renderProducts() {
  const q = ($('search').value || '').toLowerCase();
  const list = Object.values(catalogue)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .filter(p => (p.name + ' ' + (p.sku || '') + ' ' + (p.category || '')).toLowerCase().includes(q));

  $('products').innerHTML = list.map(p => {
    const d = discounted(p), mrp = num(p.mrp);
    return `<article class="product-card"><div class="product-thumb">${p.image ? `<img src="${safe(p.image)}" alt="">` : '<span>KV</span>'}</div><div class="product-info"><small>${safe(p.category || 'GENERAL')} · ${safe(p.sku || 'NO SKU')}</small><h3>${safe(p.name)}</h3><strong>${money(d)}</strong>${mrp > d ? ` <s>${money(mrp)}</s> ${Math.round((1 - d / mrp) * 100)}% off` : ''}${p.rating ? ` ⭐ ${num(p.rating).toFixed(1)}` : ''}<span>Stock: ${num(p.stock)}</span><div class="card-actions"><button data-edit="${safe(p.id)}">Edit</button><button class="danger" data-delete="${safe(p.id)}">Delete</button></div></div></article>`;
  }).join('') || '<p class="empty">No products found.</p>';
}

function updateStats() {
  const ps = Object.values(catalogue);
  const os = Object.values(allOrders).flatMap(v => Object.values(v || {}));
  $('count').textContent = ps.length;
  $('units').textContent = ps.reduce((n, p) => n + num(p.stock), 0);
  $('out').textContent = ps.filter(p => num(p.stock) <= 0).length;
  $('orders').textContent = os.length;
  $('revenue').textContent = money(os.filter(o => o.status !== 'Cancelled').reduce((n, o) => n + num(o.total), 0));
  $('pendingPayments').textContent = os.filter(o => o.status !== 'Cancelled' && !String(o.paymentStatus || '').toLowerCase().includes('paid')).length;
}

function fillBillItems() {
  const sel = $('cbItem'), old = sel.value;
  sel.innerHTML = Object.values(catalogue).map(p => `<option value="${safe(p.id)}">${safe(p.name)} · ${money(discounted(p))} · stock ${num(p.stock)}</option>`).join('');
  if (catalogue[old]) sel.value = old;
}

function drawCart() {
  const total = cart.reduce((n, x) => n + x.price * x.qty, 0);
  $('cbList').innerHTML = cart.map((x, i) => `<div class="bill-line"><span>${safe(x.name)} × ${x.qty}</span><span>${money(x.price * x.qty)} <button data-rm="${i}">×</button></span></div>`).join('')
    + (cart.length ? `<div class="bill-line"><b>Total</b><b>${money(total)}</b></div>` : '');
}

$('cbAdd').onclick = () => {
  const p = catalogue[$('cbItem').value], qty = Math.floor(+$('cbQty').value), stock = num(p?.stock);
  if (!p || qty < 1) return say('Item aur quantity check karein');
  if (qty > stock) return say('Stock available nahi hai');
  const found = cart.find(x => x.productId === p.id);
  if (found) {
    if (found.qty + qty > stock) return say('Stock available nahi hai');
    found.qty += qty;
  } else cart.push({ productId: p.id, name: p.name, qty, price: discounted(p) });
  drawCart();
};

$('cbList').onclick = e => { if (e.target.dataset.rm !== undefined) { cart.splice(+e.target.dataset.rm, 1); drawCart(); } };

$('cbSave').onclick = async () => {
  if (!cart.length) return say('Bill khaali hai');
  try {
    await adjust(cart, -1, true);
    await refOrd('counter').push().set({
      id: 'CB-' + Date.now().toString(36).toUpperCase(),
      createdAt: Date.now(),
      customer: { name: $('cbName').value.trim() || 'Counter customer', phone: $('cbPhone').value.trim() },
      items: cart,
      total: cart.reduce((n, x) => n + x.price * x.qty, 0),
      status: 'Delivered', paymentStatus: 'Paid', paymentMethod: 'Counter', stockDeducted: true
    });
    cart = [];
    drawCart();
    say('Bill save ho gaya');
  } catch (e) { say(e.message); }
};

const photoBox = (src, body) => `<div style="flex:0 0 auto;text-align:center;scroll-snap-align:start"><img src="${safe(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="width:96px;height:120px;object-fit:cover;border-radius:10px;display:block;margin:auto">${body}</div>`;

function drawPhotos() {
  $('mainPreview').innerHTML = mainPhoto ? photoBox(mainPhoto, '<button type="button" data-drop-main>Remove main photo</button>') : '<small>No main photo selected</small>';
  $('photoList').innerHTML = swipe.map((src, i) => photoBox(src, `<small>Swipe ${i + 1}</small><br><button type="button" data-left="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>◀</button><button type="button" data-drop="${i}" aria-label="Remove photo">✕</button><button type="button" data-right="${i}" aria-label="Move later" ${i === swipe.length - 1 ? 'disabled' : ''}>▶</button>`)).join('');
}

function addUrlImage(inputId, isMain) {
  const input = $(inputId), url = input.value.trim();
  if (!validImageUrl(url)) return say('Valid http/https image URL daalein');
  if (isMain) {
    mainPhoto = url;
    swipe = swipe.filter(u => u !== url);
    drawPhotos();
  } else {
    if (swipe.length >= MAX_SWIPE) return say(isMain ? '' : 'Maximum 4 gallery photos allowed');
    if (url === mainPhoto || swipe.includes(url)) return say('Ye photo pehle se added hai');
    swipe.push(url);
    drawPhotos();
  }
  input.value = '';
  say(isMain ? 'Main photo add ho gayi' : 'Gallery photo add ho gayi');
}

$('addMainUrl').onclick = () => addUrlImage('newImageUrl', true);
$('addSwipeUrl').onclick = () => addUrlImage('swipeUrl', false);
$('newImageUrl').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addUrlImage('newImageUrl', true); } };
$('swipeUrl').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addUrlImage('swipeUrl', false); } };

function resetForm() {
  editId = null; opened = {};
  [...Object.keys(FIELDS), 'newDiscount', 'newImageUrl', 'swipeUrl', ...SIZES.map(s => 'size' + s)].forEach(k => { $(k).value = ''; });
  $('newStock').value = 0; $('newRating').value = '0'; $('newFeatured').checked = false; $('newActive').checked = true;
  $('cancelEdit').hidden = true;
  mainPhoto = ''; swipe = []; drawPhotos();
  $('formTitle').textContent = 'Naya product'; $('addProduct').textContent = '+ Add Product';
}

function calcDiscount() {
  const mrp = +$('newMrp').value, price = +$('newPrice').value;
  $('newDiscount').value = mrp > price && $('newPrice').value !== '' ? Math.round((1 - price / mrp) * 100) : '';
}

function editProduct(id) {
  const p = catalogue[id];
  if (!p) return;
  resetForm();
  editId = id;
  Object.entries(FIELDS).forEach(([k, f]) => { $(k).value = p[f] ?? ''; });
  $('newPrice').value = discounted(p);
  $('newStock').value = num(p.stock);
  SIZES.forEach(s => { $('size' + s).value = p.sizes?.[s] ?? ''; });

  const rating = String(num(p.rating));
  if (![...$('newRating').options].some(o => o.value === rating)) $('newRating').add(new Option('★ ' + rating, rating));
  $('newRating').value = rating;
  $('newFeatured').checked = !!p.featured;
  $('newActive').checked = p.active !== false;

  const photos = [p.image, ...Object.values(p.images || {})].filter(Boolean);
  mainPhoto = photos[0] || '';
  swipe = [...new Set(photos.slice(1))].slice(0, MAX_SWIPE);
  drawPhotos();

  $('cancelEdit').hidden = false;
  calcDiscount();
  opened = { stock: stockKey() };
  $('formTitle').textContent = 'Edit: ' + p.name;
  $('addProduct').textContent = 'Save changes';
  $('formTitle').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('newMrp').oninput = $('newPrice').oninput = calcDiscount;
$('newDiscount').oninput = () => {
  const mrp = +$('newMrp').value, d = +$('newDiscount').value;
  if (!(mrp > 0)) return say('Pehle MRP bharein');
  if (d >= 0 && d < 100) $('newPrice').value = Math.round(mrp * (1 - d / 100));
};

$('mainPreview').onclick = e => { if (e.target.dataset.dropMain !== undefined) { mainPhoto = ''; drawPhotos(); } };
$('photoList').onclick = e => {
  const { drop, left, right } = e.target.dataset;
  if (drop !== undefined) swipe.splice(+drop, 1);
  else if (left !== undefined && +left > 0) [swipe[+left - 1], swipe[+left]] = [swipe[+left], swipe[+left - 1]];
  else if (right !== undefined && +right < swipe.length - 1) [swipe[+right + 1], swipe[+right]] = [swipe[+right], swipe[+right + 1]];
  else return;
  drawPhotos();
};

$('cancelEdit').onclick = resetForm;

$('addProduct').onclick = async () => {
  if (saving) return;
  const name = $('newName').value.trim(), price = Number($('newPrice').value);
  if (!name || $('newPrice').value === '' || !(price >= 0)) return say('Product name aur price bharein');

  const id = editId || refProd().push().key, isEdit = !!editId;
  if (isEdit && !catalogue[id]) { resetForm(); return say('Yeh product delete ho chuka hai'); }

  saving = true;
  try {
    const data = {
      id, name, price, mrp: Number($('newMrp').value || price),
      category: $('newCategory').value.trim(), sku: $('newSku').value.trim(),
      description: $('newDescription').value.trim(), badge: $('newBadge').value.trim(),
      rating: Number($('newRating').value), reviewCount: Number($('newReviews').value || 0),
      featured: $('newFeatured').checked, active: $('newActive').checked
    };

    if (!isEdit || stockKey() !== opened.stock) {
      const sizes = {};
      SIZES.forEach(s => { const v = $('size' + s).value; if (v !== '') sizes[s] = Number(v); });
      const hasSizes = Object.keys(sizes).length > 0;
      data.sizes = hasSizes ? sizes : null;
      data.stock = hasSizes ? Object.values(sizes).reduce((a, b) => a + b, 0) : Number($('newStock').value || 0);
    }

    const photos = [...new Set([mainPhoto, ...swipe].filter(Boolean))];
    data.image = photos[0] || '';
    data.images = photos.length > 1 ? photos : null;
    Object.assign(data, isEdit ? { offerPrice: null, salePrice: null, updatedAt: Date.now() } : { createdAt: Date.now() });

    await refProd(id).update(data);
    resetForm();
    say(isEdit ? 'Product update ho gaya' : 'Product add ho gaya');
  } catch (e) { say(e.message); }
  finally { saving = false; }
};

$('products').onclick = async e => {
  const del = e.target.dataset.delete;
  if (del) {
    if (!confirm('Is product ko delete karein?')) return;
    try { await refProd(del).remove(); if (editId === del) resetForm(); say('Product delete ho gaya'); }
    catch (err) { say(err.message); }
    return;
  }
  const id = e.target.closest('.product-card')?.querySelector('[data-edit]')?.dataset.edit;
  if (id) editProduct(id);
};

const flattenOrders = () => Object.entries(allOrders)
  .flatMap(([uid, os]) => Object.entries(os || {}).map(([key, o]) => ({ ...o, _uid: uid, _key: key })))
  .sort((a, b) => num(b.createdAt) - num(a.createdAt));

const tabMatch = (o, tab) => {
  const st = String(o.status || 'New').toLowerCase();
  return tab === 'active' ? !['delivered', 'cancelled'].includes(st) : st === tab;
};

function renderOrders() {
  const q = ($('orderSearch').value || '').toLowerCase(), all = flattenOrders();
  const filtered = all.filter(o => tabMatch(o, activeTab) && JSON.stringify(o).toLowerCase().includes(q));

  document.querySelectorAll('[data-tab]').forEach(b => {
    const k = b.dataset.tab;
    b.classList.toggle('active', k === activeTab);
    b.querySelector('b').textContent = all.filter(o => tabMatch(o, k)).length;
  });

  const statuses = ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
  const shipFields = [['courier', 'Courier'], ['trackingId', 'Tracking no.'], ['expectedDate', 'Delivery date']];

  $('orderList').innerHTML = filtered.map(o => {
    const path = safe(o._uid + '/' + o._key), cur = o.status === 'Processing' ? 'Confirmed' : (o.status || 'New');
    return `<article class="order-card"><div><b>${safe(o.id || o._key)}</b><strong>${money(o.total)}</strong></div><p>${safe(o.customer?.name || 'Customer')} · ${safe(o.customer?.phone || '')} · ${new Date(o.createdAt || Date.now()).toLocaleString('en-IN')}</p><p>${(o.items || []).map(x => safe(x.name) + ' × ' + num(x.qty)).join(' · ')}</p><div class="order-actions"><span>${safe(o.paymentStatus || 'Payment pending')}</span><select data-status="${path}">${statuses.map(v => `<option ${cur === v ? 'selected' : ''}>${v}</option>`).join('')}</select><button data-paid="${path}">Mark Paid</button></div>${o.utr ? `<p>UTR: ${safe(o.utr)}</p>` : ''}<div class="add-row">${shipFields.map(([f, l]) => `<input data-f="${f}" ${f === 'expectedDate' ? 'type="date"' : ''} placeholder="${l}" aria-label="${l}" value="${safe(o[f] || '')}">`).join('')}<button data-ship="${path}">Shipment save</button></div></article>`;
  }).join('') || '<p class="empty">Is tab mein order nahi hai.</p>';
}

$('orderList').onchange = async e => {
  const path = e.target.dataset.status;
  if (!path) return;
  const status = e.target.value, update = { status, updatedAt: Date.now() };
  try {
    const order = (await refOrd(path).once('value')).val();
    if (!order) return;
    const imported = !!order.erpImportedAt && !order.erpSkipped;
    // ERP size-wise stock update nahi karta, isliye size items yahin handle honge.
    const items = (order.items || []).filter(item => !imported || isSized(item));
    if (status === 'Cancelled') {
      if (order.stockDeducted) { await adjust(items, 1, !imported); update.stockDeducted = false; }
      if (!imported) { update.erpImportedAt = Date.now(); update.erpSkipped = true; }
    } else {
      if (order.erpSkipped) { update.erpImportedAt = null; update.erpSkipped = null; }
      if (status !== 'New' && !order.stockDeducted) { await adjust(items, -1, !imported); update.stockDeducted = true; }
    }
    await refOrd(path).update(update);
    if (status === 'Cancelled' && imported) alert('Ye order ERP mein ja chuka hai. ERP mein iska WEB- invoice delete karein.');
  } catch (err) { say(err.message); renderOrders(); }
};

$('orderList').onclick = async e => {
  const ship = e.target.dataset.ship, paid = e.target.dataset.paid;
  try {
    if (ship) {
      const update = { updatedAt: Date.now() };
      e.target.parentElement.querySelectorAll('[data-f]').forEach(i => { update[i.dataset.f] = i.value.trim(); });
      await refOrd(ship).update(update);
      say('Shipment save ho gaya');
    } else if (paid) {
      await refOrd(paid).update({ paymentStatus: 'Paid · Verified' });
      say('Payment updated');
    }
  } catch (err) { say(err.message); }
};

document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { activeTab = b.dataset.tab; renderOrders(); }; });
$('search').oninput = renderProducts;
$('orderSearch').oninput = renderOrders;

$('refresh').onclick = async () => {
  try { await Promise.all([refProd().once('value'), refOrd().once('value')]); say('Data refresh ho gaya'); }
  catch (e) { say(e.message); }
};

$('exportOrders').onclick = () => {
  const rows = [['Order ID', 'Customer', 'Phone', 'Total', 'Status', 'Payment'], ...flattenOrders().map(o => [o.id || o._key, o.customer?.name || '', o.customer?.phone || '', o.total || 0, o.status || '', o.paymentStatus || ''])];
  const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'kaushal-orders.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

$('login').onclick = async () => { try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); } catch (e) { setMsg(e.message); } };
$('logout').onclick = () => auth.signOut();

auth.onAuthStateChanged(user => {
  if (!user) { $('who').textContent = 'Not signed in'; $('adminPanel').hidden = true; $('loginPanel').hidden = false; return; }
  if ((user.email || '').toLowerCase() !== OWNER) { auth.signOut(); setMsg('Access denied. Authorized admin account required.'); return; }
  showAdmin(user);
});
})();
