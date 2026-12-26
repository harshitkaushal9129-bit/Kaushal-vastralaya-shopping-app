(()=>{
'use strict';
const $=id=>document.getElementById(id), db=firebase.database(), auth=firebase.auth();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
let data={}, size='';
const grid=$('products');
grid.insertAdjacentHTML('beforebegin',`<div id="fxNote" class="fx-note" hidden></div><div class="fx-bar">
<select id="fxSize" aria-label="Size filter"><option value="">Sabhi size</option>${['S','M','L','XL','XXL'].map(s=>`<option>${s}</option>`).join('')}</select>
<button type="button" id="fxView">☰ List / Grid</button><button type="button" id="fxGuide">📏 Size guide</button><button type="button" id="fxReset">↺ Reset filters</button></div>`);
document.body.insertAdjacentHTML('beforeend',`<div id="fxProgress"></div><div id="fxOffline" hidden>Internet band hai</div>
<div id="fxModal" hidden><div><h3>Size guide (andaazan, chest inch)</h3><table>${[['S',36],['M',38],['L',40],['XL',42],['XXL',44]].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}"</td></tr>`).join('')}</table><button type="button">Band karein</button></div></div>`);
function decorate(){
  grid.querySelectorAll('.product').forEach(card=>{
    const p=data[card.querySelector('[data-add]')?.dataset.add]; if(!p)return;
    card.style.display=size&&!(p.sizes?.[size]>0)?'none':'';
    card.style.order=p.featured?-1:0;
    if(card.querySelector('.fx-meta'))return;
    const save=Math.max(0,p.mrp-p.price);
    card.querySelector('h3').insertAdjacentHTML('afterend',`<div class="fx-meta">${p.badge?`<span>${esc(p.badge)}</span>`:''}${p.featured?'<span>★ Featured</span>':''}${p.stock<=5?'<span class="hot">Jaldi karein, kam bacha!</span>':''}${p.rating?`<small>⭐ ${Number(p.rating).toFixed(1)} (${Number(p.reviewCount||0)})</small>`:''}${save?`<small>Bachat ${money(save)}</small>`:''}</div>`);
  });
}
function similar(){
  const body=$('qvBody'), p=data[body.querySelector('[data-share]')?.dataset.share]; if(!p||body.querySelector('.fx-similar'))return;
  const list=Object.values(data).filter(x=>x.id!==p.id&&x.category===p.category&&x.active!==false&&x.stock>0).slice(0,4);
  if(list.length)body.insertAdjacentHTML('beforeend',`<div class="fx-similar"><h4>Milte-julte products</h4>${list.map(x=>`<button type="button" data-view="${esc(x.id)}">${esc(x.name)}<br><b>${money(x.price)}</b></button>`).join('')}</div>`);
  body.querySelector('img').onclick=e=>e.target.classList.toggle('zoom');
}
new MutationObserver(decorate).observe(grid,{childList:true});
new MutationObserver(similar).observe($('qvBody'),{childList:true});
auth.onAuthStateChanged(u=>{if(!u)return;
  db.ref('storefront/products').on('value',s=>{data=s.val()||{};decorate();});
  db.ref('storefront/meta/announcement').on('value',s=>{$('fxNote').textContent=s.val()||'';$('fxNote').hidden=!s.val();});
});
$('fxSize').onchange=e=>{size=e.target.value;decorate();};
const view=()=>{try{grid.classList.toggle('fx-list',localStorage.getItem('kv_view')==='list');}catch{}};
$('fxView').onclick=()=>{const l=grid.classList.toggle('fx-list');try{localStorage.setItem('kv_view',l?'list':'grid');}catch{}};view();
$('fxGuide').onclick=()=>$('fxModal').hidden=false;
$('fxModal').onclick=e=>{if(e.target.id==='fxModal'||e.target.tagName==='BUTTON')$('fxModal').hidden=true;};
$('fxReset').onclick=()=>{size='';$('fxSize').value='';$('search').value='';$('categoryFilter').value='all';$('priceFilter').value='all';$('search').dispatchEvent(new Event('input'));decorate();};
const submit=$('checkout').querySelector('[type=submit],button:not([type])');
const extra=`<input id="pincode" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" placeholder="Pincode" required><textarea id="orderNote" maxlength="200" placeholder="Order note (optional)"></textarea><label><input type="checkbox" id="giftWrap"> 🎁 Gift packing chahiye</label>`;
submit?submit.insertAdjacentHTML('beforebegin',extra):$('checkout').insertAdjacentHTML('beforeend',extra);
$('phone').pattern='[6-9][0-9]{9}';$('phone').title='10 digit mobile number';
addEventListener('scroll',()=>{$('fxProgress').style.width=100*scrollY/Math.max(1,document.body.scrollHeight-innerHeight)+'%';});
const net=()=>$('fxOffline').hidden=navigator.onLine;addEventListener('online',net);addEventListener('offline',net);net();
})();

/* ===== Photos, saved address, timed offer ===== */
(()=>{
'use strict';
const $=id=>document.getElementById(id), db=firebase.database();
let data={};
firebase.auth().onAuthStateChanged(u=>{if(!u)return;
  db.ref('storefront/products').on('value',s=>data=s.val()||{});
  db.ref('storefront/meta/offer').on('value',s=>{const o=s.val(),d=new Date(),t=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
    $('fxOffer').hidden=!(o?.text&&t>=o.from&&t<=o.to);$('fxOffer').textContent=o?.text?'🎉 '+o.text+' ('+o.to+' tak)':'';});
});
$('products').insertAdjacentHTML('beforebegin','<div id="fxOffer" class="fx-note" hidden></div>');
new MutationObserver(()=>{
  const body=$('qvBody'),p=data[body.querySelector('[data-share]')?.dataset.share],img=body.querySelector('img');
  if(!p?.photos?.length||!img||body.querySelector('.fx-photos'))return;
  const row=document.createElement('div');row.className='fx-photos';
  [p.image,...p.photos].filter(Boolean).forEach(url=>{const t=document.createElement('img');t.src=url;t.alt='';t.onclick=()=>img.src=url;row.append(t);});
  img.after(row);
}).observe($('qvBody'),{childList:true});
const read=()=>{try{return JSON.parse(localStorage.getItem('kv_addr'))||[];}catch{return[];}};
const fields=['name','phone','address','state','pincode'];
$('checkout').insertAdjacentHTML('afterbegin','<select id="fxAddr" aria-label="Saved address"></select>');
const list=()=>{const s=$('fxAddr');s.replaceChildren(new Option('Saved address chunein',''),...read().map((a,i)=>new Option(a.name+' – '+a.address.slice(0,30),i)));s.hidden=!read().length;};
$('fxAddr').onchange=e=>{const a=read()[e.target.value];if(a)fields.forEach(k=>$(k).value=a[k]||'');};
$('checkout').addEventListener('submit',()=>{const a=Object.fromEntries(fields.map(k=>[k,$(k)?.value||'']));
  try{localStorage.setItem('kv_addr',JSON.stringify([a,...read().filter(x=>x.address!==a.address)].slice(0,3)));}catch{}list();},true);
list();
})();
