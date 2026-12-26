(()=>{
'use strict';
const $=id=>document.getElementById(id);
const OWNER='harshitkaushal9129@gmail.com';
const app=firebase.apps.length?firebase.app():firebase.initializeApp(window.KV_FIREBASE_CONFIG);
const auth=app.auth(),db=app.database();
let catalogue={},allOrders={},activeTab='active';
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const say=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800);};
const discounted=p=>{const price=Number(p.price||0);return Number(p.offerPrice||p.salePrice||price)};
function setMsg(m){$('message').textContent=m;}
function showAdmin(user){
 $('who').textContent=user.email||'Admin';
 $('loginPanel').hidden=true;$('adminPanel').hidden=false;
 db.ref('storefront/products').on('value',s=>{catalogue=s.val()||{};renderProducts();fillBillItems();updateStats();});
 db.ref('storeOrders').on('value',s=>{allOrders=s.val()||{};renderOrders();updateStats();});
}
// erp=true: ERP ne abhi ye sale import nahi ki, isliye erpStock bhi saath badlo (import par dobara na ghate)
async function adjust(items,sign,erp){const done=[];try{for(const x of items){const r=await db.ref('storefront/products/'+x.productId).transaction(p=>{if(!p)return p;const q=sign*Number(x.qty),z=x.size&&p.sizes&&p.sizes[x.size]!=null;const n=Number(p.stock||0)+q,m=z?Number(p.sizes[x.size])+q:0;if(n<0||m<0)return;p.stock=n;if(erp&&p.erpStock!==undefined)p.erpStock=Number(p.erpStock)+q;if(z)p.sizes[x.size]=m;return p;});if(!r.committed||(sign<0&&!r.snapshot.exists()))throw Error(x.name+' ka stock kam hai');done.push(x);}}catch(e){if(done.length)await adjust(done,-sign,erp);throw e;}}
function renderProducts(){
 const list=Object.values(catalogue).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 const q=($('search').value||'').toLowerCase();
 $('products').innerHTML=list.filter(p=>(p.name+' '+(p.sku||'')+' '+(p.category||'')).toLowerCase().includes(q)).map(p=>`<article class="product-card"><div class="product-thumb">${p.image?`<img src="${safe(p.image)}" alt="">`:'<span>KV</span>'}</div><div class="product-info"><small>${safe(p.category||'GENERAL')} · ${safe(p.sku||'NO SKU')}</small><h3>${safe(p.name)}</h3><strong>${money(discounted(p))}</strong>${Number(p.mrp)>discounted(p)?` <s>${money(p.mrp)}</s> ${Math.round((1-discounted(p)/p.mrp)*100)}% off`:''}${p.rating?` ⭐ ${Number(p.rating).toFixed(1)}`:''} <span>Stock: ${Number(p.stock||0)}</span><div class="card-actions"><button data-edit="${safe(p.id)}">Edit</button><button class="danger" data-delete="${safe(p.id)}">Delete</button></div></div></article>`).join('')||'<p class="empty">No products found.</p>';
}
function updateStats(){
 const ps=Object.values(catalogue),os=Object.values(allOrders).flatMap(v=>Object.values(v||{}));
 $('count').textContent=ps.length;$('units').textContent=ps.reduce((n,p)=>n+Number(p.stock||0),0);$('out').textContent=ps.filter(p=>Number(p.stock||0)<=0).length;
 $('orders').textContent=os.length;$('revenue').textContent=money(os.filter(o=>o.status!=='Cancelled').reduce((n,o)=>n+Number(o.total||0),0));
 $('pendingPayments').textContent=os.filter(o=>o.status!=='Cancelled'&&!String(o.paymentStatus||'').toLowerCase().includes('paid')).length;
}
function fillBillItems(){const sel=$('cbItem'),old=sel.value;sel.innerHTML=Object.values(catalogue).map(p=>`<option value="${safe(p.id)}">${safe(p.name)} · ${money(discounted(p))} · stock ${Number(p.stock||0)}</option>`).join('');if(catalogue[old])sel.value=old;}
let cart=[];
function drawCart(){const total=cart.reduce((n,x)=>n+x.price*x.qty,0);$('cbList').innerHTML=cart.map((x,i)=>`<div class="bill-line"><span>${safe(x.name)} × ${x.qty}</span><span>${money(x.price*x.qty)} <button data-rm="${i}">×</button></span></div>`).join('')+(cart.length?`<div class="bill-line"><b>Total</b><b>${money(total)}</b></div>`:'');}
$('cbAdd').onclick=()=>{const p=catalogue[$('cbItem').value],qty=Math.floor(+$('cbQty').value);if(!p||qty<1)return say('Item aur quantity check karein');if(qty>Number(p.stock||0))return say('Stock available nahi hai');const found=cart.find(x=>x.productId===p.id);if(found){if(found.qty+qty>Number(p.stock||0))return say('Stock available nahi hai');found.qty+=qty;}else cart.push({productId:p.id,name:p.name,qty,price:discounted(p)});drawCart();};
$('cbList').onclick=e=>{if(e.target.dataset.rm!==undefined){cart.splice(+e.target.dataset.rm,1);drawCart();}};
$('cbSave').onclick=async()=>{if(!cart.length)return say('Bill khaali hai');try{await adjust(cart,-1,true);
const ref=db.ref('storeOrders/counter').push();await ref.set({id:'CB-'+Date.now().toString(36).toUpperCase(),createdAt:Date.now(),customer:{name:$('cbName').value.trim()||'Counter customer',phone:$('cbPhone').value.trim()},items:cart,total:cart.reduce((n,x)=>n+x.price*x.qty,0),status:'Delivered',paymentStatus:'Paid',paymentMethod:'Counter',stockDeducted:true});cart=[];drawCart();say('Bill save ho gaya');}catch(e){say(e.message);}};
const SIZES=['S','M','L','XL','XXL'];
const FIELDS={newName:'name',newPrice:'price',newMrp:'mrp',newCategory:'category',newSku:'sku',newStock:'stock',newDescription:'description',newBadge:'badge',newReviews:'reviewCount'};
let editId=null,opened={},saving=false;
const stockKey=()=>[$('newStock').value,...SIZES.map(s=>$('size'+s).value)].join('|');
let mainPhoto='',swipe=[],loading=false;
const MAX_SWIPE=4;
const thumb=(src,buttons)=>`<div style="flex:0 0 auto;text-align:center;scroll-snap-align:start"><img src="${safe(src)}" alt="" style="width:96px;height:120px;object-fit:cover;border-radius:10px;display:block;margin:auto">${buttons}</div>`;
function drawPhotos(){
 $('mainPreview').innerHTML=mainPhoto?thumb(mainPhoto,'<button type="button" data-drop-main>Hatayein</button>'):'';
 $('photoList').innerHTML=swipe.map((src,i)=>thumb(src,`<small>Swipe ${i+1}</small><br><button type="button" data-left="${i}" aria-label="Pehle layein" ${i?'':'disabled'}>◀</button> <button type="button" data-drop="${i}" aria-label="Hatayein">✕</button>`)).join('');
}
function addSwipe(src){if(swipe.length>=MAX_SWIPE)return say('Sirf '+MAX_SWIPE+' swipe photos');if(!swipe.includes(src))swipe.push(src);drawPhotos();}
// Photo ko chhota karta hai taaki database bhaari na ho
const shrink=f=>new Promise((ok,no)=>{const img=new Image(),u=URL.createObjectURL(f);img.onload=()=>{const k=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',0.72));};img.onerror=()=>{URL.revokeObjectURL(u);no(Error(f.name+' photo nahi khuli'));};img.src=u;});
function resetForm(){
 editId=null;opened={};
 [...Object.keys(FIELDS),'newDiscount','newImageUrl','newImage','swipeUrl','swipeImages',...SIZES.map(s=>'size'+s)].forEach(k=>$(k).value='');
 $('newStock').value=0;$('newRating').value='0';$('newFeatured').checked=false;$('newActive').checked=true;
 $('cancelEdit').hidden=true;mainPhoto='';swipe=[];drawPhotos();
 $('formTitle').textContent='Naya product';$('addProduct').textContent='+ Add Product';
}
function calcDiscount(){const m=+$('newMrp').value,p=+$('newPrice').value;$('newDiscount').value=m>p&&$('newPrice').value!==''?Math.round((1-p/m)*100):'';}
function editProduct(id){
 const p=catalogue[id];if(!p)return;
 resetForm();editId=id;
 Object.entries(FIELDS).forEach(([k,f])=>$(k).value=p[f]??'');
 $('newPrice').value=discounted(p);$('newStock').value=Number(p.stock||0);
 SIZES.forEach(s=>$('size'+s).value=p.sizes?.[s]??'');
 const r=String(Number(p.rating||0));
 if(![...$('newRating').options].some(o=>o.value===r))$('newRating').add(new Option('★ '+r,r));
 $('newRating').value=r;$('newFeatured').checked=!!p.featured;$('newActive').checked=p.active!==false;
 const all=[...new Set([p.image,...Object.values(p.images||{})].filter(Boolean))];mainPhoto=all[0]||'';swipe=all.slice(1,MAX_SWIPE+1);drawPhotos();$('cancelEdit').hidden=false;
 calcDiscount();opened={stock:stockKey()};
 $('formTitle').textContent='Edit: '+p.name;$('addProduct').textContent='Save changes';
 $('formTitle').scrollIntoView({behavior:'smooth',block:'start'});
}
$('newMrp').oninput=$('newPrice').oninput=calcDiscount;
$('newDiscount').oninput=()=>{const m=+$('newMrp').value,d=+$('newDiscount').value;if(!(m>0))return say('Pehle MRP bharein');if(d>=0&&d<100)$('newPrice').value=Math.round(m*(1-d/100));};
async function pick(input,add){const files=[...input.files];loading=true;try{for(const f of files)add(await shrink(f));}catch(e){say(e.message);}finally{loading=false;input.value='';}}
function link(input,add){const u=input.value.trim();if(/^https?:\/\//.test(u)){add(u);input.value='';}else if(u)say('Link https:// se shuru hona chahiye');}
const setMain=src=>{mainPhoto=src;drawPhotos();};
$('newImage').onchange=()=>pick($('newImage'),setMain);
$('swipeImages').onchange=()=>pick($('swipeImages'),addSwipe);
$('newImageUrl').onchange=()=>link($('newImageUrl'),setMain);
$('swipeUrl').onchange=()=>link($('swipeUrl'),addSwipe);
$('mainPreview').onclick=e=>{if(e.target.dataset.dropMain===undefined)return;mainPhoto='';drawPhotos();};
$('photoList').onclick=e=>{const d=e.target.dataset.drop,l=e.target.dataset.left;if(d!==undefined)swipe.splice(+d,1);else if(l!==undefined)swipe.splice(+l-1,0,...swipe.splice(+l,1));else return;drawPhotos();};
$('cancelEdit').onclick=resetForm;
$('addProduct').onclick=async()=>{
 if(saving)return;
 if(loading)return say('Photos taiyaar ho rahi hain, ek second rukein');
 const name=$('newName').value.trim(),price=Number($('newPrice').value);
 if(!name||$('newPrice').value===''||!(price>=0))return say('Product name aur price bharein');

 const id=editId||db.ref('storefront/products').push().key,isEdit=!!editId;
 if(isEdit&&!catalogue[id]){resetForm();return say('Yeh product delete ho chuka hai');}
 saving=true;
 try{
  const data={id,name,price,mrp:Number($('newMrp').value||price),category:$('newCategory').value.trim(),sku:$('newSku').value.trim(),description:$('newDescription').value.trim(),badge:$('newBadge').value.trim(),rating:Number($('newRating').value),reviewCount:Number($('newReviews').value||0),featured:$('newFeatured').checked,active:$('newActive').checked};
  if(!isEdit||stockKey()!==opened.stock){
   const sizes={};SIZES.forEach(s=>{if($('size'+s).value!=='')sizes[s]=Number($('size'+s).value);});
   const has=Object.keys(sizes).length>0;
   data.sizes=has?sizes:null;
   data.stock=has?Object.values(sizes).reduce((a,b)=>a+b,0):Number($('newStock').value||0);
  }
  const all=[...new Set([mainPhoto,...swipe].filter(Boolean))];data.image=all[0]||'';data.images=all.length>1?all:null;
  if(isEdit){data.offerPrice=null;data.salePrice=null;data.updatedAt=Date.now();}else data.createdAt=Date.now();
  await db.ref('storefront/products/'+id).update(data);
  resetForm();say(isEdit?'Product update ho gaya':'Product add ho gaya');
 }catch(e){say(e.message);}finally{saving=false;}
};
$('products').onclick=async e=>{
 const del=e.target.dataset.delete;
 if(del){if(confirm('Is product ko delete karein?')){try{await db.ref('storefront/products/'+del).remove();if(editId===del)resetForm();}catch(err){say(err.message);}}return;}
 const id=e.target.closest('.product-card')?.querySelector('[data-edit]')?.dataset.edit;
 if(id)editProduct(id);
};
function flattenOrders(){return Object.entries(allOrders).flatMap(([uid,orders])=>Object.entries(orders||{}).map(([key,o])=>({...o,_uid:uid,_key:key}))).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));}
function renderOrders(){const q=($('orderSearch').value||'').toLowerCase();const all=flattenOrders();const filtered=all.filter(o=>{const st=String(o.status||'New').toLowerCase();const tab=activeTab==='active'? !['delivered','cancelled'].includes(st):st===activeTab;return tab&&JSON.stringify(o).toLowerCase().includes(q);});document.querySelectorAll('[data-tab]').forEach(b=>{const key=b.dataset.tab;b.classList.toggle('active',key===activeTab);const count=all.filter(o=>key==='active'?!['delivered','cancelled'].includes(String(o.status||'New').toLowerCase()):String(o.status||'').toLowerCase()===key).length;b.querySelector('b').textContent=count;});$('orderList').innerHTML=filtered.map(o=>`<article class="order-card"><div><b>${safe(o.id||o._key)}</b><strong>${money(o.total)}</strong></div><p>${safe(o.customer?.name||'Customer')} · ${safe(o.customer?.phone||'')} · ${new Date(o.createdAt||Date.now()).toLocaleString('en-IN')}</p><p>${(o.items||[]).map(x=>safe(x.name)+' × '+Number(x.qty||0)).join(' · ')}</p><div class="order-actions"><span>${safe(o.paymentStatus||'Payment pending')}</span><select data-status="${safe(o._uid+'/'+o._key)}">${['New','Confirmed','Packed','Shipped','Delivered','Cancelled'].map(v=>`<option ${(o.status==='Processing'?'Confirmed':o.status||'New')===v?'selected':''}>${v}</option>`).join('')}</select><button data-paid="${safe(o._uid+'/'+o._key)}">Mark Paid</button></div>${o.utr?`<p>UTR: ${safe(o.utr)}</p>`:''}<div class="add-row">${[['courier','Courier'],['trackingId','Tracking no.'],['expectedDate','Delivery date']].map(([f,l])=>`<input data-f="${f}" ${f==='expectedDate'?'type="date"':''} placeholder="${l}" aria-label="${l}" value="${safe(o[f]||'')}">`).join('')}<button data-ship="${safe(o._uid+'/'+o._key)}">Shipment save</button></div></article>`).join('')||'<p class="empty">Is tab mein order nahi hai.</p>';}
const isSized=x=>{const z=catalogue[x.productId]?.sizes;return !!z&&!Array.isArray(z);};
$('orderList').onchange=async e=>{const path=e.target.dataset.status;if(!path)return;const st=e.target.value,up={status:st,updatedAt:Date.now()};try{
 const o=(await db.ref('storeOrders/'+path).once('value')).val();if(!o)return;
 const imported=!!o.erpImportedAt&&!o.erpSkipped;
 // ERP size-wise stock nahi badalta, isliye size wale item yahin se ghatte/badhte hain
 const mine=(o.items||[]).filter(x=>!imported||isSized(x));
 if(st==='Cancelled'){
  if(o.stockDeducted){await adjust(mine,1,!imported);up.stockDeducted=false;}
  if(!imported){up.erpImportedAt=Date.now();up.erpSkipped=true;}
 }else{
  if(o.erpSkipped){up.erpImportedAt=null;up.erpSkipped=null;}
  if(st!=='New'&&!o.stockDeducted){await adjust(mine,-1,!imported);up.stockDeducted=true;}
 }
 await db.ref('storeOrders/'+path).update(up);
 if(st==='Cancelled'&&imported)alert('Ye order ERP mein ja chuka hai. ERP mein iska WEB- invoice delete karein.');
}catch(err){say(err.message);renderOrders();}};
$('orderList').onclick=async e=>{const sh=e.target.dataset.ship;if(sh){const up={updatedAt:Date.now()};e.target.parentElement.querySelectorAll('[data-f]').forEach(i=>up[i.dataset.f]=i.value.trim());try{await db.ref('storeOrders/'+sh).update(up);say('Shipment save ho gaya');}catch(err){say(err.message);}return;}const path=e.target.dataset.paid;if(path){const [u,k]=path.split('/');await db.ref('storeOrders/'+u+'/'+k).update({paymentStatus:'Paid · Verified'});say('Payment updated');}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;renderOrders();});
$('search').oninput=renderProducts;$('orderSearch').oninput=renderOrders;$('refresh').onclick=()=>{db.ref('storefront/products').once('value');db.ref('storeOrders').once('value');say('Data refresh ho gaya');};
$('exportOrders').onclick=()=>{const rows=[['Order ID','Customer','Phone','Total','Status','Payment'] ,...flattenOrders().map(o=>[o.id||o._key,o.customer?.name||'',o.customer?.phone||'',o.total||0,o.status||'',o.paymentStatus||''])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='kaushal-orders.csv';a.click();URL.revokeObjectURL(a.href);};
$('login').onclick=async()=>{try{await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());}catch(e){setMsg(e.message);}};
$('logout').onclick=()=>auth.signOut();
auth.onAuthStateChanged(u=>{if(!u){$('who').textContent='Not signed in';$('adminPanel').hidden=true;$('loginPanel').hidden=false;return;}if((u.email||'').toLowerCase()!==OWNER){auth.signOut();setMsg('Access denied. Authorized admin account required.');return;}showAdmin(u);});
})();
