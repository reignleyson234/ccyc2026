import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
test('D1 registration, approval, volunteer QR, gated certificate, verification and revocation', async()=>{
 const compiled=await build({entryPoints:['src/worker.mjs'],bundle:true,platform:'browser',format:'esm',loader:{'.webp':'binary'},write:false});
 const mf=new Miniflare({modules:true,script:compiled.outputFiles[0].text,compatibilityDate:'2025-12-01',d1Databases:{DB:'ccyc-test'},bindings:{ADMIN_EMAIL:'test-admin@example.org',ADMIN_PASSWORD:'Test-only-Strong-Password'}});
 try{
 const db=await mf.getD1Database('DB'),sql=await readFile('schema.sql','utf8');
 await db.batch(sql.split(';').map(x=>x.trim()).filter(x=>x&&!x.startsWith('PRAGMA')).map(x=>db.prepare(x)));
 let admin='',vol='';
 async function req(action,data={},cookie='',expected=200){const response=await mf.dispatchFetch('http://localhost/api',{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({action,...data})});let type=response.headers.get('content-type'),body=type?.includes('image/webp')?new Uint8Array(await response.arrayBuffer()):await response.json();assert.equal(response.status,expected,action+': '+JSON.stringify(body).slice(0,200));return {body,cookie:response.headers.get('set-cookie')?.split(';')[0]};}
 await req('publicSettings');
 const r=(await req('register',{name:'Workflow Test Participant',email:'participant@example.org',age:18,sex:'Prefer not to say',phone:'09000000000',address:'Cebu City',organization:'Test',position:'Leader',consent:true})).body, code=r.tracking;
 assert.equal(code.length,32);
 assert.equal((await req('track',{code})).body.pass,null);
 await req('claimCertificate',{code},'',409);
 await req('certificateTemplate',{code},'',409);
 await req('list',{},'',401);
 await req('login',{email:'test-admin@example.org',password:'wrong'},'',401);
 admin=(await req('login',{email:'test-admin@example.org',password:'Test-only-Strong-Password'})).cookie;
 const list=(await req('list',{},admin)).body;assert.equal(list.rows.length,1);const id=list.rows[0].id;
 await req('decision',{id,status:'approved'},admin);
 const pass=(await req('track',{code})).body.pass;assert.ok(pass);
 await req('scan',{code:pass},admin,409);
 await req('saveSettings',{registration_open:true,scan_open:true,release_enabled:true,release_at:'2026-12-31T07:00:00.000Z'},admin);
 let vp=(await req('volunteer',{name:'Test Volunteer',email:'volunteer@example.org'},admin)).body.password;
 vol=(await req('login',{email:'volunteer@example.org',password:vp})).cookie;
 await req('list',{},vol,403);
 const scan=(await req('scan',{code:pass},vol)).body;assert.equal(scan.duplicate,false);
 const duplicate=(await req('scan',{code:pass},vol)).body;assert.equal(duplicate.duplicate,true);assert.equal(duplicate.participant.attended_at,scan.participant.attended_at);
 await req('review',{id,status:'approved'},vol,403);
 await req('claimCertificate',{code},'',409);
 await req('review',{id,status:'approved'},admin);
 // Deliberately simulate a post-release timestamp only in the isolated temporary test database.
 await db.prepare("UPDATE ccyc_settings SET release_at='2099-01-01T00:00:00.000Z' WHERE id=1").run();
 await req('claimCertificate',{code},'',409);
 await db.prepare("UPDATE ccyc_settings SET release_at='2000-01-01T00:00:00.000Z' WHERE id=1").run();
 let cert=(await req('claimCertificate',{code})).body;assert.equal(cert.name,'Workflow Test Participant');
 assert.equal((await req('claimCertificate',{code})).body.reference,cert.reference);
 let template=(await req('certificateTemplate',{code})).body;assert.equal(String.fromCharCode(...template.slice(0,4)),'RIFF');
 assert.equal((await req('verifyCertificate',{reference:cert.reference})).body.name,cert.name);
 assert.equal((await req('counts',{},admin)).body.issued,1);
 await req('revokeCert',{id,reason:'Test correction'},admin);
 await req('verifyCertificate',{reference:cert.reference},'',404);
 await req('claimCertificate',{code},'',409);
 let imp=(await req('import',{rows:[{name:'New Participant',email:'new@example.org'},{name:'Duplicate',email:'participant@example.org'}]},admin)).body;assert.equal(imp.added,1);assert.equal(imp.skipped,1);
 }finally{await mf.dispose();}
});
