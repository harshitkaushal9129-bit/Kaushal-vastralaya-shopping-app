/* ===== Image link aur counter bill ===== */
(()=>{
'use strict';
/* capture: file na ho to link wali photo product mein save hoti hai */
const add=$('addProduct'),addOld=add.onclick;
add.onclick=async()=>{
  const url=$('newImageUrl').value.trim();
  if(url&&!/^https:\/\/.+/i.test(url))return say('Photo link https:// se shuru hona chahiye');
  const before=new Set(Object.keys(catalogue)),name=$('newName').value.trim(),hasFile=$('newImage').files.length>0;
  if(!name)return addOld();
  await addOld();
  if($('newName').value)return;
  $('newImageUrl').value='';
  if(!url||hasFile)return;
  const id=Object.keys(catalogue).find(k=>!before.has(k)&&catalogue[k].name===name);
  if(id)db.ref('storefront/products/'+id).update({image:url}).catch(e=>say(e.message));
};

let cart=[],busy=false;
const available=(p,size)=>Number((size?p?.sizes?.[size]:p?.stock)||0);
function fillSizes(){
  const p=catalogue[$('cbItem').value],old=$('cbSize').value,sizes=Object.keys(p?.sizes||{});
  $('cbSize').replaceChildren(...sizes.map(z=>new Option(z+' (stock '+available(p,z)+')',z)));
  if(sizes.includes(old))$('cbSize').value=old;
  $('cbSize').hidden=!sizes.length;
}
function fillItems(){
  const old=$('cbItem').value;
  $('cbItem').replaceChildren(...Object.values(catalogue).sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(p=>new Option(p.name+' | '+money(getDiscountedPrice(p))+' | stock '+Number(p.stock||0),p.id)));
  if(catalogue[old])$('cbItem').value=old;
  fillSizes();
}
function drawCart(){
  const total=cart.reduce((n,x)=>n+x.price*x.qty,0);
  $('cbList').innerHTML=cart.map((x,i)=>`<div><span>${safe(x.name)} ${safe(x.size)} × ${x.qty}</span><span>${money(x.price*x.qty)} <button data-rm="${i}">✕</button></span></div>`).join('')+(cart.length?`<div><b>Total</b><b>${money(total)}</b></div>`:'');
}
new MutationObserver(fillItems).observe($('products'),{childList:true});
$('cbItem').onchange=fillSizes;
$('cbAdd').onclick=()=>{
  if(busy)return;
  const p=catalogue[$('cbItem').value],size=$('cbSize').hidden?'':$('cbSize').value,qty=Math.floor(Number($('cbQty').value));
  if(!p||!(qty>0))return say('Item aur sahi qty daalein');
  const same=cart.find(x=>x.productId===p.id&&x.size===size),need=qty+(same?.qty||0);
  if(need>available(p,size))return say('Stock sirf '+available(p,size)+' hai');
  if(same)same.qty=need;else cart.push({productId:p.id,name:p.name,size,qty,price:getDiscountedPrice(p)});
  drawCart();
};
$('cbList').onclick=e=>{const i=e.target.dataset.rm;if(i!==undefined&&!busy){cart.splice(Number(i),1);drawCart();}};
const move=(x,d)=>db.ref('storefront/products/'+x.productId).transaction(p=>{
  if(!p)return p;
  if(d<0&&available(p,x.size)<x.qty)return;
  p.stock=Math.max(0,Number(p.stock||0)+d*x.qty);
  if(x.size&&p.sizes)p.sizes[x.size]=Number(p.sizes[x.size]||0)+d*x.qty;
  return p;
});
$('cbSave').onclick=async()=>{
  if(!cart.length)return say('Bill khaali hai');
  busy=true;$('cbSave').disabled=true;const done=[];
  try{
    for(const x of cart){const r=await move(x,-1);if(!r.committed||!r.snapshot.exists())throw new Error(x.name+' ka stock kam hai');done.push(x);}
    const ref=db.ref('storeOrders/counter').push();
    await ref.set({id:'CB-'+Date.now().toString(36).toUpperCase(),createdAt:Date.now(),customer:{name:$('cbName').value.trim()||'Counter customer',phone:$('cbPhone').value.trim()},items:cart,total:cart.reduce((n,x)=>n+x.price*x.qty,0),status:'Delivered',paymentStatus:'Paid · Verified',paymentMethod:'Counter',stockDeducted:true});
    cart=[];drawCart();$('cbName').value='';$('cbPhone').value='';say('Bill save ho gaya (Delivered tab mein)');
  }catch(err){
    for(const x of done)await move(x,1).catch(()=>{});
    say(err.message);
  }finally{busy=false;$('cbSave').disabled=false;}
};
})();
})();
