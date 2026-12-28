import certificateTemplate from '../private/certificate.webp';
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
const template=()=>new Response(certificateTemplate,{headers:{...security,'Content-Type':'image/webp'}});
const cookie=(r,t,seconds)=>'ccyc_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+seconds+(new URL(r.url).protocol==='https:'?'; Secure':'');
const sess=r=>(r.headers.get('cookie')||'').match(/(?:^|;\s*)ccyc_session=([\w-]+)/)?.[1]||'';
const publicUser=u=>({id:u.id,name:u.name,role:u.role});
const summary=r=>({id:r.id,name:r.name,organization:r.organization,status:r.status,attended_at:r.attended_at,attendance_review:r.attendance_review,cert_issued_at:r.cert_issued_at});
const eligible=(r,s)=>r.status==='approved'&&!!r.attended_at&&r.attendance_review==='approved'&&!!s.release_enabled&&Date.now()>=Date.parse(s.release_at);
const input=v=>{let r={name:clean(v.name,160),email:email(v.email),age:clean(v.age,35),sex:clean(v.sex,50),phone:clean(v.phone,60),address:clean(v.address,300),organization:clean(v.organization,240),position:clean(v.position,160)};assert(r.name&&validEmail(r.email),400,'A full name and valid email are required.');return r;};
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
 assert(Number(request.headers.get('content-length')||0)<250000,413,'Request too large.');
 const text=await request.text();assert(text.length<250000,413,'Request too large.');let b;try{b=JSON.parse(text)}catch{throw fail(400,'Invalid request.')}
 assert(b&&typeof b==='object'&&!Array.isArray(b),400,'Invalid request.');
 assert(env.DB,503,'Database binding DB is missing. Configure D1.');
 const db=env.DB, p=(s,params=[])=>db.prepare(s).bind(...params), one=(s,params=[])=>p(s,params).first(), all=async(s,params=[])=>(await p(s,params).all()).results, run=(s,params=[])=>p(s,params).run();
 const settings=()=>one('SELECT * FROM ccyc_settings WHERE id=1');
 const audit=(actor,action,detail)=>run('INSERT INTO ccyc_audit(actor,action,detail) VALUES(?,?,?)',[actor,action,clean(detail,800)]);
 const person=id=>one('SELECT * FROM ccyc_participants WHERE id=?',[String(id||'')]);
 const ip=request.headers.get('CF-Connecting-IP')||'local';
 async function rate(key,limit,seconds){
   const ms=Date.now(), k=await digest(key);
   const r=await one('INSERT INTO ccyc_rate(k,n,until_at) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ccyc_rate.until_at<? THEN 1 ELSE ccyc_rate.n+1 END, until_at=CASE WHEN ccyc_rate.until_at<? THEN excluded.until_at ELSE ccyc_rate.until_at END RETURNING n',[k,ms+seconds*1000,ms,ms]);assert(r.n<=limit,429,'Too many attempts. Try again later.');
 }
 const addStatement=(r,source)=>p('INSERT INTO ccyc_participants(id,name,email,age,sex,phone,address,organization,position,source,pass_code,tracking_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id,name,tracking_code,status',[id(),r.name,r.email,r.age,r.sex,r.phone,r.address,r.organization,r.position,source,'CCYC-'+random(),random()]);
 const add=async(v,source)=>addStatement(input(v),source).first();
 async function importRows(rows,source,actor){
   assert(Array.isArray(rows)&&rows.length<=25,400,'Import at most 25 rows per request.');
   const stmts=[],errors=[];for(const [i,v] of rows.entries())try{stmts.push(addStatement(input(v),source))}catch(e){errors.push({row:i+1,error:e.message})}
   const result=stmts.length?await db.batch(stmts):[];let added=result.filter(r=>r.results?.length||r.meta?.changes>0).length,skipped=stmts.length-added;
   await audit(actor,'Import',added+' added; '+skipped+' existing');return {added,skipped,errors};
 }
 const getCode=async()=>{assert(codeOK(b.code),404,'Invalid private access code.');const r=await one('SELECT * FROM ccyc_participants WHERE tracking_code=?',[b.code]);assert(r,404,'Private access code not found.');return r;};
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
   const s=await settings();assert(eligible(r,s),409,'Certificate locked. Registration, attendance approval and the release time are required.');
   // The UPDATE is atomic and checks the gate again on the database. The original reference stays stable until revoked.
   const out=await one("UPDATE ccyc_participants SET cert_ref=coalesce(cert_ref,?),cert_issued_at=coalesce(cert_issued_at,?),cert_name=coalesce(cert_name,name) WHERE id=? AND status='approved' AND attended_at IS NOT NULL AND attendance_review='approved' AND EXISTS(SELECT 1 FROM ccyc_settings WHERE id=1 AND release_enabled=1 AND release_at<=?) RETURNING cert_ref,cert_issued_at,cert_name",[ 'CERT-'+random(),now(),r.id,now()]);
   assert(out,409,'Certificate is no longer eligible.');
   if(!r.cert_ref)await audit(actor,'Certificate issued',r.name);
   return {name:out.cert_name,reference:out.cert_ref,issuedAt:out.cert_issued_at};
 }
 const a=b.action;
 if(a==='publicSettings'){const s=await settings();assert(s,503,'Run schema.sql on D1.');return json({open:!!s.registration_open});}
 if(a==='register'){await rate('reg:'+ip,300,3600);assert((await settings()).registration_open,409,'Registration is closed.');assert(b.consent===true,400,'Consent is required.');const r=input(b);assert(r.age&&r.sex&&r.phone&&r.address&&r.organization&&r.position,400,'Complete all required fields.');const created=await add(r,'Website');assert(created,409,'Already registered. Ask the congress team privately for your access code.');await audit('Website','Registration received',created.name);return json({tracking:created.tracking_code});}
 if(['track','claimCertificate','certificateTemplate'].includes(a)){
   await rate('access:'+ip,1500,600);const r=await getCode();const s=await settings();
   if(a==='track')return json({...summary(r),pass:r.status==='approved'?r.pass_code:null,certificateReady:eligible(r,s),release_at:s.release_enabled?s.release_at:null});
   if(a==='claimCertificate')return json(await issue(r,'Participant portal'));
   assert(eligible(r,s)&&r.cert_ref,409,'Certificate is locked. Claim it first.');return template();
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
   const t=random();await run('INSERT INTO ccyc_sessions(token_hash,user_id,credential_tag,expires_at) VALUES(?,?,?,?)',[await digest(t),u.id,tag,new Date(Date.now()+43200000).toISOString()]);await audit(u.email,'Sign in',u.role);return json(publicUser(u),200,{'Set-Cookie':cookie(request,t,43200)});
 }
 if(a==='logout'){let t=sess(request);if(t)await run('DELETE FROM ccyc_sessions WHERE token_hash=?',[await digest(t)]);return json({ok:true},200,{'Set-Cookie':cookie(request,'',0)});}
 const u=await auth();if(a==='me')return json(publicUser(u));
 if(a==='counts'){return json(await one("SELECT count(*) total,coalesce(sum(status='approved'),0) approved,coalesce(sum(status='pending'),0) pending,coalesce(sum(status='denied'),0) denied,coalesce(sum(attended_at IS NOT NULL),0) present,coalesce(sum(attended_at IS NOT NULL AND attendance_review='unreviewed'),0) review,coalesce(sum(attendance_review='approved'),0) verified,coalesce(sum(cert_issued_at IS NOT NULL),0) issued FROM ccyc_participants"));}
 if(a==='scan'){
   assert((await settings()).scan_open,409,'Attendance scanning is closed.');const code=clean(b.code,100);assert(/^CCYC-[A-Za-z0-9_-]{32}$/.test(code),400,'Invalid participant QR pass.');
   const r=await one('SELECT * FROM ccyc_participants WHERE pass_code=?',[code]);assert(r,404,'QR pass not found.');assert(r.status==='approved',409,'Registration is not approved.');
   const updated=await one("UPDATE ccyc_participants SET attended_at=?,attendance_method='QR',attendance_by=?,attendance_review='unreviewed' WHERE id=? AND attended_at IS NULL AND status='approved' AND EXISTS(SELECT 1 FROM ccyc_settings WHERE id=1 AND scan_open=1) RETURNING *",[now(),u.email,r.id]);
   if(updated){await audit(u.email,'QR check-in',r.name);return json({duplicate:false,participant:summary(updated)});}
   const current=await person(r.id);assert(current?.attended_at&&current.status==='approved',409,'Attendance state changed; retry.');return json({duplicate:true,participant:summary(current)});
 }
 assert(u.role==='admin',403,'Administrator permission required.');
 if(a==='list'){
   const offset=Math.max(0,Math.min(Number(b.offset)||0,200000)), s=await settings();
   const rows=await all('SELECT id,name,email,age,sex,phone,address,organization,position,source,created_at,status,attended_at,attendance_method,attendance_by,attendance_review,reviewed_at,reviewed_by,cert_issued_at,cert_ref FROM ccyc_participants ORDER BY created_at DESC,id LIMIT 200 OFFSET ?',[Math.floor(offset)]);
   return json({rows:rows.map(r=>({...r,certificateReady:eligible(r,s)})),settings:s,next:rows.length===200?offset+200:null});
 }
 if(a==='add'){const r=await add(b,'On-site');assert(r,409,'Email already registered.');await audit(u.email,'Manual registration',r.name);return json({id:r.id,tracking:r.tracking_code});}
 if(a==='import')return json(await importRows(b.rows,'Google Forms CSV',u.email));
 if(a==='team')return json(await all('SELECT id,email,name,role,active,created_at FROM ccyc_users ORDER BY role,created_at'));
 if(a==='volunteer'){
   const e=email(b.email),name=clean(b.name,120),pw=random();assert(validEmail(e)&&name,400,'Name and valid email required.');assert(e!==email(env.ADMIN_EMAIL),409,'This email belongs to the administrator.');
   const r=await one("INSERT INTO ccyc_users(id,email,name,role,password_hash) VALUES(?,?,?,'volunteer',?) ON CONFLICT(email) DO NOTHING RETURNING id",[id(),e,name,await volunteerHash(pw)]);assert(r,409,'Email already exists.');await audit(u.email,'Volunteer created',name);return json({password:pw});
 }
 if(a==='volunteerAction'){
   const r=await one("SELECT * FROM ccyc_users WHERE id=? AND role='volunteer'",[String(b.id||'')]);assert(r,404,'Volunteer not found.');assert(['reset','enable','disable'].includes(b.mode),400,'Invalid action.');
   const pw=b.mode==='reset'?random():null,stmt=pw?p('UPDATE ccyc_users SET password_hash=? WHERE id=?',[await volunteerHash(pw),r.id]):p('UPDATE ccyc_users SET active=? WHERE id=?',[b.mode==='enable'?1:0,r.id]);
   await db.batch([stmt,p('DELETE FROM ccyc_sessions WHERE user_id=?',[r.id])]);await audit(u.email,'Volunteer '+b.mode,r.name);return json({password:pw,ok:true});
 }
 if(a==='saveSettings'){
   const d=new Date(b.release_at);assert(Number.isFinite(d.getTime())&&d.getTime()>=Date.parse('2026-12-31T15:00:00+08:00'),400,'Release must be on or after Dec 31, 2026, 3:00 PM PHT.');
   await run('UPDATE ccyc_settings SET registration_open=?,scan_open=?,release_enabled=?,release_at=? WHERE id=1',[b.registration_open?1:0,b.scan_open?1:0,b.release_enabled?1:0,d.toISOString()]);await audit(u.email,'Settings saved',d.toISOString());return json({ok:true});
 }
 if(a==='audit')return json(await all('SELECT * FROM ccyc_audit ORDER BY id DESC LIMIT 250'));
 if(a==='previewTemplate')return template();
 const r=await person(b.id);assert(r,404,'Participant not found.');
 if(a==='decision'){
   assert(['pending','approved','denied'].includes(b.status),400,'Invalid decision.');
   const ch=await run("UPDATE ccyc_participants SET status=? WHERE id=? AND (attended_at IS NULL OR ?='approved')",[b.status,r.id,b.status]);assert(ch.meta.changes,409,'Correct attendance before changing registration.');await audit(u.email,'Registration '+b.status,r.name);return json({ok:true});
 }
 if(a==='edit'){
   const v=input(b);assert(!r.cert_ref||v.name===r.cert_name,409,'Revoke the issued certificate before changing the certificate name.');
   try{const ch=await run('UPDATE ccyc_participants SET name=?,email=?,age=?,sex=?,phone=?,address=?,organization=?,position=? WHERE id=? AND (cert_ref IS NULL OR cert_name=?)',[v.name,v.email,v.age,v.sex,v.phone,v.address,v.organization,v.position,r.id,v.name]);assert(ch.meta.changes,409,'Certificate state changed. Refresh first.');}catch(e){if(String(e.message).includes('UNIQUE'))throw fail(409,'Email already registered.');throw e;}
   await audit(u.email,'Participant edited',v.name);return json({ok:true});
 }
 if(a==='pass')return json({code:r.status==='approved'?r.pass_code:null,tracking:r.tracking_code,name:r.name,status:r.status});
 if(a==='manualCheck'){
   const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter the reason for manual attendance.');const d=b.recorded_at?new Date(b.recorded_at):new Date();assert(Number.isFinite(d.getTime())&&d.getTime()<=Date.now(),400,'Provide a valid past or current time.');
   const ch=await run("UPDATE ccyc_participants SET attended_at=?,attendance_method='Manual',attendance_by=?,attendance_review='unreviewed' WHERE id=? AND attended_at IS NULL AND status='approved'",[d.toISOString(),u.email,r.id]);assert(ch.meta.changes,409,'Approve registration and ensure attendance is not already recorded.');await audit(u.email,'Manual attendance',r.name+': '+reason);return json({ok:true});
 }
 if(a==='clearCheck'){
   const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter a correction reason.');const ch=await run("UPDATE ccyc_participants SET attended_at=NULL,attendance_method=NULL,attendance_by=NULL,attendance_review='unreviewed',reviewed_at=NULL,reviewed_by=NULL WHERE id=? AND cert_ref IS NULL",[r.id]);assert(ch.meta.changes,409,'Revoke the issued certificate before changing attendance.');await audit(u.email,'Attendance correction',r.name+': '+reason);return json({ok:true});
 }
 if(a==='review'){
   assert(['approved','rejected','unreviewed'].includes(b.status),400,'Invalid review.');
   const ch=await run("UPDATE ccyc_participants SET attendance_review=?,reviewed_at=?,reviewed_by=? WHERE id=? AND attended_at IS NOT NULL AND status='approved' AND (cert_ref IS NULL OR ?='approved')",[b.status,now(),u.email,r.id,b.status]);assert(ch.meta.changes,409,'Attendance is missing or certificate must first be revoked.');await audit(u.email,'Attendance '+b.status,r.name);return json({ok:true});
 }
 if(a==='claimAdmin')return json(await issue(r,u.email));
 if(a==='templateAdmin'){assert(eligible(r,await settings())&&r.cert_ref,409,'Certificate is locked.');return template();}
 if(a==='revokeCert'){const reason=clean(b.reason,300);assert(reason.length>=4,400,'Enter a revocation reason.');const ch=await run("UPDATE ccyc_participants SET cert_ref=NULL,cert_issued_at=NULL,cert_name=NULL,attendance_review='unreviewed',reviewed_at=NULL,reviewed_by=NULL WHERE id=? AND cert_ref IS NOT NULL",[r.id]);assert(ch.meta.changes,409,'No certificate issued.');await audit(u.email,'Certificate revoked',r.name+': '+reason);return json({ok:true});}
 throw fail(400,'Unknown action.');
 }catch(e){if(!e.status)console.error('CCYC API',e.name,e.message?.slice(0,180));return json({error:e.status?e.message:'Service unavailable. Check D1 binding, schema and Worker logs.'},e.status||503);}
}};
