(()=>{
'use strict';
const OWNER='harshitkaushal9129@gmail.com',cfg=window.KV_FIREBASE_CONFIG;
if(!cfg){alert('Firebase configuration missing!');return;}
if(!firebase.apps.length)firebase.initializeApp(cfg);
const auth=firebase.auth(),db=firebase.database(),$=id=>document.getElementById(id);
let catalogue={},orders={},productWatch=null,orderWatch=null;
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');

function say(message){
  $('toast').textContent=message;$('toast').style.display='block';
  setTimeout(()=>{$('toast').style.display='none';},3000);
}
function safe(value){
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}
async function imageFileToDataUrl(file){
  if(!file||!file.type.startsWith('image/'))throw new Error('Please select a valid image.');
  if(file.size>15*1024*1024)throw new Error('Image 15MB se chhoti honi chahiye.');
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Image read nahi ho paayi.'));reader.readAsDataURL(file);});
  const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error('Image open nahi ho paayi.'));el.src=dataUrl;});
  const max=1200,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',0.78);
}
function getDiscountedPrice(p){
  const price=Math.max(0,Number(p.price||0));
  if(!p.discountEnabled)return price;
  const discount=Math.max(0,Number(p.discountValue||0));
  return p.discountType==='fixed'?Math.max(0,price-discount):Math.max(0,price*(1-Math.min(discount,100)/100));
}
function getStars(rating){const n=Math.max(0,Math.min(5,Math.round(Number(rating||0))));return '★'.repeat(n)+'☆'.repeat(5-n);}

function productCard(p){
  const discounted=getDiscountedPrice(p);
  const discountPercent=p.discountEnabled&&Number(p.price)>0?Math.round((1-discounted/Number(p.price))*100):0;
  return `
  <details class="product" data-pid="${safe(p.id)}" ${openProducts.has(p.id)?'open':''}>
    <summary>
      <input type="checkbox" data-pick-product="${safe(p.id)}" ${picked.has(p.id)?'checked':''} aria-label="Select">
      <img class="thumb" src="${safe(p.image||'')}" alt="" loading="lazy">
      <span class="info"><b>${safe(p.name)}</b><small>${money(discounted)} · Stock ${Number(p.stock||0)}${p.active?'':' · Draft'}</small></span>
      <i>▾</i>
    </summary>
    <img src="${safe(p.image||'')}" alt="${safe(p.name)}" onerror="this.style.opacity='.2'">
    <div class="body">
      <small class="muted">${safe(p.category||'Clothing')} · ${safe(p.sku||'No SKU')}</small>
      <h3>${safe(p.name)}</h3>
      <p>${safe(p.description||'')}</p>
      <div class="price-box"><strong>${money(discounted)}</strong><del>${money(p.mrp||p.price)}</del>${discountPercent>0?`<span class="discount-tag">${discountPercent}% OFF</span>`:''}</div>
      <div class="rating"><span>${getStars(p.rating)}</span><small>${Number(p.rating||0).toFixed(1)} / 5 (${Number(p.reviewCount||0)} reviews)</small></div>
      <div class="stock ${Number(p.stock||0)>0?'good':'bad'}"><span>${Number(p.stock||0)>0?'In Stock':'Out of Stock'}</span><span>${Number(p.stock||0)} Units</span></div>
      <div class="editor">
        <h4>PRODUCT DETAILS</h4>
        <label>Product Name</label><input type="text" data-field="name" data-id="${safe(p.id)}" value="${safe(p.name||'')}">
        <label>Category</label><input type="text" data-field="category" data-id="${safe(p.id)}" value="${safe(p.category||'Clothing')}">
        <label>SKU / Product Code</label><input type="text" data-field="sku" data-id="${safe(p.id)}" value="${safe(p.sku||'')}">
        <label>Description / Full Details</label><textarea data-field="description" data-id="${safe(p.id)}" rows="4" placeholder="Fabric, colour, material, fit, care instructions...">${safe(p.description||'')}</textarea>
        <h4>STOCK & SIZES</h4>
        <label>Stock (bina size wale item)</label><input type="number" min="0" data-field="stock" data-id="${safe(p.id)}" value="${Number(p.stock||0)}">
        <label>Size-wise stock (khali = size nahi)</label>
        <div class="size-grid">${['S','M','L','XL','XXL'].map(s=>`<label>${s}<input type="number" min="0" data-size="${s}" data-owner="${safe(p.id)}" value="${p.sizes?.[s]??''}"></label>`).join('')}</div>
        <h4>PRICE MANAGEMENT</h4>
        <label>Actual Selling Price (₹)</label><input type="number" min="0" step="0.01" data-field="price" data-id="${safe(p.id)}" value="${Number(p.price||0)}">
        <label>MRP (₹)</label><input type="number" min="0" step="0.01" data-field="mrp" data-id="${safe(p.id)}" value="${Number(p.mrp||p.price||0)}">
        <label>Discount Type</label>
        <select data-field="discountType" data-id="${safe(p.id)}">
          <option value="percent" ${p.discountType!=='fixed'?'selected':''}>Percentage %</option>
          <option value="fixed" ${p.discountType==='fixed'?'selected':''}>Fixed ₹</option>
        </select>
        <label>Discount Value</label><input type="number" min="0" step="0.01" data-field="discountValue" data-id="${safe(p.id)}" value="${Number(p.discountValue||0)}">
        <label class="check"><input type="checkbox" data-field="discountEnabled" data-id="${safe(p.id)}" ${p.discountEnabled?'checked':''}>Enable Discount</label>
        <h4>RATING MANAGEMENT</h4>
        <label>Product Rating</label>
        <select data-field="rating" data-id="${safe(p.id)}">${[5,4,3,2,1].map(n=>`<option value="${n}" ${Number(p.rating||5)===n?'selected':''}>${getStars(n)}</option>`).join('')}</select>
        <label>Review Count</label><input type="number" min="0" step="1" data-field="reviewCount" data-id="${safe(p.id)}" value="${Number(p.reviewCount||0)}">
        <h4>MARKETING SETTINGS</h4>
        <label class="check"><input type="checkbox" data-field="featured" data-id="${safe(p.id)}" ${p.featured?'checked':''}>Featured Product</label>
        <label>Product Badge</label>
        <select data-field="badge" data-id="${safe(p.id)}">
          <option value="" ${!p.badge?'selected':''}>No Badge</option>${['Bestseller','New Arrival','Limited Offer'].map(b=>`<option value="${b}" ${p.badge===b?'selected':''}>${b}</option>`).join('')}
        </select>
        <button class="save-btn" data-save-settings="${safe(p.id)}">Save All Settings</button>
        <button type="button" data-delete="${safe(p.id)}">Delete Product</button>
      </div>
      <div class="image-editor">
        <h4>PRODUCT PHOTO</h4>
        <img class="image-preview" src="${safe(p.image||'')}" alt="Current product photo" onerror="this.style.display='none'">
        <label>Choose photo from mobile / computer</label><input type="file" accept="image/*" data-image-file="${safe(p.id)}">
        <label>Or paste image URL (HTTPS)</label><input type="url" data-image-url="${safe(p.id)}" value="${safe(p.image||'')}" placeholder="https://example.com/image.jpg">
        <button type="button" data-save-image="${safe(p.id)}">Save / Upload Photo</button>
        <button data-active="${safe(p.id)}">${p.active?'Unpublish':'Publish'}</button>
      </div>
    </div>
  </details>`;
}

const openProducts=new Set(),picked=new Set();
function visibleProducts(list){
  const cat=$('fCategory').value,st=$('fStatus').value,sort=$('fSort').value;
  const names=[...new Set(list.map(p=>p.category||'Clothing'))].sort();
  $('fCategory').innerHTML='<option value="">Sabhi category</option>'+names.map(c=>`<option ${c===cat?'selected':''}>${safe(c)}</option>`).join('');
  const test={live:p=>p.active,draft:p=>!p.active,low:p=>p.stock>0&&p.stock<=5,out:p=>!(p.stock>0)}[st];
  const by={name:(a,b)=>String(a.name).localeCompare(String(b.name)),low:(a,b)=>(a.stock||0)-(b.stock||0),price:(a,b)=>(b.price||0)-(a.price||0),new:(a,b)=>(b.updatedAt||0)-(a.updatedAt||0)}[sort];
  return list.filter(p=>(!cat||(p.category||'Clothing')===cat)&&(!test||test(p))).sort(by);
}
function paint(){
  const arr=Object.values(catalogue),q=($('search').value||'').toLowerCase();
  $('count').textContent=arr.length;
  $('units').textContent=arr.reduce((n,p)=>n+Number(p.stock||0),0);
  $('out').textContent=arr.filter(p=>Number(p.stock||0)<=0).length;
  const orderRows=Object.values(orders).flatMap(v=>Object.values(v||{}));
  $('orders').textContent=orderRows.length;
  $('revenue').textContent=money(orderRows.reduce((n,o)=>n+Number(o.total||0),0));
  $('pendingPayments').textContent=orderRows.filter(o=>!String(o.paymentStatus||'').includes('Verified')&&!String(o.paymentStatus||'').includes('COD')).length;
  $('products').innerHTML=visibleProducts(arr).filter(p=>(String(p.name||'')+' '+String(p.sku||'')).toLowerCase().includes(q)).map(productCard).join('')||'<p>No products found.</p>';
  renderOrders();
}
let orderTab='active';
const openOrders=new Set(),bucket=o=>o.status==='Delivered'?'delivered':o.status==='Cancelled'?'cancelled':'active';
function renderOrders(){
  const all=Object.entries(orders).flatMap(([uid,rows])=>Object.entries(rows||{}).map(([id,o])=>({uid,id,o}))).sort((a,b)=>(b.o.createdAt||0)-(a.o.createdAt||0));
  document.querySelectorAll('[data-tab]').forEach(t=>{const k=t.dataset.tab;t.classList.toggle('on',k===orderTab);t.querySelector('b').textContent=all.filter(x=>bucket(x.o)===k).length;});
  const q=$('orderSearch').value.trim().toLowerCase();
  $('orderList').innerHTML=all.filter(({id,o})=>bucket(o)===orderTab&&[o.id||id,o.customer?.name,o.customer?.phone].join(' ').toLowerCase().includes(q)).map(({uid,id,o})=>`
    <details class="order" data-key="${safe(uid)}|${safe(id)}" ${openOrders.has(uid+'|'+id)?'open':''}>
      <summary><span><b>${safe(o.id||id)}</b><small>${safe(o.customer?.name||'Customer')} · ${safe(o.status||'New')}</small></span><strong>${money(o.total)}</strong></summary>
      <p>${safe(o.customer?.phone||'')}<br>${safe(o.customer?.address||'No address')} ${safe(o.customer?.state||'')}</p>
      ${o.note?`<p>📝 ${safe(o.note)}</p>`:''}${o.giftWrap?'<p>🎁 Gift packing</p>':''}<p>Pincode: ${safe(o.customer?.pincode||'—')}</p>
      <div class="order-items">${(o.items||[]).map(x=>`<div><span>${safe(x.name)}${x.size?' · '+safe(x.size):''} × ${Number(x.qty||0)}</span><b>${money(Number(x.price||0)*Number(x.qty||0))}</b></div>`).join('')}</div>
      <div class="order-controls">
        <label>Order Status<select data-order-status="${safe(uid)}|${safe(id)}">${['New','Confirmed','Packed','Shipped','Delivered','Cancelled'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select></label>
        <label>Payment Status<select data-payment-status="${safe(uid)}|${safe(id)}">${['Awaiting manual verification','Paid · Verified','COD - Pending','Refunded'].map(s=>`<option ${o.paymentStatus===s?'selected':''}>${s}</option>`).join('')}</select></label>
        <label>Courier<input data-ship="${safe(uid)}|${safe(id)}" data-field="courier" value="${safe(o.courier||'')}"></label>
        <label>Tracking Number<input data-ship="${safe(uid)}|${safe(id)}" data-field="trackingId" value="${safe(o.trackingId||'')}"></label>
        <label>Expected Delivery<input type="date" data-ship="${safe(uid)}|${safe(id)}" data-field="expectedDate" value="${safe(o.expectedDate||'')}"></label>
      </div>
      <div class="acts"><button data-act="wa">WhatsApp</button><button data-act="call">Call</button><button data-act="copy">Copy address</button><button data-act="print">Print bill</button></div>
    </details>`).join('')||'<p>Is tab mein koi order nahi.</p>';
  document.querySelectorAll('#orderList details').forEach(d=>{d.ontoggle=()=>d.open?openOrders.add(d.dataset.key):openOrders.delete(d.dataset.key);});
}
function watch(){
  if(productWatch)productWatch.off();if(orderWatch)orderWatch.off();
  productWatch=db.ref('storefront/products');orderWatch=db.ref('storeOrders');
  productWatch.on('value',s=>{catalogue=s.val()||{};Object.entries(catalogue).forEach(([id,p])=>{p.id=id;});paint();});
  orderWatch.on('value',s=>{orders=s.val()||{};paint();});
}
auth.onAuthStateChanged(u=>{
  if(u&&u.email?.toLowerCase()===OWNER.toLowerCase()){$('who').textContent=u.email;$('loginPanel').hidden=true;$('adminPanel').hidden=false;watch();}
  else{$('adminPanel').hidden=true;$('loginPanel').hidden=false;$('who').textContent=u?'Access denied: '+u.email:'Not signed in';if(u)auth.signOut();}
});
$('login').onclick=()=>{const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});auth.signInWithPopup(provider).catch(e=>say(e.message));};
$('logout').onclick=()=>auth.signOut();
$('refresh').onclick=()=>db.ref('storefront/products').once('value').then(s=>{catalogue=s.val()||{};Object.entries(catalogue).forEach(([id,p])=>p.id=id);paint();say('Catalogue refreshed');}).catch(e=>say(e.message));
$('search').oninput=paint;$('orderSearch').oninput=renderOrders;
document.querySelectorAll('[data-tab]').forEach(t=>t.onclick=()=>{orderTab=t.dataset.tab;renderOrders();});

$('addProduct').onclick=async()=>{
  const name=$('newName').value.trim(),price=Number($('newPrice').value),mrp=Number($('newMrp').value)||price,stock=Math.max(0,Math.floor(Number($('newStock').value)||0));
  if(!name||!(price>0))return say('Product naam aur sahi selling price daalein.');
  if(mrp<price)return say('MRP selling price se kam nahi ho sakta.');
  const ref=db.ref('storefront/products').push(),button=$('addProduct');button.disabled=true;
  try{
    let image='';const file=$('newImage').files?.[0];if(file)image=await imageFileToDataUrl(file);
    await ref.set({id:ref.key,name,price,mrp,category:$('newCategory').value.trim()||'Clothing',sku:$('newSku').value.trim()||('KV-'+Date.now().toString(36).toUpperCase()),description:$('newDescription').value.trim(),stock,sizes:null,image,active:false,updatedAt:Date.now()});
    ['newName','newPrice','newMrp','newCategory','newSku','newStock','newDescription','newImage'].forEach(k=>$(k).value='');
    $('newStock').value='0';say('Product add ho gaya. Details/photo save hain. Publish karne ke liye product open karein.');
  }catch(err){say(err.message);}finally{button.disabled=false;}
};

$('products').addEventListener('click',async e=>{
  const settings=e.target.closest('[data-save-settings]');
  if(settings){
    const id=settings.dataset.saveSettings,fields=$('products').querySelectorAll(`[data-id="${CSS.escape(id)}"][data-field]`),data={};
    fields.forEach(el=>{data[el.dataset.field]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;});
    if(!String(data.name||'').trim())return say('Product name khaali nahi ho sakta.');
    data.name=String(data.name).trim();data.description=String(data.description||'').trim();data.category=String(data.category||'Clothing').trim()||'Clothing';data.sku=String(data.sku||'').trim();
    if(!Number.isFinite(data.price)||data.price<0||!Number.isFinite(data.mrp)||data.mrp<0||!Number.isFinite(data.discountValue)||data.discountValue<0||!Number.isFinite(data.reviewCount)||data.reviewCount<0)return say('Please enter valid values.');
    if(data.discountType==='percent'&&data.discountValue>100)return say('Discount cannot exceed 100%.');
    if(data.rating<1||data.rating>5)return say('Rating must be between 1 and 5.');
    if(data.mrp<data.price)return say('MRP should not be less than actual selling price.');
    const sizes={};$('products').querySelectorAll(`[data-owner="${CSS.escape(id)}"]`).forEach(el=>{if(el.value!=='')sizes[el.dataset.size]=Math.max(0,Math.floor(Number(el.value)||0));});
    const has=Object.keys(sizes).length>0;data.sizes=has?sizes:null;data.stock=has?Object.values(sizes).reduce((a,b)=>a+b,0):Math.max(0,Math.floor(data.stock||0));data.updatedAt=Date.now();
    try{await db.ref('storefront/products/'+id).update(data);say('Product settings saved successfully!');}catch(err){say(err.message);}
    return;
  }
  const imageBtn=e.target.closest('[data-save-image]');
  if(imageBtn){
    const id=imageBtn.dataset.saveImage,input=$('products').querySelector(`[data-image-url="${CSS.escape(id)}"]`),file=$('products').querySelector(`[data-image-file="${CSS.escape(id)}"]`)?.files?.[0],url=(input?.value||'').trim();
    if(!file&&url&&!/^https:\/\/.+/i.test(url))return say('Use a secure HTTPS image URL.');
    try{const image=file?await imageFileToDataUrl(file):url;await db.ref('storefront/products/'+id).update({image,updatedAt:Date.now()});say(file?'Photo upload aur save ho gayi':'Image URL save ho gaya');}catch(err){say(err.message);}
    return;
  }
  const del=e.target.closest('[data-delete]');
  if(del){const id=del.dataset.delete;if(confirm('Delete "'+(catalogue[id]?.name||id)+'" permanently?')){try{await db.ref('storefront/products/'+id).remove();say('Product deleted');}catch(err){say(err.message);}}return;}
  const active=e.target.closest('[data-active]');
  if(active){const id=active.dataset.active,p=catalogue[id];if(!p)return;try{await db.ref('storefront/products/'+id).update({active:!p.active,updatedAt:Date.now()});say('Product listing updated');}catch(err){say(err.message);}}
});

$('orderList').addEventListener('change',async e=>{
  const shipping=e.target.closest('[data-ship]');
  if(shipping){const [uid,id]=shipping.dataset.ship.split('|');try{await db.ref('storeOrders/'+uid+'/'+id).update({[shipping.dataset.field]:shipping.value.trim(),updatedAt:Date.now()});say('Shipping information saved');}catch(err){say(err.message);}return;}
  const status=e.target.closest('[data-order-status],[data-payment-status]');if(!status)return;
  const [uid,id]=(status.dataset.orderStatus||status.dataset.paymentStatus).split('|'),field=status.hasAttribute('data-order-status')?'status':'paymentStatus';
  try{await db.ref('storeOrders/'+uid+'/'+id).update({[field]:status.value,updatedAt:Date.now()});say('Order updated');}catch(err){say(err.message);}
});

$('exportOrders').onclick=()=>{
  const rows=Object.values(orders).flatMap(v=>Object.values(v||{}));
  const cols=['id','createdAt','customer.name','customer.email','customer.phone','total','paymentMethod','paymentStatus','status'];
  const val=(o,k)=>k.split('.').reduce((x,p)=>x?.[p],o)??'';
  const csv=[cols.join(','),...rows.map(o=>cols.map(k=>'"'+String(val(o,k)).replace(/"/g,'""')+'"').join(','))].join('\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='kaushal-vastralaya-orders.csv';a.click();URL.revokeObjectURL(url);
};
})();

/* ===== Extra features (pehle admin-extra.js) ===== */
(()=>{
'use strict';
const $=id=>document.getElementById(id),db=firebase.database(),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
let P={},O={},coupons={},seen=null;
const msg=t=>{$('toast').textContent=t;$('toast').style.display='block';setTimeout(()=>{$('toast').style.display='none';},3000);},flat=()=>Object.values(O).flatMap(v=>Object.values(v||{}));
$('adminPanel').insertAdjacentHTML('afterbegin',`<section class="panel"><h2>Aaj ka hisaab</h2><div id="axStats"></div></section>
<section class="panel"><h2>Offers aur Banner</h2><div class="add-row"><input id="axNote" placeholder="Shop par announcement"><button id="axNoteSave">Save banner</button></div>
<div class="add-row"><input id="axCode" placeholder="Coupon code"><input id="axValue" type="number" placeholder="% off"><input id="axMin" type="number" placeholder="Minimum order ₹"><button id="axAdd">Add coupon</button></div><div id="axCoupons"></div>
<div class="add-row"><button id="axCsv">Products CSV</button></div></section>`);
function draw(){
  const today=flat().filter(o=>o.status!=='Cancelled'&&new Date(o.createdAt).toDateString()===new Date().toDateString());
  const sold={};flat().filter(o=>o.status!=='Cancelled').forEach(o=>(o.items||[]).forEach(x=>sold[x.name]=(sold[x.name]||0)+x.qty));
  const low=Object.values(P).filter(p=>p.stock<=5);
  $('axStats').innerHTML=`<p><b>${today.length}</b> orders · <b>${money(today.reduce((n,o)=>n+Number(o.total||0),0))}</b></p>
  <p>🏆 Top bikne wale: ${Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>esc(x[0])+' ('+x[1]+')').join(', ')||'—'}</p>
  <p>⚠️ Kam stock: ${low.map(p=>esc(p.name)+' ('+Number(p.stock||0)+')').join(', ')||'Sab theek'}</p>`;
  $('axCoupons').innerHTML=Object.entries(coupons).map(([k,c])=>`<button data-del-coupon="${esc(k)}">${esc(k)} · ${Number(c.value)}${c.type==='percent'?'%':'₹'} ✕</button>`).join(' ');
}
firebase.auth().onAuthStateChanged(u=>{if(u?.email?.toLowerCase()!=='harshitkaushal9129@gmail.com')return;
  db.ref('storefront/products').on('value',s=>{P=s.val()||{};draw();});
  db.ref('storeOrders').on('value',s=>{O=s.val()||{};const n=flat().length;if(seen!==null&&n>seen){msg('🔔 Naya order aaya!');navigator.vibrate?.(300);}seen=n;draw();});
  db.ref('storefront/meta').on('value',s=>{coupons=s.val()?.coupons||{};$('axNote').value=s.val()?.announcement||'';draw();});
});
const run=p=>p.then(()=>msg('Ho gaya')).catch(e=>msg(e.message));
$('axNoteSave').onclick=()=>run(db.ref('storefront/meta/announcement').set($('axNote').value.trim()));
$('axAdd').onclick=()=>{const k=$('axCode').value.trim().toUpperCase(),v=Number($('axValue').value);if(!/^[A-Z0-9]{3,15}$/.test(k)||!(v>0&&v<=100))return msg('Sahi code aur % daalein');run(db.ref('storefront/meta/coupons/'+k).set({type:'percent',value:v,minOrder:Number($('axMin').value)||0,active:true}));};
$('axCoupons').onclick=e=>{const k=e.target.dataset.delCoupon;if(k&&confirm(k+' hatayein?'))run(db.ref('storefront/meta/coupons/'+k).remove());};
$('axCsv').onclick=()=>{const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+[['Name','SKU','Price','Stock'],...Object.values(P).map(p=>[p.name,p.sku,p.price,p.stock])].map(r=>r.map(q).join(',')).join('\n')]));a.download='products.csv';a.click();};
new MutationObserver(()=>{$('products').querySelectorAll('[data-delete]').forEach(b=>b.insertAdjacentHTML('afterend',`<button type="button" data-copy="${esc(b.dataset.delete)}">Duplicate</button>`));}).observe($('products'),{childList:true});
$('products').addEventListener('click',e=>{const p=P[e.target.dataset.copy];if(!p)return;const r=db.ref('storefront/products').push();run(r.set({...p,id:r.key,name:p.name+' (copy)',sku:(p.sku||'KV')+'-C',active:false}));});
$('orderList').addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const [uid,id]=b.closest('details').dataset.key.split('|'),o=O[uid]?.[id];if(!o)return;
  const c=o.customer||{},ph=String(c.phone||'').replace(/\D/g,'').slice(-10),text=`Namaste ${c.name||''}, aapka order ${o.id} (${money(o.total)}) abhi "${o.status}" hai. - Kaushal Vastralaya`;
  if(b.dataset.act==='wa')window.open(`https://wa.me/91${ph}?text=${encodeURIComponent(text)}`,'_blank','noopener');
  if(b.dataset.act==='call')location.href='tel:'+ph;
  if(b.dataset.act==='copy')navigator.clipboard.writeText([c.name,c.phone,c.address,c.state,c.pincode].filter(Boolean).join(', ')).then(()=>msg('Address copy ho gaya'));
  if(b.dataset.act==='print'){const w=window.open('');if(!w)return msg('Popup allow karein');w.document.write(`<title>Bill ${esc(o.id)}</title><h2>Kaushal Vastralaya</h2><p>${esc(o.id)}<br>${esc(c.name)}, ${esc(c.phone)}<br>${esc(c.address)} ${esc(c.pincode)}</p><table border="1" cellpadding="6">${(o.items||[]).map(x=>`<tr><td>${esc(x.name)} ${esc(x.size)}</td><td>${Number(x.qty)}</td><td>${money(x.price*x.qty)}</td></tr>`).join('')}</table><p>Discount: ${money(o.discount)}<br><b>Total: ${money(o.total)}</b></p>`);w.document.close();w.print();}
});
$('orderList').addEventListener('change',async e=>{
  const key=e.target.dataset.orderStatus;if(!key)return;
  const prev=[...e.target.options].find(x=>x.defaultSelected)?.value||'New',next=e.target.value,[uid,id]=key.split('|'),o=O[uid]?.[id];if(!o)return;
  const take=prev==='New'&&!['New','Cancelled'].includes(next),give=next==='Cancelled';if(!take&&!give)return;
  try{
    const flag=await db.ref(`storeOrders/${uid}/${id}/stockDeducted`).transaction(v=>take?(v?undefined:true):(v?false:undefined));if(!flag.committed)return;
    for(const x of o.items||[]){const d=(take?-1:1)*Number(x.qty||0);await db.ref('storefront/products/'+x.productId).transaction(p=>{if(!p)return p;p.stock=Math.max(0,Number(p.stock||0)+d);if(x.size&&p.sizes)p.sizes[x.size]=Math.max(0,Number(p.sizes[x.size]||0)+d);return p;});}
    msg(take?'Stock ghata diya':'Stock wapas jod diya');
  }catch(err){msg(err.message);}
});
})();

/* ===== Product tools, reports ===== */
(()=>{
'use strict';
const box=$('products');
box.insertAdjacentHTML('beforebegin',`<div class="add-row"><select id="fCategory"><option value="">Sabhi category</option></select><select id="fStatus"><option value="">Sabhi status</option><option value="live">Published</option><option value="draft">Draft</option><option value="low">Kam stock</option><option value="out">Out of stock</option></select><select id="fSort"><option value="new">Naye pehle</option><option value="name">Naam A-Z</option><option value="low">Kam stock pehle</option><option value="price">Mehenge pehle</option></select></div><div class="add-row"><button id="bAll">Sab select</button><button id="bClose">Sab band karein</button><button data-bulk="publish">Publish</button><button data-bulk="unpublish">Unpublish</button><button data-bulk="discount">Discount %</button><button data-bulk="feature">Featured</button><button data-bulk="delete">Delete</button></div>`);
$('adminPanel').insertAdjacentHTML('beforeend',`<section class="panel"><h2>Reports</h2><div id="week"></div><h3>Top customers</h3><div id="customers"></div><div class="add-row"><button id="ordersCsv">Orders CSV</button><button id="backup">Products backup (JSON)</button></div></section>`);
['fCategory','fStatus','fSort'].forEach(k=>$(k).onchange=()=>paint());
box.addEventListener('toggle',e=>{const d=e.target;if(d.dataset.pid)d.open?openProducts.add(d.dataset.pid):openProducts.delete(d.dataset.pid);},true);
box.addEventListener('change',e=>{const k=e.target.dataset.pickProduct;if(k)e.target.checked?picked.add(k):picked.delete(k);});
$('bAll').onclick=()=>{box.querySelectorAll('[data-pick-product]').forEach(c=>{c.checked=true;picked.add(c.dataset.pickProduct);});};
$('bClose').onclick=()=>{openProducts.clear();box.querySelectorAll('details').forEach(d=>d.open=false);};
document.querySelectorAll('[data-bulk]').forEach(b=>b.onclick=async()=>{
  const ids=[...picked].filter(id=>catalogue[id]),act=b.dataset.bulk;if(!ids.length)return say('Pehle product select karein');
  let value;if(act==='discount'){value=Number(prompt('Kitne % discount? (0 = hatayein)'));if(!(value>=0&&value<=90))return say('0 se 90 ke beech daalein');}
  if(!confirm(ids.length+' products par "'+b.textContent+'" lagayein?'))return;
  const up={};ids.forEach(id=>{if(act==='delete')up[id]=null;else if(act==='discount'){up[id+'/discountType']='percent';up[id+'/discountValue']=value;up[id+'/discountEnabled']=value>0;}else if(act==='feature')up[id+'/featured']=true;else up[id+'/active']=act==='publish';});
  try{await db.ref('storefront/products').update(up);picked.clear();paint();say('Ho gaya');}catch(err){say(err.message);}
});
const rows=()=>Object.values(orders).flatMap(v=>Object.values(v||{}));
function report(){
  const good=rows().filter(o=>o.status!=='Cancelled');
  const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return{d,total:good.filter(o=>new Date(o.createdAt).toDateString()===d.toDateString()).reduce((n,o)=>n+Number(o.total||0),0)};});
  const max=Math.max(1,...days.map(x=>x.total));
  $('week').innerHTML='<div class="bars">'+days.map(x=>`<div><small>${money(x.total)}</small><i style="height:${x.total/max*90}px"></i><small>${x.d.getDate()}/${x.d.getMonth()+1}</small></div>`).join('')+'</div>';
  const c={};good.forEach(o=>{const k=o.customer?.phone||'—';c[k]=c[k]||{name:o.customer?.name,n:0,t:0};c[k].n++;c[k].t+=Number(o.total||0);});
  $('customers').innerHTML=Object.entries(c).sort((a,b)=>b[1].t-a[1].t).slice(0,5).map(([k,v])=>`<p>${safe(v.name)} (${safe(k)}) · ${v.n} orders · ${money(v.t)}</p>`).join('')||'<p>Abhi koi order nahi.</p>';
}
new MutationObserver(report).observe($('orderList'),{childList:true});
const save=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click();};
$('ordersCsv').onclick=()=>{const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};save('orders.csv','\ufeff'+[['Order','Date','Name','Phone','Total','Status'],...rows().map(o=>[o.id,new Date(o.createdAt).toLocaleDateString('en-IN'),o.customer?.name,o.customer?.phone,o.total,o.status])].map(r=>r.map(q).join(',')).join('\n'));};
$('backup').onclick=()=>save('products-backup.json',JSON.stringify(catalogue,null,2));
})();

/* ===== Photos, offer, CSV import, profit, khata ===== */
(()=>{
'use strict';
$('adminPanel').insertAdjacentHTML('beforeend',`<section class="panel"><h2>Festival offer (tareekh ke saath)</h2><div class="add-row"><input id="ofText" placeholder="Offer ka message"><input id="ofFrom" type="date"><input id="ofTo" type="date"><button id="ofSave">Save offer</button></div></section>
<section class="panel"><h2>CSV se products jodein</h2><p>Har line: naam,price,category,stock (pehli line heading)</p><input type="file" id="csvIn" accept=".csv"></section>
<section class="panel"><h2>Munafa (profit)</h2><div class="add-row"><select id="cpProduct"></select><input id="cpValue" type="number" min="0" placeholder="Kharid daam ₹"><button id="cpSave">Save</button></div><p id="profit"></p></section>
<section class="panel"><h2>Udhaar khata</h2><div class="add-row"><input id="khName" placeholder="Customer naam"><input id="khPhone" placeholder="Phone"><input id="khAmount" type="number" placeholder="Udhaar +, jama -"><button id="khAdd">Entry jodein</button></div><div id="khList"></div></section>`);
let cost={},khata={};
const run=p=>p.then(()=>say('Ho gaya')).catch(e=>say(e.message));
function profit(){
  let total=0,missing=0;Object.values(orders).flatMap(v=>Object.values(v||{})).filter(o=>o.status==='Delivered').forEach(o=>(o.items||[]).forEach(x=>{cost[x.productId]!=null?total+=(x.price-cost[x.productId])*x.qty:missing+=x.qty;}));
  $('profit').textContent='Delivered orders par munafa (discount se pehle): '+money(total)+(missing?' · '+missing+' item ka kharid daam baaki':'');
  const sel=$('cpProduct'),old=sel.value;sel.replaceChildren(...Object.values(catalogue).map(p=>new Option(p.name+(cost[p.id]!=null?' ('+money(cost[p.id])+')':''),p.id)));if(old)sel.value=old;
}
function ledger(){const bal={};Object.values(khata).forEach(e=>{const k=e.phone||e.name;bal[k]=bal[k]||{name:e.name,t:0};bal[k].t+=e.amount;});$('khList').innerHTML=Object.entries(bal).filter(x=>x[1].t).map(([k,v])=>`<p>${safe(v.name)} (${safe(k)}): <b>${money(v.t)}</b></p>`).join('')||'<p>Koi baaki nahi.</p>';}
new MutationObserver(profit).observe($('orderList'),{childList:true});
firebase.auth().onAuthStateChanged(u=>{if(u?.email?.toLowerCase()!=='harshitkaushal9129@gmail.com')return;
  const fail=e=>say('Profit/khata ke liye Firebase rules chahiye: '+e.message);
  db.ref('adminData/cost').on('value',s=>{cost=s.val()||{};profit();},fail);db.ref('adminData/khata').on('value',s=>{khata=s.val()||{};ledger();},fail);
  db.ref('storefront/meta/offer').on('value',s=>{const o=s.val()||{};$('ofText').value=o.text||'';$('ofFrom').value=o.from||'';$('ofTo').value=o.to||'';});
});
$('ofSave').onclick=()=>{const text=$('ofText').value.trim(),from=$('ofFrom').value,to=$('ofTo').value;if(text&&(!from||!to||from>to))return say('Sahi tareekh daalein');run(db.ref('storefront/meta/offer').set(text?{text,from,to}:null));};
$('cpSave').onclick=()=>{const id=$('cpProduct').value,v=$('cpValue').value;if(id&&v!=='')run(db.ref('adminData/cost/'+id).set(Number(v)));};
$('khAdd').onclick=()=>{const name=$('khName').value.trim(),amount=Number($('khAmount').value);if(!name||!amount)return say('Naam aur amount daalein');run(db.ref('adminData/khata').push({name,phone:$('khPhone').value.trim(),amount,at:Date.now()}));$('khAmount').value='';};
$('csvIn').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;const up={};
  (await f.text()).split(/\r?\n/).slice(1).forEach(line=>{const [name,price,category,stock]=line.split(',').map(x=>x?.trim());if(!name||!(Number(price)>0))return;const id=db.ref('storefront/products').push().key;up[id]={id,name,price:Number(price),mrp:Number(price),category:category||'Clothing',stock:Math.max(0,Math.floor(Number(stock)||0)),sku:'KV-'+id.slice(-6),active:false,updatedAt:Date.now()};});
  const n=Object.keys(up).length;e.target.value='';if(n&&confirm(n+' products draft mein jodein?'))run(db.ref('storefront/products').update(up));else if(!n)say('CSV mein sahi line nahi mili');
};
new MutationObserver(()=>{$('products').querySelectorAll('.image-editor').forEach(box=>{const id=box.querySelector('[data-save-image]')?.dataset.saveImage;if(!id||box.querySelector('textarea'))return;box.insertAdjacentHTML('beforeend',`<label>Aur photo URL (har line mein ek)</label><textarea rows="3">${safe((catalogue[id]?.photos||[]).join('\n'))}</textarea><button type="button" data-photos="${safe(id)}">Save photos</button>`);});}).observe($('products'),{childList:true});
$('products').addEventListener('click',e=>{const id=e.target.dataset.photos;if(!id)return;const urls=e.target.previousElementSibling.value.split('\n').map(x=>x.trim()).filter(x=>x.startsWith('https://')).slice(0,5);run(db.ref('storefront/products/'+id+'/photos').set(urls.length?urls:null));});
})();

/* ===== Admin phone notification ===== */
(()=>{
'use strict';
$('adminPanel').insertAdjacentHTML('afterbegin','<div class="add-row"><button id="adBell">🔔 Order aur stock notification chalu karein</button></div>');
const notify=async(title,body)=>{if(window.Notification?.permission!=='granted')return;try{const r=await navigator.serviceWorker?.getRegistration();r?r.showNotification(title,{body}):new Notification(title,{body});}catch{}};
$('adBell').onclick=async()=>{await window.Notification?.requestPermission();notify('Kaushal Vastralaya','Notification chalu');};
let count=null,stock={};
firebase.auth().onAuthStateChanged(u=>{if(u?.email?.toLowerCase()!=='harshitkaushal9129@gmail.com')return;
  db.ref('storeOrders').on('value',s=>{const n=Object.values(s.val()||{}).reduce((a,v)=>a+Object.keys(v).length,0);if(count!==null&&n>count)notify('Naya order','Admin mein dekhein');count=n;});
  db.ref('storefront/products').on('value',s=>{Object.entries(s.val()||{}).forEach(([k,p])=>{const q=Number(p.stock||0);if(stock[k]>5&&q<=5)notify('Kam stock',p.name+': '+q+' bacha');stock[k]=q;});});
});
})();
