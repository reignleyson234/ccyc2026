import {mkdir,copyFile} from 'node:fs/promises';
import {build} from 'esbuild';
await mkdir('public/vendor',{recursive:true});
await copyFile('node_modules/html5-qrcode/html5-qrcode.min.js','public/vendor/html5-qrcode.min.js');
await copyFile('node_modules/papaparse/papaparse.min.js','public/vendor/papaparse.min.js');
await build({entryPoints:['src/browser-tools.mjs'],bundle:true,minify:true,platform:'browser',outfile:'public/vendor/ccyc-tools.js',format:'iife'});
await build({entryPoints:['src/export-tools.mjs'],bundle:true,minify:true,platform:'browser',outfile:'public/vendor/export-tools.js',format:'esm'});
console.log('Cloudflare public assets prepared. Heavy PDF and report work runs in the browser.');
