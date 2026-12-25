// the homepage tracking box opens the original tracking page
(()=>{const go=box=>{const v=box.value.trim();if(v)location.href='/assets/fr-en/home/tracking.html?tracking-id='+encodeURIComponent(v)+'&submit=1'};
const isBox=e=>e&&e.tagName==='INPUT'&&/tracking/i.test(e.placeholder+e.name+e.id);
if(!/\/tracking(\.html)?$/.test(location.pathname)){
addEventListener('keydown',e=>{if(e.key==='Enter'&&isBox(e.target)){e.preventDefault();e.stopImmediatePropagation();go(e.target)}},true);
addEventListener('click',e=>{const b=e.target.closest('button,input[type=submit]');if(!b||!/^\s*track/i.test(b.textContent||b.value))return;
for(let n=b;n;n=n.parentElement){const box=[...n.querySelectorAll('input')].find(isBox);if(box){e.preventDefault();e.stopImmediatePropagation();go(box);return}}},true);}})();
