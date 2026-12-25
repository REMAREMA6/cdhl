// Simulated shipment backend: a number keeps the same shipment for the day, and it advances with real time.
const STEPS=[[0,'Shipment picked up','Shenzhen, China'],[9,'Processed at origin facility','Shenzhen, China'],[20,'Export customs cleared','Hong Kong'],[30,'Departed on flight','Hong Kong'],[39,'Arrived at transit hub','Dubai, UAE'],[52,'Departed transit hub','Dubai, UAE'],[63,'Arrived in destination country','Accra, Ghana'],[75,'Held for import customs','Accra, Ghana'],[99,'Customs cleared','Accra, Ghana'],[112,'Out for delivery','Accra, Ghana'],[118,'Delivered','Accra, Ghana']];
function shipment(id,now){
  let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const day=864e5,age=(h%144)*36e5,start=Math.floor(now/day)*day-age;
  const events=STEPS.map(([hr,status,place])=>({status,place,time:start+hr*36e5,done:start+hr*36e5<=now}));
  return {id,events,eta:events.at(-1).time,percent:Math.round(100*events.filter(e=>e.done).length/events.length)};
}
const out=document.getElementById('out');
if(out){
  const id=(new URLSearchParams(location.search).get('id')||'').trim().toUpperCase();
  document.querySelector('input').value=id;
  const f=t=>new Date(t).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  if(id&&!/^[A-Z0-9]{8,20}$/.test(id))out.innerHTML='<div class="card">Enter 8 to 20 letters or numbers.</div>';
  else if(id){const s=shipment(id,Date.now()),done=s.events.filter(e=>e.done),last=done.at(-1);
    out.innerHTML=`<div class="card"><small>${s.id} · China to Ghana</small><h2>${last?last.status:'Label created'}</h2><div class="bar"><i style="width:${s.percent}%"></i></div><p>${s.percent===100?'Delivered':'Estimated delivery'}: <b>${f(s.eta)}</b></p></div><div class="card"><ol>${[...s.events].reverse().map(e=>`<li class="${e.done?'':'todo'}"><b>${e.status}</b><br>${e.place}<br><small>${e.done?f(e.time):'Expected '+f(e.time)}</small></li>`).join('')}</ol></div>`;}
}else{
  const go=box=>{const v=box.value.trim();if(v)location.href='/track.html?id='+encodeURIComponent(v)};
  const isBox=e=>e&&e.tagName==='INPUT'&&/tracking/i.test(e.placeholder+e.name+e.id);
  addEventListener('keydown',e=>{if(e.key==='Enter'&&isBox(e.target)){e.preventDefault();e.stopImmediatePropagation();go(e.target)}},true);
  addEventListener('click',e=>{const b=e.target.closest('button,input[type=submit]');if(!b||!/^\s*track/i.test(b.textContent||b.value))return;
    for(let n=b;n;n=n.parentElement){const box=[...n.querySelectorAll('input')].find(isBox);if(box){e.preventDefault();e.stopImmediatePropagation();go(box);return}}},true);
}
const PH='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice"><rect width="1200" height="600" fill="#c9d6ea"/><path d="M0 460L330 250 560 400 820 180 1200 440V600H0Z" fill="#8fa8cf"/></svg>');
const fix=i=>{if(i.tagName==='IMG'&&i.src!==PH){i.removeAttribute('srcset');i.src=PH}};
addEventListener('error',e=>fix(e.target),true);
addEventListener('load',()=>document.querySelectorAll('img').forEach(i=>{if(i.complete&&!i.naturalWidth)fix(i)}));
