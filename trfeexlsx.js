// 시험분석료 정리 → 총무팀 엑셀 시트 (YYYY.MM) — 새 파일 또는 기존 연도 파일에 시트 추가
const ExcelJS=require('exceljs'),F=require('./app/trfeecore.js');
const HD=['품명','접수번호','테스트항목','결과','불합격항목','비고'],FONT='맑은 고딕',TH={style:'thin'};
const AL=['left','center','left','center','center','left'];
// d: {sheet, title, rows:[{name,no,items,result,fail,memo}]}
function fill(ws,d){ws.columns=F.XW.map(w=>({width:w}));
 ws.pageSetup={paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:0.24,right:0.24,top:0.75,bottom:0.75,header:0.3,footer:0.3}};
 ws.views=[{state:'frozen',ySplit:2,zoomScale:40,zoomScaleNormal:40}];
 const r1=ws.getRow(1);r1.height=38;const t=ws.getCell('F1');t.value=String(d.title||'');t.font={name:FONT,size:22,bold:true};t.alignment={horizontal:'right',vertical:'middle'};
 const r2=ws.getRow(2);r2.height=38;HD.forEach((h,i)=>{const c=r2.getCell(i+1);c.value=h;c.font={name:FONT,size:22,bold:true};c.alignment={horizontal:'center',vertical:'middle'};
  c.border={top:TH,left:TH,bottom:{style:'medium'},right:TH};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF2F4F7'}}});
 (d.rows||[]).forEach((x,ri)=>{const v=[x.name,F.fmtNo(x.no),x.items,x.result,String(x.fail||'').trim()||'-',String(x.memo||'').trim()||'-'].map(s=>String(s??'').replace(/\r\n?/g,'\n').trim()),r=ws.getRow(3+ri);
  v.forEach((s,i)=>{const c=r.getCell(i+1);c.value=s;c.font={name:FONT,size:20,bold:true,...(i===3&&/불합격/.test(s)?{color:{argb:'FFC00000'}}:{})};c.alignment={horizontal:AL[i],vertical:'middle',wrapText:true};c.border={top:TH,left:TH,bottom:TH,right:TH}});
  r.height=F.rowHeight(v)});
 return ws}
const safe=s=>String(s||'').replace(/[\\/?*\[\]:]/g,'.').slice(0,31)||F.sheetName();
async function newBook(d){const wb=new ExcelJS.Workbook();wb.creator='LEEJO 영업관리';fill(wb.addWorksheet(safe(d.sheet)),d);return wb}
async function sheets(file){const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(file);return wb.worksheets.map(w=>w.name)}
// 기존 파일에 시트 추가 (같은 이름이 있으면 replace=true일 때만 바꿈 — 원래 자리 그대로)
async function append(file,d,replace){const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(file);const nm=safe(d.sheet),old=wb.getWorksheet(nm);
 if(old&&!replace)return {exists:true};let ord=null;if(old){ord=old.orderNo;wb.removeWorksheet(old.id)}
 const ws=wb.addWorksheet(nm);if(ord!=null){ws.orderNo=ord}fill(ws,d);
 // 시트 순서: 바꾼 시트는 원래 자리, 새 시트는 이름(YYYY.MM) 순서 자리
 if(ord==null){const L=wb.worksheets.filter(w=>w!==ws);const i=L.findIndex(w=>/^\d{4}\.\d{2}$/.test(w.name)&&w.name>nm);if(i>=0){L.splice(i,0,ws);L.forEach((w,k)=>w.orderNo=k)}}
 await wb.xlsx.writeFile(file);return {ok:true,replaced:!!old}}
module.exports={fill,newBook,sheets,append,HD};
