// ===== 입찰 / 계약: 군 입찰 계약 업체 현황 (엑셀 '로우데이터' 시트) + 품명별 · 계약업체별 현황 =====
let bidRows=[],bcTab='raw',bcEd=null;
const BC_F=[['date','공고일'],['item','품 명'],['title','공고명'],['company','계약업체'],['amount','금액 (원)'],['agency','수요기관'],['year','연도'],['memo','비고 / 컨소시엄']];
const BC_TABS=[['raw','로우데이터'],['item','품명별 현황'],['company','계약업체별 현황'],['agency','수요기관별 현황'],['year','연도별 현황']];
const BC_LBL={item:'품 명',company:'계약업체',agency:'수요기관',year:'연 도'};
// 머리글 정렬(탭마다 기억, 이 화면을 쓰는 동안) · 펼친 묶음
const bcSort={},bcExp=new Set();
function bcSortSet(t,k){const s=bcSort[t];bcSort[t]={k,d:s&&s.k===k?-s.d:1};renderBidct()}
function bcExpT(k){k=decodeURIComponent(k);if(bcExp.has(k))bcExp.delete(k);else bcExp.add(k);renderBidct()}
// 정렬 값: 숫자·날짜는 크기순, 글자는 가나다순. 빈 값은 항상 아래
const bcNumV=v=>{if(typeof v==='number')return v;const x=String(v??'').replace(/[,\s₩원]/g,'');return /^-?\d+(\.\d+)?$/.test(x)?+x:null};
function bcCmpV(a,b,num){const ea=a==null||a==='',eb=b==null||b==='';if(ea||eb)return ea&&eb?0:ea?1:-1;
 if(num){const x=bcNumV(a),y=bcNumV(b);if(x!=null&&y!=null)return x-y;if(x!=null)return -1;if(y!=null)return 1}
 return String(a).localeCompare(String(b),'ko',{numeric:true})}
function bcDoSort(L,s,get,num){if(!s)return L;return L.map((x,i)=>({x,i})).sort((p,q)=>{const a=get(p.x,s.k),b=get(q.x,s.k),ea=a==null||a==='',eb=b==null||b==='';if(ea||eb)return ea&&eb?p.i-q.i:ea?1:-1;return bcCmpV(a,b,num(s.k))*s.d||p.i-q.i}).map(o=>o.x)}
const bcTh=(t,k,l,right)=>{const s=bcSort[t];return `<th${right?' style="text-align:right;cursor:pointer"':' style="cursor:pointer"'} onclick="bcSortSet('${t}','${k}')">${l}${s&&s.k===k?` <small>${s.d>0?'▲':'▼'}</small>`:''}</th>`};
const bcAttr=v=>esc(v).replace(/'/g,'&#39;');
const bcS=v=>String(v??'').replace(/\s+/g,' ').trim();
function bcDate(v){v=bcS(v);if(!v)return '';let m=v.match(/^(\d{4})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})\.?$/);if(!m&&/^\d{8}$/.test(v))m=[v,v.slice(0,4),v.slice(4,6),v.slice(6)];
 return m?`${m[1]}-${String(+m[2]).padStart(2,'0')}-${String(+m[3]).padStart(2,'0')}`:v}
function bcAmt(v){if(v==null||v==='')return '';if(typeof v==='number')return v;const s=String(v).replace(/[,\s₩원]/g,'');return /^-?\d+(\.\d+)?$/.test(s)?+s:bcS(v)}
function normBid(x){const o={id:String(x&&x.id||uid())};BC_F.forEach(([k])=>o[k]=bcS(x&&x[k]));o.date=bcDate(o.date);o.amount=bcAmt(x&&x.amount);o.year=bcS(x&&x.year).replace(/\.0$/,'').replace(/년$/,'');
 if(!o.year&&/^\d{4}-/.test(o.date))o.year=o.date.slice(0,4);return o}
const bcKey=r=>BC_F.map(([k])=>bcS(r[k])).join('\u0001');
function bcLoad(r){const a=r&&!Array.isArray(r)?r.bidContracts:null;bidRows=Array.isArray(a)?a.filter(x=>x&&typeof x==='object').map(normBid):[]}
const bcPayload=()=>({bidContracts:bidRows});
function bcImport(raw){if(raw&&!Array.isArray(raw)&&Array.isArray(raw.bidContracts))bidRows=raw.bidContracts.filter(x=>x&&typeof x==='object').map(normBid)}
const bcNum=v=>typeof v==='number'?v.toLocaleString('ko-KR'):esc(v);
const bcDot=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.replace(/-/g,'.'):d;
const bcYears=()=>{const s=new Set(bidRows.map(r=>r.year).filter(y=>/^\d{4}$/.test(y)));return [...s].sort()}
// 요약: 이름별 건수 · 연도별 금액 · 합계 · 비중 (검색·연도 필터를 거친 행으로)
function bcSum(k,rows,ys){ys=ys||bcYears();const m=new Map();let all=0;
 (rows||bidRows).forEach(r=>{const n=bcS(r[k]),o=m.get(n)||{n,cnt:0,y:{},tot:0,rows:[]};o.cnt++;o.rows.push(r);const a=typeof r.amount==='number'?r.amount:0;if(r.year)o.y[r.year]=(o.y[r.year]||0)+a;o.tot+=a;all+=a;m.set(n,o)});
 return {ys,all,L:[...m.values()].sort((a,b)=>b.tot-a.tot||a.n.localeCompare(b.n,'ko'))}}
const bcPct=v=>(v*100).toFixed(1)+'%';
function bcSetTab(t){bcTab=t;render();const c=$('content');if(c)c.scrollTop=0}
function renderBidct(){const q=($('bcq').value||'').trim().toLowerCase(),yf=$('bcy').value;
 $('bc_tabs').innerHTML=BC_TABS.map(([k,l])=>`<button class="tab${bcTab===k?' on':''}" onclick="bcSetTab('${k}')">${l}</button>`).join('');
 const ys=[...new Set(bidRows.map(r=>r.year).filter(Boolean))].sort(),sel=$('bcy');if(sel.dataset.v!==ys.join()){sel.innerHTML='<option value="">전체 연도</option>'+ys.map(y=>`<option>${esc(y)}</option>`).join('');sel.dataset.v=ys.join();sel.value=ys.includes(yf)?yf:''}
 const yr=sel.value,hit=r=>(!yr||r.year===yr)&&(!q||BC_F.some(([k])=>bcS(k==='date'?bcDot(r.date):r[k]).toLowerCase().includes(q))||(typeof r.amount==='number'&&String(r.amount).includes(q.replace(/,/g,''))));
 const box=$('bc_body'),F=bidRows.filter(hit),Y=yr?[yr]:bcYears(),t=bcTab;
 if(t==='raw'){if(!bcSort.raw)bcSort.raw={k:'date',d:1};const s=bcSort.raw;
  const L=bcDoSort(F.map((r,i)=>({r,i})).sort((a,b)=>(a.r.date||'9').localeCompare(b.r.date||'9')||a.i-b.i).map(x=>x.r),s,(r,k)=>k==='amount'?(r.amount===''||r.amount==null?null:r.amount):k==='year'?(r.year||null):r[k],k=>k==='amount'||k==='year');
  const tot=L.reduce((s,r)=>s+(typeof r.amount==='number'?r.amount:0),0);$('bccnt').textContent=`${L.length}건 · ${tot.toLocaleString('ko-KR')}원`;
  box.innerHTML=`<table data-rz="bidct"><colgroup><col style="width:96px"><col style="width:120px"><col style="width:260px"><col style="width:140px"><col style="width:130px"><col style="width:140px"><col style="width:64px"><col style="width:220px"></colgroup><thead><tr>${BC_F.map(([k,l])=>bcTh('raw',k,l,k==='amount')).join('')}</tr></thead><tbody>${L.length?L.map(r=>`<tr class="r" onclick="bcOpen('${r.id}')"><td>${esc(bcDot(r.date))}</td><td>${esc(r.item)}</td><td>${esc(r.title)}</td><td>${esc(r.company)}</td><td style="text-align:right">${bcNum(r.amount)}</td><td>${esc(r.agency)}</td><td style="text-align:center">${esc(r.year)}</td><td>${esc(r.memo)}</td></tr>`).join(''):`<tr><td colspan="8" style="text-align:center">${bidRows.length?'검색 결과가 없습니다.':'[엑셀 가져오기]로 불러오거나 [+ 추가]로 입력하세요.'}</td></tr>`}</tbody></table>`;
 }else{const k=t,S=bcSum(k,F,Y),col=k==='item';if(k==='year')S.ys=[];const NC=S.ys.length+4;
  if(!bcSort[t])bcSort[t]={k:'tot',d:-1};const s=bcSort[t];
  const L=bcDoSort(S.L,s,(o,c)=>c==='n'?o.n:c==='cnt'?o.cnt:c==='tot'?o.tot:c==='pct'?(S.all?o.tot/S.all:0):(o.y[c.slice(1)]||0),c=>c!=='n'||k==='year');
  // 품명별: 이름 · 건수 · 연도 … · 합계 · 비중 / 그 밖: 이름 · 건수 · 합계 · 연도 … · 비중
  const H=col?[['n',BC_LBL[k]],['cnt','건 수'],...S.ys.map(y=>['y'+y,y+'년 (원)']),['tot','합 계 (원)'],['pct','비중(%)']]:[['n',BC_LBL[k]],['cnt','건 수'],['tot','합계(원)'],...S.ys.map(y=>['y'+y,y+'년(원)']),['pct','비중(%)']];
  const yc=o=>S.ys.map(y=>`<td style="text-align:right">${o.y[y]?(o.y[y]).toLocaleString('ko-KR'):''}</td>`).join('');
  const line=(o,nm)=>col?`<td>${nm}</td><td style="text-align:right">${o.cnt}</td>${yc(o)}<td style="text-align:right"><b>${o.tot.toLocaleString('ko-KR')}</b></td><td style="text-align:right">${S.all?bcPct(o.tot/S.all):''}</td>`
   :`<td>${nm}</td><td style="text-align:right">${o.cnt}</td><td style="text-align:right"><b>${o.tot.toLocaleString('ko-KR')}</b></td>${yc(o)}<td style="text-align:right">${S.all?bcPct(o.tot/S.all):''}</td>`;
  const det=o=>{const R=o.rows.slice().sort((a,b)=>(a.date||'9').localeCompare(b.date||'9'));
   return `<tr><td colspan="${NC}" style="padding:4px 8px 10px 28px"><table style="min-width:0;width:auto"><thead><tr><th>공고일</th><th>품 명</th><th>공고명</th><th>계약업체</th><th style="text-align:right">금액 (원)</th><th>수요기관</th></tr></thead><tbody>${R.map(r=>`<tr class="r" onclick="event.stopPropagation();bcOpen('${r.id}')"><td style="white-space:nowrap">${esc(bcDot(r.date))}</td><td>${esc(r.item)}</td><td>${esc(r.title)}</td><td>${esc(r.company)}</td><td style="text-align:right;white-space:nowrap">${bcNum(r.amount)}</td><td>${esc(r.agency)}</td></tr>`).join('')}</tbody></table></td></tr>`};
  const T={n:'합계',cnt:L.reduce((s,o)=>s+o.cnt,0),y:{},tot:L.reduce((s,o)=>s+o.tot,0)};S.ys.forEach(y=>T.y[y]=L.reduce((s,o)=>s+(o.y[y]||0),0));
  $('bccnt').textContent=`${L.length}개 · ${T.cnt}건`;
  box.innerHTML=`<table data-rz="bidct_${k}"><colgroup><col style="width:200px"><col style="width:64px">${H.slice(2).map(()=>'<col style="width:130px">').join('')}</colgroup><thead><tr>${H.map(([c,l])=>bcTh(t,c,l,c!=='n')).join('')}</tr></thead><tbody>${L.map(o=>{const ek=k+'\u0001'+o.n,op=bcExp.has(ek);return `<tr class="r" onclick="bcExpT('${encodeURIComponent(ek)}')">${line(o,`<span style="display:inline-block;width:14px">${op?'▾':'▸'}</span>${esc(o.n)}`)}</tr>${op?det(o):''}`}).join('')}${L.length?`<tr style="font-weight:bold;border-top:2px solid #333">${line(T,'합계')}</tr>`:''}</tbody></table>`}
 if(typeof crInit==='function')crInit()}
function bcOpen(id){const r=id?bidRows.find(x=>x.id===id):null;bcEd=r?r.id:null;$('dt').textContent=r?'입찰 / 계약 수정':'입찰 / 계약 추가';
 const v=k=>r?r[k]:'';
 $('dbody').innerHTML=`<div class="g">${BC_F.map(([k,l])=>{const val=v(k);
  if(k==='date'){const iso=/^\d{4}-\d{2}-\d{2}$/.test(val);return `<label>${l}${iso||!val?`<input type="date" id="bc_${k}" value="${esc(val)}">`:`<input id="bc_${k}" value="${esc(val)}">`}</label>`}
  if(k==='amount')return `<label>${l}<input id="bc_${k}" inputmode="numeric" value="${esc(typeof val==='number'?val.toLocaleString('ko-KR'):val)}"></label>`;
  if(k==='memo'||k==='title')return `<label class="w">${l}<input id="bc_${k}" value="${esc(val)}"></label>`;
  return `<label>${l}<input id="bc_${k}" value="${esc(val)}"></label>`}).join('')}</div>`;
 $('dfoot').innerHTML=`<button class="p" onclick="bcSave()">확인</button>${r?'<button class="d" onclick="bcDel()">삭제</button>':''}<span style="flex:1"></span><button onclick="dlg.close()">취소</button>`;if(!dlg.open)dlg.showModal()}
function bcSave(){const o={id:bcEd||uid()};BC_F.forEach(([k])=>{const e=$('bc_'+k);o[k]=e?e.value:''});const n=normBid(o);
 if(!BC_F.some(([k])=>bcS(n[k])))return dlg.close();
 const i=bidRows.findIndex(x=>x.id===bcEd);if(i>=0)bidRows[i]=n;else bidRows.push(n);save();dlg.close();render();toast('저장했습니다')}
async function bcDel(){if(!bcEd)return;if(!await uiConfirm('삭제할까요?','삭제'))return;bidRows=bidRows.filter(x=>x.id!==bcEd);save();dlg.close();render();toast('삭제했습니다')}
// 엑셀: 머리글(공고일·계약업체 …)이 있는 시트를 찾아 읽음. 머리글 이름이 같으면 열 순서가 달라도 됨
const bcH=s=>bcS(s).replace(/[\s()（）\/]/g,'').toUpperCase();
const BC_HM={date:['공고일','공고일자'],item:['품명'],title:['공고명'],company:['계약업체','업체명','계약업체명'],amount:['금액원','금액','계약금액원','계약금액'],agency:['수요기관'],year:['연도'],memo:['비고컨소시엄','비고','컨소시엄']};
function bcFind(sheets){for(const sh of sheets||[]){for(let r=0;r<Math.min(15,(sh.rows||[]).length);r++){const h=(sh.rows[r]||[]).map(bcH),m={};
  for(const [k,names] of Object.entries(BC_HM)){const i=h.findIndex((x,j)=>x&&names.map(bcH).includes(x)&&!Object.values(m).includes(j));if(i>=0)m[k]=i}
  if(m.date!=null&&m.company!=null&&(m.item!=null||m.title!=null)&&m.amount!=null)return {sh,r,m}}}
 return null}
async function bcImportOpen(){if(!A.bidImportPick)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');let f;try{f=await A.bidImportPick()}catch(e){return uiAlert('엑셀 파일을 읽지 못했습니다.')}if(!f)return;
 const fd=bcFind(f.sheets);if(!fd)return uiAlert("'공고일', '계약업체', '금액' 머리글이 있는 시트를 찾지 못했습니다.");
 const got=[];for(let r=fd.r+1;r<fd.sh.rows.length;r++){const row=fd.sh.rows[r]||[],o={};BC_F.forEach(([k])=>o[k]=fd.m[k]!=null?row[fd.m[k]]:'' );const n=normBid(o);
  if(!BC_F.some(([k])=>bcS(n[k])))continue;if(/^(합계|총계|계)$/.test(bcS(n.date))||/^(합계|총계)$/.test(bcS(n.item)))continue;got.push(n)}
 // 같은 내용의 행이 파일 안에 여러 번 있으면 그 수만큼만 유지 (다시 가져와도 늘어나지 않음)
 const have=new Map();bidRows.forEach(r=>{const k=bcKey(r);have.set(k,(have.get(k)||0)+1)});const seen=new Map(),add=[];
 got.forEach(n=>{const k=bcKey(n),c=(seen.get(k)||0)+1;seen.set(k,c);if(c>(have.get(k)||0))add.push(n)});
 const skip=got.length-add.length;
 $('dt').textContent='엑셀 가져오기';$('dbody').innerHTML=`<div style="margin-bottom:8px"><b>${esc(f.name)}</b> · ${esc(fd.sh.name)} · ${got.length}건</div><div>새 행 ${add.length}건${skip?` · 이미 있음 ${skip}건`:''}</div>`;
 $('dfoot').innerHTML=`<button class="p" id="bc_go"${add.length?'':' disabled'}>가져오기</button><span style="flex:1"></span><button onclick="dlg.close()">취소</button>`;if(!dlg.open)dlg.showModal();
 $('bc_go').onclick=async()=>{if(A.preImportBackup)await A.preImportBackup();bidRows.push(...add);save();dlg.close();bcTab='raw';render();toast(`가져오기 완료: ${add.length}건${skip?` (이미 있음 ${skip}건)`:''}`)};
 window.__bcLast={found:got.length,add:add.length,skip,sheet:fd.sh.name}}
async function bcExport(){if(!A.bidXlsx)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');
 const raw=bidRows.map((r,i)=>({r,i})).sort((a,b)=>(a.r.date||'9').localeCompare(b.r.date||'9')||a.i-b.i).map(({r})=>BC_F.map(([k])=>k==='date'?bcDot(r.date):k==='year'&&/^\d{4}$/.test(r.year)?+r.year:r[k]));
 const S1=bcSum('item'),S2=bcSum('company'),S3=bcSum('agency'),S4=bcSum('year');
 const item=[...S1.ys.map(y=>y+'년 (원)')],co=[...S2.ys.map(y=>y+'년(원)')];
 const p=await A.bidXlsx({raw,itemH:['품 명','건 수',...item,'합 계 (원)','비중(%)'],item:S1.L.map(o=>[o.n,o.cnt,...S1.ys.map(y=>o.y[y]||0),o.tot,S1.all?o.tot/S1.all:0]),
  coH:['계약업체','건 수','합계(원)',...co,'비중(%)'],co:S2.L.map(o=>[o.n,o.cnt,o.tot,...S2.ys.map(y=>o.y[y]||0),S2.all?o.tot/S2.all:0]),agH:['수요기관','건 수','합계(원)',...S3.ys.map(y=>y+'년(원)'),'비중(%)'],ag:S3.L.map(o=>[o.n,o.cnt,o.tot,...S3.ys.map(y=>o.y[y]||0),S3.all?o.tot/S3.all:0]),
  yrH:['연 도','건 수','합계(원)','비중(%)'],yr:S4.L.slice().sort((a,b)=>a.n.localeCompare(b.n,'ko',{numeric:true})).map(o=>[/^\d{4}$/.test(o.n)?+o.n:o.n,o.cnt,o.tot,S4.all?o.tot/S4.all:0]),years:S1.ys},`입찰계약_${stamp()}.xlsx`);if(p)toast('엑셀 저장: '+p)}
