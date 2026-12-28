import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
test('V2 preserves existing data and secures the full congress workflow',async()=>{
 const compiled=await build({entryPoints:['src/worker.mjs'],bundle:true,platform:'browser',format:'esm',loader:{'.webp':'binary'},write:false});
 const mf=new Miniflare({modules:true,script:compiled.outputFiles[0].text,compatibilityDate:'2025-12-01',d1Databases:{DB:'ccyc-v2-test'},bindings:{ADMIN_EMAIL:'test-admin@example.org',ADMIN_PASSWORD:'Test-only-Strong-Password'}});
 try{
 const db=await mf.getD1Database('DB'),schema=await readFile('schema.sql','utf8'),migration=await readFile('migration-v2.sql','utf8');
 async function sql(s){await db.batch(s.split(';').map(x=>x.trim()).filter(x=>x&&!x.startsWith('PRAGMA')).map(x=>db.prepare(x)))}
 await sql(schema.slice(0,schema.indexOf('CREATE TABLE IF NOT EXISTS ccyc_v2_settings')));
 const legacy='L'.repeat(32);await db.prepare("INSERT INTO ccyc_participants(id,name,email,phone,organization,status,pass_code,tracking_code,attended_at,attendance_review) VALUES('legacy','Legacy Person','legacy@example.org','09123456789','Test Org','approved',?,?,'2026-12-31T01:00:00Z','unreviewed')").bind('CCYC-'+'Q'.repeat(32),legacy).run();
 await sql(migration);await sql(migration);assert.equal((await db.prepare("SELECT attendance_review FROM ccyc_participants WHERE id='legacy'").first()).attendance_review,'approved');
 let admin='',vol='',portal='';
 async function req(action,data={},cookie='',expected=200){const response=await mf.dispatchFetch('http://localhost/api',{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({action,...data})});const type=response.headers.get('content-type'),body=type?.includes('image/')?new Uint8Array(await response.arrayBuffer()):await response.json();assert.equal(response.status,expected,action+': '+(type?.includes('image/')?'image':JSON.stringify(body)));return {body,cookie:response.headers.get('set-cookie')?.split(';')[0]};}
 assert.equal((await req('publicSettings')).body.googleOpen,true);
 const reg={name:'Workflow Test Participant',email:'participant@example.org',age:18,sex:'Prefer not to say',phone:'09111111111',address:'Cebu City',organization:'Test Org',position:'Leader',consent:true};
 const r=(await req('register',reg)).body;assert.match(r.tracking,/^CCYC2026-[A-Z2-9]{4}$/);assert.equal(r.pin.length,8);
 await req('register',reg,'',409);
 await req('portalLogin',{identifier:r.tracking},'',401);
 await req('portalLogin',{identifier:reg.phone,pin:'WRONG'},'',401);
 let signed=await req('portalLogin',{identifier:reg.email,pin:r.pin});portal=signed.cookie;assert.equal(signed.body.name,'WORKFLOW TEST PARTICIPANT');assert.equal(signed.body.profileReviewed,false);assert.equal(signed.body.pass,null);
 await req('claimCertificate',{},portal,409);
 await req('confirmProfile',{confirmed:true},portal);
 assert.equal((await req('portalMe',{},portal)).body.profileReviewed,true);
 let legacyLogin=await req('portalLogin',{identifier:legacy});assert.equal(legacyLogin.body.name,'LEGACY PERSON');
 await req('list',{},'',401);
 admin=(await req('login',{email:'test-admin@example.org',password:'Test-only-Strong-Password'})).cookie;
 let list=(await req('list',{},admin)).body;assert.equal(list.rows.length,2);let id=list.rows.find(x=>x.email===reg.email).id;
 await req('bulkDecision',{ids:[id],status:'approved'},admin);
 const pass=(await req('portalMe',{},portal)).body.pass;assert.ok(pass);
 await req('scan',{code:pass},admin,409);
 await req('saveSettings',{google_open:false,registration_open:false,scan_open:true,release_enabled:false,release_override:true,release_at:'2026-12-31T07:00:00.000Z'},admin);
 assert.deepEqual((await req('publicSettings')).body,{open:false,googleOpen:false});
 let vp=(await req('volunteer',{name:'Volunteer Test',email:'volunteer@example.org',password:'Volunteer8'},admin)).body.password;assert.equal(vp,'Volunteer8');
 vol=(await req('login',{email:'volunteer@example.org',password:vp})).cookie;
 await req('list',{},vol,403);await req('selectTemplate',{template:'v2',ready:true},vol,403);
 let scan=(await req('scan',{code:pass},vol)).body;assert.equal(scan.participant.attendance_review,'approved');
 let dup=(await req('scan',{code:pass},vol)).body;assert.equal(dup.duplicate,true);assert.equal(dup.participant.attended_at,scan.participant.attended_at);
 await req('claimCertificate',{},portal,409); // unsigned draft despite release override
 await req('selectTemplate',{template:'v2',ready:true},admin);
 let cert=(await req('claimCertificate',{},portal)).body;assert.equal(cert.name,reg.name.toUpperCase());assert.equal(cert.name_y,.424);
 assert.equal((await req('claimCertificate',{},portal)).body.reference,cert.reference);
 assert.equal(String.fromCharCode(...(await req('certificateTemplate',{},portal)).body.slice(0,4)),'RIFF');
 assert.equal((await req('verifyCertificate',{reference:cert.reference})).body.valid,true);
 let passData=(await req('pass',{id},admin)).body;assert.equal(passData.tracking,r.tracking);assert.equal(passData.pin,r.pin);
 let contactLogin=await req('portalLogin',{identifier:'+639111111111',pin:r.pin});assert.equal(contactLogin.body.profileReviewed,true);
 let imp=(await req('import',{rows:[{name:'Other Participant',email:'other@example.org',organization:'TEST ORG'},{name:reg.name,email:reg.email},{name:reg.name,email:'alternate@example.org',phone:reg.phone}]},admin)).body;assert.equal(imp.added,1);assert.equal(imp.skipped,2);
 let others=(await req('list',{},admin)).body.rows.find(x=>x.email==='other@example.org');await req('decision',{id:others.id,status:'approved'},admin);await req('manualCheck',{id:others.id,reason:'Confirmed attendance'},admin);
 assert.equal((await req('counts',{},admin)).body.present,3);
 await req('mergeOrganization',{sources:['TEST ORG','Test Org'],target:'TEST ORGANIZATION'},admin);
 assert.ok((await req('list',{},admin)).body.rows.every(x=>x.organization==='TEST ORGANIZATION'));
 await req('rotateAccess',{id},admin);await req('portalMe',{},portal,401);await req('scan',{code:pass},vol,404);
 let fresh=(await req('pass',{id},admin)).body;assert.notEqual(fresh.pin,r.pin);
 const session=(await req('portalLogin',{identifier:fresh.tracking,pin:fresh.pin})).cookie;
 await req('deleteParticipant',{id,confirm:true,reason:'Remove test record'},vol,403);
 await req('deleteParticipant',{id,confirm:true,reason:'Remove duplicate test'},admin);
 await req('portalMe',{},session,401);await req('verifyCertificate',{reference:cert.reference},'',404);await req('pass',{id},admin,404);
 assert.equal((await req('list',{},admin)).body.rows.length,2);
 }finally{await mf.dispose();}
});
