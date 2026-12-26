// My Orders: advanced order details panel
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const date=t=>t?new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'—';
const STEPS=['New','Confirmed','Packed','Shipped','Delivered'];
let orders=[],products=[],openId=null,query='',filter='all',sort='new';
const mail=(s,o)=>`mailto:harshitkaushal9129@gmail.com?subject=${encodeURIComponent(s+' - '+o.id)}`;

document.body.insertAdjacentHTML('beforeend',`
<div id="od" class="od" hidden role="dialog" aria-modal="true" aria-label="My orders">
  <div class="od-box">
    <div class="od-head"><h2>My orders</h2><button type="button" class="ghost" data-od-close>✕ Close</button></div>
    <div id="odStats" class="od-stats"></div>
    <div class="od-tools"><input id="odSearch" type="search" placeholder="Search order ID or product">
      <select id="odFilter" aria-label="Filter by status"><option value="all">All status</option>${[...STEPS,'Cancelled'].map(s=>`<option>${s}</option>`).join('')}</select><select id="odSort" aria-label="Sort"><option value="new">Newest</option><option value="old">Oldest</option><option value="high">Highest amount</option></select><button type="button" class="ghost" data-od-csv>Download CSV</button></div>
    <div id="odList"></div>
  </div>
</div>`);

const row=(k,v)=>`<div class="od-row"><span>${k}</span><b>${esc(v||'—')}</b></div>`;

function timeline(status){
  if(status==='Cancelled')return '<p class="od-cancel">This order has been cancelled.</p>';
  const at=STEPS.indexOf(status);
  return `<ol class="od-steps">${STEPS.map((s,i)=>`<li class="${i<=at?'done':''}">${s==='New'?'Placed':s}</li>`).join('')}</ol>`;
}

function details(o){
  const c=o.customer||{},items=o.items||[];
  const subtotal=o.subtotal??items.reduce((n,x)=>n+x.qty*x.price,0);
  return `<div class="od-body">
  ${timeline(o.status||'New')}
  ${o.courier||o.trackingId||o.expectedDate?`<section class="od-ship"><h4>🚚 Shipment</h4>${row('Courier',o.courier)}${row('Tracking number',o.trackingId)}${row('Expected delivery',o.expectedDate)}${o.trackingId?`<button type="button" class="ghost" data-od-copy="${esc(o.trackingId)}">Copy tracking number</button>`:''}</section>`:''}
  ${String(o.paymentMethod).startsWith('UPI')&&String(o.paymentStatus).includes('Awaiting')&&o.status!=='Cancelled'?`<section class="od-pay"><h4>UPI payment verification pending</h4><p>Pay only if you have not paid already.</p><img alt="UPI QR code" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upi(o))}"><br><a class="ghost" href="${esc(upi(o))}">Open UPI app · ${money(o.total)}</a></section>`:''}
  <h4>Items (${items.reduce((n,x)=>n+Number(x.qty||0),0)} units)</h4>
  ${items.map(x=>{const p=products.find(p=>p.id===x.productId);return `<div class="od-item">
    ${p?.image?`<img src="${esc(p.image)}" alt="">`:'<i>KV</i>'}
    <div><b>${esc(x.name)}${x.size?' · Size '+esc(x.size):''}</b><small>SKU: ${esc(x.sku||'—')}<br>Product ID: ${esc(x.productId||'—')}<br>GST rate: ${Number(x.gst||0)}%<br>${money(x.price)} × ${Number(x.qty||0)}</small></div>
    <div class="od-end"><b>${money(x.price*x.qty)}</b>${p&&p.active!==false&&p.stock>0?`<button type="button" class="ghost" data-add="${esc(p.id)}" data-size="${esc(x.size||'')}">Buy again</button>`:''}</div></div>`}).join('')}
  <div class="od-grid">
    <section><h4>Price details</h4>${row('Subtotal',money(subtotal))}${row('Discount','− '+money(o.discount))}${row('Coupon',o.couponCode||'Not used')}${row('Order total',money(o.total))}</section>
    <section><h4>Payment</h4>${row('Method',o.paymentMethod)}${row('Status',o.paymentStatus||'Pending')}</section>
    <section><h4>Delivery details</h4>${row('Name',c.name)}${row('Mobile',c.phone)}${row('Email',c.email)}${row('Address',c.address)}${row('State',c.state)}${row('Account UID',c.uid)}</section>
    <section><h4>Order information</h4>${row('Order ID',o.id)}${row('Order status',o.status||'New')}${row('Placed on',date(o.createdAt))}${row('Last updated',date(o.updatedAt))}${row('Store processing',o.erpImportedAt?'Received on '+date(o.erpImportedAt):'Pending')}</section>
  </div>
  <div class="od-actions">
    <button type="button" class="ghost" data-od-reorder="${esc(o.id)}">Reorder all items</button>
    <button type="button" class="ghost" data-od-share="${esc(o.id)}">Share</button>
    ${['New','Confirmed'].includes(o.status||'New')?`<a class="ghost" href="${mail('Cancellation request',o)}">Request cancellation</a>`:''}
    ${o.status==='Delivered'?`<a class="ghost" href="${mail('Return / exchange request',o)}">Return / exchange</a>`:''}
    <button type="button" class="ghost" data-od-copy="${esc(o.id)}">Copy order ID</button>
    <button type="button" class="ghost" data-od-print>Print / Save PDF</button>
    <a class="ghost" href="mailto:harshitkaushal9129@gmail.com?subject=${encodeURIComponent('Help with order '+o.id)}">Contact support</a>
  </div></div>`;
}

const upi=o=>'upi://pay?pa=mandavikaushal913@okaxis&pn=Kaushal%20Vastralaya&am='+Number(o.total||0).toFixed(2)+'&cu=INR&tn='+encodeURIComponent(o.id);
const summary=o=>`Kaushal Vastralaya order ${o.id}\n${(o.items||[]).map(x=>x.name+' × '+x.qty).join('\n')}\nTotal: ${money(o.total)}\nStatus: ${o.status||'New'}`;
function csv(){
  const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const rows=[['Order ID','Date','Status','Payment','Items','Discount','Total'],...orders.map(o=>[o.id,date(o.createdAt),o.status||'New',o.paymentStatus,(o.items||[]).map(x=>x.name+' x'+x.qty).join('; '),o.discount||0,o.total])];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));a.download='my-orders.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function reorder(o){
  (o.items||[]).forEach(x=>{const p=products.find(p=>p.id===x.productId);if(!p||p.active===false||!(p.stock>0))return;
    for(let i=0;i<Math.min(x.qty,p.stock);i++){const b=document.createElement('button');b.dataset.add=p.id;b.dataset.size=x.size||'';document.body.append(b);b.click();b.remove();}});
  t0('Available items added to your bag (current prices apply)');
}

function draw(){
  const live=orders.filter(o=>o.status!=='Cancelled');
  $('odStats').innerHTML=[['Total orders',orders.length],['In progress',live.filter(o=>o.status!=='Delivered').length],['Delivered',orders.filter(o=>o.status==='Delivered').length],['Order value',money(live.reduce((n,o)=>n+Number(o.total||0),0))],['Coupon savings',money(live.reduce((n,o)=>n+Number(o.discount||0),0))]].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('');
  const list=orders.filter(o=>(filter==='all'||(o.status||'New')===filter)&&(o.id+' '+(o.items||[]).map(x=>x.name).join(' ')).toLowerCase().includes(query));
  if(sort==='old')list.reverse();else if(sort==='high')list.sort((a,b)=>b.total-a.total);
  $('odList').innerHTML=list.map(o=>`<article class="od-card ${o.id===openId?'open':''}">
    <button type="button" class="od-sum" data-od-toggle="${esc(o.id)}" aria-expanded="${o.id===openId}">
      <span><b>${esc(o.id)}</b><small>${date(o.createdAt)}</small></span>
      <span class="od-end"><b>${money(o.total)}</b><small>${esc(o.status||'New')} ${o.id===openId?'▲':'▼'}</small></span>
    </button>${o.id===openId?details(o):''}</article>`).join('')||`<p class="muted">${orders.length?'No order matches this search.':'No orders yet.'}</p>`;
}

function show(id){
  openId=id||openId||orders[0]?.id;query='';filter='all';$('odSearch').value='';$('odFilter').value='all';
  draw();$('od').hidden=false;document.body.style.overflow='hidden';
}
function hide(){$('od').hidden=true;document.body.style.overflow='';}

window.KVOrders={update(data,list,signedIn){
  const before=Object.fromEntries(orders.map(o=>[o.id,o.status]));
  orders=Object.values(data||{}).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  products=list||[];
  const moved=orders.find(o=>before[o.id]&&before[o.id]!==o.status);
  if(moved)t0(`Order ${moved.id} is now ${moved.status}`);
  if(!signedIn){openId=null;hide();}
  if(!$('od').hidden)draw();
}};

document.addEventListener('click',e=>{
  const t=s=>e.target.closest(s);
  if(t('a[href="#myOrders"]')){e.preventDefault();show();}
  else if(t('[data-od-open]'))show(t('[data-od-open]').dataset.odOpen);
  else if(t('[data-od-close]')||e.target.id==='od')hide();
  else if(t('[data-od-toggle]')){const id=t('[data-od-toggle]').dataset.odToggle;openId=openId===id?'':id;draw();}
  else if(t('[data-od-copy]'))navigator.clipboard?.writeText(t('[data-od-copy]').dataset.odCopy).then(()=>t0('Copied'),()=>t0('Copy failed'));
  else if(t('[data-od-csv]'))csv();
  else if(t('[data-od-reorder]'))reorder(orders.find(o=>o.id===t('[data-od-reorder]').dataset.odReorder));
  else if(t('[data-od-share]')){const s=summary(orders.find(o=>o.id===t('[data-od-share]').dataset.odShare));if(navigator.share)navigator.share({text:s}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(s),'_blank','noopener');}
  else if(t('[data-od-print]'))window.print();
});
function t0(m){const el=$('toast');el.textContent=m;el.style.display='block';setTimeout(()=>el.style.display='none',2500);}
document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();if(e.key==='Enter'&&e.target.matches('[data-od-open]'))show(e.target.dataset.odOpen);});
$('odSearch').oninput=e=>{query=e.target.value.trim().toLowerCase();draw();};
$('odSort').onchange=e=>{sort=e.target.value;draw();};
$('odFilter').onchange=e=>{filter=e.target.value;draw();};
})();
