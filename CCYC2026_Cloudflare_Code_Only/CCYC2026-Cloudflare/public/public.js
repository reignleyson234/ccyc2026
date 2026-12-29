import {BARANGAYS,SHIRT_SIZES,choiceOptions} from '/congress-fields.js';
const $=s=>document.querySelector(s);
$('#barangay').innerHTML=choiceOptions(BARANGAYS,'','Select your barangay');$('#shirt-size').innerHTML=choiceOptions(SHIRT_SIZES,'','Select your shirt size');
const api=async(action,body={})=>{let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});let x=await r.json();if(!r.ok)throw Error(x.error||'Request failed');return x};
function countdown(){let start=Date.parse('2026-12-31T08:00:00+08:00'),end=Date.parse('2026-12-31T15:00:00+08:00'),n=Date.now(),d=Math.max(0,start-n),a=[Math.floor(d/86400000),Math.floor(d/3600000)%24,Math.floor(d/60000)%60,Math.floor(d/1000)%60];$('#count-label').textContent=n>=end?'THE CONGRESS HAS CONCLUDED':n>=start?'CONGRESS DAY':'TIME UNTIL WE GATHER';$('#countdown').querySelectorAll('b').forEach((b,i)=>b.textContent=String(a[i]).padStart(2,'0'))}countdown();setInterval(countdown,1000);
let registrationConfig={open:false,googleOpen:false};
const tabs=[...document.querySelectorAll('[data-registration]')];
function selectRegistration(kind){let g=kind==='google';if(!(g?registrationConfig.googleOpen:registrationConfig.open))return;tabs.forEach(x=>x.classList.toggle('active',x.dataset.registration===kind));$('#native-registration').hidden=g;$('#google-registration').hidden=!g;if(g&&!$('#google-form').getAttribute('src'))$('#google-form').src=$('#google-form').dataset.src;}
tabs.forEach(b=>b.onclick=()=>selectRegistration(b.dataset.registration));
api('publicSettings').then(s=>{
 registrationConfig=s;tabs.forEach(b=>{b.disabled=b.dataset.registration==='google'?!s.googleOpen:!s.open;});
 if(!s.open&&!s.googleOpen){$('#registration-state').hidden=false;$('#registration-state').textContent='Registrations are closed. Existing participants can still access their portal.';$('#native-registration').hidden=true;$('#google-registration').hidden=true;}
 else selectRegistration(s.open?'native':'google');
}).catch(()=>{$('#registration-state').hidden=false;$('#registration-state').textContent='Unable to load registration status. Please refresh.';$('#register-form').querySelector('button').disabled=true;tabs.forEach(b=>b.disabled=true);});
document.addEventListener('input',e=>{if(e.target.matches('input[name=name],input[name=organization],input[name=address],input[name=position]')){let i=e.target.selectionStart;e.target.value=e.target.value.toUpperCase();try{e.target.setSelectionRange(i,i)}catch{}}});
$('#register-form').onsubmit=async e=>{
 e.preventDefault();let btn=e.target.querySelector('button'),status=$('#reg-status');btn.disabled=true;status.textContent='Submitting your application…';
 try{
  let b=Object.fromEntries(new FormData(e.target));b.consent=e.target.consent.checked;let r=await api('register',b);
  const card=document.createElement('section');card.className='access-success';card.innerHTML='<div class="access-check">✓</div><span class="kicker">APPLICATION RECEIVED</span><h2>You’re on the list!</h2><p>Keep your access code. Sign in using this code and the mobile number you registered.</p><div class="access-ticket"><small>YOUR CONGRESS ACCESS CODE</small><strong id="success-code"></strong><button type="button" id="copy-code" class="btn light compact">Copy code</button></div><div class="button-row"><a class="btn primary" id="open-portal">My participant portal →</a><button type="button" class="btn light" id="save-slip">Save access slip ↓</button></div><p class="muted">Your application is pending organizer approval. No additional key is needed.</p>';
  e.target.replaceWith(card);$('#success-code').textContent=r.tracking;$('#open-portal').href='/participant.html#'+encodeURIComponent(r.tracking);
  $('#copy-code').onclick=async()=>{try{await navigator.clipboard.writeText(r.tracking);$('#copy-code').textContent='Copied ✓';}catch{}};$('#save-slip').onclick=()=>{let blob=new Blob(['ECO NA! 2026\nParticipant: '+r.name+'\nAccess code: '+r.tracking+'\nSign in with this code and the mobile number you registered.\n'+location.origin+'/participant.html'],{type:'text/plain'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ECO-NA-Access-Slip.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);};
  card.scrollIntoView({behavior:'smooth',block:'center'});
 }catch(err){status.className='inline-status';status.textContent=err.message;btn.disabled=false;}
};
