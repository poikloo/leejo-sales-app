// ===== TEST REPORT › 분석료 정리 (탭): 월별 시험분석료 청구내역서 PDF·총무팀 엑셀을 모두 쌓아 두고 → 검색(품명·테스트항목·접수번호…)으로 금액 확인 → 한 달을 골라 총무팀 엑셀 출력 =====
// 데이터: data.json testReportFees(trFees) — 한 달(YYYY.MM)이 한 묶음(draft). {id,key,src:'pdf'|'xlsx'|'manual',file,from,to,billDate,invoiceNo,lab,foot,sum,ed,title,rows[],updated}
// rows[]: {no,noFmt,date,name,items,result,fail,memo,supply,vat,total,mid,ed:{고친 칸},xl?,manual?, + PDF의 style·sample·color·urgent·qty}
let tfMon=null,tfFrom='',tfTo='',tfRangeTitle='',tfDirty=false;const TF_F=['name','items','result','fail','memo'];// tfMon: null=자동, ''=전체 월, 'YYYY.MM' · tfFrom/tfTo: 달력 기간(YYYY-MM-DD)
const tfN=n=>Number(n||0).toLocaleString('ko-KR');
const tfHas=v=>v!==undefined&&v!==null&&v!==''&&!isNaN(+v);
const tfMonOf=d=>TRFEE.sheetName(d.to);
const tfFind=no=>{const k=TRFEE.noKey(no);return k?trs.find(t=>TRFEE.noKey(t.no)===k):null};
const tfResV=r=>{const c=trRes(r);return c==='ok'?'합격':c==='ng'?'불합격':String(r||'').trim()};
// 연결된 성적서 → 시험 항목 이름: 읽어 둔/첨부된 원본 PDF 항목 → 없으면 품질 기준 비교에 입력한 항목
async function tfItems(t){let C=typeof trpC!=='undefined'?trpC[t.id]:null;
 if(!C&&typeof trpLoadFile==='function'&&wfFiles.some(f=>f.kind==='tr'&&f.orderId===t.id&&/\.pdf$/i.test(f.name))){try{const r=await trpLoadFile(t);if(r){C=trpC[t.id]={P:await trpParse(r.b64),...r}}}catch(e){}}
 if(C&&C.P&&!C.P.scanned&&C.P.blocks.length)return TRFEE.itemsText(C.P.blocks.map(b=>b.item));
 const q=t.qs&&typeof qsGet==='function'&&qsGet(t.qs.id);if(!q)return '';const f=q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0],res=t.qs.res||{},jd=t.qs.jd||{};
 const L=trCmpCalc(t,q,f).L.filter(x=>String(res[x.k]||'').trim()||x.k in jd);
 return TRFEE.itemsText(L.map(x=>x.fast?String(QS_FAST[+x.k.split('|')[3]]||'').split(' ')[0]+'견뢰도':x.ir?'근적외선 반사율':x.item))}
// 고치지 않은 칸만 TEST REPORT에서 다시 채움 (full=false면 비어 있는 테스트항목만 새로 읽음)
async function tfMatch(d,full=true){if(!d)return;for(const r of d.rows){const t=tfFind(r.no),ed=r.ed||(r.ed={});r.mid=t?t.id:'';
 const auto={name:t?t.name:(r.style||r.sample||''),result:t?tfResV(t.result):'',fail:t?t.fail:'',memo:t?(t.memo||(t.trp&&t.trp.memo)||''):''};
 if(!ed.items&&(full||!r.items))auto.items=t?await tfItems(t):'';TF_F.forEach(k=>{if(!ed[k]&&k in auto)r[k]=String(auto[k]||'')})}
 if(!d.ed||!d.ed.title)d.title=TRFEE.title(tfLab(d),d.from,d.to)}
function tfLab(d){if(d.lab)return d.lab;const c={};d.rows.forEach(r=>{const t=r.mid&&trs.find(x=>x.id===r.mid);if(t&&t.lab)c[t.lab]=(c[t.lab]||0)+1});return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||''}
// ---- 대상 시험기관 성적서 → '청구 전' 행 (가상: 저장하지 않고 매번 계산) ----
// 시험기관 이름에 대상 시험기관이 낱말로 있으면 대상 시험기관 (대소문자 무시). 다른 기관(예: 이름이 일부만 비슷한 기관)은 대상 시험기관이 아니므로 제외
// 분석료 정리에 반영할 시험기관: 코드가 아니라 데이터(data.json settings.feeLab). 사용자가 도구 줄의 '시험기관' 선택으로 바꿀 수 있음
let feeLab='',feeSettings={},feeLabSet=false;// feeLabSet: 저장값·자동 결정으로 정해졌으면 true ('전체'를 고른 경우 포함 → 다시 자동 결정 안 함)
const tfLabLoad=r=>{feeSettings=r&&r.settings&&typeof r.settings==='object'?{...r.settings}:{};feeLab=String(feeSettings.feeLab||'').trim();feeLabSet='feeLab' in feeSettings;if(r&&r.trAliasMap&&typeof r.trAliasMap==='object')feeSettings.trAlias={...r.trAliasMap}};
const tfLabPayload=()=>({settings:feeLabSet?{...feeSettings,feeLab}:{...feeSettings}});
const tfAliasPayload=()=>({trAliasMap:{...(feeSettings.trAlias&&typeof feeSettings.trAlias==='object'?feeSettings.trAlias:{})}});
const tfEscRe=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// 낱말 단위·대소문자 무시로 저장된 기관 이름과 비교 (이름이 일부만 겹치는 다른 기관은 제외). 대상이 정해지지 않았으면 모두 대상
const tfIsTarget=lab=>{if(!feeLab)return true;return new RegExp('(^|[^0-9A-Za-z가-힣])'+tfEscRe(feeLab)+'(?![0-9A-Za-z가-힣])','i').test(String(lab||''))};
// 대상 기관 자동 결정: ① 청구서 행과 접수번호로 연결된 성적서의 시험기관 중 가장 많은 것 ② 없으면 청구서 묶음의 lab
function tfLabGuess(){const c={};trFees.forEach(d=>d.rows.forEach(r=>{const t=tfFind(r.no),l=String(t&&t.lab||'').trim();if(l)c[l]=(c[l]||0)+1}));
 let best=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];if(best)return best[0];
 const c2={};trFees.forEach(d=>{const l=String(d.lab||'').trim();if(l)c2[l]=(c2[l]||0)+1});best=Object.entries(c2).sort((a,b)=>b[1]-a[1])[0];return best?best[0]:''}
let tfLabSaveT=0;
function tfLabEnsure(){if(feeLabSet)return;const g=tfLabGuess();if(!g)return;feeLab=g;feeLabSet=true;tfVirtCache=null;
 // 자동으로 정한 값을 data.json에 저장 (화면 그린 뒤, 실행 취소 단계로는 남기지 않음)
 if(!tfLabSaveT)tfLabSaveT=setTimeout(()=>{tfLabSaveT=0;undoHold++;try{save()}finally{undoHold--}},0)}
function tfLabPick(v){feeLab=String(v||'').trim();feeLabSet=true;tfVirtCache=null;save();tfRender()}
function tfLabSelSync(){const el=$('tflab');if(!el)return;tfLabEnsure();
 const set=new Set(trs.map(t=>String(t.lab||'').trim()).filter(Boolean));trFees.forEach(d=>{const l=String(d.lab||'').trim();if(l)set.add(l)});if(feeLab)set.add(feeLab);
 const L=[...set].sort((a,b)=>a.localeCompare(b,'ko'));const h=`<option value="">시험기관: 전체</option>`+L.map(l=>`<option value="${esc(l)}">${esc(l)}</option>`).join('');
 if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}el.value=feeLab}
// 저장된 청구 묶음: 묶음의 시험기관(lab)이 있는데 대상 시험기관이 아니면 숨김 · 기관을 모르면 대상 시험기관 청구서로 봄
function tfDraftTarget(d){const lab=String(d.lab||'').trim();return !lab||tfIsTarget(lab)}
const tfMonDone=t=>{const m=String(t&&t.done||'').match(/^(\d{4})-(\d{2})/);return m?`${m[1]}.${m[2]}`:''};
let tfVirtCache=null,tfVirtKey='';
// 청구서(저장된 분석료 행, 숨긴 기관 포함)에 접수번호가 없는 대상 시험기관 성적서 중 완료일(결과발행일)이 있는 것 → 완료일의 달
function tfVirt(){const key=dataVer+'|'+trFees.length+'|'+trs.length+'|'+feeLab;if(tfVirtCache&&tfVirtKey===key)return tfVirtCache;
 const billed=new Set();trFees.forEach(d=>d.rows.forEach(r=>{const k=TRFEE.noKey(r.no);if(k)billed.add(k)}));
 const by=new Map();
 trs.forEach(t=>{if(!feeLab&&!feeLabSet)return;// 대상 기관을 아직 모르면 '청구 전' 성적서는 표시하지 않음 ('시험기관: 전체'를 고른 경우는 모두 표시)
  if(!tfIsTarget(t.lab))return;const mon=tfMonDone(t);if(!mon)return;const k=TRFEE.noKey(t.no);if(k&&billed.has(k))return;
  if(!by.has(mon))by.set(mon,[]);by.get(mon).push({d:null,r:{virt:1,tid:t.id,no:t.no,noFmt:t.no,date:t.recv||'',done:t.done||'',name:t.name||'',items:tfItemsSync(t),result:tfResV(t.result),fail:t.fail||'',memo:'',mid:t.id,ed:{}},i:-1,mon})});
 by.forEach(L=>L.sort((a,b)=>String(a.r.done).localeCompare(String(b.r.done))||String(a.r.no).localeCompare(String(b.r.no),'ko',{numeric:true})));
 tfVirtKey=key;return tfVirtCache=by}
// 테스트항목: 이미 읽어 둔 성적서 PDF 항목 → 품질 기준 비교에 입력한 항목 (파일은 읽지 않음 — 화면 그리기용)
function tfItemsSync(t){const C=typeof trpC!=='undefined'?trpC[t.id]:null;
 if(C&&C.P&&!C.P.scanned&&C.P.blocks.length)return TRFEE.itemsText(C.P.blocks.map(b=>b.item));
 const q=t.qs&&typeof qsGet==='function'&&qsGet(t.qs.id);if(!q)return '';const f=q.fabrics.find(x=>x.id===t.qs.fab)||q.fabrics[0],res=t.qs.res||{},jd=t.qs.jd||{};
 try{const L=trCmpCalc(t,q,f).L.filter(x=>String(res[x.k]||'').trim()||x.k in jd);
 return TRFEE.itemsText(L.map(x=>x.fast?String(QS_FAST[+x.k.split('|')[3]]||'').split(' ')[0]+'견뢰도':x.ir?'근적외선 반사율':x.item))}catch(e){return ''}}
// ---- 월 묶음 ----
function tfMonths(){const m=new Map();trFees.forEach(d=>{if(!tfDraftTarget(d))return;const k=tfMonOf(d);if(!m.has(k))m.set(k,[]);m.get(k).push(d)});
 tfVirt().forEach((L,k)=>{if(!m.has(k))m.set(k,[])});// 대상 시험기관 성적서 완료일이 있는 달(청구서 없어도)
 return [...m.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([k,ds])=>({k,ds,n:ds.reduce((s,d)=>s+d.rows.length,0)}))}
// 처음 열 때(tfMon=null)는 내역이 있는 가장 최근 달 (청구서 탭처럼 한 달씩 봄) · ''=전체 월
function tfSel(M){if(tfMon==='')return '';if(tfMon&&M.some(m=>m.k===tfMon))return tfMon;return M.length?M[0].k:''}
const tfSumOf=L=>L.reduce((a,x)=>{a.supply+=+x.r.supply||0;a.vat+=+x.r.vat||0;a.total+=+x.r.total||0;return a},{supply:0,vat:0,total:0});
const tfHasRange=()=>!!(tfFrom||tfTo);
// 접수일: 행 날짜 → 연결된 성적서 접수일 → 없으면 해당 월 1일
function tfRecv(r,mon){const t=r.mid&&trs.find(x=>x.id===r.mid),d=String(r.date||(t&&t.recv)||'').slice(0,10);
 if(/^\d{4}-\d{2}-\d{2}$/.test(d))return d;const m=String(mon||'').match(/^(\d{4})\.(\d{2})$/);return m?`${m[1]}-${m[2]}-01`:''}
function tfInRange(r,mon){if(!tfHasRange())return true;const d=tfRecv(r,mon);if(!d)return false;if(tfFrom&&d<tfFrom)return false;if(tfTo&&d>tfTo)return false;return true}
function tfFullMon(from,to){if(!from||!to)return '';const k=TRFEE.sheetName(from),rg=TRFEE.monthRange(k);return rg.from===from&&rg.to===to?k:''}
function tfSheetOf(from,to){const a=TRFEE.sheetName(from||to),b=TRFEE.sheetName(to||from);if(!a)return TRFEE.sheetName('');if(a===b)return a;return a.slice(0,4)===b.slice(0,4)?`${a}-${b.slice(5)}`:`${a}-${b}`}
function tfList(M,sel,opt){const q=opt&&opt.noQ?[]:(($('tfk')?$('tfk').value:'').trim().toLowerCase().split(/\s+/).filter(Boolean)),L=[];
 const all=!!(opt&&opt.all),V=tfVirt(),seen=new Set();
 M.forEach(m=>{if(sel&&!all&&m.k!==sel)return;m.ds.forEach(d=>d.rows.forEach((r,i)=>{
  if(!all&&!tfInRange(r,m.k))return;
  if(q.length&&!tfQHit(q,r,d,m.k))return;
  L.push({d,r,i,mon:m.k})}));
  // 청구 전(대상 시험기관 성적서) 행: 월 묶음 보기에서는 그 달(완료일 기준) 전부 · 달력 기간이면 접수일로 거름
  seen.add(m.k);(V.get(m.k)||[]).forEach(x=>{if(!all&&!sel&&tfHasRange()&&!tfInRange(x.r,m.k))return;if(q.length&&!tfQHit(q,x.r,null,m.k))return;L.push(x)})});
 return L}
function tfQHit(q,r,d,mon){const t=r.mid&&trs.find(x=>x.id===r.mid),h=[mon,r.name,r.noFmt,r.no,TRFEE.noKey(r.no),r.items,r.result,r.fail,r.memo,d&&d.lab||(t&&t.lab)||'',r.date||(t&&t.recv)||'',r.done||(t&&t.done)||'',d&&d.from,d&&d.to].join('\n').toLowerCase();return q.every(w=>h.includes(w))}
// ---- 화면 ----
function tfTA(i,d,k,v,rows,ed){return `<textarea data-d="${d}" data-i="${i}" data-k="${k}" rows="1" class="${ed?'ed':''}" oninput="tfSet(this);tfGrowRow(this.closest('tr'))" onfocus="tfGrowRow(this.closest('tr'))" onchange="tfSave()">${esc(v||'')}</textarea>`}
// 칸 높이 = 내용 높이 (글이 길어지면 행도 늘어남) · 칸 넓이가 바뀌면(열 너비 조절·창 크기) 다시 맞춤
function tfGrow(el){if(el)tfGrowRow(el.closest('tr'))}
// 모든 칸: ① 높이를 0으로(쓰기) → ② 내용 높이 읽기 → ③ 행마다 가장 높은 칸에 맞춤(쓰기). 읽기·쓰기를 나눠 강제 레이아웃이 행마다 생기지 않게 함
function tfGrowRows(rows){const G=rows.map(tr=>[...tr.querySelectorAll('textarea')]).filter(g=>g.length);G.forEach(g=>g.forEach(t=>{t.style.height='0px'}));
 const cs=G.length?getComputedStyle(G[0][0]):null,bd=cs?(parseFloat(cs.borderTopWidth)||0)+(parseFloat(cs.borderBottomWidth)||0):0;
 const H=G.map(g=>g.map(t=>t.offsetWidth?t.scrollHeight+bd:0));
 G.forEach((g,i)=>{const m=Math.max(0,...H[i]);g.forEach(t=>{t.style.height=m?m+'px':''})})}
function tfGrowRow(tr){if(tr&&tr.offsetWidth)tfGrowRows([tr])}
function tfGrowAll(){const tb=$('tftb');if(!tb||!tb.offsetWidth)return;tfGrowRows([...tb.rows]);tfGrowWatch()}
let tfGrowRO=null;
function tfGrowWatch(){if(tfGrowRO||typeof ResizeObserver!=='function')return;const t=document.querySelector('table.tft');if(!t)return;
 const cols=()=>[...t.tHead.rows[0].cells].map(c=>c.offsetWidth).join(','),nw0=()=>t.offsetWidth;let w=cols(),tw=nw0();// 처음 알림은 이미 맞춘 상태라 건너뜀
 tfGrowRO=new ResizeObserver(()=>{const cw=cols(),nw=nw0();if(cw===w&&nw===tw)return;w=cw;tw=nw;tfGrowAll()});tfGrowRO.observe(t)}
const tfRows=(s,w)=>Math.max(1,String(s||'').split('\n').reduce((a,l)=>a+Math.max(1,Math.ceil(l.length/w)),0));
const tfAmtIn=(d,i,k,v,ed)=>`<input class="am${ed?' ed':''}" data-d="${d}" data-i="${i}" data-k="${k}" inputmode="numeric" value="${tfHas(v)?tfN(v):''}" onchange="tfAmt(this)">`;
// 검색: 보고 있는 것이 '한 달'이거나 '전체 월'이면 모든 달에서 찾음. 달력으로 직접 고른 기간(한 달이 아닌 기간)이면 그 기간 안에서만 찾음
function tfQAll(sel){if(sel)return true;if(!tfHasRange())return true;const k=tfFullMon(tfFrom,tfTo);return !!k&&tfMonths().some(m=>m.k===k)}
function tfQInfo(q,L,tot){const pre=tfPreN(L);L=L.filter(x=>!x.r.virt);return `<div class="tfbar"><span class="sum" id="tfsum">검색 '<b>${esc(q)}</b>' · 전체 월에서 <b>${L.length}</b>건 <small class="muted">/ 전체 ${tot}</small> · ${tfSumTxt(L)}${tfPreTxt(pre)}</span></div>`}
// ---- 연도·월 고르기 (매출 / 청구서 › 청구서 탭과 같은 모양: ‹ [YYYY년 M월 ▾] ›, 누르면 연도 이동 + 1~12월, 내역 있는 달에 점) ----
const tfYmTxt=k=>k?`${k.slice(0,4)}년 ${+k.slice(5)}월`:'전체 월';
function tfYmSync(sel,qs){const b=$('tfym_btn');if(!b)return;b.textContent=(qs?'검색: 전체 월':sel?tfYmTxt(sel):tfHasRange()?`${tfFrom||'…'} ~ ${tfTo||'…'}`:'전체 월')+' ▾'}
function tfShift(d){const M=tfMonths();let base=tfSel(M);if(!base)base=tfFrom?TRFEE.sheetName(tfFrom):M.length?M[0].k:TRFEE.sheetName('');
 const [y,m]=base.split('.').map(Number),t=new Date(y,m-1+d,1);tfPickMon(t.getFullYear()+'.'+String(t.getMonth()+1).padStart(2,'0'))}
let tfYp=null;
function tfYmPickClose(){if(tfYp){tfYp.remove();tfYp=null;document.removeEventListener('mousedown',tfYmOut,true);document.removeEventListener('keydown',tfYmKey,true)}}
const tfYmOut=e=>{if(tfYp&&!tfYp.contains(e.target)&&e.target.id!=='tfym_btn')tfYmPickClose()},tfYmKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();tfYmPickClose()}};
function tfYmPick(btn,y){if(tfYp&&y==null){tfYmPickClose();return}const M=tfMonths(),sel=tfSel(M);
 y=y||+(sel||(M[0]&&M[0].k)||TRFEE.sheetName('')).slice(0,4);const has=new Set(M.filter(m=>m.k.startsWith(y+'.')).map(m=>+m.k.slice(5)));
 if(!tfYp){tfYp=document.createElement('div');tfYp.id='tfymp';document.body.appendChild(tfYp);document.addEventListener('mousedown',tfYmOut,true);document.addEventListener('keydown',tfYmKey,true)}
 const r=(btn||$('tfym_btn')).getBoundingClientRect();tfYp.style.left=r.left+'px';tfYp.style.top=(r.bottom+4)+'px';
 tfYp.innerHTML=`<div class="ypy"><button onclick="tfYmPick(null,${y-1})" title="이전 해">‹</button><b>${y}년</b><button onclick="tfYmPick(null,${y+1})" title="다음 해">›</button></div><div class="ypg">${Array.from({length:12},(_,i)=>{const k=y+'.'+String(i+1).padStart(2,'0');return `<button class="${k===sel?'on':''}" onclick="tfYmPickClose();tfPickMon('${k}')">${i+1}월${has.has(i+1)?'<i></i>':''}</button>`}).join('')}</div><div class="ypf"><span class="muted"><span class="dot">●</span> 분석료 내역 있음</span><button class="${sel===''&&!tfHasRange()?'on':''}" onclick="tfYmPickClose();tfSetMon('');tfRender()">전체 월</button></div>`}
// 접수일: 직접 고친 값 → 분석료 행 날짜(청구서 PDF 접수일자) → 연결된 성적서 접수일 → 그 달 1일
function tfRecvV(r,t,mon){if(r.ed&&r.ed.date)return String(r.date||'').slice(0,10);const d=String(r.date||(t&&t.recv)||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(d))return d;return ''}
// 결과발행일(성적서 발행일 = 완료일): 직접 고친 값 → 연결된 성적서 완료일 → 빈칸
function tfDoneV(r,t){if(r.ed&&r.ed.done)return String(r.done||'').slice(0,10);return t&&t.done?String(t.done).slice(0,10):''}
const tfDateIn=(d,i,k,v,ed)=>`<input type="text" inputmode="numeric" placeholder="" class="dtin${ed?' ed':''}" data-d="${d}" data-i="${i}" data-k="${k}" value="${esc(v||'')}" onfocus="this.dataset.prev=this.value" onchange="tfDateSet(this)" title="${k==='done'?'결과발행일 (연결된 성적서의 완료일 · 직접 고칠 수 있음)':'접수일'}">`;
function tfDateSet(el){const k=el.dataset.k,v0=el.value.trim();if(v0){const n=trDate(v0);if(!/^\d{4}-\d{2}-\d{2}$/.test(n)){uiAlert('날짜는 2026-11-03 처럼 입력해 주세요.');el.value=el.dataset.prev||'';return}el.value=n}
 tfVirtStore(el);const [d,r]=tfRef(el);if(!r)return;
 r[k]=el.value;(r.ed||(r.ed={}))[k]=1;el.classList.add('ed');d.updated=now();save();tfVirtCache=null;if(k==='date'||r.pre)tfRender()}
// 청구 전 행 (저장 안 함): data-tr=성적서 id · data-mon=완료일 달. 칸을 고치면 그 달 묶음에 저장 행으로 만듦(tfVirtStore)
function tfVirtHTML(r,t,mon){const A=`data-tr="${esc(r.tid)}" data-mon="${mon}"`;
 const ta=k=>`<textarea ${A} data-k="${k}" rows="1" oninput="tfSet(this);tfGrowRow(this.closest('tr'))" onfocus="tfGrowRow(this.closest('tr'))" onchange="tfSave()">${esc(r[k]||'')}</textarea>`;
 const dt=(k,v)=>`<input type="text" inputmode="numeric" class="dtin" ${A} data-k="${k}" value="${esc(v||'')}" onfocus="this.dataset.prev=this.value" onchange="tfDateSet(this)">`;
 const am=k=>`<input class="am" ${A} data-k="${k}" inputmode="numeric" value="" onchange="tfAmt(this)">`;
 return `<tr class="pre" title="청구 전 — 성적서 완료일 기준으로 표시한 행 (아직 청구서에 없음)"><td class="mo">${dt('date',tfRecvV(r,t,mon))}</td><td class="mo">${dt('done',r.done)}</td><td>${ta('name')}</td><td class="no"><a class="tfl" onclick="tfGoTr('${esc(r.tid)}')" title="성적서 목록에서 보기">${esc(r.noFmt||r.no)}</a><span class="preb">청구 전</span></td>
  <td>${ta('items')}</td><td><select ${A} data-k="result" class="${trRes(r.result)}" onchange="tfSet(this);tfSave()"><option value=""></option>${['합격','불합격'].map(v=>`<option${r.result===v?' selected':''}>${v}</option>`).join('')}${r.result&&!['합격','불합격'].includes(r.result)?`<option selected>${esc(r.result)}</option>`:''}</select></td>
  <td>${ta('fail')}</td><td>${ta('memo')}</td><td class="amt">${am('supply')}</td><td class="amt">${am('total')}</td><td></td></tr>`}
// 청구 전 행을 고치면 → 그 달 묶음(없으면 새로)에 저장 행으로 추가하고, 화면 칸들을 그 저장 행에 연결
function tfVirtStore(el){const tid=el.dataset.tr;if(!tid)return;const t=trs.find(x=>x.id===tid),mon=el.dataset.mon;if(!t)return;
 let d=trFees.find(x=>tfMonOf(x)===mon&&tfDraftTarget(x));if(!d)d=tfDraftNew(mon,'manual','m:'+mon);
 const r={no:t.no,noFmt:t.no,date:t.recv||'',done:'',name:t.name||'',items:tfItemsSync(t),result:tfResV(t.result),fail:t.fail||'',memo:'',mid:t.id,manual:1,pre:1,ed:{}};
 d.rows.push(r);d.updated=now();tfVirtCache=null;const i=d.rows.length-1,tr=el.closest('tr');
 tr.classList.remove('pre');tr.removeAttribute('title');const b=tr.querySelector('.preb');if(b)b.remove();
 tr.querySelectorAll('[data-tr]').forEach(e=>{delete e.dataset.tr;delete e.dataset.mon;e.dataset.d=d.id;e.dataset.i=i});
 const x=tr.querySelector('td:last-child');if(x&&!x.querySelector('button'))x.innerHTML=`<button class="del tfx" title="삭제" onclick="tfDel('${d.id}',${i})">×</button>`;x.style.textAlign='center'}
function tfSyncDates(){if($('tff'))$('tff').value=tfFrom;if($('tft'))$('tft').value=tfTo;if($('tfdx'))$('tfdx').classList.toggle('on',tfHasRange())}
function tfRender(){if(!$('tftb'))return;tfLabEnsure();const M=tfMonths();
 if(tfMon==null&&M.length)tfSetMon(M[0].k);
 const sel=tfSel(M),q=($('tfk')?$('tfk').value:'').trim(),qs=!!q&&tfQAll(sel),L=tfList(M,sel,qs?{all:true}:null),mn=$('tfm');
 mn.innerHTML=`<option value="">전체 월</option>`+M.map(m=>`<option value="${m.k}">${m.k} (${m.n}건)</option>`).join('');mn.value=sel;tfSyncDates();
 const ds=sel?M.find(m=>m.k===sel).ds:[],tot=qs?M.reduce((s,m)=>s+m.n,0):sel?ds.reduce((s,d)=>s+d.rows.length,0):M.reduce((s,m)=>s+m.n,0);
 tfLabSelSync();tfYmSync(sel,qs);$('tfinfo').innerHTML=qs?tfQInfo(q,L,tot):tfInfo(sel,ds,L,tot);
 $('tftb').innerHTML=L.length?L.map(({d,r,i,mon})=>{const ed=r.ed||{},n=Math.max(tfRows(r.items,34),tfRows(r.name,13),tfRows(r.memo,12),tfRows(r.fail,9),1),t=r.mid&&trs.find(x=>x.id===r.mid),un=!r.mid;
  const no=un?`<input class="nin" data-d="${d.id}" data-i="${i}" value="${esc(r.noFmt||r.no)}" placeholder="접수번호" onchange="tfNo(this)"><span class="unb">미등록</span>`:`<a class="tfl" onclick="tfGoTr('${r.mid}')" title="성적서 목록에서 보기">${esc(r.noFmt||r.no)}</a>`;
  if(r.virt)return tfVirtHTML(r,t,mon);
  return `<tr class="${un?'un':''}"><td class="mo">${tfDateIn(d.id,i,'date',tfRecvV(r,t,mon),ed.date)}</td><td class="mo">${tfDateIn(d.id,i,'done',tfDoneV(r,t),ed.done)}</td><td>${tfTA(i,d.id,'name',r.name,n,ed.name)}</td><td class="no">${no}</td><td>${tfTA(i,d.id,'items',r.items,n,ed.items)}</td>
  <td><select data-d="${d.id}" data-i="${i}" data-k="result" class="${trRes(r.result)}" onchange="tfSet(this);tfSave()"><option value=""></option>${['합격','불합격'].map(v=>`<option${r.result===v?' selected':''}>${v}</option>`).join('')}${r.result&&!['합격','불합격'].includes(r.result)?`<option selected>${esc(r.result)}</option>`:''}</select></td>
  <td>${tfTA(i,d.id,'fail',r.fail,n,ed.fail)}</td><td>${tfTA(i,d.id,'memo',r.memo,n,ed.memo)}</td><td class="amt">${tfAmtIn(d.id,i,'supply',r.supply,ed.supply)}</td><td class="amt">${tfAmtIn(d.id,i,'total',r.total,ed.total)}</td><td style="text-align:center"><button class="del tfx" title="삭제" onclick="tfDel('${d.id}',${i})">×</button></td></tr>`}).join('')
  :`<tr><td colspan="11">${tot?'조건에 맞는 내역이 없습니다.':'분석료 내역이 없습니다. [청구서 PDF 불러오기] 또는 [엑셀 가져오기]로 등록하세요.'}</td></tr>`;
 if(typeof crInit==='function')crInit();tfGrowAll()}
function tfSumTxt(L){const s=tfSumOf(L);return `공급가액 <b>${tfN(s.supply)}</b> · 부가세 <b>${tfN(s.vat)}</b> · 합계 <b>${tfN(s.total)}</b>`}
const tfPreN=L=>L.filter(x=>x.r.virt).length,tfPreTxt=n=>n?` · 청구 전 <b>${n}</b>`:'';
function tfInfo(sel,ds,L,tot){const pre=tfPreN(L);L=L.filter(x=>!x.r.virt);const M=tfMonths(),scope=sel?ds.flatMap(d=>d.rows.map((r,i)=>({d,r,i}))):tfHasRange()?tfList(M,'',{noQ:true}).filter(x=>!x.r.virt):[],filt=L.length!==tot;
 if(!sel&&!tfHasRange())return `<div class="tfbar"><span class="sum" id="tfsum">총 <b>${L.length}</b>건${filt?` <small class="muted">/ 전체 ${tot}</small>`:''} · ${tfSumTxt(L)}${tfPreTxt(pre)}</span></div>`;
 const all=scope,un=all.filter(x=>!x.r.mid).length,
  from=sel?(ds.map(d=>d.from).filter(Boolean).sort()[0]||''):(tfFrom||all.map(x=>tfRecv(x.r,x.mon)).filter(Boolean).sort()[0]||''),
  to=sel?(ds.map(d=>d.to).filter(Boolean).sort().pop()||''):(tfTo||all.map(x=>tfRecv(x.r,x.mon)).filter(Boolean).sort().pop()||''),
  f=sel&&ds.length===1&&ds[0].foot,s=tfSumOf(all),okT=f&&f.total===s.total&&f.supply===s.supply,
  title=sel?((ds[0]||{}).title||''):(tfRangeTitle||TRFEE.title(tfLab(all[0]&&all[0].d||{rows:[]}),from,to));
 return `<div class="tfbar"><span class="sum" id="tfsum">${esc(from)} ~ ${esc(to)} · <b>${L.length}</b>건${filt?` <small class="muted">/ 전체 ${tot}</small>`:''} (매칭 <b class="trok">${all.length-un}</b>${un?` · 미등록 <b class="neg">${un}</b>`:''}) · ${tfSumTxt(L)}${f?(okT?' <span class="trok" title="PDF 합계와 같음">✓</span>':` <span class="neg">PDF 합계 ${tfN(f.total)}와 다름</span>`):''}${tfPreTxt(pre)}</span></div>
 <div class="tfbar"><input class="tfttl" value="${esc(title)}" oninput="tfTitle(this)" onchange="tfSave()" title="엑셀 제목"><button class="p" onclick="tfXlsx()">새 엑셀 저장</button><button onclick="tfAppend()">기존 엑셀에 시트 추가</button>${un?`<button onclick="tfAddUn()">미등록 건 성적서 추가</button>`:''}${sel?`<button class="del" onclick="tfDelMon()">월 삭제</button>`:''}</div>`}
// 합계 줄만 다시 그림 (고치는 중인 칸은 그대로)
function tfBar(){const M=tfMonths(),sel=tfSel(M),L=tfList(M,sel),el=$('tfsum');if(!el)return;const t=document.createElement('div');t.innerHTML=tfInfo(sel,sel?M.find(m=>m.k===sel).ds:[],L,sel?M.find(m=>m.k===sel).ds.reduce((s,d)=>s+d.rows.length,0):M.reduce((s,m)=>s+m.n,0));el.innerHTML=t.querySelector('.sum').innerHTML}
// 월(청구서 묶음)을 고르면 날짜 칸은 비워 둠 — 결과 발행 달로 청구하므로 묶음 안에는 이전 달에 접수한 행도 있음. 날짜 기간은 사용자가 달력으로 직접 넣었을 때만 접수일로 거름
function tfSetMon(v){tfMon=v;tfFrom='';tfTo='';tfRangeTitle=''}
function tfPickMon(v){tfSetMon(v);tfRender();tfEnter(false)}
function tfPickRange(){tfFrom=$('tff')?$('tff').value:'';tfTo=$('tft')?$('tft').value:'';
 if(tfFrom&&tfTo&&tfFrom>tfTo){const x=tfFrom;tfFrom=tfTo;tfTo=x}tfMon='';tfRangeTitle='';tfRender()}// 달력 기간은 묶음과 별개: 모든 묶음에서 접수일이 그 기간인 행
function tfClearDates(){tfSetMon('');tfRender()}
function trSetTab(t){trTab=t;render();if(t==='fee')requestAnimationFrame(()=>requestAnimationFrame(()=>{if(trTab==='fee')tfEnter(true)}))}// 연결 다시 확인은 목록이 그려진 다음에
function trfeeOpen(){trSetTab('fee')}
// 탭에 들어올 때: 연결 다시 확인(성적서 결과 등 고치지 않은 칸 반영) — 바뀐 게 있으면 저장
let tfBusy=false;
async function tfEnter(all){if(tfBusy)return;tfBusy=true;try{const before=JSON.stringify(trFees),M=tfMonths(),sel=tfSel(M);
 for(const m of M)for(const d of m.ds)await tfMatch(d,!!sel&&m.k===sel);
 if(JSON.stringify(trFees)!==before){save();if(page==='testrpt'&&trTab==='fee')tfRender()}}finally{tfBusy=false}}
const tfRef=el=>{const d=trFees.find(x=>x.id===el.dataset.d);return [d,d&&d.rows[+el.dataset.i]]};
function tfSet(el){tfVirtStore(el);const [d,r]=tfRef(el);if(!r)return;const k=el.dataset.k;r[k]=el.value;(r.ed||(r.ed={}))[k]=1;if(el.tagName==='SELECT')el.className=trRes(el.value);else el.classList.add('ed');d.updated=now();tfDirty=true}
function tfTitle(el){const M=tfMonths(),sel=tfSel(M),d=sel&&M.find(m=>m.k===sel).ds[0];if(d){d.title=el.value;(d.ed||(d.ed={})).title=1;tfDirty=true}else if(tfHasRange()){tfRangeTitle=el.value}}
function tfSave(){if(tfDirty){tfDirty=false;save()}}
// 공급가액 고치면 부가세 10%·합계 자동(합계를 직접 고친 적 없을 때) · 합계를 직접 고치면 부가세=합계-공급가액
function tfAmt(el){tfVirtStore(el);const [d,r]=tfRef(el);if(!r)return;const k=el.dataset.k,raw=el.value.replace(/[^\d]/g,''),e=r.ed||(r.ed={});
 if(raw===''){if(k==='supply'){delete r.supply;delete r.vat;delete e.supply;if(!e.total)delete r.total}else{delete r.total;delete e.total;if(!tfHas(r.supply))delete r.vat}}
 else{const v=+raw;if(k==='supply'){r.supply=v;e.supply=1;if(!e.total){r.vat=Math.round(v*.1);r.total=v+r.vat}else r.vat=(+r.total||0)-v}
  else{r.total=v;e.total=1;if(!tfHas(r.supply))r.supply=Math.round(v/1.1);r.vat=v-(+r.supply||0)}}
 d.updated=now();save();const tr=el.closest('tr');tr.querySelector('[data-k=supply]').value=tfHas(r.supply)?tfN(r.supply):'';tr.querySelector('[data-k=total]').value=tfHas(r.total)?tfN(r.total):'';tfBar()}
async function tfNo(el){const [d,r]=tfRef(el);if(!r)return;const v=el.value.trim();r.noFmt=TRFEE.fmtNo(v);r.no=/^[\d\s-]+$/.test(v)?TRFEE.noKey(v):v;d.updated=now();await tfMatch(d,true);save();tfRender()}
function tfGoTr(id){trTab='list';trCmpId=id;render();trCmpRender();setTimeout(()=>{const e=document.querySelector('#trtb tr.cur');if(e)e.scrollIntoView({block:'center'})},50)}
function tfDel(did,i){const d=trFees.find(x=>x.id===did);if(!d)return;d.rows.splice(i,1);if(!d.rows.length)trFees.splice(trFees.indexOf(d),1);save();tfRender()}
async function tfDelMon(){const M=tfMonths(),sel=tfSel(M),m=sel&&M.find(x=>x.k===sel);if(!m)return;
 if(!(await uiConfirm(`${m.k} 분석료 내역 ${m.n}건을 삭제할까요?`,'삭제')))return;m.ds.forEach(d=>trFees.splice(trFees.indexOf(d),1));tfMon=null;save();tfRender();toast(`${m.k} 내역을 삭제했어요`)}
// ---- 직접 추가 ----
function tfDraftNew(mon,src,key,file){const rg=TRFEE.monthRange(mon),d={id:uid(),key,src,file:file||'',from:rg.from,to:rg.to,billDate:'',invoiceNo:'',lab:'',foot:null,sum:null,ed:{},title:'',updated:now(),rows:[]};d.title=TRFEE.title('',d.from,d.to);trFees.push(d);return d}
function tfAdd(){const M=tfMonths(),sel=tfSel(M),mon=sel||(tfTo&&TRFEE.sheetName(tfTo))||(tfFrom&&TRFEE.sheetName(tfFrom))||TRFEE.sheetName(''),m=M.find(x=>x.k===mon);let d=m&&m.ds[0];if(!d)d=tfDraftNew(mon,'manual','m:'+mon);
 d.rows.unshift({no:'',noFmt:'',date:'',name:'',items:'',result:'',fail:'',memo:'',ed:{},manual:1,mid:''});d.updated=now();if($('tfk').value){$('tfk').value='';if($('tfk')._sxb)$('tfk')._sxb.style.display='none'}save();tfRender();
 const e=document.querySelector(`#tftb textarea[data-d="${d.id}"][data-i="0"][data-k="name"]`);if(e){e.focus();e.scrollIntoView({block:'center'})}}
// ---- 청구내역서 PDF (여러 개 한꺼번에) ----
function tfApplyPdf(P,name){const key=P.invoiceNo||`${P.from}~${P.to}`,mon=TRFEE.sheetName(P.to);
 const old=trFees.find(d=>d.key===key)||trFees.find(d=>tfMonOf(d)===mon),prev=new Map(((old&&old.rows)||[]).map(r=>[TRFEE.noKey(r.no),r])),seen=new Set();
 const rows=P.rows.map(x=>{const k=TRFEE.noKey(x.no),o=prev.get(k),ed=o&&o.ed||{},r={no:x.no,noFmt:x.noFmt,date:x.date,style:x.style,sample:x.sample,color:x.color,urgent:x.urgent,qty:x.qty,supply:x.supply,vat:x.vat,total:x.total,ed:{...ed}};seen.add(k);
  TF_F.forEach(f=>{if(ed[f])r[f]=o[f]});if(ed.supply||ed.total){r.supply=o.supply;r.vat=o.vat;r.total=o.total}if(o&&o.xl)r.xl=1;return r});
 if(old)old.rows.forEach(r=>{if((r.xl||r.manual)&&!seen.has(TRFEE.noKey(r.no)||r))rows.push(r)});
 const d=old||{id:uid(),ed:{},title:''};Object.assign(d,{key,src:'pdf',file:name,from:P.from,to:P.to,billDate:P.billDate,invoiceNo:P.invoiceNo,lab:P.lab,foot:P.foot,sum:P.sum,updated:now(),rows});
 if(!(d.ed&&d.ed.title))d.title='';if(!old)trFees.push(d);return d}
async function tfLoadPdf(){if(!A.trfeePick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');const L=await A.trfeePick();if(!L||!L.length)return;
 const ok=[],bad=[];
 for(const p of L){try{const P=TRFEE.parse(await TRP.readPdf(pdfjsLib,trpB(p.b64),trpOpt()));
  if(P.scanned)bad.push(`${p.name} — 스캔 PDF라 글자를 읽을 수 없어요`);else if(!P.rows.length)bad.push(`${p.name} — 청구 내역(접수번호)을 찾지 못했어요`);else ok.push({P,name:p.name})}catch(e){bad.push(`${p.name} — ${e.message||e}`)}}
 if(!ok.length)return uiAlert('읽지 못했어요.\n'+bad.join('\n'));
 const re=ok.filter(x=>trFees.some(d=>d.src!=='xlsx'&&d.src!=='manual'&&d.key===(x.P.invoiceNo||`${x.P.from}~${x.P.to}`)));
 if(re.length&&!(await uiConfirm(`${[...new Set(re.map(x=>TRFEE.sheetName(x.P.to)))].join(', ')} 청구내역서를 다시 불러올까요?\n고친 칸은 그대로 둡니다.`,'불러오기')))return;
 const ds=[];for(const x of ok){const d=tfApplyPdf(x.P,x.name);if(!ds.includes(d))ds.push(d)}
 trFees.sort((a,b)=>String(b.to).localeCompare(String(a.to)));
 for(const d of ds)await tfMatch(d,true);
 const mons=[...new Set(ds.map(tfMonOf))].sort().reverse();tfSetMon(mons[0]||'');save();tfRender();
 const n=ds.reduce((s,d)=>s+d.rows.length,0),un=ds.reduce((s,d)=>s+d.rows.filter(r=>!r.mid).length,0);
 toast(`${mons.length}개월 ${n}건을 불러왔어요${un?` · 미등록 ${un}건`:''}`);if(bad.length)uiAlert('읽지 못한 파일\n'+bad.join('\n'))}
// ---- 기존 총무팀 엑셀 (YYYY.MM 시트) 가져오기: 같은 달이 있으면 비어 있지 않은 칸만 합치고 금액은 그대로 ----
function tfApplyXlsx(m,name){const mon=m.sheet;let d=trFees.find(x=>tfMonOf(x)===mon);const fresh=!d;
 if(fresh){d=tfDraftNew(mon,'xlsx','xl:'+mon,name);if(m.from&&m.to&&TRFEE.sheetName(m.to)===mon){d.from=m.from;d.to=m.to}if(m.lab)d.lab=m.lab;d.title=m.title||TRFEE.title(m.lab,d.from,d.to);if(m.title)d.ed={title:1}}
 else if(!d.title&&m.title){d.title=m.title;d.ed={...(d.ed||{}),title:1}}
 m.rows.forEach(x=>{const k=TRFEE.noKey(x.no);let r=k?d.rows.find(y=>TRFEE.noKey(y.no)===k):null;
  if(!r){r={no:/^[\d\s-]+$/.test(x.no)?k:x.no,noFmt:TRFEE.fmtNo(x.no),date:'',name:'',items:'',result:'',fail:'',memo:'',ed:{},xl:1,mid:''};d.rows.push(r)}
  TF_F.forEach(f=>{const v=String(x[f]||'').trim();if(v){r[f]=v;(r.ed||(r.ed={}))[f]=1}})});
 d.updated=now();return d}
async function tfLoadXlsx(){if(!A.trfeeXlsxRead)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');const b=await A.trfeeXlsxRead();if(!b)return;
 if(b.error)return uiAlert('파일을 열지 못했어요.\n'+b.error);if(!b.months.length)return uiAlert('YYYY.MM 시트에서 내역을 찾지 못했어요.');
 const ex=b.months.filter(m=>trFees.some(d=>tfMonOf(d)===m.sheet));
 if(ex.length&&!(await uiConfirm(`${ex.map(m=>m.sheet).join(', ')}은 이미 있어요.\n비어 있지 않은 칸만 합치고 금액은 그대로 둡니다.`,'합치기')))return;
 const ds=b.months.map(m=>tfApplyXlsx(m,b.name));trFees.sort((a,b)=>String(b.to).localeCompare(String(a.to)));
 for(const d of ds)await tfMatch(d,true);
 const mons=[...new Set(ds.map(tfMonOf))].sort().reverse();tfSetMon(mons[0]||'');save();tfRender();
 const n=b.months.reduce((s,m)=>s+m.rows.length,0);toast(`${mons.length}개월 ${n}건을 가져왔어요`)}
// ---- 미등록 건 → TEST REPORT 성적서 추가 ----
async function tfAddUn(){const M=tfMonths(),sel=tfSel(M),m=sel&&M.find(x=>x.k===sel);
 const L=m?m.ds.flatMap(d=>d.rows.filter(r=>!r.mid&&r.no&&!tfFind(r.no)).map(r=>({d,r}))):tfHasRange()?tfList(M,'',{noQ:true}).filter(x=>!x.r.mid&&x.r.no&&!tfFind(x.r.no)): [];if(!L.length)return;
 if(!(await uiConfirm(`미등록 ${L.length}건을 TEST REPORT에 추가할까요?`,'추가')))return;
 L.forEach(({d,r})=>trs.push(normTr({name:r.name||r.style||r.sample||r.noFmt,lab:tfLab(d),no:r.noFmt||r.no,recv:r.date,result:r.result,fail:r.fail,memo:r.memo,updated:now()})));
 const ds=[...new Set(L.map(x=>x.d))];for(const d of ds)await tfMatch(d,true);save();render();tfRender();toast(`${L.length}건을 추가했어요`)}
// ---- 총무팀 엑셀 (선택한 달) ----
function tfOut(){const M=tfMonths(),sel=tfSel(M),row=r=>({name:r.name,no:r.noFmt||r.no,items:r.items,result:r.result,fail:r.fail,memo:r.memo});
 if(sel){const m=M.find(x=>x.k===sel),d0=m&&m.ds[0];if(!d0)return null;// 청구서 없는 달(청구 전 성적서만) → 엑셀 출력 없음
  return {sheet:m.k,lab:tfLab(d0),title:d0.title||TRFEE.title(tfLab(d0),d0.from,d0.to),rows:m.ds.flatMap(d=>d.rows).map(row)}}
 if(!tfHasRange())return null;const L=tfList(M,'',{noQ:true});if(!L.length)return null;
 const from=tfFrom||L.map(x=>tfRecv(x.r,x.mon)).filter(Boolean).sort()[0]||'',to=tfTo||L.map(x=>tfRecv(x.r,x.mon)).filter(Boolean).sort().pop()||'',d0=L[0].d,lab=tfLab(d0);
 return {sheet:tfSheetOf(from,to),lab,title:tfRangeTitle||TRFEE.title(lab,from,to),rows:L.map(x=>row(x.r))}}
async function tfXlsx(){const o=tfOut();if(!o)return;if(!A.trfeeXlsxNew)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');tfSave();
 const r=await A.trfeeXlsxNew(o,`${o.lab?o.lab+' ':''}시험분석료_${o.sheet}.xlsx`);if(!r)return;if(r.error)return uiAlert('저장하지 못했어요.\n'+r.error);toast('엑셀로 저장했어요')}
async function tfAppend(){const o=tfOut();if(!o)return;if(!A.trfeeBookPick)return uiAlert('데스크톱 앱에서만 사용할 수 있어요.');tfSave();
 const b=await A.trfeeBookPick();if(!b)return;if(b.error)return uiAlert('파일을 열지 못했어요.\n'+b.error);const ex=b.sheets.includes(o.sheet);
 if(ex&&!(await uiConfirm(`'${o.sheet}' 시트가 이미 있어요. 바꿀까요?`,'바꾸기')))return;
 const r=await A.trfeeAppend(b.path,o,ex);if(r&&r.error)return uiAlert('저장하지 못했어요.\n'+r.error);toast(`${b.name}에 '${o.sheet}' 시트를 ${ex?'바꿨어요':'추가했어요'}`)}
