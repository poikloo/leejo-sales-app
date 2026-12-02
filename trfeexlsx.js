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
// ---- 기존 총무팀 엑셀 읽기: 'YYYY.MM' 시트마다 {sheet,title,from,to,lab,rows} (머리글 품명·접수번호 줄을 찾아 칸 이름으로 연결) ----
const cv=v=>{if(v==null)return '';if(v instanceof Date)return v.toISOString().slice(0,10);if(typeof v==='object'){if('result' in v)return cv(v.result);if(v.richText)return v.richText.map(x=>x.text).join('');if('text' in v)return String(v.text);return ''}return String(v)};
const COLN=[['name',/^품\s*명/],['no',/접수\s*번호/],['items',/(테스트|시험)\s*항목/],['result',/^결\s*과/],['fail',/불\s*합격/],['memo',/^비\s*고/]];
async function readBook(file){const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(file);const out=[];
 for(const ws of wb.worksheets){const nm=String(ws.name||'').match(/^(\d{4})\s*[.\-/년]\s*(\d{1,2})/);if(!nm)continue;const sheet=`${nm[1]}.${nm[2].padStart(2,'0')}`;
  const G=[];ws.eachRow({includeEmpty:true},(row,n)=>{if(n>2000)return;const a=[];for(let i=1;i<=Math.max(6,ws.columnCount);i++)a.push(cv(row.getCell(i).value).trim());G.push(a)});
  const hi=G.slice(0,10).findIndex(r=>r.some(c=>/^품\s*명/.test(c))&&r.some(c=>/접수\s*번호/.test(c)));if(hi<0)continue;
  const M={};COLN.forEach(([k,re])=>{const i=G[hi].findIndex(c=>re.test(c));if(i>=0)M[k]=i});
  let title='',from='',to='',lab='';for(const r of G.slice(0,hi)){for(const c of r){const m=c.match(/\(\s*(\d{4})[-./](\d{1,2})[-./](\d{1,2})\s*~\s*(\d{4})[-./](\d{1,2})[-./](\d{1,2})\s*\)/);if(m&&!title){const p2=x=>x.padStart(2,'0');title=c;from=`${m[1]}-${p2(m[2])}-${p2(m[3])}`;to=`${m[4]}-${p2(m[5])}-${p2(m[6])}`;const l=c.match(/^(.*?)\s*시험분석료/);lab=l?l[1].trim():''}}}
  const g=(r,k)=>{const v=M[k]==null?'':String(r[M[k]]||'').replace(/\r\n?/g,'\n').trim();return v==='-'?'':v};
  const rows=G.slice(hi+1).map(r=>({name:g(r,'name'),no:g(r,'no'),items:g(r,'items'),result:g(r,'result'),fail:g(r,'fail'),memo:g(r,'memo')})).filter(r=>r.name||r.no||r.items);
  out.push({sheet,title,from,to,lab,rows})}
 return out}
module.exports={fill,newBook,sheets,append,readBook,HD};
