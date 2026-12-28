import ExcelJS from 'exceljs/dist/exceljs.min.js';
import {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,HeadingLevel,WidthType} from 'docx';
const datePH=v=>v?new Intl.DateTimeFormat('en-PH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Manila'}).format(new Date(v)):'';
const csvCell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';
export async function buildReport(rows,format){
 const heads=['Full name','Organization','Designation','Email','Registration','Attendance','Check-in (PHT)','Attendance review','Certificate issued (PHT)','Certificate reference','Source'];
 const data=rows.map(r=>[r.name,r.organization,r.position,r.email,r.status,r.attended_at?'Present':'Not recorded',datePH(r.attended_at),r.attendance_review,datePH(r.cert_issued_at),r.cert_ref||'',r.source]);
 if(format==='csv')return new Blob(['\ufeff'+[heads,...data].map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 if(format==='xlsx'){
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Participants');ws.addRow(heads);ws.addRows(data);ws.views=[{state:'frozen',ySplit:1}];ws.autoFilter={from:'A1',to:'K1'};ws.columns.forEach((col,i)=>col.width=[32,32,23,35,18,20,24,22,27,47,19][i]);ws.getRow(1).eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF087A73'}}});return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 const cols=['Full name','Organization','Registration','Attendance','Check-in (PHT)','Review'];const cell=(v,head=false)=>new TableCell({children:[new Paragraph({children:[new TextRun({text:String(v??''),bold:head,size:19})]})]});
 const d=new Document({sections:[{properties:{page:{size:{orientation:'landscape'}}},children:[new Paragraph({text:'ECO NA! Cebu City Youth Leaders Congress 2026',heading:HeadingLevel.TITLE}),new Paragraph('December 31, 2026 • Golden Peak Hotel, Cebu City'),new Paragraph('Total records: '+rows.length+' | Present: '+rows.filter(r=>r.attended_at).length+' | Attendance approved: '+rows.filter(r=>r.attendance_review==='approved').length),new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({tableHeader:true,children:cols.map(h=>cell(h,true))}),...rows.map(r=>new TableRow({children:[r.name,r.organization,r.status,r.attended_at?'Present':'Not recorded',datePH(r.attended_at),r.attendance_review].map(v=>cell(v))}))]})]}]});
 return await Packer.toBlob(d);
}
