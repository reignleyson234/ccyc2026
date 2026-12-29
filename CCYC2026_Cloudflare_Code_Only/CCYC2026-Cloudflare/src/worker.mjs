import certificateTemplate from '../private/certificate.webp';
import originalCertificate from '../private/certificate-v1.webp';
import {BARANGAYS,SHIRT_SIZES,VOLUNTEER_PERMISSIONS} from '../public/congress-fields.js';
const enc=new TextEncoder();
const now=()=>new Date().toISOString();
const clean=(v,max=200)=>String(v??'').trim().slice(0,max);
const email=v=>clean(v,254).toLowerCase();
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const assert=(ok,status,message)=>{if(!ok)throw fail(status,message)};
const random=()=>{let b=crypto.getRandomValues(new Uint8Array(24));return btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')};
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(String(s)))),b=>b.toString(16).padStart(2,'0')).join('');
const safeEqual=(a,b)=>{a=String(a);b=String(b);let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0};
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{...security,'Content-Type':'application/json; charset=utf-8',...headers}});
const imageResponse=(bytes,type='image/webp')=>new Response(bytes,{headers:{...security,'Content-Type':type}});
const cookie=(r,t,seconds)=>'ccyc_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+seconds+(new URL(r.url).protocol==='https:'?'; Secure':'');
const sess=r=>(r.headers.get('cookie')||'').match(/(?:^|;\s*)ccyc_session=([\w-]+)/)?.[1]||'';
const publicUser=u=>({id:u.id,name:u.name,role:u.role});
const summary=r=>({id:r.id,name:r.name,organization:r.organization,status:r.status,attended_at:r.attended_at,attendance_review:r.attendance_review,cert_issued_at:r.cert_issued_at});
const eligible=(r,s)=>!!r.evaluation_at&&r.status==='approved'&&!!r.attended_at&&r.attendance_review==='approved'&&(!!s.template_ready||!!r.cert_ref)&&(!!s.release_override||!!s.release_enabled&&Date.now()>=Date.parse(s.release_at));
const upper=(v,m)=>clean(v,m).normalize('NFC').replace(/\s+/g,' ').toUpperCase();
const phoneNorm=v=>{let d=String(v??'').replace(/\D/g,'');if(d.length===12&&d.startsWith('63'))d='0'+d.slice(2);if(d.length===10&&d.startsWith('9'))d='0'+d;return d;};
const validPhone=v=>/^09\d{9}$/.test(phoneNorm(v));
const barangay=v=>BARANGAYS.find(x=>x.toUpperCase()===upper(v,80))||'';
const shirtSize=v=>{let k=upper(v,40);return SHIRT_SIZES.includes(k)?k:({XS:'EXTRA SMALL',S:'SMALL',M:'MEDIUM',L:'LARGE','EXTRA LARGE':'XL','3X':'3XL'}[k]||'');};
const fields=v=>({barangay:barangay(v.barangay),shirt_size:shirtSize(v.shirt_size)});
const cleanQuestions=(raw,strict=true)=>{
 assert(Array.isArray(raw)&&raw.length<=35,400,'Use up to 35 evaluation questions.');
 const ids=new Set();return raw.map(q=>{
   const qid=clean(q.id,64),label=clean(q.label,400),type=clean(q.type,15);
   assert(/^[A-Za-z0-9_-]{1,64}$/.test(qid)&&!ids.has(qid)&&(!strict||label)&&['scale','choice','text'].includes(type),400,'Each question needs a unique ID, question text and valid answer type.');ids.add(qid);
   let choices=type==='text'?[]:(Array.isArray(q.choices)?q.choices.map(x=>clean(x,100)):[]);
   assert(type==='text'||(choices.length<=10&&(!strict||(choices.length>=2&&choices.every(Boolean)&&new Set(choices).size===choices.length))),400,'Each selection question requires 2–10 distinct response options.');
   return {id:qid,label,type,choices,required:q.required!==false};
 });
};
const orgKey=v=>upper(v,240).replace(/[^\p{L}\p{N}]/gu,'');
const shortCode=()=>{let a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=crypto.getRandomValues(new Uint8Array(4));return 'CCYC2026-'+Array.from(b,x=>a[x%32]).join('');};
const volunteerPW=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
const input=v=>{let r={name:upper(v.name,160),email:email(v.email),age:clean(v.age,35),sex:clean(v.sex,50),phone:phoneNorm(v.phone).slice(0,60),address:upper(v.address,300),organization:upper(v.organization,240),position:upper(v.position,160)};assert(r.name&&validEmail(r.email),400,'A full name and valid email are required.');return r;};
const id=()=>crypto.randomUUID();
const codeOK=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{32}$/.test(v);
const referenceOK=v=>typeof v==='string'&&/^CERT-[A-Za-z0-9_-]{32}$/.test(v);
const stamp=()=>Date.now();
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path!=='/api')return path.startsWith('/api/')?json({error:'Not found'},404):env.ASSETS.fetch(request);
 try{
 assert(request.method==='POST',405,'Use POST.');
 const origin=request.headers.get('origin');assert(!origin||origin===new URL(request.url).origin,403,'Origin not allowed.');
 assert(request.headers.get('content-type')?.includes('application/json'),415,'JSON required.');
 assert(Number(request.headers.get('content-length')||0)<1200000,413,'Request too large.');
 const text=await request.text();assert(text.length<1200000,413,'Request too large.');let b;try{b=JSON.parse(text)}catch{throw fail(400,'Invalid request.')}
 assert(b&&typeof b==='object'&&!Array.isArray(b),400,'Invalid request.');
 assert(env.DB,503,'Database binding DB is missing. Configure D1.');
 const db=env.DB, p=(s,params=[])=>db.prepare(s).bind(...params), one=(s,params=[])=>p(s,params).first(), all=async(s,params=[])=>(await p(s,params).all()).results, run=(s,params=[])=>p(s,params).run();
 const settings=()=>one('SELECT s.*,v.google_open,v.release_override,v.active_template,v.template_ready FROM ccyc_settings s JOIN ccyc_v2_settings v ON v.id=s.id WHERE s.id=1');
 const audit=(actor,action,detail)=>run('INSERT INTO ccyc_audit(actor,action,detail) VALUES(?,?,?)',[actor,action,clean(detail,800)]);
 const person=id=>one('SELECT p.*,v.barangay,v.shirt_size,e.submitted_at AS evaluation_at FROM ccyc_participants p LEFT JOIN ccyc_v3_profile v ON v.participant_id=p.id LEFT JOIN ccyc_eval_responses e ON e.participant_id=p.id WHERE p.id=?',[String(id||'')]);
 const ip=request.headers.get('CF-Connecting-IP')||'local';
 async function rate(key,limit,seconds){
   const ms=Date.now(), k=await digest(key);
   const r=await one('INSERT INTO ccyc_rate(k,n,until_at) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ccyc_rate.until_at<? THEN 1 ELSE ccyc_rate.n+1 END, until_at=CASE WHEN ccyc_rate.until_at<? THEN excluded.until_at ELSE ccyc_rate.until_at END RETURNING n',[k,ms+seconds*1000,ms,ms]);assert(r.n<=limit,429,'Too many attempts. Try again later.');
 }
 const phoneSQL="substr(replace(replace(replace(replace(replace(phone,'+',''),' ',''),'-',''),'(',''),')',''),-10)";
 const addStatement=(r,source,pid)=>p("INSERT INTO ccyc_participants(id,name,email,age,sex,phone,address,organization,position,source,pass_code,tracking_code) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM ccyc_participants WHERE lower(email)=? OR (upper(trim(name))=? AND ?<>'' AND "+phoneSQL+"=?)) ON CONFLICT(email) DO NOTHING RETURNING id,name,tracking_code,status",[pid,r.name,r.email,r.age,r.sex,r.phone,r.address,r.organization,r.position,source,'CCYC-'+random(),random(),r.email,r.name,r.phone,r.phone.slice(-10)]);
 const profileStatement=(pid,v)=>p('INSERT INTO ccyc_v3_profile(participant_id,barangay,shirt_size) SELECT id,?,? FROM ccyc_participants WHERE id=? ON CONFLICT(participant_id) DO UPDATE SET barangay=excluded.barangay,shirt_size=excluded.shirt_size',[v.barangay,v.shirt_size,pid]);
 const add=async(v,source)=>{const pid=id(),r=input(v),f=fields(v);const results=await db.batch([addStatement(r,source,pid),profileStatement(pid,f)]);return results[0].results[0];};
 async function importRows(rows,source,actor){
   assert(Array.isArray(rows)&&rows.length<=20,400,'Import at most 20 rows per request.');
   const stmts=[],errors=[];for(const [i,v] of rows.entries())try{let pid=id();stmts.push(addStatement(input(v),source,pid),profileStatement(pid,fields(v)))}catch(e){errors.push({row:i+1,error:e.message})}
   const result=stmts.length?await db.batch(stmts):[];let added=result.filter((r,i)=>i%2===0&&(r.results?.length||r.meta?.changes>0)).length,skipped=stmts.length/2-added;
   await audit(actor,'Import',added+' added; '+skipped+' duplicate');return {added,skipped,errors};
 }
 const portalRow=id=>one('SELECT * FROM ccyc_portal WHERE participant_id=?',[id]);
 async function ensurePortal(r){
   let q=await portalRow(r.id);if(q)return q;
   for(let n=0;n<12;n++){await run('INSERT OR IGNORE INTO ccyc_portal(participant_id,short_code,cert_template) VALUES(?,?,?)',[r.id,shortCode(),r.cert_ref?'v1':null]);q=await portalRow(r.id);if(q)return q;}
   throw fail(503,'Could not allocate a unique access code. Retry.');
 }
 const portalCookie=(t,seconds)=>'ccyc_portal='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+seconds+(new URL(request.url).protocol==='https:'?'; Secure':'');
 const portalToken=()=>(request.headers.get('cookie')||'').match(/(?:^|;\s*)ccyc_portal=([\w-]+)/)?.[1]||'';
 async function portalAuth(){const t=portalToken();assert(t,401,'Verify your access first.');const r=await one('SELECT p.*,q.short_code,q.reviewed_at AS profile_reviewed,q.rotation,q.cert_template,v.barangay,v.shirt_size,e.submitted_at AS evaluation_at FROM ccyc_portal_sessions x JOIN ccyc_participants p ON p.id=x.participant_id JOIN ccyc_portal q ON q.participant_id=p.id LEFT JOIN ccyc_v3_profile v ON v.participant_id=p.id LEFT JOIN ccyc_eval_responses e ON e.participant_id=p.id WHERE x.token_hash=? AND x.expires_at>? AND x.rotation=q.rotation',[await digest(t),now()]);assert(r,401,'Portal session expired. Verify your access again.');return r;}
 const evalForm=()=>one('SELECT * FROM ccyc_eval_form WHERE id=1');
 async function portalInfo(original){let r=await person(original.id),s=await settings(),q=await ensurePortal(r),f=await evalForm();return {...summary(r),name:r.name,phone:r.phone,email:r.email,barangay:r.barangay||'',shirt_size:r.shirt_size||'',shortCode:q.short_code,profileReviewed:!!q.reviewed_at,pass:r.status==='approved'&&q.reviewed_at?r.pass_code:null,evaluationCompleted:!!r.evaluation_at,evaluationAt:r.evaluation_at,evaluationOpen:!!f.is_open&&f.version>0,evaluationEligible:r.status==='approved'&&!!r.attended_at&&r.attendance_review==='approved'&&!!q.reviewed_at,certificateReady:!!q.reviewed_at&&eligible(r,s),release_at:s.release_enabled?s.release_at:null,override:!!s.release_override,templateReady:!!s.template_ready};}
 const perms=async u=>u.role==='admin'?Object.keys(VOLUNTEER_PERMISSIONS):JSON.parse((await one('SELECT permissions FROM ccyc_v3_permissions WHERE user_id=?',[u.id]))?.permissions||'["scan"]');
 async function templateMeta(t){if(t==='v1')return {id:'v1',title:'Original template',name_y:.442};if(t==='v2')return {id:'v2',title:'New supplied template (unsigned)',name_y:.424};let r=await one('SELECT id,title,name_y FROM ccyc_templates WHERE id=?',[t]);assert(r,404,'Template not found.');return r;}
 async function templateImage(t){if(t==='v1')return imageResponse(originalCertificate);if(t==='v2')return imageResponse(certificateTemplate);let r=await one('SELECT media_type,image_base64 FROM ccyc_templates WHERE id=?',[t]);assert(r,404,'Template not found.');return imageResponse(Uint8Array.fromBase64?Uint8Array.fromBase64(r.image_base64):Uint8Array.from(atob(r.image_base64),c=>c.charCodeAt(0)),r.media_type);}
 const adminReady=()=>validEmail(email(env.ADMIN_EMAIL))&&typeof env.ADMIN_PASSWORD==='string'&&env.ADMIN_PASSWORD.length>=12;
 const adminTag=()=>digest('admin-auth:'+email(env.ADMIN_EMAIL)+':'+env.ADMIN_PASSWORD);
 const volunteerHash=async password=>{const salt=random();return salt+':'+await digest(salt+':'+password)};
 async function auth(){
  const t=sess(request);assert(t,401,'Please sign in.');
  const u=await one('SELECT u.*,s.credential_tag FROM ccyc_sessions s JOIN ccyc_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1',[await digest(t),now()]);
  assert(u,401,'Session expired. Please sign in again.');
  if(u.role==='admin')assert(adminReady()&&u.email===email(env.ADMIN_EMAIL)&&safeEqual(u.credential_tag,await adminTag()),401,'Admin credentials changed. Sign in again.');
  else assert(safeEqual(u.credential_tag,u.password_hash),401,'Credentials changed. Sign in again.');
  return u;
 }
 async function issue(r,actor){
   const s=await settings();assert(eligible(r,s),409,'Certificate pending: complete the evaluation, valid attendance and official release are required.');
   const q=await ensurePortal(r);
   const result=await db.batch([p("UPDATE ccyc_participants SET cert_ref=coalesce(cert_ref,?),cert_issued_at=coalesce(cert_issued_at,?),cert_name=coalesce(cert_name,name) WHERE id=? AND status='approved' AND attended_at IS NOT NULL AND attendance_review='approved' AND EXISTS(SELECT 1 FROM ccyc_eval_responses e WHERE e.participant_id=ccyc_participants.id) AND EXISTS(SELECT 1 FROM ccyc_settings s JOIN ccyc_v2_settings v ON s.id=v.id WHERE s.id=1 AND (v.template_ready=1 OR ccyc_participants.cert_ref IS NOT NULL) AND (v.release_override=1 OR (s.release_enabled=1 AND s.release_at<=?))) RETURNING cert_ref,cert_issued_at,cert_name",['CERT-'+random(),now(),r.id,now()]),p("UPDATE ccyc_portal SET cert_template=coalesce(cert_template,?) WHERE participant_id=? AND EXISTS(SELECT 1 FROM ccyc_participants WHERE id=? AND cert_ref IS NOT NULL)",[r.cert_ref?'v1':s.active_template,r.id,r.id])]);
   const out=result[0].results[0];assert(out,409,'Certificate is no longer eligible.');
   if(!r.cert_ref)await audit(actor,'Certificate issued',r.name);
   const t=await portalRow(r.id),meta=await templateMeta(t.cert_template||'v1');
   return {name:out.cert_name,reference:out.cert_ref,issuedAt:out.cert_issued_at,name_y:meta.name_y};
 }
 const a=b.action;
 if(a==='publicSettings'){const s=await settings();assert(s,503,'Run the V2 migration on D1.');return json({open:!!s.registration_open,googleOpen:!!s.google_open});}
 if(a==='register'){await rate('reg:'+ip,300,3600);assert((await settings()).registration_open,409,'Final portal registration is closed.');assert(b.consent===true,400,'Consent is required.');const r=input(b);assert(r.age&&r.sex&&validPhone(r.phone)&&r.address&&r.organization&&r.position&&fields(b).barangay&&fields(b).shirt_size,400,'Complete all required fields, including a valid Philippine mobile number, Cebu City barangay and T-shirt size.');const created=await add(b,'Website');assert(created,409,'Already registered. Ask the congress team privately for your access code.');const q=await ensurePortal(created);await audit('Website','Registration received',created.name);return json({tracking:q.short_code,name:created.name});}
 if(a==='portalLogin'){
   let key=clean(b.identifier,80),phone=phoneNorm(b.phone);
   if(/^[A-Z2-9]{4}$/i.test(key))key='CCYC2026-'+key.toUpperCase();
   assert(validPhone(phone),400,'Enter your registered Philippine mobile number.');
   assert(codeOK(key)||/^CCYC2026-[A-Z2-9]{4}$/i.test(key),400,'Enter your CCYC access code (or its four-character suffix).');
   await rate('portal-ip:'+ip,400,900);await rate('portal-code:'+key.toUpperCase(),8,900);await rate('portal-phone:'+phone,12,900);
   let match=codeOK(key)?await one('SELECT * FROM ccyc_participants WHERE tracking_code=?',[key]):await one('SELECT p.* FROM ccyc_participants p JOIN ccyc_portal q ON q.participant_id=p.id WHERE q.short_code=?',[key.toUpperCase()]);
   assert(match&&safeEqual(phoneNorm(match.phone),phone),401,'Access code and registered mobile number do not match. Ask the organizing team to verify your details.');
   let q=await ensurePortal(match);const token=random();
   await run('INSERT INTO ccyc_portal_sessions(token_hash,participant_id,rotation,expires_at) VALUES(?,?,?,?)',[await digest(token),match.id,q.rotation,new Date(Date.now()+30*86400000).toISOString()]);return json(await portalInfo(match),200,{'Set-Cookie':portalCookie(token,30*86400)});
 }
 if(a==='portalLogout'){let t=portalToken();if(t)await run('DELETE FROM ccyc_portal_sessions WHERE token_hash=?',[await digest(t)]);return json({ok:true},200,{'Set-Cookie':portalCookie('',0)});}
 if(['portalMe','confirmProfile','completeProfile','getEvaluation','submitEvaluation','claimCertificate','certificateTemplate'].includes(a)){
   const r=await portalAuth();
   if(a==='portalMe')return json(await portalInfo(r));
   if(a==='confirmProfile'||a==='completeProfile'){
     assert(b.confirmed===true,400,'Confirm your profile first.');
     const f={barangay:r.barangay||barangay(b.barangay),shirt_size:r.shirt_size||shirtSize(b.shirt_size)};
     assert(f.barangay&&f.shirt_size,400,'Select your Cebu City barangay and T-shirt size.');
     await db.batch([profileStatement(r.id,f),p('UPDATE ccyc_portal SET reviewed_at=coalesce(reviewed_at,?) WHERE participant_id=?',[now(),r.id])]);return json(await portalInfo(r));
   }
   assert(r.profile_reviewed,409,'Review your information first.');
   if(a==='getEvaluation'||a==='submitEvaluation'){
     const old=await one('SELECT version,submitted_at FROM ccyc_eval_responses WHERE participant_id=?',[r.id]);
     if(old)return json({completed:true,submittedAt:old.submitted_at,version:old.version,portal:await portalInfo(r)});
     assert(r.status==='approved'&&r.attended_at&&r.attendance_review==='approved',409,'Evaluation opens for participants with valid attendance.');
     const f=await evalForm();assert(f.is_open&&f.version>0,409,'Evaluation is not yet open. Please check back.');
     const questions=JSON.parse(f.published);
     if(a==='getEvaluation')return json({version:f.version,questions});
     assert(Number(b.version)===f.version,409,'The evaluation has been updated. Reload the questions before submitting.');
     assert(b.answers&&typeof b.answers==='object'&&!Array.isArray(b.answers),400,'Provide evaluation answers.');
     const answers={};for(const q of questions){let v=clean(b.answers[q.id],q.type==='text'?1500:100);assert(v||!q.required,400,'Answer all required questions.');assert(!v||q.type==='text'||q.choices.includes(v),400,'Select a valid response.');answers[q.id]=v;}
     const result=await run("INSERT INTO ccyc_eval_responses(participant_id,version,questions,answers,submitted_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM ccyc_eval_form WHERE id=1 AND version=? AND is_open=1) AND EXISTS(SELECT 1 FROM ccyc_participants WHERE id=? AND status='approved' AND attended_at IS NOT NULL AND attendance_review='approved') ON CONFLICT(participant_id) DO NOTHING",[r.id,f.version,JSON.stringify(questions),JSON.stringify(answers),now(),f.version,r.id]);
     assert(result.meta.changes||await one('SELECT participant_id FROM ccyc_eval_responses WHERE participant_id=?',[r.id]),409,'Evaluation or attendance changed. Refresh and try again.');return json({completed:true,portal:await portalInfo(r)});
   }
   if(a==='claimCertificate')return json(await issue(r,'Participant portal'));
   assert(eligible(r,await settings())&&r.cert_ref,409,'Certificate pending release.');return templateImage(r.cert_template||'v1');
 }
 if(a==='verifyCertificate'){await rate('verify:'+ip,1000,600);assert(referenceOK(b.reference),404,'Invalid certificate reference.');let r=await one("SELECT cert_name,cert_ref,cert_issued_at FROM ccyc_participants WHERE cert_ref=? AND cert_issued_at IS NOT NULL AND attendance_review='approved' AND attended_at IS NOT NULL AND status='approved'",[b.reference]);assert(r,404,'Certificate is not valid or has been revoked.');return json({name:r.cert_name,reference:r.cert_ref,issuedAt:r.cert_issued_at,valid:true});}
 if(a==='sheetImport'){assert(typeof env.IMPORT_SECRET==='string'&&env.IMPORT_SECRET.length>=24&&typeof b.secret==='string'&&safeEqual(env.IMPORT_SECRET,b.secret),403,'Import not authorized.');return json(await importRows(b.rows,'Google Forms','Google Forms sync'));}
 if(a==='login'){
   const e=email(b.email),pw=b.password;assert(validEmail(e)&&typeof pw==='string'&&pw.length<=200,400,'Enter valid credentials.');await rate('login-ip:'+ip,100,900);await rate('login-email:'+e,10,900);
   let u,tag;
   if(e===email(env.ADMIN_EMAIL)){
     assert(adminReady(),503,'Administrator secrets are not configured.');assert(safeEqual(pw,env.ADMIN_PASSWORD),401,'Incorrect email or password.');
     await run("INSERT INTO ccyc_users(id,email,name,role,password_hash) VALUES(?,?,'Congress Administrator','admin','secret-managed') ON CONFLICT(email) DO NOTHING",[id(),e]);
     u=await one("SELECT * FROM ccyc_users WHERE email=? AND role='admin' AND active=1",[e]);assert(u,409,'Admin account conflict. Contact the technical team.');tag=await adminTag();
   }else {
     u=await one("SELECT * FROM ccyc_users WHERE email=? AND role='volunteer' AND active=1",[e]);
     assert(u,401,'Incorrect email or password.');const [salt,hash]=u.password_hash.split(':');assert(hash&&safeEqual(hash,await digest(salt+':'+pw)),401,'Incorrect email or password.');tag=u.password_hash;
   }
   const t=random();await run('INSERT INTO ccyc_sessions(token_hash,user_id,credential_tag,expires_at) VALUES(?,?,?,?)',[await digest(t),u.id,tag,new Date(Date.now()+43200000).toISOString()]);await audit(u.email,'Sign in',u.role);return json({...publicUser(u),permissions:await perms(u)},200,{'Set-Cookie':cookie(request,t,43200)});
 }
 if(a==='logout'){let t=sess(request);if(t)await run('DELETE FROM ccyc_sessions WHERE token_hash=?',[await digest(t)]);return json({ok:true},200,{'Set-Cookie':cookie(request,'',0)});}
 const u=await auth(),permissions=await perms(u);if(a==='me')return json({...publicUser(u),permissions});
 const can=k=>u.role==='admin'||permissions.includes(k);
 const requirePermission=k=>assert(can(k),403,'This volunteer permission has not been granted.');

 if(a==='counts'){return json(await one("SELECT count(*) total,coalesce(sum(status='approved'),0) approved,coalesce(sum(status='pending'),0) pending,coalesce(sum(status='denied'),0) denied,coalesce(sum(attended_at IS NOT NULL),0) present,coalesce(sum(attended_at IS NOT NULL AND attendance_review='unreviewed'),0) review,coalesce(sum(attendance_review='approved'),0) verified,coalesce(sum(cert_issued_at IS NOT NULL),0) issued FROM ccyc_participants"));}
 if(a==='scan'){
   requirePermission('scan');assert((await settings()).scan_open,409,'Attendance scanning is closed.');const code=clean(b.code,100);assert(/^CCYC-[A-Za-z0-9_-]{32}$/.test(code),400,'Invalid participant QR pass.');
   const r=await one('SELECT * FROM ccyc_participants WHERE pass_code=?',[code]);assert(r,404,'QR pass not found.');assert(r.status==='approved',409,'Registration is not approved.');
   const updated=await one("UPDATE ccyc_participants SET attended_at=?,attendance_method='QR',attendance_by=?,attendance_review='approved',reviewed_at=?,reviewed_by=? WHERE id=? AND attended_at IS NULL AND status='approved' AND EXISTS(SELECT 1 FROM ccyc_settings WHERE id=1 AND scan_open=1) RETURNING *",[now(),u.email,now(),u.email,r.id]);
   if(updated){await audit(u.email,'QR check-in',r.name);return json({duplicate:false,participant:summary(updated)});}
   const current=await person(r.id);assert(current?.attended_at&&current.status==='approved',409,'Attendance state changed; retry.');return json({duplicate:true,participant:summary(current)});
 }
 if(a==='evalReport'){
   requirePermission('evaluations');
   const offset=Math.max(0,Math.min(Number(b.offset)||0,200000));
   const rows=await all('SELECT e.version,e.questions,e.answers,e.submitted_at,p.name,p.organization FROM ccyc_eval_responses e JOIN ccyc_participants p ON p.id=e.participant_id ORDER BY e.submitted_at DESC LIMIT 50 OFFSET ?',[Math.floor(offset)]);
   return json({rows:rows.map(x=>({...x,questions:JSON.parse(x.questions),answers:JSON.parse(x.answers)})),next:rows.length===50?offset+50:null});
 }
 if(a==='evalSettings'||a==='saveEvaluation'||a==='setEvaluationOpen'){
   assert(u.role==='admin',403,'Administrator permission required.');
   const f=await evalForm();
   if(a==='evalSettings')return json({...f,draft:JSON.parse(f.draft),published:JSON.parse(f.published)});
   if(a==='setEvaluationOpen'){assert(!b.open||f.version>0,409,'Publish a finalized evaluation first.');await run('UPDATE ccyc_eval_form SET is_open=? WHERE id=1',[b.open?1:0]);await audit(u.email,'Evaluation '+(b.open?'opened':'closed'),'');return json({ok:true});}
   const q=cleanQuestions(b.questions,b.publish===true);
   if(b.publish===true){
     assert(q.length>0&&q.some(x=>x.required),400,'Finalize at least one required question.');
     await run('UPDATE ccyc_eval_form SET draft=?,published=?,version=version+1,is_open=1,published_at=? WHERE id=1',[JSON.stringify(q),JSON.stringify(q),now()]);
     await audit(u.email,'Evaluation published',q.length+' questions');
   }else await run('UPDATE ccyc_eval_form SET draft=? WHERE id=1',[JSON.stringify(q)]);
   return json({ok:true});
 }
 if(a==='setPermissions'){
   assert(u.role==='admin',403,'Administrator permission required.');
   const who=await one("SELECT id,name FROM ccyc_users WHERE id=? AND role='volunteer'",[clean(b.id,64)]);assert(who,404,'Volunteer not found.');
   assert(Array.isArray(b.permissions)&&b.permissions.every(k=>Object.hasOwn(VOLUNTEER_PERMISSIONS,k)),400,'Invalid volunteer permissions.');
   await db.batch([p('INSERT INTO ccyc_v3_permissions(user_id,permissions) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET permissions=excluded.permissions',[who.id,JSON.stringify([...new Set(b.permissions)])]),p('DELETE FROM ccyc_sessions WHERE user_id=?',[who.id])]);
   await audit(u.email,'Volunteer permissions changed',who.name+': '+b.permissions.join(', '));return json({ok:true});
 }
 if(u.role!=='admin'){
   const allowed=a==='list'?(can('directory')||can('registration')||can('attendance')||can('reports')):['add','import','edit','pass','decision','bulkDecision','accessBatch'].includes(a)?can('registration'):['manualCheck','clearCheck','review'].includes(a)?can('attendance'):false;
   assert(allowed,403,'Administrator permission required.');
 }
 if(a==='list'){
   const offset=Math.max(0,Math.min(Number(b.offset)||0,200000)), s=await settings();
   const rows=await all('SELECT p.id,p.name,p.email,p.age,p.sex,p.phone,p.address,p.organization,p.position,p.source,p.created_at,p.status,p.attended_at,p.attendance_method,p.attendance_by,p.attendance_review,p.reviewed_at,p.reviewed_by,p.cert_issued_at,p.cert_ref,q.short_code,q.reviewed_at AS profile_reviewed,v.barangay,v.shirt_size,e.submitted_at AS evaluation_at FROM ccyc_participants p LEFT JOIN ccyc_portal q ON q.participant_id=p.id LEFT JOIN ccyc_v3_profile v ON v.participant_id=p.id LEFT JOIN ccyc_eval_responses e ON e.participant_id=p.id ORDER BY p.created_at DESC,p.id LIMIT 200 OFFSET ?',[Math.floor(offset)]);
   return json({rows:rows.map(r=>({...r,certificateReady:eligible(r,s)})),settings:s,next:rows.length===200?offset+200:null});
 }
 if(a==='add'){const r=await add(b,'On-site');assert(r,409,'Email already registered.');await audit(u.email,'Manual registration',r.name);return json({id:r.id,tracking:r.tracking_code});}
 if(a==='import')return json(await importRows(b.rows,'Google Forms CSV',u.email));
 if(a==='team'){const rows=await all("SELECT u.id,u.email,u.name,u.role,u.active,u.created_at,v.permissions FROM ccyc_users u LEFT JOIN ccyc_v3_permissions v ON v.user_id=u.id ORDER BY u.role,u.created_at");return json(rows.map(x=>({...x,permissions:JSON.parse(x.permissions||'["scan"]')})));}
 if(a==='volunteer'){
   const e=email(b.email),name=clean(b.name,120),pw=clean(b.password,200)||volunteerPW();assert(pw.length>=8&&pw.length<=64,400,'Volunteer password must be 8–64 characters.');assert(validEmail(e)&&name,400,'Name and valid email required.');assert(e!==email(env.ADMIN_EMAIL),409,'This email belongs to the administrator.');
   const r=await one("INSERT INTO ccyc_users(id,email,name,role,password_hash) VALUES(?,?,?,'volunteer',?) ON CONFLICT(email) DO NOTHING RETURNING id",[id(),e,name,await volunteerHash(pw)]);assert(r,409,'Email already exists.');await audit(u.email,'Volunteer created',name);return json({password:pw});
 }
 if(a==='volunteerAction'){
   const r=await one("SELECT * FROM ccyc_users WHERE id=? AND role='volunteer'",[String(b.id||'')]);assert(r,404,'Volunteer not found.');assert(['reset','enable','disable'].includes(b.mode),400,'Invalid action.');
   const pw=b.mode==='reset'?(clean(b.password,200)||volunteerPW()):null;assert(!pw||pw.length>=8&&pw.length<=64,400,'Volunteer password must be 8–64 characters.');const stmt=pw?p('UPDATE ccyc_users SET password_hash=? WHERE id=?',[await volunteerHash(pw),r.id]):p('UPDATE ccyc_users SET active=? WHERE id=?',[b.mode==='enable'?1:0,r.id]);
   await db.batch([stmt,p('DELETE FROM ccyc_sessions WHERE user_id=?',[r.id])]);await audit(u.email,'Volunteer '+b.mode,r.name);return json({password:pw,ok:true});
 }
 if(a==='saveSettings'){
   const d=new Date(b.release_at);assert(Number.isFinite(d.getTime()),400,'Enter a valid Philippine release date/time.');
   const prev=await settings();assert(!b.release_enabled||d.getTime()>=Date.parse('2026-12-31T15:00:00+08:00')||b.release_override,400,'Use override to release before the event ends.');
   await db.batch([p('UPDATE ccyc_settings SET registration_open=?,scan_open=?,release_enabled=?,release_at=? WHERE id=1',[b.registration_open?1:0,b.scan_open?1:0,b.release_enabled?1:0,d.toISOString()]),p('UPDATE ccyc_v2_settings SET google_open=?,release_override=? WHERE id=1',[b.google_open?1:0,b.release_override?1:0])]);await audit(u.email,'Settings saved',d.toISOString()+(b.release_override?' | Override active':''));return json({ok:true});
 }
 if(a==='audit')return json(await all('SELECT * FROM ccyc_audit ORDER BY id DESC LIMIT 250'));
 if(a==='templates'){const s=await settings();return json({active:s.active_template,ready:!!s.template_ready,rows:[await templateMeta('v2'),await templateMeta('v1'),...await all('SELECT id,title,name_y,created_at FROM ccyc_templates ORDER BY created_at DESC')]});}
 if(a==='previewTemplate')return templateImage(b.template|| (await settings()).active_template);
 if(a==='uploadTemplate'){
   const title=clean(b.title,100),data=String(b.image||''),y=Number(b.name_y);
   assert(title&&Number.isFinite(y)&&y>=.25&&y<=.65&&data.length>100&&data.length<1000000&&/^[A-Za-z0-9+/]+={0,2}$/.test(data),400,'Choose a valid compressed JPEG template and name position.');
   assert(data.startsWith('/9j/'),400,'Only JPEG template images are accepted.');
   const t=id();await run('INSERT INTO ccyc_templates(id,title,media_type,image_base64,name_y,created_at) VALUES(?,?,?,?,?,?)',[t,title,'image/jpeg',data,y,now()]);await audit(u.email,'Template uploaded',title);return json({id:t});
 }
 if(a==='selectTemplate'){const t=await templateMeta(b.template);await run('UPDATE ccyc_v2_settings SET active_template=?,template_ready=? WHERE id=1',[t.id,b.ready===true?1:0]);await audit(u.email,'Template selected',t.title+(b.ready?' (ready for issue)':' (draft)'));return json({ok:true});}
 if(a==='accessBatch'){assert(Array.isArray(b.ids)&&b.ids.length>0&&b.ids.length<=10,400,'Select up to 10 per request.');const rows=[];for(const id of [...new Set(b.ids.map(String))]){let r=await person(id);if(!r)continue;let q=await ensurePortal(r);rows.push({name:r.name,email:r.email,phone:r.phone,organization:r.organization,code:q.short_code});}return json(rows);}
 if(a==='bulkDecision'){assert(Array.isArray(b.ids)&&b.ids.length<=25&&b.ids.length>0&&['approved','denied','pending'].includes(b.status),400,'Select up to 25 participants per request.');const ids=[...new Set(b.ids.map(String))];const results=await db.batch(ids.map(id=>p("UPDATE ccyc_participants SET status=? WHERE id=? AND (attended_at IS NULL OR ?='approved')",[b.status,id,b.status])));const changed=results.reduce((n,r)=>n+r.meta.changes,0);await audit(u.email,'Bulk registration '+b.status,changed+' records');return json({changed});}
 if(a==='mergeOrganization'){
   const target=upper(b.target,240),sources=Array.isArray(b.sources)?[...new Set(b.sources.map(x=>clean(x,240)))]:[];assert(target&&sources.length&&sources.length<=40,400,'Select organizations and a replacement name.');
   const results=await db.batch(sources.map(x=>p('UPDATE ccyc_participants SET organization=? WHERE organization=?',[target,x])));await audit(u.email,'Organization labels merged',sources.length+' aliases → '+target);return json({changed:results.reduce((n,r)=>n+r.meta.changes,0)});
 }
 const r=await person(b.id);assert(r,404,'Participant not found.');
 if(a==='decision'){
   assert(['pending','approved','denied'].includes(b.status),400,'Invalid decision.');
   const ch=await run("UPDATE ccyc_participants SET status=? WHERE id=? AND (attended_at IS NULL OR ?='approved')",[b.status,r.id,b.status]);assert(ch.meta.changes,409,'Correct attendance before changing registration.');await audit(u.email,'Registration '+b.status,r.name);return json({ok:true});
 }
 if(a==='edit'){
   const v=input(b);assert(!r.cert_ref||v.name===r.cert_name,409,'Revoke the issued certificate before changing the certificate name.');
   try{const ch=await run('UPDATE ccyc_participants SET name=?,email=?,age=?,sex=?,phone=?,address=?,organization=?,position=? WHERE id=? AND (cert_ref IS NULL OR cert_name=?)',[v.name,v.email,v.age,v.sex,v.phone,v.address,v.organization,v.position,r.id,v.name]);assert(ch.meta.changes,409,'Certificate state changed. Refresh first.');}catch(e){if(String(e.message).includes('UNIQUE'))throw fail(409,'Email already registered.');throw e;}
   await run('INSERT INTO ccyc_v3_profile(participant_id,barangay,shirt_size) VALUES(?,?,?) ON CONFLICT(participant_id) DO UPDATE SET barangay=excluded.barangay,shirt_size=excluded.shirt_size',[r.id,b.barangay===undefined?(r.barangay||''):barangay(b.barangay),b.shirt_size===undefined?(r.shirt_size||''):shirtSize(b.shirt_size)]);
   if(phoneNorm(r.phone)!==phoneNorm(v.phone))await run('DELETE FROM ccyc_portal_sessions WHERE participant_id=?',[r.id]);
   await audit(u.email,'Participant edited',v.name);return json({ok:true});
 }
 if(a==='pass'){const q=await ensurePortal(r);return json({code:r.status==='approved'?r.pass_code:null,tracking:q.short_code,phone:r.phone,name:r.name,status:r.status});}
 if(a==='rotateAccess'){const q=await ensurePortal(r);await db.batch([p('UPDATE ccyc_participants SET tracking_code=?,pass_code=? WHERE id=?',[random(),'CCYC-'+random(),r.id]),p('UPDATE ccyc_portal SET short_code=?,rotation=rotation+1 WHERE participant_id=?',[shortCode(),r.id]),p('DELETE FROM ccyc_portal_sessions WHERE participant_id=?',[r.id])]);await audit(u.email,'Access and QR rotated',r.id);return json({ok:true});}
 if(a==='deleteParticipant'){assert(b.confirm===true&&clean(b.reason,300).length>=4,400,'Explicit confirmation and a reason are required.');await db.batch([p('DELETE FROM ccyc_portal_sessions WHERE participant_id=?',[r.id]),p('DELETE FROM ccyc_portal WHERE participant_id=?',[r.id]),p('DELETE FROM ccyc_eval_responses WHERE participant_id=?',[r.id]),p('DELETE FROM ccyc_v3_profile WHERE participant_id=?',[r.id]),p("UPDATE ccyc_audit SET detail='[Deleted participant record]' WHERE instr(upper(detail),upper(?))>0",[r.name]),p('DELETE FROM ccyc_participants WHERE id=?',[r.id])]);await audit(u.email,'Participant permanently deleted',r.id);return json({ok:true});}
 if(a==='manualCheck'){
   const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter the reason for manual attendance.');const d=b.recorded_at?new Date(b.recorded_at):new Date();assert(Number.isFinite(d.getTime())&&d.getTime()<=Date.now(),400,'Provide a valid past or current time.');
   const ch=await run("UPDATE ccyc_participants SET attended_at=?,attendance_method='Manual',attendance_by=?,attendance_review='approved',reviewed_at=?,reviewed_by=? WHERE id=? AND attended_at IS NULL AND status='approved'",[d.toISOString(),u.email,now(),u.email,r.id]);assert(ch.meta.changes,409,'Approve registration and ensure attendance is not already recorded.');await audit(u.email,'Manual attendance',r.name+': '+reason);return json({ok:true});
 }
 if(a==='clearCheck'){
   const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter a correction reason.');const ch=await run("UPDATE ccyc_participants SET attended_at=NULL,attendance_method=NULL,attendance_by=NULL,attendance_review='unreviewed',reviewed_at=NULL,reviewed_by=NULL WHERE id=? AND cert_ref IS NULL",[r.id]);assert(ch.meta.changes,409,'Revoke the issued certificate before changing attendance.');await audit(u.email,'Attendance correction',r.name+': '+reason);return json({ok:true});
 }
 if(a==='review'){
   assert(['approved','rejected','unreviewed'].includes(b.status),400,'Invalid review.');
   const ch=await run("UPDATE ccyc_participants SET attendance_review=?,reviewed_at=?,reviewed_by=? WHERE id=? AND attended_at IS NOT NULL AND status='approved' AND (cert_ref IS NULL OR ?='approved')",[b.status,now(),u.email,r.id,b.status]);assert(ch.meta.changes,409,'Attendance is missing or certificate must first be revoked.');await audit(u.email,'Attendance '+b.status,r.name);return json({ok:true});
 }
 if(a==='claimAdmin')return json(await issue(r,u.email));
 if(a==='templateAdmin'){assert(eligible(r,await settings())&&r.cert_ref,409,'Certificate is pending release.');const q=await ensurePortal(r);return templateImage(q.cert_template||'v1');}
 if(a==='revokeCert'){const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter a revocation reason.');const ch=await run("UPDATE ccyc_participants SET cert_ref=NULL,cert_issued_at=NULL,cert_name=NULL,attendance_review='rejected' WHERE id=? AND cert_ref IS NOT NULL",[r.id]);assert(ch.meta.changes,409,'No certificate issued.');await run('UPDATE ccyc_portal SET cert_template=NULL WHERE participant_id=?',[r.id]);await audit(u.email,'Certificate revoked',r.name+': '+reason);return json({ok:true});}
 throw fail(400,'Unknown action.');
 }catch(e){if(!e.status)console.error('CCYC API',e.name,e.message?.slice(0,180));return json({error:e.status?e.message:'Service unavailable. Check D1 binding, schema and Worker logs.'},e.status||503);}
}};
