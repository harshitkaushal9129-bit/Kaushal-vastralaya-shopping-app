(()=>{
'use strict';
const $=id=>document.getElementById(id),db=firebase.database();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const say=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800);};
const panel=$('adminPanel');
document.head.insertAdjacentHTML('beforeend','<style>.quick{display:flex;flex-wrap:wrap;gap:8px}.quick button.on{outline:2px solid #f4b34d}[data-pane][hidden]{display:none!important}@media print{body *{visibility:hidden}#cbList,#cbList *{visibility:visible;color:#000}}</style>');
panel.insertAdjacentHTML('beforeend',`<section class="panel" id="low"><h2>Low stock (5 ya kam)</h2><div id="lowList"></div></section>
<section class="panel" id="report"><h2>Sales report</h2><div id="repList"></div></section>
<section class="panel" id="offers"><h2>Offer, announcement, coupon</h2>
<div class="add-row"><input id="annText" placeholder="Announcement (khaali = hatayein)"><button id="annSave">Save</button></div>
<div class="add-row"><input id="ofText" placeholder="Offer text"><input id="ofFrom" type="date"><input id="ofTo" type="date"><button id="ofSave">Offer save</button></div>
<div class="add-row"><input id="cpCode" placeholder="Coupon code"><select id="cpType"><option value="percent">%</option><option value="fixed">₹</option></select><input id="cpValue" type="number" min="1" placeholder="Value"><input id="cpMin" type="number" min="0" placeholder="Min order"><button id="cpSave">Coupon save</button></div><div id="cpList"></div></section>`);
$('cbSave').insertAdjacentHTML('afterend','<button id="cbPrint">Print / PDF</button><button id="cbWa">WhatsApp</button>');
const TABS={home:['🏠 Home',[panel.querySelector('.stats'),$('low')]],bill:['🧾 Bill',[$('bill')]],products:['👗 Products',[$('catalogue')]],orders:['📦 Orders',[$('orderSection')]],reports:['📊 Reports',[$('exportOrders').closest('section'),$('report')]],offers:['🎉 Offers',[$('offers')]]};
const nav=panel.querySelector('.quick');
nav.innerHTML=Object.entries(TABS).map(([k,[n]])=>`<button type="button" data-go="${k}">${n}</button>`).join('');
panel.prepend(nav);
function go(tab){for(const [k,[,els]] of Object.entries(TABS))els.forEach(e=>{e.dataset.pane=k;e.hidden=k!==tab;});nav.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.go===tab));}
nav.onclick=e=>e.target.dataset.go&&go(e.target.dataset.go);go('home');
$('cbPrint').onclick=()=>print();
$('cbWa').onclick=()=>{const p=$('cbPhone').value.replace(/\D/g,'').slice(-10),t=$('cbList').innerText.replace(/ ×\n/g,'\n').trim();if(p.length!==10||!t)return say('Phone aur bill items bharein (save se pehle bhejein)');open('https://wa.me/91'+p+'?text='+encodeURIComponent('Kaushal Vastralaya\n'+t),'_blank');};
const put=(path,v)=>db.ref('storefront/meta/'+path).set(v).then(()=>say('Save ho gaya'),e=>say(e.message));
$('annSave').onclick=()=>put('announcement',$('annText').value.trim()||null);
$('ofSave').onclick=()=>{const text=$('ofText').value.trim(),from=$('ofFrom').value,to=$('ofTo').value;if(text&&(!from||!to||from>to))return say('Sahi dates chunein');put('offer',text?{text,from,to}:null);};
$('cpSave').onclick=()=>{const c=$('cpCode').value.trim().toUpperCase(),value=+$('cpValue').value,type=$('cpType').value;if(!/^[A-Z0-9]+$/.test(c)||!(value>0)||(type==='percent'&&value>100))return say('Code aur value check karein');put('coupons/'+c,{active:true,type,value,minOrder:+$('cpMin').value||0});};
$('cpList').onclick=e=>e.target.dataset.del&&put('coupons/'+e.target.dataset.del,null);
firebase.auth().onAuthStateChanged(u=>{
 if(u?.email?.toLowerCase()!=='harshitkaushal9129@gmail.com')return;
 db.ref('storefront/meta').on('value',s=>{const m=s.val()||{};$('annText').value=m.announcement||'';$('ofText').value=m.offer?.text||'';$('ofFrom').value=m.offer?.from||'';$('ofTo').value=m.offer?.to||'';
  $('cpList').innerHTML=Object.entries(m.coupons||{}).map(([c,x])=>`<p>${esc(c)} · ${esc(x.value)}${x.type==='percent'?'%':'₹'} <button data-del="${esc(c)}">Hatayein</button></p>`).join('');});
 db.ref('storefront/products').on('value',s=>{$('lowList').innerHTML=Object.values(s.val()||{}).filter(p=>p.active!==false&&Number(p.stock||0)<=5).map(p=>`<p>${esc(p.name)} — ${Number(p.stock||0)}</p>`).join('')||'<p>Sab theek hai.</p>';});
 let seen=null;
 db.ref('storeOrders').on('value',s=>{const all=Object.values(s.val()||{}).flatMap(v=>Object.values(v||{}));
  const fresh=seen?all.filter(o=>!seen.has(o.id)&&o.status==='New'):[];seen=new Set(all.map(o=>o.id));
  if(fresh.length){say('🔔 Naya order: '+fresh[0].id);if(window.Notification?.permission==='granted')try{new Notification('Naya order',{body:fresh[0].id});}catch{}}
  const days={},months={};all.filter(o=>o.status!=='Cancelled').forEach(o=>{const d=new Date(o.createdAt||0),m=d.toLocaleDateString('en-IN',{month:'short',year:'numeric'}),k=d.toLocaleDateString('en-IN');for(const [g,key] of [[days,k],[months,m]]){g[key]??=[0,0];g[key][0]++;g[key][1]+=Number(o.total||0);}});
  const rows=g=>Object.entries(g).reverse().slice(0,12).map(([k,[n,t]])=>`<p>${k}: ${n} order · ${money(t)}</p>`).join('');
  $('repList').innerHTML='<h3>Mahine</h3>'+rows(months)+'<h3>Din</h3>'+rows(days);});
});
document.addEventListener('click',()=>{if(window.Notification?.permission==='default')Notification.requestPermission();},{once:true});
})();
