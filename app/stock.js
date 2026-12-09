// ===== 재고 (사이드바 '재고', 단가 / 가공료와 TEST REPORT 사이) — 엑셀 '가공지재고' 현황표 형식 =====
// 데이터: data.json stock[] {id,ono 오더번호,name 품명,name2 품명2,fabric 원단명,color 색상,qty 재고량(숫자|''),unit 단위,place 보관장소,memo 비고}
//         data.json stockUpdated 'YYYY-MM-DD' (수정 일시 — 행 추가·수정·삭제·가져오기로 목록이 바뀔 때 오늘)
// 엑셀 가져오기/저장: 머리글 행(오더번호·품명·품명2·원단명·색상·재고량·단위·보관장소·비고)을 찾아 그 아래 행을 읽음. 오더번호가 빈 행도 그대로 한 행.
let stock=[],stockUpdated='',stkF={n:'',n2:''};
const STK_C=[['ono','오더번호'],['name','품명'],['name2','품명2'],['fabric','원단명'],['color','색상'],['qty','재고량'],['unit','단위'],['place','보관장소'],['memo','비고']];
const stkS=v=>String(v??'').replace(/\u3000/g,' ').trim();
const stkNum=v=>{if(v==null||v==='')return '';if(typeof v==='number')return isFinite(v)?v:'';const s=String(v).replace(/[,\s]/g,'');if(s==='')return '';const n=+s;return isFinite(n)?n:stkS(v)};
const stkQ=v=>typeof v==='number'?v.toLocaleString('ko-KR',{maximumFractionDigits:3}):stkS(v);
function stkNorm(x){const o={id:String(x.id||uid())};STK_C.forEach(([k])=>o[k]=k==='qty'?stkNum(x.qty):stkS(x[k]));if(x.example===true)o.example=true;return o} // example:true 는 (예시) 행 표시 — 조회용 파일에서 구분 (없으면 키 없음)
function stkLoad(r){const o=r&&!Array.isArray(r)?r:{};stock=(Array.isArray(o.stock)?o.stock:[]).filter(x=>x&&typeof x==='object').map(stkNorm);
 stockUpdated=/^\d{4}-\d{2}-\d{2}$/.test(String(o.stockUpdated||''))?o.stockUpdated:''}
const stkPayload=()=>({stock,stockUpdated});
function stkImport(r){if(r&&!Array.isArray(r)&&Array.isArray(r.stock))stkLoad(r)}
const stkToday=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const stkDot=d=>String(d||'').replace(/-/g,'.');
function stkTouch(){stockUpdated=stkToday()}
// ---- 목록 ----
const stkUniq=(L,k)=>[...new Set(L.map(x=>x[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'));
function stkRows(){const q=stkS($('stk_k')&&$('stk_k').value).toLowerCase();
 return stock.filter(x=>(!stkF.n||x.name===stkF.n)&&(!stkF.n2||x.name2===stkF.n2)&&(!q||STK_C.map(([k])=>k==='qty'?stkQ(x.qty):x[k]).join(' ').toLowerCase().includes(q)))}
function renderStock(){const n1=stkUniq(stock,'name'),e1=$('stk_n');if(stkF.n&&!n1.includes(stkF.n))stkF.n='';
 const h1='<option value="">품명: 전체</option>'+n1.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');if(e1.dataset.h!==h1){e1.innerHTML=h1;e1.dataset.h=h1}e1.value=stkF.n;
 const n2=stkUniq(stock.filter(x=>!stkF.n||x.name===stkF.n),'name2'),e2=$('stk_n2');if(stkF.n2&&!n2.includes(stkF.n2))stkF.n2='';
 const h2='<option value="">품명2: 전체</option>'+n2.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');if(e2.dataset.h!==h2){e2.innerHTML=h2;e2.dataset.h=h2}e2.value=stkF.n2;
 $('stk_upd').textContent=stockUpdated?'수정 일시: '+stkDot(stockUpdated):'';
 const L=stkRows();
 $('stktb').innerHTML=L.map(x=>`<tr class="r" data-id="${esc(x.id)}" onclick="stkOpen('${esc(x.id)}')"><td>${esc(x.ono)}</td><td>${esc(x.name)}</td><td>${esc(x.name2)}</td><td>${esc(x.fabric)}</td><td>${esc(x.color)}</td>
  <td class="n">${esc(stkQ(x.qty))}</td><td class="c">${esc(x.unit)}</td><td>${esc(x.place)}</td><td>${esc(x.memo)}</td></tr>`).join('')
  ||`<tr><td colspan="9" class="muted">${stock.length?'조건에 맞는 재고가 없습니다':'재고가 없습니다'}</td></tr>`}
function stkPick(k,v){stkF[k]=v;if(k==='n'){const n2=stkUniq(stock.filter(x=>!stkF.n||x.name===stkF.n),'name2');if(stkF.n2&&!n2.includes(stkF.n2))stkF.n2=''}renderStock()}
// ---- 추가 · 수정 ----
function stkOpen(id){const x=id?stock.find(r=>r.id===id):stkNorm({unit:'YD',id:'x'});if(!x)return;
 const f=(k,l,a='')=>`<label>${l}<input id="stkf_${k}" value="${esc(k==='qty'?stkQ(x.qty).replace(/,/g,''):x[k])}" ${a}></label>`;
 $('dt').textContent=id?'재고 수정':'재고 추가';if(!dlg.style.width){dlg.style.width='min(720px,96vw)';dlg.addEventListener('close',()=>dlg.style.width='',{once:true})}
 $('dbody').innerHTML=`<div class="g stkf">${f('ono','오더번호')}${f('name','품명','list="stkf_dl1"')}${f('name2','품명2','list="stkf_dl2"')}${f('color','색상')}<div class="w">${f('fabric','원단명')}</div>
  ${f('qty','재고량','inputmode="decimal"')}${f('unit','단위','list="stkf_dlu"')}${f('place','보관장소','list="stkf_dlp"')}<div class="w">${f('memo','비고')}</div></div>
  <datalist id="stkf_dl1">${stkUniq(stock,'name').map(c=>`<option value="${esc(c)}">`).join('')}</datalist><datalist id="stkf_dl2">${stkUniq(stock,'name2').map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
  <datalist id="stkf_dlu">${stkUniq(stock,'unit').map(c=>`<option value="${esc(c)}">`).join('')}</datalist><datalist id="stkf_dlp">${stkUniq(stock,'place').map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`;
 $('dfoot').innerHTML=`${id?`<button class="d" onclick="stkDel('${esc(id)}')">삭제</button>`:''}<button class="p" onclick="stkSave('${esc(id||'')}')">확인</button><span style="flex:1"></span><button onclick="dlg.close()">취소</button>`;
 $('dbody').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){e.preventDefault();stkSave(id||'')}};
 if(!dlg.open)dlg.showModal();setTimeout(()=>$('stkf_ono')&&$('stkf_ono').focus(),0)}
function stkSave(id){const o={};STK_C.forEach(([k])=>o[k]=$('stkf_'+k).value);o.qty=stkNum(o.qty);
 if(typeof o.qty==='string'&&o.qty){toast('재고량은 숫자로 넣으세요');$('stkf_qty').focus();return}
 if(!STK_C.some(([k])=>k!=='unit'&&stkS(o[k])!=='')){toast('내용을 입력하세요');return}
 const i=id?stock.findIndex(r=>r.id===id):-1;
 if(i>=0){const n=stkNorm({...o,id});if(STK_C.every(([k])=>n[k]===stock[i][k])){dlg.close();return}stock[i]=n}
 else stock.push(stkNorm({...o,id:uid()}));
 stkTouch();save();dlg.close();render();toast('저장했습니다')}
async function stkDel(id){if(!await uiConfirm('이 재고를 삭제할까요?'))return;const n=stock.length;stock=stock.filter(r=>r.id!==id);if(stock.length!==n){stkTouch();save()}dlg.close();render();toast('삭제했습니다')}
// ---- 엑셀 가져오기 ----
const stkH=s=>stkS(s).replace(/\s/g,'');
function stkFindHdr(rows){for(let i=0;i<Math.min(rows.length,40);i++){const r=(rows[i]||[]).map(stkH),m={};STK_C.forEach(([k,l])=>{const j=r.indexOf(l);if(j>=0)m[k]=j});
  if(['ono','name','fabric','qty'].every(k=>k in m)&&Object.keys(m).length>=6)return {h:i,m}}return null}
function stkSheetDate(rows,h){for(let i=0;i<h;i++)for(const c of rows[i]||[]){const m=stkS(c).match(/수정\s*일시\s*[:：]?\s*(\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`}return ''}
function stkParseSheet(sh){const F=stkFindHdr(sh.rows);if(!F)return null;const L=[];
 for(let i=F.h+1;i<sh.rows.length;i++){const r=sh.rows[i]||[],o={};STK_C.forEach(([k])=>{const j=F.m[k];o[k]=j==null?'':r[j]});
  if(STK_C.every(([k])=>stkS(o[k])===''))continue;L.push(stkNorm(o))}
 return {name:sh.name,rows:L,hdr:F.h+1,date:stkSheetDate(sh.rows,F.h)}}
let stkBook=[],stkSh=0,stkName='';
async function stkImportOpen(){if(!A.stockImportPick)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');let r;try{r=await A.stockImportPick()}catch(e){return uiAlert('파일을 읽지 못했습니다: '+e)}if(!r)return;
 stkBook=(r.sheets||[]).map(stkParseSheet).filter(Boolean);if(!stkBook.length)return uiAlert("재고 머리글(오더번호·품명·원단명·재고량 …)이 있는 시트를 찾지 못했습니다.");
 stkName=r.name;stkSh=Math.max(0,stkBook.findIndex(s=>s.rows.length));stkImpRender()}
function stkImpRender(){const a=stkBook[stkSh],mode=(document.querySelector('input[name=stkmode]:checked')||{}).value||(stock.length?'add':'rep');
 $('dt').textContent='재고 엑셀 가져오기 — '+stkName;if(!dlg.style.width){dlg.style.width='min(1200px,96vw)';dlg.addEventListener('close',()=>dlg.style.width='',{once:true})}
 $('dbody').innerHTML=`<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><b style="font-size:13px">시트</b><select onchange="stkSh=+this.value;stkImpRender()">${stkBook.map((s,i)=>`<option value="${i}"${i===stkSh?' selected':''}>${esc(s.name)}</option>`).join('')}</select>
  <b>${a.rows.length}건</b>${a.date?`<span>수정 일시: ${stkDot(a.date)}</span>`:''}</div>
 <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:8px"><label style="display:inline"><input type="radio" name="stkmode" value="rep"${mode==='rep'?' checked':''}> 기존 재고(${stock.length}건) 바꾸고 넣기</label><label style="display:inline"><input type="radio" name="stkmode" value="add"${mode==='add'?' checked':''}> 기존 재고에 추가</label></div>
 <div style="max-height:50vh;overflow:auto"><table class="stkimp"><thead><tr>${STK_C.map(([k,l])=>`<th${k==='qty'?' class="n"':''}>${l}</th>`).join('')}</tr></thead><tbody>${a.rows.slice(0,500).map(x=>`<tr>${STK_C.map(([k])=>`<td${k==='qty'?' class="n"':k==='unit'?' class="c"':''}>${esc(k==='qty'?stkQ(x.qty):x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 $('dfoot').innerHTML=`<button class="p" onclick="stkImpRun()"${a.rows.length?'':' disabled'}>가져오기</button><span style="flex:1"></span><button onclick="dlg.close()">취소</button>`;
 document.querySelectorAll('input[name=stkmode]').forEach(e=>e.onchange=stkImpRender);if(!dlg.open)dlg.showModal()}
async function stkImpRun(){const a=stkBook[stkSh];if(!a||!a.rows.length)return;const mode=(document.querySelector('input[name=stkmode]:checked')||{}).value||'add';
 if(A.preImportBackup)await A.preImportBackup();const add=a.rows.map(x=>({...x,id:uid()}));
 if(mode==='rep')stock=add;else stock.push(...add);
 stockUpdated=a.date||stkToday();stkF={n:'',n2:''};save();dlg.close();render();toast(`가져오기 완료: ${add.length}건${mode==='rep'?' (기존 재고 바꿈)':' 추가'}`)}
// ---- 엑셀 저장 (현황표와 같은 칸 배치: B열부터 9칸, 제목, 수정 일시) ----
async function stkXlsx(){if(!A.stockXlsx)return uiAlert('데스크톱 앱에서만 사용할 수 있습니다.');
 const rows=stkRows().map(x=>STK_C.map(([k])=>k==='qty'?(x.qty===''?null:x.qty):x[k]));
 try{const p=await A.stockXlsx({rows,updated:stockUpdated?stkDot(stockUpdated):''},`재고_${stamp()}.xlsx`);if(p)toast('엑셀 저장: '+p)}catch(e){uiAlert('엑셀 저장 실패: '+(e.message||e))}}
(function(){const st=document.createElement('style');st.textContent=`#p_stock table.stkt td.n,#p_stock table.stkt th.n,.stkimp td.n,.stkimp th.n{text-align:right;white-space:nowrap}#p_stock table.stkt td.c,#p_stock table.stkt th.c,.stkimp td.c{text-align:center}
#p_stock table.stkt td{white-space:pre-wrap;word-break:break-word}#stk_upd{align-self:center;font-size:13px;margin-left:6px}.stkf input{width:100%;box-sizing:border-box}`;document.head.appendChild(st)})();
