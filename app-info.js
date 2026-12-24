(()=>{
'use strict';
// Yahan apne link aur number bharein. Khali wala button nahi dikhega.
const INFO={developer:'Developer',youtube:'',instagram:'',whatsapp:'',phone:''};  // whatsapp: 91XXXXXXXXXX
const $=id=>document.getElementById(id), db=firebase.database();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const read=()=>{try{return JSON.parse(localStorage.getItem('kv_alert'))||[];}catch{return[];}};
const write=v=>{try{localStorage.setItem('kv_alert',JSON.stringify(v));}catch{}};
const links=[['YouTube',INFO.youtube],['Instagram',INFO.instagram],['WhatsApp',INFO.whatsapp&&'https://wa.me/'+INFO.whatsapp],['Call',INFO.phone&&'tel:'+INFO.phone]].filter(l=>l[1]);
document.body.insertAdjacentHTML('beforeend',`<div class="ai-float"><button type="button" id="aiOpen">⚡ App info</button><button type="button" id="aiBell">🔔 Alerts on</button></div>
<div id="aiModal" hidden role="dialog" aria-modal="true" aria-label="System and app info"><div class="ai-box">
<div class="ai-head"><b>⚡ SYSTEM & APP INFO</b><button type="button" id="aiClose">✕</button></div>
<div class="ai-stats"><div>🔋 Battery<b id="aiBat">—</b></div><div>🕒 Clock<b id="aiClock"></b></div><div>📅 Date<b id="aiDate"></b></div></div>
<div class="ai-about"><div><h2>Kaushal Vastralaya</h2><p>Kaushal Vastralaya is a trusted clothing store offering a wide range of high-quality garments for men, women, and children.</p><small>Fashion with Trust • Style for Every You</small></div><img src="logo.svg" alt="Kaushal Vastralaya logo"></div>
<div class="ai-links">${links.map(l=>`<a href="${esc(l[1])}" target="_blank" rel="noopener">${l[0]}</a>`).join('')}</div>
<div class="ai-dev"><img src="developer.jpg" alt="Developer"><span>Developed by<br><b>${esc(INFO.Kaushalji😍)}</b></span></div></div></div>`);
let timer;
const tick=()=>{const d=new Date();$('aiClock').textContent=d.toLocaleTimeString('en-GB');$('aiDate').textContent=d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});};
const close=()=>{$('aiModal').hidden=true;clearInterval(timer);};
$('aiOpen').onclick=()=>{$('aiModal').hidden=false;tick();clearInterval(timer);timer=setInterval(tick,1000);
  navigator.getBattery?.().then(b=>$('aiBat').textContent=Math.round(b.level*100)+'%');};
$('aiClose').onclick=close;$('aiModal').onclick=e=>{if(e.target.id==='aiModal')close();};

async function notify(title,body){
  if(!('Notification' in window)||Notification.permission!=='granted')return false;
  try{const r=await navigator.serviceWorker?.getRegistration();r?await r.showNotification(title,{body,icon:'logo.svg'}):new Notification(title,{body});return true;}catch{return false;}
}
const bell=()=>$('aiBell').hidden=!('Notification' in window)||Notification.permission==='granted';
$('aiBell').onclick=async()=>{await Notification.requestPermission();bell();notify('Kaushal Vastralaya','Alerts chalu ho gaye');};bell();

$('products').insertAdjacentHTML('afterend','<section id="aiSoon" hidden><h3>Stock khatam: aane par batayenge</h3><div id="aiSoonList"></div></section>');
let data={};
function soon(){
  const list=Object.values(data).filter(p=>p.active!==false&&!(p.stock>0)),want=read();
  $('aiSoon').hidden=!list.length;
  $('aiSoonList').innerHTML=list.map(p=>`<div><span>${esc(p.name)}</span><button type="button" data-alert="${esc(p.id)}">${want.includes(p.id)?'✓ Alert laga hai':'🔔 Batao'}</button></div>`).join('');
}
$('aiSoonList').onclick=async e=>{const id=e.target.dataset.alert;if(!id)return;
  const w=read();write(w.includes(id)?w.filter(x=>x!==id):[...w,id]);soon();
  if('Notification' in window&&Notification.permission==='default'){await Notification.requestPermission();bell();}};
let off=[];
firebase.auth().onAuthStateChanged(u=>{off.forEach(f=>f());off=[];if(!u)return;
  const watch=(path,fn)=>{const r=db.ref(path),h=r.on('value',fn);off.push(()=>r.off('value',h));};
  watch('storefront/products',async s=>{data=s.val()||{};soon();
    for(const id of read()){const p=data[id];if(p?.stock>0&&p.active!==false){
      write(read().filter(x=>x!==id));
      if(!await notify('Stock aa gaya!',p.name+' ab available hai'))alert(p.name+' ab stock mein hai');}}soon();});
  let last=null;
  watch('storeOrders/'+u.uid,s=>{const now={};Object.entries(s.val()||{}).forEach(([k,o])=>{now[k]=o.status||'New';
    if(last&&last[k]&&last[k]!==now[k])notify('Order update',(o.id||k)+': '+now[k]);});last=now;});
});
})();
