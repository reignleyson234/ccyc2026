import {formFields} from '/congress-fields.js';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pht=v=>v?new Date(v).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'}):'Not checked in';
const evalPage=location.pathname.startsWith('/evaluation');
let pdfFile=null,renderGeneration=0,lastRecord=null;
async function api(action,body={},file=false){let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});if(!r.ok){let b=await r.json().catch(()=>({}));throw Error(b.error||'Request failed');}return file?r.blob():r.json();}
function loginView(message=''){renderGeneration++;pdfFile=null;lastRecord=null;$('#track-form').hidden=false;$('#portal-help').hidden=false;$('#portal-title').textContent=evalPage?'Share your experience.':'Welcome, changemaker.';$('#portal-subtitle').textContent=evalPage?'Verify your access to complete the congress evaluation.':'See your participation, attendance pass and certificate in one place.';$('#result').textContent=message;}
const signout='<button id="portal-logout" class="btn light compact">Sign out</button>';
function bindLogout(){if($('#portal-logout'))$('#portal-logout').onclick=async()=>{await api('portalLogout');history.replaceState(null,'',location.pathname);$('#track-form').reset();loginView();};}
function pair(k,v){return '<div><small>'+k+'</small><b>'+esc(v||'—')+'</b></div>'}
async function prepareCertificate(generation){
 const status=$('#download-status');if(!status)return;
 status.textContent='Preparing your authorized PDF…';
 try{
   const record=await api('claimCertificate'),art=await api('certificateTemplate',{},true),blob=await CCYCTools.certificatePDF(record,art);
   if(generation!==renderGeneration)return;
   pdfFile=new File([blob],'ECO-NA-Certificate.pdf',{type:'application/pdf'});
   $('#download').disabled=false;$('#share-pdf').disabled=false;
   status.textContent='Your certificate is ready!';
   $('#download').onclick=()=>CCYCTools.download(pdfFile,pdfFile.name);
   $('#share-pdf').onclick=async()=>{try{if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[pdfFile]}))){await navigator.share({files:[pdfFile],title:'ECO NA! Certificate of Participation'});}else{CCYCTools.download(pdfFile,pdfFile.name);status.textContent='PDF downloaded. Share it from Files or your downloads.';}}catch(e){if(e.name!=='AbortError')status.textContent='Sharing is unavailable. Download the PDF and share from your device.';}};
 }catch(e){if(generation===renderGeneration)status.textContent=e.message+' Refresh to try again.';}
}
async function evaluation(r){
 const root=$('#result');
 root.innerHTML='<div class="eval-shell"><div class="eval-step"><span class="eval-dot">✓</span><span>Verified participant</span><span class="eval-line"></span><span class="eval-dot current">2</span><span>Evaluation</span><span class="eval-line"></span><span class="eval-dot">3</span><span>Certificate</span></div><div class="glass portal-tile"><h2>Congress evaluation</h2><p>Loading finalized questions…</p></div></div>';
 try{
   const data=await api('getEvaluation');
   if(data.completed){await render(data.portal,true);return;}
   root.innerHTML='<div class="eval-shell"><div class="eval-step"><span class="eval-dot">✓</span><span>Verified</span><span class="eval-line"></span><span class="eval-dot current">2</span><span>Evaluation</span><span class="eval-line"></span><span class="eval-dot">3</span><span>Certificate</span></div><div class="eval-intro"><span class="kicker">YOUR VOICE MATTERS</span><h2>How was your congress?</h2><p>Responses are linked to your participant record for certificate eligibility. Please answer honestly.</p><div class="eval-progress"><span id="eval-progress-bar"></span></div><small id="eval-progress-text">0 questions answered</small></div><form id="eval-form">'+data.questions.map((q,i)=>'<fieldset class="eval-question"><legend><span>'+String(i+1).padStart(2,'0')+'</span> '+esc(q.label)+(q.required?' <b class="required-mark">*</b>':'')+'</legend>'+(q.type==='text'?'<textarea maxlength="1500" name="'+esc(q.id)+'" placeholder="Share your thoughts…" '+(q.required?'required':'')+'></textarea>':'<div class="eval-options '+(q.type==='scale'?'scale-options':'')+'">'+q.choices.map((v,j)=>'<label class="eval-option"><input type="radio" name="'+esc(q.id)+'" value="'+esc(v)+'" '+(q.required&&j===0?'required':'')+'><span>'+esc(v)+'</span></label>').join('')+'</div>')+'</fieldset>').join('')+'<div class="eval-submit"><button class="btn primary full" type="submit">Submit evaluation & unlock certificate →</button><p id="eval-status" role="status"></p></div></form><div class="button-row"><a href="/participant.html" class="btn light compact">← My participation</a>'+signout+'</div></div>';
   const form=$('#eval-form'),progress=()=>{let f=new FormData(form),n=data.questions.filter(q=>String(f.get(q.id)||'').trim()).length;$('#eval-progress-bar').style.width=(n/data.questions.length*100)+'%';$('#eval-progress-text').textContent=n+' of '+data.questions.length+' questions answered';};
   form.oninput=progress;form.onchange=progress;
   form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;$('#eval-status').textContent='Saving your evaluation…';try{const x=await api('submitEvaluation',{version:data.version,answers:Object.fromEntries(new FormData(form))});await render(x.portal,true);}catch(err){$('#eval-status').textContent=err.message;b.disabled=false;}};
   bindLogout();
 }catch(e){root.innerHTML='<div class="box-note">'+esc(e.message)+'</div><div class="button-row"><a href="/participant.html" class="btn light">← My participation</a>'+signout+'</div>';bindLogout();}
}
async function render(r,justSubmitted=false){
 const generation=++renderGeneration;pdfFile=null;lastRecord=JSON.stringify(r);$('#track-form').hidden=true;$('#portal-help').hidden=true;$('#portal-title').textContent='Hello, '+r.name+'!';$('#portal-subtitle').textContent=evalPage?'Your congress evaluation':'Your participation summary · Cebu City Youth Leaders Congress 2026';
 const root=$('#result');
 if(!r.profileReviewed||!r.barangay||!r.shirt_size){
  root.innerHTML='<form id="profile-form" class="review-card"><span class="kicker">ONE-TIME PROFILE REVIEW</span><h2>Confirm your details</h2><p>Review your information and complete the missing registration details.</p><div class="portal-summary">'+pair('FULL NAME',r.name)+pair('ORGANIZATION',r.organization)+pair('MOBILE',r.phone)+'</div><div class="form-grid">'+formFields(r,true)+'</div><label class="consent"><input type="checkbox" name="confirmed" required> I confirm my information is correct.</label><button class="btn primary full">Confirm and continue →</button><p id="profile-status" role="status"></p></form>'+signout;
  const form=$('#profile-form');for(const k of ['barangay','shirt_size'])if(r[k]){form.elements[k].disabled=true;}
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await render(await api('confirmProfile',{...Object.fromEntries(new FormData(form)),confirmed:true}));}catch(err){$('#profile-status').textContent=err.message;b.disabled=false;}};bindLogout();return;
 }
 if(evalPage&&!r.evaluationCompleted){await evaluation(r);return;}
 let q=r.pass?await CCYCTools.brandedQR(r.pass,r.name):null;if(generation!==renderGeneration)return;
 const evalState=r.evaluationCompleted?'COMPLETED':r.evaluationOpen&&r.evaluationEligible?'ACTION REQUIRED':'PENDING';
 const evalText=r.evaluationCompleted?'Your feedback has been submitted and linked to your record.':!r.evaluationEligible?'Your evaluation becomes available after valid attendance.':!r.evaluationOpen?'The organizers are finalizing the evaluation. Check back soon.':'Complete the evaluation before claiming your certificate.';
 const certText=r.certificateReady?'Your certificate is ready. Download or share your PDF.':!r.evaluationCompleted?'Complete the evaluation to unlock your certificate.':'Evaluation complete. Your certificate will be available when the official release and template are ready.';
 root.innerHTML=(justSubmitted?'<div class="access-success compact-success"><div class="access-check">✓</div><h2>Evaluation submitted!</h2><p>Your response has been saved. '+(r.certificateReady?'Your certificate is being prepared.':'Your certificate will appear as soon as it is released.')+'</p></div>':'')+'<div class="portal-status"><div><small>REGISTRATION</small><strong>'+esc(r.status.toUpperCase())+'</strong></div><div><small>ATTENDANCE</small><strong>'+(r.attended_at?'PRESENT':'NOT CHECKED IN')+'</strong></div><div><small>EVALUATION</small><strong>'+esc(evalState)+'</strong></div></div><div class="portal-summary">'+pair('ORGANIZATION',r.organization)+pair('ACCESS CODE',r.shortCode)+pair('BARANGAY',r.barangay)+pair('T-SHIRT SIZE',r.shirt_size)+pair('CHECK-IN TIME · PHT',pht(r.attended_at))+pair('EVALUATION',r.evaluationCompleted?pht(r.evaluationAt):'Not yet submitted')+'</div><section class="glass portal-tile evaluation-cta"><div><span class="kicker">STEP 2 · EVALUATION</span><h3>Congress feedback</h3><p>'+esc(evalText)+'</p></div>'+(r.evaluationCompleted?'<span class="badge approved">✓ Completed</span>':r.evaluationEligible&&r.evaluationOpen?'<a class="btn primary" href="/evaluation.html">Answer evaluation →</a>':'<span class="badge pending">Pending</span>')+'</section><div class="portal-tiles"><section class="glass portal-tile"><span class="kicker">STEP 1 · ATTENDANCE</span><h3>Your QR pass</h3>'+(q?'<img class="branded-qr" src="'+q+'" alt="Branded attendance QR pass"><a class="btn light full" href="'+q+'" download="ECO-NA-QR-Pass.png">Download pass ↓</a>':'<p>Registration must be approved before your QR pass becomes available.</p>')+'</section><section class="glass portal-tile certificate-card"><span class="kicker">STEP 3 · CERTIFICATE</span><h3>Certificate of participation</h3><p>'+esc(certText)+'</p>'+(r.certificateReady?'<div class="cert-ready-mark">✓</div><button id="download" class="btn primary full" disabled>Download PDF ↓</button><button id="share-pdf" class="btn light full" disabled>Share / AirDrop PDF ↗</button><p id="download-status" role="status"></p>':(r.release_at&&!r.override?'<div class="box-note">Scheduled: '+esc(pht(r.release_at))+' PHT</div>':'')+'<span class="badge pending">Locked</span>')+'</section></div><div class="button-row"><button id="refresh-record" class="btn light compact">Refresh summary</button>'+signout+'</div>';
 $('#refresh-record').onclick=refresh;bindLogout();if(r.certificateReady)prepareCertificate(generation);
}
async function refresh(){try{await render(await api('portalMe'));}catch(e){loginView('');}}
$('#track-form').onsubmit=async e=>{e.preventDefault();let b=e.target.querySelector('button');b.disabled=true;$('#result').textContent='Verifying your access…';try{const r=await api('portalLogin',Object.fromEntries(new FormData(e.target)));history.replaceState(null,'',location.pathname);e.target.reset();await render(r);}catch(e){loginView(e.message);}finally{b.disabled=false;}};
if(location.hash)try{$('#identifier').value=decodeURIComponent(location.hash.slice(1));}catch{}
refresh();

// Synchronize approved registration, scan, evaluation and release status without interrupting forms.
setInterval(async()=>{if(document.hidden||!lastRecord||$('#profile-form')||$('#eval-form'))return;try{const r=await api('portalMe');if(JSON.stringify(r)!==lastRecord)await render(r);}catch{}},30000);
