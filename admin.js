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
function renderProducts(){
 const list=Object.values(catalogue).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 const q=($('search').value||'').toLowerCase();
 $('products').innerHTML=list.filter(p=>(p.name+' '+(p.sku||'')+' '+(p.category||'')).toLowerCase().includes(q)).map(p=>`<article class="product-card"><div class="product-thumb">${p.image?`<img src="${safe(p.image)}" alt="">`:'<span>KV</span>'}</div><div class="product-info"><small>${safe(p.category||'GENERAL')} · ${safe(p.sku||'NO SKU')}</small><h3>${safe(p.name)}</h3><strong>${money(discounted(p))}</strong><span>Stock: ${Number(p.stock||0)}</span><div class="card-actions"><button data-edit="${safe(p.id)}">Edit</button><button class="danger" data-delete="${safe(p.id)}">Delete</button></div></div></article>`).join('')||'<p class="empty">No products found.</p>';
}
function updateStats(){
 const ps=Object.values(catalogue),os=Object.values(allOrders).flatMap(v=>Object.values(v||{}));
 $('count').textContent=ps.length;$('units').textContent=ps.reduce((n,p)=>n+Number(p.stock||0),0);$('out').textContent=ps.filter(p=>Number(p.stock||0)<=0).length;
 $('orders').textContent=os.length;$('revenue').textContent=money(os.reduce((n,o)=>n+Number(o.total||0),0));
 $('pendingPayments').textContent=os.filter(o=>!String(o.paymentStatus||'').toLowerCase().includes('paid')).length;
}
function fillBillItems(){const sel=$('cbItem'),old=sel.value;sel.innerHTML=Object.values(catalogue).map(p=>`<option value="${safe(p.id)}">${safe(p.name)} · ${money(discounted(p))} · stock ${Number(p.stock||0)}</option>`).join('');if(catalogue[old])sel.value=old;}
let cart=[];
function drawCart(){const total=cart.reduce((n,x)=>n+x.price*x.qty,0);$('cbList').innerHTML=cart.map((x,i)=>`<div class="bill-line"><span>${safe(x.name)} × ${x.qty}</span><span>${money(x.price*x.qty)} <button data-rm="${i}">×</button></span></div>`).join('')+(cart.length?`<div class="bill-line"><b>Total</b><b>${money(total)}</b></div>`:'');}
$('cbAdd').onclick=()=>{const p=catalogue[$('cbItem').value],qty=Math.floor(+$('cbQty').value);if(!p||qty<1)return say('Item aur quantity check karein');if(qty>Number(p.stock||0))return say('Stock available nahi hai');const found=cart.find(x=>x.productId===p.id);if(found){if(found.qty+qty>Number(p.stock||0))return say('Stock available nahi hai');found.qty+=qty;}else cart.push({productId:p.id,name:p.name,qty,price:discounted(p)});drawCart();};
$('cbList').onclick=e=>{if(e.target.dataset.rm!==undefined){cart.splice(+e.target.dataset.rm,1);drawCart();}};
$('cbSave').onclick=async()=>{if(!cart.length)return say('Bill khaali hai');const updates={};try{for(const x of cart){const r=await db.ref('storefront/products/'+x.productId).transaction(p=>{if(!p||Number(p.stock||0)<x.qty)return; p.stock=Number(p.stock||0)-x.qty;return p;});if(!r.committed)throw Error(x.name+' ka stock kam hai');updates[x.productId]=x.qty;}
const ref=db.ref('storeOrders/counter').push();await ref.set({id:'CB-'+Date.now().toString(36).toUpperCase(),createdAt:Date.now(),customer:{name:$('cbName').value.trim()||'Counter customer',phone:$('cbPhone').value.trim()},items:cart,total:cart.reduce((n,x)=>n+x.price*x.qty,0),status:'Delivered',paymentStatus:'Paid',paymentMethod:'Counter',stockDeducted:true});cart=[];drawCart();say('Bill save ho gaya');}catch(e){say(e.message);}};
$('addProduct').onclick=async()=>{const name=$('newName').value.trim(),price=Number($('newPrice').value);if(!name||!(price>=0))return say('Product name aur price bharein');const id=db.ref('storefront/products').push().key;const file=$('newImage').files[0];let image=$('newImageUrl').value.trim();if(file){if(file.size>900000)return say('Photo 900 KB se chhoti rakhein');image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
try{await db.ref('storefront/products/'+id).set({id,name,price,mrp:Number($('newMrp').value||price),category:$('newCategory').value.trim(),sku:$('newSku').value.trim(),stock:Number($('newStock').value||0),description:$('newDescription').value.trim(),image,active:true,createdAt:Date.now()});['newName','newPrice','newMrp','newCategory','newSku','newStock','newDescription','newImageUrl'].forEach(k=>$(k).value='');$('newImage').value='';say('Product add ho gaya');}catch(e){say(e.message);}};
$('products').onclick=async e=>{const id=e.target.dataset.delete||e.target.dataset.edit;if(!id)return;const p=catalogue[id];if(e.target.dataset.delete){if(confirm('Is product ko delete karein?'))await db.ref('storefront/products/'+id).remove();return;}const name=prompt('Product name',p.name);if(name===null)return;const price=prompt('Selling price',p.price);if(price===null)return;const stock=prompt('Stock quantity',p.stock||0);if(stock===null)return;await db.ref('storefront/products/'+id).update({name:name.trim(),price:Number(price),stock:Number(stock)});};
function flattenOrders(){return Object.entries(allOrders).flatMap(([uid,orders])=>Object.entries(orders||{}).map(([key,o])=>({...o,_uid:uid,_key:key}))).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));}
function renderOrders(){const q=($('orderSearch').value||'').toLowerCase();const all=flattenOrders();const filtered=all.filter(o=>{const st=String(o.status||'New').toLowerCase();const tab=activeTab==='active'? !['delivered','cancelled'].includes(st):st===activeTab;return tab&&JSON.stringify(o).toLowerCase().includes(q);});document.querySelectorAll('[data-tab]').forEach(b=>{const key=b.dataset.tab;b.classList.toggle('active',key===activeTab);const count=all.filter(o=>key==='active'?!['delivered','cancelled'].includes(String(o.status||'New').toLowerCase()):String(o.status||'').toLowerCase()===key).length;b.querySelector('b').textContent=count;});$('orderList').innerHTML=filtered.map(o=>`<article class="order-card"><div><b>${safe(o.id||o._key)}</b><strong>${money(o.total)}</strong></div><p>${safe(o.customer?.name||'Customer')} · ${safe(o.customer?.phone||'')} · ${new Date(o.createdAt||Date.now()).toLocaleString('en-IN')}</p><p>${(o.items||[]).map(x=>safe(x.name)+' × '+Number(x.qty||0)).join(' · ')}</p><div class="order-actions"><span>${safe(o.paymentStatus||'Payment pending')}</span><select data-status="${safe(o._uid+'/'+o._key)}"><option ${o.status==='New'?'selected':''}>New</option><option ${o.status==='Processing'?'selected':''}>Processing</option><option ${o.status==='Shipped'?'selected':''}>Shipped</option><option ${o.status==='Delivered'?'selected':''}>Delivered</option><option ${o.status==='Cancelled'?'selected':''}>Cancelled</option></select><button data-paid="${safe(o._uid+'/'+o._key)}">Mark Paid</button></div></article>`).join('')||'<p class="empty">Is tab mein order nahi hai.</p>';}
$('orderList').onchange=async e=>{if(e.target.dataset.status){const [u,k]=e.target.dataset.status.split('/');await db.ref('storeOrders/'+u+'/'+k).update({status:e.target.value});}};
$('orderList').onclick=async e=>{const path=e.target.dataset.paid;if(path){const [u,k]=path.split('/');await db.ref('storeOrders/'+u+'/'+k).update({paymentStatus:'Paid · Verified'});say('Payment updated');}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;renderOrders();});
$('search').oninput=renderProducts;$('orderSearch').oninput=renderOrders;$('refresh').onclick=()=>{db.ref('storefront/products').once('value');db.ref('storeOrders').once('value');say('Data refresh ho gaya');};
$('exportOrders').onclick=()=>{const rows=[['Order ID','Customer','Phone','Total','Status','Payment'] ,...flattenOrders().map(o=>[o.id||o._key,o.customer?.name||'',o.customer?.phone||'',o.total||0,o.status||'',o.paymentStatus||''])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='kaushal-orders.csv';a.click();URL.revokeObjectURL(a.href);};
$('login').onclick=async()=>{try{await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());}catch(e){setMsg(e.message);}};
$('logout').onclick=()=>auth.signOut();
auth.onAuthStateChanged(u=>{if(!u){$('who').textContent='Not signed in';$('adminPanel').hidden=true;$('loginPanel').hidden=false;return;}if((u.email||'').toLowerCase()!==OWNER){auth.signOut();setMsg('Access denied. Authorized admin account required.');return;}showAdmin(u);});
})();
