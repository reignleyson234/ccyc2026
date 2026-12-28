import QRCode from 'qrcode';
import {PDFDocument} from 'pdf-lib';
const qr=code=>QRCode.toDataURL(code,{width:420,margin:3,errorCorrectionLevel:'M'});
export function download(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
let loadFont;
async function font(){loadFont??=new FontFace('CCYCName','url(/assets/name-font.ttf)',{weight:'bold'}).load().then(f=>{document.fonts.add(f);return f});return loadFont;}
async function loadImage(src){const im=new Image();im.src=src;await im.decode();return im;}
export async function certificatePDF(record,background){
 await font();const url=URL.createObjectURL(background);
 try{
  const image=await loadImage(url),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.drawImage(image,0,0,w,h);
  const name=record.name.normalize('NFC');let size=w*0.038;ctx.font='bold '+size+'px CCYCName';
  while(ctx.measureText(name).width>w*.82&&size>w*.009){size-=1;ctx.font='bold '+size+'px CCYCName';}
  ctx.fillStyle='#1e292b';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillText(name,w/2,h*.442,w*.82);
  // Separate verification reference; never expose private portal access code on the certificate.
  const verificationURL=location.origin+'/verify.html#'+record.reference;
  const q=await loadImage(await QRCode.toDataURL(verificationURL,{width:180,margin:3,errorCorrectionLevel:'M'}));
  const qSize=w*.085,qX=w*.885,qY=h*.835;
  ctx.fillStyle='#fff';ctx.fillRect(qX,qY,qSize,qSize);ctx.drawImage(q,qX,qY,qSize,qSize);
  ctx.fillStyle='#153b45';ctx.font='bold '+Math.round(w*.008)+'px Arial';ctx.textAlign='right';ctx.fillText('Verify original certificate',w*.97,h*.96);
  ctx.font=Math.round(w*.0066)+'px Arial';ctx.fillText(record.reference,w*.97,h*.976);
  const png=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Certificate could not be rendered.')),'image/png'));
  const doc=await PDFDocument.create();const img=await doc.embedPng(await png.arrayBuffer());const width=841.89,height=width*h/w;
  const page=doc.addPage([width,height]);page.drawImage(img,{x:0,y:0,width,height});doc.setTitle('ECO NA! 2026 Certificate of Participation');doc.setSubject(record.reference);
  return new Blob([await doc.save()],{type:'application/pdf'});
 }finally{URL.revokeObjectURL(url)}
}
window.CCYCTools={qr,certificatePDF,download};
