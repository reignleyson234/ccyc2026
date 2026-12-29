import {PDFDocument} from 'pdf-lib';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,HeadingLevel,WidthType} from 'docx';
const datePH=v=>v?new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Manila'}).format(new Date(v)):'';
const csvCell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';
export async function buildReport(rows,format,title='Congress participant report'){
 if(format==='pdf')return reportPDF(rows,title);
 const heads=['Full name','Organization','Designation','Email','Registration','Attendance','Check-in (PHT)','Attendance review','Certificate issued (PHT)','Certificate reference','Source','Barangay','T-shirt size','Evaluation completed (PHT)'];
 const data=rows.map(r=>[r.name,r.organization,r.position,r.email,r.status,r.attended_at?'Present':'Not recorded',datePH(r.attended_at),r.attendance_review,datePH(r.cert_issued_at),r.cert_ref||'',r.source,r.barangay||'',r.shirt_size||'',datePH(r.evaluation_at)]);
 if(format==='csv')return new Blob(['\ufeff'+[heads,...data].map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 if(format==='xlsx'){
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Participants');ws.addRow(heads);ws.addRows(data);ws.views=[{state:'frozen',ySplit:1}];ws.autoFilter={from:'A1',to:'N1'};ws.columns.forEach((col,i)=>col.width=[32,32,23,35,18,20,24,22,27,47,19,25,19,28][i]);ws.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF087A73'}}});return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 const cols=['Full name','Organization','Registration','Attendance','Check-in (PHT)','Review'];const cell=(v,head=false)=>new TableCell({children:[new Paragraph({children:[new TextRun({text:String(v??''),bold:head,size:19})]})]});
 const d=new Document({sections:[{properties:{page:{size:{orientation:'landscape'}}},children:[new Paragraph({text:'ECO NA! Cebu City Youth Leaders Congress 2026',heading:HeadingLevel.TITLE}),new Paragraph('December 31, 2026 • Golden Peak Hotel, Cebu City'),new Paragraph('Total records: '+rows.length+' | Present: '+rows.filter(r=>r.attended_at).length+' | Attendance approved: '+rows.filter(r=>r.attendance_review==='approved').length),new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({tableHeader:true,children:cols.map(h=>cell(h,true))}),...rows.map(r=>new TableRow({children:[r.name,r.organization,r.status,r.attended_at?'Present':'Not recorded',datePH(r.attended_at),r.attendance_review].map(v=>cell(v))}))]})]}]});
 return await Packer.toBlob(d);
}

export async function readWorkbook(buffer){
 const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(buffer);const ws=workbook.worksheets[0];if(!ws)throw Error('No worksheet found.');
 const heads=ws.getRow(1).values.slice(1).map(v=>String(v??'').trim()),data=[];
 for(let i=2;i<=ws.rowCount;i++){let row=ws.getRow(i);if(!row.hasValues)continue;let obj={};heads.forEach((h,j)=>{let c=row.getCell(j+1),v=c.value;obj[h]=v==null?'':typeof v==='number'?String(v):c.text;});data.push(obj);}
 return {meta:{fields:heads},data};
}
async function reportPDF(rows,title){
 const pdf=await PDFDocument.create(),canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1132;const c=canvas.getContext('2d');
 const banner=new Image();banner.src='/assets/banner.webp';await banner.decode();
 const W=1600,H=1132,left=48,cols=[66,350,469,174,285,160],headers=['#','FULL NAME','ORGANIZATION','REGISTRATION','CHECK-IN (PHT)','CERTIFICATE'];
 const total=rows.length,approved=rows.filter(r=>r.status==='approved').length,present=rows.filter(r=>r.attended_at).length;
 const wrap=(v,w)=>{let out=[],line='';for(const word of String(v??'—').split(/\s+/)){let a=line?line+' '+word:word;if(c.measureText(a).width>w&&line){out.push(line);line=word;}else line=a;}if(line)out.push(line);return out.length?out:['—'];};
 let i=0,pageNo=0;
 do{
  pageNo++;c.fillStyle='#fff';c.fillRect(0,0,W,H);c.drawImage(banner,400,22,800,200);c.fillStyle='#16453f';c.font='bold 34px Arial';c.fillText(title,48,250,1504);c.font='22px Arial';c.fillText('December 31, 2026 • Golden Peak Hotel, Cebu City',48,286);c.fillStyle='#e4f5ef';c.fillRect(48,310,1504,64);c.fillStyle='#146852';c.font='bold 24px Arial';c.fillText('TOTAL '+total+'     •     APPROVED '+approved+'     •     PRESENT '+present,68,350);
  let y=397;c.fillStyle='#13736a';c.fillRect(left,y,1504,54);c.font='bold 17px Arial';c.fillStyle='#fff';let x=left;for(let j=0;j<cols.length;j++){c.fillText(headers[j],x+10,y+33,cols[j]-20);x+=cols[j];}y+=54;
  while(i<rows.length){const r=rows[i],values=[String(i+1),r.name,r.organization||'—',r.status.toUpperCase(),r.attended_at?datePH(r.attended_at):'Not recorded',r.cert_ref?'Issued':'Pending'];c.font='20px Arial';let lines=values.map((v,j)=>wrap(v,cols[j]-22));let h=Math.max(49,...lines.map(v=>v.length*25+16));if(y+h>1060&&y>451)break;h=Math.min(h,1060-y);c.fillStyle=i%2?'#f1f8f6':'#fff';c.fillRect(left,y,1504,h);c.fillStyle='#1e3337';x=left;lines.forEach((a,j)=>{a.forEach((line,k)=>{if(k*25+25<=h)c.fillText(line,x+10,y+25+k*25,cols[j]-20);});x+=cols[j];});y+=h;i++;}
  if(!rows.length){c.fillStyle='#506c6e';c.font='24px Arial';c.fillText('No matching records.',60,510);}
  c.fillStyle='#50716f';c.font='18px Arial';c.fillText('ECO NA! • Official congress operations report | Generated '+datePH(new Date()),48,1101);c.textAlign='right';c.fillText('Page '+pageNo,1552,1101);c.textAlign='left';
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));const img=await pdf.embedPng(await blob.arrayBuffer());const p=pdf.addPage([841.89,595.28]);p.drawImage(img,{x:0,y:0,width:841.89,height:595.28});
 }while(i<rows.length);
 pdf.setTitle(title);return new Blob([await pdf.save()],{type:'application/pdf'});
}
export async function buildTableReport(heads,data,format,title,widths){
 if(format==='csv')return new Blob(['\ufeff'+[heads,...data].map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 if(format==='xlsx'){const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Congress report');ws.addRow(heads);ws.addRows(data);ws.views=[{state:'frozen',ySplit:1}];ws.columns.forEach((col,i)=>{col.width=Math.max(14,Math.min(65,(widths?.[i]||1/heads.length)*180));col.alignment={wrapText:true,vertical:'top'};});ws.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF087A73'}}});return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
 const pdf=await PDFDocument.create(),canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1132;const c=canvas.getContext('2d'),W=1600,H=1132,left=48,tableW=1504,cols=heads.map((_,i)=>tableW*(widths?.[i]||1/heads.length));
 const banner=new Image();banner.src='/assets/banner.webp';await banner.decode();
 const wrap=(v,w)=>{const out=[];for(const para of String(v??'').split(/\r?\n/)){let line='';for(const ch of para){if(c.measureText(line+ch).width>w&&line){out.push(line);line=ch;}else line+=ch;}out.push(line||' ');}return out.length?out:[' '];};
 c.font='20px Arial';const rows=data.map(r=>r.map((v,j)=>wrap(v,cols[j]-22)));let index=0,offset=0,pageNo=0;
 do{pageNo++;c.fillStyle='#fff';c.fillRect(0,0,W,H);c.drawImage(banner,400,20,800,200);c.fillStyle='#16453f';c.font='bold 34px Arial';c.fillText(title,48,260,1504);c.font='22px Arial';c.fillText('December 31, 2026 • Golden Peak Hotel, Cebu City',48,294);c.font='bold 20px Arial';let y=322,x=left;const hl=heads.map((h,j)=>wrap(h,cols[j]-22)),hh=Math.max(...hl.map(x=>x.length))*25+20;c.fillStyle='#13736a';c.fillRect(left,y,tableW,hh);c.fillStyle='white';hl.forEach((l,j)=>{l.forEach((t,k)=>c.fillText(t,x+10,y+26+k*25));x+=cols[j];});y+=hh;
 c.font='20px Arial';while(index<rows.length){const row=rows[index],max=Math.max(...row.map(r=>r.length)),capacity=Math.floor((1055-y-16)/25);if(capacity<1)break;const taken=Math.min(max-offset,capacity),height=taken*25+16;c.fillStyle=index%2?'#f1f8f6':'white';c.fillRect(left,y,tableW,height);c.fillStyle='#1e3337';x=left;row.forEach((l,j)=>{l.slice(offset,offset+taken).forEach((t,k)=>c.fillText(t,x+10,y+24+k*25));x+=cols[j];});y+=height;offset+=taken;if(offset>=max){index++;offset=0;}else break;}
 if(!data.length)c.fillText('No responses / records.',left+10,y+40);c.fillStyle='#50716f';c.font='18px Arial';c.fillText('ECO NA! • Generated '+datePH(new Date()),left,1100);c.textAlign='right';c.fillText('Page '+pageNo,1552,1100);c.textAlign='left';const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));const img=await pdf.embedPng(await blob.arrayBuffer());pdf.addPage([841.89,595.28]).drawImage(img,{x:0,y:0,width:841.89,height:595.28});
 }while(index<rows.length);
 pdf.setTitle(title);return new Blob([await pdf.save()],{type:'application/pdf'});
}
