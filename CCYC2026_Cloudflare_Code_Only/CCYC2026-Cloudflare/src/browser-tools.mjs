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
  ctx.fillStyle='#1e292b';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillText(name,w/2,h*(Number(record.name_y)||.424),w*.82);
  // Separate verification reference; never expose private portal access code on the certificate.
  const verificationURL=location.origin+'/verify.html#'+record.reference;
  const q=await loadImage(await QRCode.toDataURL(verificationURL,{width:180,margin:3,errorCorrectionLevel:'M'}));
  const qSize=w*.085,qX=w*.885,qY=h*(record.name_y===.442?.835:.84);
  ctx.fillStyle='#fff';ctx.fillRect(qX,qY,qSize,qSize);ctx.drawImage(q,qX,qY,qSize,qSize);
  ctx.fillStyle='#153b45';ctx.font='bold '+Math.round(w*.008)+'px Arial';ctx.textAlign='right';ctx.fillText('Verify original certificate',w*.97,h*.96);
  ctx.font=Math.round(w*.0066)+'px Arial';ctx.fillText(record.reference,w*.97,h*.976);
  const png=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Certificate could not be rendered.')),'image/png'));
  const doc=await PDFDocument.create();const img=await doc.embedPng(await png.arrayBuffer());const width=841.89,height=width*h/w;
  const page=doc.addPage([width,height]);page.drawImage(img,{x:0,y:0,width,height});doc.setTitle('ECO NA! 2026 Certificate of Participation');doc.setSubject(record.reference);
  return new Blob([await doc.save()],{type:'application/pdf'});
 }finally{URL.revokeObjectURL(url)}
}
export async function brandedQR(code,name=''){
 const c=document.createElement('canvas');c.width=780;c.height=960;const ctx=c.getContext('2d');let g=ctx.createLinearGradient(0,0,780,960);g.addColorStop(0,'#f9edb5');g.addColorStop(.5,'#f5fffb');g.addColorStop(1,'#c6f0ee');ctx.fillStyle=g;ctx.fillRect(0,0,780,960);
 const banner=await loadImage('/assets/banner.webp');ctx.drawImage(banner,0,0,780,195);
 ctx.fillStyle='#12423f';ctx.textAlign='center';ctx.font='bold 29px Arial';ctx.fillText('ATTENDANCE PASS',390,248);ctx.font='bold 26px Arial';ctx.fillText(name.toUpperCase(),390,291,700);
 ctx.fillStyle='#fff';ctx.fillRect(102,326,576,576);const q=await loadImage(await QRCode.toDataURL(code,{width:540,margin:4,errorCorrectionLevel:'H'}));ctx.drawImage(q,120,344,540,540);
 ctx.fillStyle='#16514c';ctx.font='bold 18px Arial';ctx.fillText('Present this pass to an authorized event volunteer',390,927,710);
 return c.toDataURL('image/png');
}
export async function compressTemplate(file){
 if(!file||file.size>15e6)throw Error('Choose an image under 15 MB.');
 const url=URL.createObjectURL(file);try{let im=await loadImage(url),ratio=Math.min(1,2100/im.naturalWidth,1600/im.naturalHeight);const c=document.createElement('canvas');c.width=im.naturalWidth*ratio;c.height=im.naturalHeight*ratio;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);let quality=.92,data=c.toDataURL('image/jpeg',quality).split(',')[1];while(data.length>800000&&quality>.4){quality-=.09;data=c.toDataURL('image/jpeg',quality).split(',')[1];}if(data.length>800000)throw Error('Image too detailed. Export a smaller JPEG.');return data;}finally{URL.revokeObjectURL(url);}
}
window.CCYCTools={qr,brandedQR,certificatePDF,download,compressTemplate};
